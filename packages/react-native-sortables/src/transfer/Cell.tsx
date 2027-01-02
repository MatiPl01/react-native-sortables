import React, { createRef, memo, PureComponent, type ReactNode } from 'react';
import type { View, ViewStyle } from 'react-native';
import Animated, {
  makeMutable,
  type SharedValue,
  useAnimatedStyle
} from 'react-native-reanimated';

import { MotionHost, pose } from '../motion';
import {
  type IndexedRenderer,
  ItemContent,
  type ItemRenderer
} from '../shared';
import { handoff } from '../shared/platform';
import type { Registry, Size } from './core';
import type { Rect } from './types';

type Props<T> = Rect & {
  registry: Registry;
  id: string;
  section: number;
  index: number;
  testID: string;
  protectFocus?: boolean;
  marginRight?: number;
  marginTop?: number;
  marginBottom?: number;
  item?: T;
  renderItem?: ItemRenderer<T>;
  renderItemWithIndex?: IndexedRenderer<T>;
  children?: ReactNode;
};

function Surface({
  size,
  children
}: {
  size: SharedValue<Size>;
  children: ReactNode;
}) {
  const shape = useAnimatedStyle(() => {
    const { width, height } = size.value;
    return { width, height, alignSelf: 'flex-start' as const };
  });

  return <Animated.View style={shape}>{children}</Animated.View>;
}

function slotStyle<T>({
  width,
  height,
  index,
  marginRight,
  marginTop,
  marginBottom
}: Props<T>): ViewStyle {
  return {
    position: 'relative',
    width,
    height: index === -3 ? 0 : height,
    marginRight,
    marginTop,
    marginBottom,
    alignSelf: 'flex-start',
    flexShrink: 0
  };
}

// The item keeps the same React parent even when its visual section changes.
// Header, viewport and preview slots use -1, -2 and -3 respectively.
class Host<T> extends PureComponent<Props<T>> {
  state = { x: this.props.x, y: this.props.y, masked: false };
  private readonly node = createRef<View>();
  private readonly motion = makeMutable(pose());
  private readonly size =
    this.props.index >= 0 || this.props.index === -3
      ? makeMutable({ width: this.props.width, height: this.props.height })
      : undefined;

  static getDerivedStateFromProps(
    { x, y }: Rect,
    state: { x: number; y: number; masked: boolean }
  ) {
    if (x === state.x && y === state.y) return null;
    return { x, y, masked: handoff === 'relative' && !state.masked };
  }

  componentDidMount() {
    this.register();
  }

  componentDidUpdate() {
    this.register();
  }

  componentWillUnmount() {
    const { id, registry } = this.props;
    if (registry.get(id)?.node === this.node) registry.delete(id);
  }

  private register() {
    const { registry, id, section, index, x, y, width, height } = this.props;
    registry.set(id, {
      node: this.node,
      cell: {
        slot: { section, index },
        origin: { x, y, width, height },
        masked: this.state.masked,
        motion: this.motion,
        size: this.size
      }
    });
  }

  render() {
    const { index, testID, item, renderItem, renderItemWithIndex, children } =
      this.props;
    const content =
      index < 0 ? (
        children
      ) : (
        <ItemContent
          item={item as T}
          renderItem={renderItem}
          renderItemWithIndex={renderItemWithIndex}
          index={renderItemWithIndex ? index : undefined}
        />
      );

    return (
      <MotionHost
        protectFocus={this.props.protectFocus}
        motion={this.motion}
        masked={this.state.masked}
        node={this.node}
        testID={testID}
        style={slotStyle(this.props)}>
        {this.size ? <Surface size={this.size}>{content}</Surface> : content}
      </MotionHost>
    );
  }
}

export const Cell = memo(
  Host as React.ComponentType<Props<unknown>>
) as unknown as typeof Host;
