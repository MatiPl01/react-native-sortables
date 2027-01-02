# Contributing to React Native Sortables

Thank you for your interest in contributing to React Native Sortables! Contributions are welcome in the following forms:

- Reporting a bug
- Submitting a fix
- Proposing new features

## Issues and Bug Reports

### Creating Issues

Bugs and feature requests can be reported through GitHub issues by [opening a new issue](https://github.com/MatiPl01/react-native-sortables/issues).

### Writing Bug Reports

A helpful bug report should include:

- A quick summary and/or background
- Steps to reproduce
  - Be specific!
  - Give sample code if you can
- What you expected would happen
- What actually happens
- Notes (possibly including why you think this might be happening, or stuff you tried that didn't work)

## Pull Requests

### Development Process

This project uses GitHub to host code, track issues and feature requests, and accept pull requests.

Use `v1` for fixes to the stable library and its documentation. Use `main` for v2 development.
Open your pull request against the branch you started from.

On `main`, the shared library lives in [packages/react-native-sortables/src](./packages/react-native-sortables/src). The Fabric, Expo and web hosts open the [v2 gallery](./example/lab/README.md). Run `yarn example:lab web` for the standalone demo. For an example parity check, start a host with `SORTABLES_EXAMPLE=v1` to run the earlier gallery against the pinned 1.11.1 package.

1. Fork the repo and create your branch from the appropriate base
2. Clone your forked repo
3. Set up the development environment:

   ```bash
   yarn
   yarn pod  # iOS only
   ```

4. Start development:

   ```bash
   cd example/fabric  # or any other example
   yarn start
   ```

   Available example apps:

   - `fabric` - React Native Fabric example
   - `expo` - Expo example
   - `web` - Web example

   You can also run commands from root using `yarn example:<name> <command>`, e.g.:

   ```bash
   yarn example:fabric start
   yarn example:fabric android
   yarn example:expo ios
   ```

   Build and run:

   - iOS: `yarn ios` or build in Xcode
   - Android: `yarn android` or build in Android Studio

5. Make your changes
6. If you've changed APIs, update the documentation
7. Make sure your code passes prettier/eslint/typescript checks
8. Update or create a new example in the example app if applicable
9. Submit that pull request

## Discussions

For proposing new features or discussing ideas, please use [GitHub Discussions](https://github.com/MatiPl01/react-native-sortables/discussions). This is a great place to:

- Share your ideas for new features
- Discuss potential improvements
- Ask questions about the library's usage

Before creating a new discussion:

1. Check if a similar discussion already exists
2. Choose the appropriate discussion category
3. For feature proposals: describe the problem and use cases, you can also propose a solution
4. For questions: make sure your question is clear and specific

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](http://choosealicense.com/licenses/mit/).

## Releases

A merge to `v1` that touches `packages/react-native-sortables` runs the Release workflow.
After type checking and tests, semantic-release publishes eligible changes to npm as `latest`.
Use `fix:` for patches. Documentation-only changes under `packages/docs` deploy through Vercel without publishing a package.

To check the next version, choose **Actions → Release → Run workflow**, select `v1` and enable **Dry run**.
Releases from `main` and major releases from `v1` are disabled during v2 development.
