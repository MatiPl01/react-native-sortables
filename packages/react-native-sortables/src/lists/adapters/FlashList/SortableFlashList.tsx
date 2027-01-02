import {
  FlashList,
  type FlashListRef,
  type ListRenderItemInfo
} from '@shopify/flash-list';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { PixelRatio } from 'react-native';

import {
  type ListProps,
  PlainList,
  renderScrollComponent,
  tapPolicy
} from '../../core';
import { createStartupQueue, initialRows } from './startup';

const anchorPolicy = { disabled: true };

function isMeasurement({ target }: ListRenderItemInfo<unknown>) {
  return target === 'Measurement';
}

export function SortableFlashList<T>(props: ListProps<T>) {
  const { data, keyExtractor, onScroll } = props;
  // Match FlashList's measured stride. A quarter-pixel error per row becomes
  // 25,000 pixels between the ends of a 100,000-item list.
  const itemHeight = PixelRatio.roundToNearestPixel(props.itemHeight);
  // FlashList 2.3.3 estimates unmeasured rows before mounting the first one.
  // A full-size initial array can leave distant positions based on that estimate
  // for many layout passes. Expand once onLoad has measured the real stride.
  const [measured, setMeasured] = useState(false);
  const nativeRef = useRef<FlashListRef<T>>(null);
  const [queue] = useState(createStartupQueue);

  useEffect(() => queue.cancel, [queue]);

  useEffect(() => {
    if (measured) queue.flush();
  }, [measured, queue]);

  // An abrupt pixel scroll looks like a high-velocity fling to FlashList.
  // Its index API resets that projection and prepares the destination window.
  const jump = useCallback((index: number, animated: boolean) => {
    void nativeRef.current?.scrollToIndex({
      index,
      animated,
      viewPosition: 0.5
    });
  }, []);

  const rows = useMemo(() => initialRows(data, measured), [data, measured]);
  const loading = !measured && data.length > 0;

  const controller = useMemo(
    () => ({ jump, pending: loading ? queue : undefined }),
    [loading, queue, jump]
  );

  const onLoad = useCallback(() => setMeasured(true), []);

  return (
    <PlainList
      {...props}
      itemHeight={itemHeight}
      controller={controller}
      isMeasurement={isMeasurement}>
      {render => (
        <FlashList
          ref={nativeRef}
          data={rows}
          onLoad={onLoad}
          keyExtractor={keyExtractor}
          renderItem={render}
          renderScrollComponent={renderScrollComponent}
          onScroll={onScroll}
          maintainVisibleContentPosition={anchorPolicy}
          drawDistance={8 * itemHeight}
          maxItemsInRecyclePool={16}
          keyboardShouldPersistTaps={tapPolicy(props)}
        />
      )}
    </PlainList>
  );
}
