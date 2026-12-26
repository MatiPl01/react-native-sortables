# Sortables documentation

The `v1` branch serves the [stable docs](https://react-native-sortables-docs.vercel.app/). Edit `packages/docs/docs` and the interactive examples on that branch. Vercel tracks `v1` for production. Merges to `main` do not deploy the site.

## Local development

Run these commands from the repository root with Node 22.

```sh
yarn install --immutable
yarn docs install --immutable
yarn docs start
```

Run `yarn docs build` to check links and generate the production site.
