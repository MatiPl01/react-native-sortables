import React, { createRef, memo, PureComponent } from 'react';
import type { View, ViewStyle } from 'react-native';
import { makeMutable } from 'react-native-reanimated';

import { MotionHost, pose } from '../../motion';
import {
  type IndexedRenderer,
  ItemContent,
  type ItemRenderer
} from '../../shared';
import type { LiveCell, Registry } from '../types';

type Props<T> = {
  registry: Registry;
  itemKey: string;
  slot: number;
  protectFocus?: boolean;
  relative: boolean;
  rtl: boolean;
  style: ViewStyle;
  item: T;
  renderItem?: ItemRenderer<T>;
  renderItemWithIndex?: IndexedRenderer<T>;
  testID?: string;
};

type Phase = { slot: number; masked: boolean };

class Cell<T> extends PureComponent<Props<T>, Phase> {
  state: Phase = { slot: this.props.slot, masked: false };
  private readonly binding: LiveCell = {
    motion: makeMutable(pose()),
    node: createRef<View>(),
    masked: false
  };

  static getDerivedStateFromProps(
    { slot, relative }: Props<unknown>,
    state: Phase
  ) {
    if (state.slot === slot && (relative || !state.masked)) return null;
    return { slot, masked: relative && !state.masked };
  }

  componentDidMount() {
    this.binding.masked = this.state.masked;
    this.props.registry.set(this.props.itemKey, this.binding);
  }

  componentDidUpdate() {
    this.binding.masked = this.state.masked;
  }

  componentWillUnmount() {
    const { registry, itemKey } = this.props;
    if (registry.get(itemKey) === this.binding) registry.delete(itemKey);
  }

  render() {
    const { item, slot, renderItem, renderItemWithIndex, rtl, style, testID } =
      this.props;

    return (
      <MotionHost
        node={this.binding.node}
        protectFocus={this.props.protectFocus}
        motion={this.binding.motion}
        masked={this.state.masked}
        style={style}
        testID={testID}
        rtl={rtl}>
        <ItemContent
          item={item}
          renderItem={renderItem}
          renderItemWithIndex={renderItemWithIndex}
          index={renderItemWithIndex ? slot : undefined}
        />
      </MotionHost>
    );
  }
}

// Bail out before entering derived state for keys whose inputs did not change.
export const GridCell = memo(
  Cell as React.ComponentType<Props<unknown>>
) as unknown as typeof Cell;
