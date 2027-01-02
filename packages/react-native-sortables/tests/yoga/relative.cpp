// Standalone test executable. Uses this checkout's Yoga directly.
// The TypeScript driver supplies every mask, transform and animated inset.
#include <yoga/Yoga.h>
#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <iostream>
#include <vector>

struct Point { float x, y; };
Point origin(YGNodeRef node) {
  return {YGNodeLayoutGetLeft(node), YGNodeLayoutGetTop(node)};
}
void setMask(YGNodeRef node, bool enabled) {
  YGNodeStyleSetPosition(node, YGEdgeStart, enabled ? 0 : YGUndefined);
  YGNodeStyleSetPosition(node, YGEdgeTop, enabled ? 0 : YGUndefined);
}

int main() {
  const bool early = std::getenv("EARLY_RESET") != nullptr;
  const bool standalone = std::getenv("ROOT_GRID") != nullptr;
  int count, columns, rtl, parentRTL, legacy, rounds;
  float width, height, gap, density;
  int runs = 0, drops = 0, checks = 0, errors = 0, resizes = 0;
  float maxPixels[3] = {0, 0, 0};
  while (std::cin >> count >> columns >> width >> height >> gap >> rtl
                  >> parentRTL >> density >> legacy >> rounds) {
    ++runs;
    auto config = YGConfigNew();
    YGConfigSetPointScaleFactor(config, density);
    YGConfigSetErrata(config, legacy ? YGErrataAll : YGErrataNone);
    auto grid = YGNodeNewWithConfig(config);
    auto root = standalone ? grid : YGNodeNewWithConfig(config);
    if (!standalone) {
      YGNodeStyleSetWidth(root, 440);
      YGNodeStyleSetAlignItems(root, YGAlignFlexStart);
      YGNodeInsertChild(root, grid, 0);
    }
    YGNodeStyleSetDirection(grid, rtl ? YGDirectionRTL : YGDirectionLTR);
    YGNodeStyleSetFlexDirection(grid, YGFlexDirectionRow);
    YGNodeStyleSetFlexWrap(grid, YGWrapWrap);
    YGNodeStyleSetWidth(grid, columns * width + (columns - 1) * gap);
    YGNodeStyleSetGap(grid, YGGutterAll, gap);
    std::vector<YGNodeRef> cells(count);
    for (int i = 0; i < count; ++i) {
      auto node = cells[i] = YGNodeNewWithConfig(config);
      YGNodeStyleSetPositionType(node, YGPositionTypeRelative);
      YGNodeStyleSetAlignSelf(node, YGAlignFlexStart);
      YGNodeStyleSetFlexShrink(node, 0);
      YGNodeStyleSetWidth(node, width);
      YGNodeStyleSetHeight(node, height);
      YGNodeInsertChild(grid, node, i);
    }
    auto layout = [&] {
      YGNodeCalculateLayout(root, YGUndefined, YGUndefined, parentRTL ? YGDirectionRTL : YGDirectionLTR);
    };
    layout();
    std::vector<Point> slots;
    for (auto node : cells) slots.push_back(origin(node));
    const auto initialHeight = YGNodeLayoutGetHeight(grid);
    std::vector<int> next(count), target(count), mask(count);
    std::vector<Point> motion(count);
    for (int r = 0; r < rounds; ++r) {
      ++drops;
      for (int i = 0; i < count; ++i) {
        float end, vertical;
        if (!(std::cin >> target[i] >> mask[i] >> end >> vertical >> motion[i].x >> motion[i].y)) return 3;
        next.at(target[i]) = i;
        YGNodeStyleSetPosition(cells[i], YGEdgeEnd, early ? 0 : end);
        YGNodeStyleSetPosition(cells[i], YGEdgeVertical, early ? 0 : vertical);
        if (early) motion[i] = {0, 0};
      }
      for (int phase = 0; phase < 3; ++phase) {
        if (phase == 1) {
          YGNodeRemoveAllChildren(grid);
          for (int i = 0; i < count; ++i) {
            YGNodeInsertChild(grid, cells[next[i]], i);
            setMask(cells[i], mask[i]);
          }
        }
        if (phase == 2) {
          for (auto node : cells) {
            YGNodeStyleSetPosition(node, YGEdgeEnd, 0);
            YGNodeStyleSetPosition(node, YGEdgeVertical, 0);
          }
        }
        layout();
        if (std::abs(YGNodeLayoutGetHeight(grid)-initialHeight) > 0.001f) {
          if (++resizes <= 4) std::cerr << "resize config " << runs << " round " << r
            << " phase " << phase << " scale " << density << " height " << initialHeight
            << " to " << YGNodeLayoutGetHeight(grid) << '\n';
        }
        for (int i = 0; i < count; ++i) {
          ++checks;
          auto pos = origin(cells[i]);
          auto slot = slots[target[i]];
          auto tx = phase == 2 ? Point{0, 0} : motion[i];
          float error = density * std::max(std::abs(pos.x + tx.x - slot.x), std::abs(pos.y + tx.y - slot.y));
          maxPixels[phase] = std::max(maxPixels[phase], error);
          if (!std::isfinite(error) || error > (phase == 2 ? 0.01f : 1.01f)) {
            if (++errors <= 6) std::cerr << "case " << runs << " round " << r << " phase " << phase
              << " id " << i << " rtl " << rtl << " scale " << density << " position "
              << pos.x << ',' << pos.y << " + " << tx.x << ',' << tx.y
              << " expected " << slot.x << ',' << slot.y << '\n';
          }
        }
      }
    }
    YGNodeFreeRecursive(root);
    YGConfigFree(config);
  }
  std::cout << "configs " << runs << " moves " << drops << " positions " << checks <<
    " errors " << errors << " height changes " << resizes << " worst physical px [staged, committed, cleared] " <<
    maxPixels[0] << " " << maxPixels[1] << " " << maxPixels[2] << '\n';
  return errors || resizes || !drops ? 1 : 0;
}
