import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef
} from 'react';
import type { LayoutChangeEvent, ScrollView, View } from 'react-native';
import {
  GestureStateManager,
  usePanGesture
} from 'react-native-gesture-handler';
import {
  cancelAnimation,
  makeMutable,
  useAnimatedRef,
  useScrollOffset,
  useSharedValue
} from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

import { afterPress, captureUp, type DragPointer } from '../../shared';
import { useEdgeScroll } from '../../virtualization';
import type { LiveWindow } from '../../virtualization/window/registry';
import { hit, type Layout, receiver, slot } from './geometry';
import {
  clear,
  type Drag,
  type Driver,
  moveAt,
  moveTo,
  moveToSection,
  release,
  scrollIndex,
  start,
  startAt
} from './motion';
import { useFollowPointer } from './rowMotion';
import type { ListController, ListInspection, ListOptions } from './types';

function inspect(rt: Driver, registry: LiveWindow): ListInspection {
  const offset = rt.offset.value;
  const height = rt.viewport.value;
  const geometry = rt.geometry;
  const current = rt.drag.value;
  const mounted = registry
    .mounted()
    .filter(i => i >= 0)
    .sort((a, b) => a - b);
  const visible = mounted.filter(i => {
    const y = slot(geometry, i).y - offset;
    return y + geometry.itemHeight > 0 && y < height;
  });
  const cursor = rt.cursor.value;
  const top =
    current && current.phase !== 'dragging'
      ? cursor + (current.to.y - cursor) * rt.progress.value
      : cursor;

  return {
    phase: current?.phase ?? 'idle',
    fromIndex: current?.from.index ?? -1,
    toIndex: current?.to.index ?? -1,
    fromSection: current?.from.section ?? -1,
    toSection: current?.to.section ?? -1,
    activeTop: current ? top - offset : null,
    targetTop: current ? current.to.y - offset : null,
    scrollOffset: offset,
    viewportHeight: height,
    contentHeight: geometry.size,
    mounted,
    visible,
    retained: registry
      .snapshot()
      .filter(index => index >= 0 && !registry.isMounted(index))
  };
}

