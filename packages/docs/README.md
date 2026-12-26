# Sortables documentation

| Version | Where to edit                  | Where to read                                                 |
| ------- | ------------------------------ | ------------------------------------------------------------- |
| 1.x     | `packages/docs/docs` on `v1`   | [Production](https://react-native-sortables-docs.vercel.app/) |
| 2.x     | `packages/docs/docs` on `main` | `/next/` on the local site                                    |

Vercel tracks `v1` for production. The version switcher on `main` pairs the v2 draft with a snapshot of the 1.x docs. The archived examples use the published 1.x package so changes to the workspace library cannot break them.

## Local development

Run these commands from the repository root with Node 22.

```sh
yarn install --immutable
yarn docs install --immutable
yarn docs start
```

Run `yarn docs build` to check links and generate the static site.

## Before publishing v2

Refresh `versioned_docs/version-1.x` from the `v1` branch, including any updates to its examples and assets. Update the pinned 1.x dependency and verify both versions. Keep the 1.x pages available when changing the default version and production branch.
