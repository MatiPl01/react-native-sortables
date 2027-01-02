require('ts-node').register({
  skipProject: true,
  transpileOnly: true,
  compilerOptions: {
    module: 'CommonJS',
    moduleResolution: 'node',
    target: 'ES2022'
  }
});
const { stage, pose } = require('../../src/motion/utils.ts');
const { nativeProps } = require('../../src/motion/host.ts');
const {
  destination,
  displacement
} = require('../../src/grid/engine/geometry.ts');

const n = 11;
const rounds = 24;
for (const rtl of [false, true])
  for (const parent of [0, 1])
    for (const errata of [0, 1]) {
      for (const density of [1, 2, 2.625, 3, 3.5]) {
        for (const [columns, w, h, gap] of [
          [3, 106, 92, 8],
          [4, 73.25, 85.125, 7.5],
          [1, 280, 54.25, 0]
        ]) {
          const layout = { columns, itemWidth: w, itemHeight: h, gap, rtl };
          const masks = Array(n).fill(false);
          const keys = Array.from({ length: n }, (_, i) => i);
          const lines = [
            [
              n,
              columns,
              w,
              h,
              gap,
              Number(rtl),
              parent,
              density,
              errata,
              rounds
            ].join(' ')
          ];
          for (let r = 0; r < rounds; r++) {
            const a = r < 2 ? r * 10 : (r * 3 + 2) % n;
            const b = r < 2 ? 10 - a : (r * 7 + 1) % n;
            const inputs = [];
            for (const [i, key] of keys.entries()) {
              const dest = destination(i, a, b);
              const { x, y } = displacement(i, dest, layout);
              const held = dest === i ? pose() : stage(x, y, masks[key]);
              const { end, insetBlock, transform } = nativeProps(held, rtl);
              if (dest !== i) masks[key] = !masks[key];
              inputs[key] = [
                dest,
                Number(masks[key]),
                end,
                insetBlock,
                transform[0].translateX,
                transform[1].translateY
              ].join(' ');
            }
            keys.splice(b, 0, ...keys.splice(a, 1));
            lines.push(...inputs);
          }
          process.stdout.write(lines.join('\n') + '\n');
        }
      }
    }
