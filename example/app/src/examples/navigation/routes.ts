/* eslint-disable perfectionist/sort-objects */
import { SortableFlexCard, SortableGridCard } from '@/components';
import { IS_IOS, IS_WEB } from '@/constants';
import * as SortableFlex from '@/examples/SortableFlex';
import * as SortableGrid from '@/examples/SortableGrid';

import { ZeegoFlexExample, ZeegoGridExample } from '../ZeegoExample';
import type { Routes } from './types';

const zeegoRoute = (Component: React.ComponentType) =>
  !IS_WEB && { Zeego: { Component, name: 'Zeego Menus' } };

const routes: Routes = {
  SortableGrid: {
    CardComponent: SortableGridCard,
    name: 'Sortable Grid',
    flatten: true,
    routes: {
      Playground: {
        Component: SortableGrid.PlaygroundExample,
        name: 'Playground'
      },
      Features: {
        name: 'Features',
        routes: {
          DropIndicator: {
            Component: SortableGrid.features.DropIndicatorExample,
            name: 'Drop Indicator'
          },
          DragHandle: {
            Component: SortableGrid.features.DragHandleExample,
            name: 'Drag Handle'
          },
          DataChange: {
            Component: SortableGrid.features.DataChangeExample,
            name: 'Data Change'
          },
          LayoutAnimationDuration: {
            Component: SortableGrid.features.LayoutAnimationDurationExample,
            name: 'Layout Animation Duration'
          },
          DifferentSizeItems: {
            Component: SortableGrid.features.DifferentSizeItems,
            name: 'Different Size Items'
          },
          AutoScroll: {
            Component: SortableGrid.features.AutoScrollExample,
            name: 'Auto Scroll'
          },
          HorizontalGridAutoscroll: {
            Component: SortableGrid.features.HorizontalAutoScrollExample,
            name: 'Horizontal Grid & Auto Scroll'
          },
          OrderingStrategy: {
            Component: SortableGrid.features.OrderingStrategyExample,
            name: 'Ordering Strategy'
          },
          FixedItems: {
            Component: SortableGrid.features.FixedOrderItemsExample,
            name: 'Fixed Order Items'
          },
          MultiZone: {
            Component: SortableGrid.features.MultiZoneExample,
            name: 'Multi Zone'
          },
          Callbacks: {
            Component: SortableGrid.features.CallbacksExample,
            name: 'Callbacks'
          },
          Touchable: {
            Component: SortableGrid.features.TouchableExample,
            name: 'Touchable'
          },
          ...zeegoRoute(ZeegoGridExample),
          Debug: {
            Component: SortableGrid.features.DebugExample,
            name: 'Debug'
          }
        }
      },

      Miscellaneous: {
        name: 'Miscellaneous',
        routes: {
          ...(!IS_WEB && {
            StaggerAnimation: {
              Component: SortableGrid.miscellaneous.StaggerAnimationExample,
              name: 'Stagger Animation'
            }
          }),
          CollapsibleItems: {
            Component: SortableGrid.miscellaneous.CollapsibleItemsExample,
            name: 'Collapsible Items'
          }
        }
      },
      Tests: {
        name: 'Test examples',
        routes: {
          BottomTabsNavigator: {
            Component: SortableGrid.tests.BottomTabsNavigatorExample,
            name: 'Bottom Tabs Navigator'
          },
          HidingItems: {
            Component: SortableGrid.tests.HidingItemsExample,
            name: 'Hiding Items'
          },
          InputFocus: {
            Component: SortableGrid.tests.InputFocusExample,
            name: 'Input Focus'
          },
          LateMount: {
            Component: SortableGrid.tests.LateMountExample,
            name: 'Auto Scroll After Mount'
          },
          ...(IS_IOS && {
            MaxOverscrollOffset: {
              Component: SortableGrid.tests.MaxOverscrollOffsetExample,
              name: 'Max Overscroll Offset'
            }
          })
        }
      }
    }
  },
  SortableFlex: {
    CardComponent: SortableFlexCard,
    name: 'Sortable Flex',
    flatten: true,
    routes: {
      Playground: {
        Component: SortableFlex.PlaygroundExample,
        name: 'Playground'
      },
      Features: {
        name: 'Features',
        routes: {
          DropIndicator: {
            Component: SortableFlex.features.DropIndicatorExample,
            name: 'Drop Indicator'
          },
          DragHandle: {
            Component: SortableFlex.features.DragHandleExample,
            name: 'Drag Handle'
          },
          DataChange: {
            Component: SortableFlex.features.DataChangeExample,
            name: 'Data Change'
          },
          LayoutAnimationDuration: {
            Component: SortableFlex.features.LayoutAnimationDurationExample,
            name: 'Layout Animation Duration'
          },
          FlexLayout: {
            Component: SortableFlex.features.FlexLayoutExample,
            name: 'Flex Layout'
          },
          AutoScroll: {
            Component: SortableFlex.features.AutoScrollExample,
            name: 'Auto Scroll'
          },
          HorizontalAutoScroll: {
            Component: SortableFlex.features.HorizontalAutoScrollExample,
            name: 'Horizontal Auto Scroll'
          },
          FixedItems: {
            Component: SortableFlex.features.FixedOrderItemsExample,
            name: 'Fixed Order Items'
          },
          Callbacks: {
            Component: SortableFlex.features.CallbacksExample,
            name: 'Callbacks'
          },
          Touchable: {
            Component: SortableFlex.features.TouchableExample,
            name: 'Touchable'
          },
          ...zeegoRoute(ZeegoFlexExample),
          Debug: {
            Component: SortableFlex.features.DebugExample,
            name: 'Debug'
          }
        }
      },
      Tests: {
        name: 'Test examples',
        routes: {
          ComplexLayout: {
            Component: SortableFlex.tests.ComplexLayoutExample,
            name: 'Complex Layout'
          },
          BottomTabsNavigator: {
            Component: SortableFlex.tests.BottomTabsNavigatorExample,
            name: 'Bottom Tabs Navigator'
          }
        }
      }
    }
  }
};

export default routes;