export function useDriver(
  options: ListOptions,
  geometry: Layout,
  identity: readonly unknown[],
  registry: LiveWindow,
  commit: (drag: Drag) => void,
  controller?: ListController
) {
  const jump = controller?.jump;
  const pending = controller?.pending;
  const {
    ref,
    activationDelay = 180,
    dropDuration = 150,
    decisionTimeout = 1500,
    height = 0
  } = options;

  const scrollRef = useAnimatedRef<ScrollView>();
  const node = useRef<View>(null);
  const offset = useScrollOffset(scrollRef);
  const viewport = useSharedValue(height);
  const sequence = useSharedValue(0);
  const committed = useRef<Driver | null>(null);
  const publish = useRef(commit);

  useLayoutEffect(() => {
    publish.current = commit;
  }, [commit]);

  // Isolate each immutable owner snapshot. Old callbacks can only animate
  // their own generation and are never allowed to publish against new data.
  const session = useMemo(() => {
    // A data replacement during the activation delay cannot inherit the hold.
    const touch = makeMutable<
      (DragPointer & { y: number; index: number }) | null
    >(null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelWait: (() => void) | undefined;
    let retainedId = 0;

    const rt: Driver = {
      geometry,
      duration: dropDuration,
      scrollRef,
      offset,
      viewport,
      sequence,
      drag: makeMutable<Drag | null>(null),
      cursor: makeMutable(0),
      progress: makeMutable(0),
      edge: makeMutable(0),
      pointer: makeMutable(0),
      grab: makeMutable(0),
      follow: makeMutable(false),
      jump:
        jump &&
        ((index, animated) => {
          if (committed.current === rt) jump(index, animated);
        }),

      retain(id, index) {
        if (committed.current !== rt) return;
        retainedId = id;
        registry.retain(index);
      },

      retire(id) {
        if (committed.current !== rt || retainedId !== id) return;
        clearTimeout(timer);
        cancelWait?.();
        retainedId = 0;
        registry.retain();
      },

      publish(result) {
        if (committed.current !== rt || retainedId !== result.id) return;
        const { from, to, id } = result;
        const unchanged =
          from.index === to.index && from.section === to.section;
        if (unchanged) {
          scheduleOnUI(clear, rt, id);
          publish.current(result);
          return;
        }

        registry.retain(from.index, to.index);
        timer = setTimeout(() => {
          cancelWait?.();
          if (committed.current === rt && retainedId === id)
            scheduleOnUI(release, rt, true, id);
        }, decisionTimeout);
        cancelWait = registry.whenMounted(receiver(geometry, from, to), () =>
          afterPress(node.current, () => {
            if (
              committed.current === rt &&
              retainedId === id &&
              rt.drag.value?.phase === 'awaiting'
            ) {
              publish.current(result);
            }
          })
        );
      }
    };

    function dispose() {
      clearTimeout(timer);
      cancelWait?.();
      if (retainedId) registry.retain();
      scheduleOnUI((driver: Driver) => {
        'worklet';
        touch.value = null;
        cancelAnimation(driver.progress);
        driver.drag.value = null;
        driver.edge.value = 0;
      }, rt);
    }

    // Keep source identity on JS. A same-length replacement also starts a
    // fresh session and invalidates queued gestures against the old owner.
    return { rt, touch, dispose, identity };
  }, [
    identity,
    geometry,
    dropDuration,
    decisionTimeout,
    registry,
    scrollRef,
    offset,
    viewport,
    sequence,
    jump
  ]);

  const { rt, touch } = session;

  useLayoutEffect(() => {
    committed.current = rt;
    return () => {
      committed.current = null;
      session.dispose();
    };
  }, [session, rt]);

  const measured = useRef(0);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const next = event.nativeEvent.layout.height;
      if (measured.current && measured.current !== next)
        scheduleOnUI(release, rt, true);
      measured.current = next;
      viewport.value = next;
    },
    [rt, viewport]
  );

  useEdgeScroll(scrollRef, offset, rt.edge, viewport, geometry.size);
  useFollowPointer(rt);

  const gesture = usePanGesture(
    useMemo(
      () => ({
        enabled: !pending,
        activateAfterLongPress: activationDelay,
        maxPointers: 1,
        shouldCancelWhenOutside: false,
        onTouchesUp: captureUp(touch),
        onBegin: e => {
          'worklet';
          const index = hit(rt.geometry, e.y + rt.offset.value);
          if (index < 0 || rt.drag.value) {
            touch.value = null;
            GestureStateManager.fail(e.handlerTag);
            return;
          }
          touch.value = { y: e.y, index, id: 0 };
        },
        onActivate: e => {
          'worklet';
          const held = touch.value;
          const id = held && startAt(rt, held.y, held.index);
          if (!held || !id) {
            touch.value = null;
            GestureStateManager.fail(e.handlerTag);
            return;
          }
          touch.value = { ...held, id };
          moveAt(rt, e.y, id);
        },
        onUpdate: e => {
          'worklet';
          const id = touch.value?.id;
          if (id) moveAt(rt, e.y, id);
        },
        onDeactivate: e => {
          'worklet';
          const held = touch.value;
          touch.value = null;
          if (!held?.id) return;
          const y = held.up?.y ?? e.y;
          const canceled = e.canceled || !Number.isFinite(y);
          if (!canceled && y !== rt.pointer.value) moveAt(rt, y, held.id);
          release(rt, canceled, held.id);
        },
        onFinalize: () => {
          'worklet';
          touch.value = null;
        }
      }),
      [activationDelay, rt, touch, pending]
    )
  );

  useImperativeHandle(ref, () => {
    function run<A extends unknown[]>(fn: (...args: A) => unknown, ...args: A) {
      if (!pending) scheduleOnUI(fn, ...args);
      else
        pending.defer(() => {
          if (committed.current === rt) scheduleOnUI(fn, ...args);
        });
    }

    return {
      begin: index => run(start, rt, index),
      moveTo: index => run(moveTo, rt, index),
      moveToSection: (section, row) => run(moveToSection, rt, section, row),
      scrollToIndex: (index, animated = false) =>
        run(scrollIndex, rt, index, animated),
      moveBy: delta =>
        run(
          (driver: Driver, dy: number) => {
            'worklet';
            moveAt(driver, driver.pointer.value + dy);
          },
          rt,
          delta
        ),
      release: () => run(release, rt),
      cancel: () => {
        pending?.cancel();
        scheduleOnUI(release, rt, true);
      },
      drag: (from, to) =>
        run(
          (driver: Driver, a: number, b: number) => {
            'worklet';
            if (start(driver, a)) {
              moveTo(driver, b);
              release(driver);
            }
          },
          rt,
          from,
          to
        ),
      inspect: () => inspect(rt, registry)
    };
  }, [rt, registry, pending]);

  return { gesture, onLayout, motion: rt, scrollRef, node };
}
