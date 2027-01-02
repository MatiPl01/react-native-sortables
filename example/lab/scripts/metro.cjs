const path = require('node:path');
const { getDefaultConfig } = require('@react-native/metro-config');

const projectRoot = path.resolve(__dirname, '..');
const root = path.resolve(projectRoot, '../..');
const libraryRoot = path.join(root, 'packages/react-native-sortables');

// Bundle the gallery and the instrumented lab without modifying the app hosts.
function configFor(platform) {
  const config = getDefaultConfig(projectRoot);
  const { resolver } = config;
  config.watchFolders = [root];
  config.maxWorkers = Math.max(1, Number(process.env.METRO_WORKERS ?? 1));
  resolver.useWatchman = false;
  resolver.blockList =
    /\/(?:\.out|\.build|\.git|Pods|android\/app\/build|ios\/build|\.gradle)\//;
  resolver.nodeModulesPaths = [
    path.join(projectRoot, 'node_modules'),
    path.join(root, 'example/app/node_modules'),
    path.join(root, 'node_modules')
  ];
  resolver.sourceExts = [...new Set([...resolver.sourceExts, 'cjs', 'mjs'])];
  if (platform === 'web') {
    resolver.platforms = ['web'];
    resolver.resolverMainFields = ['browser', 'module', 'main'];
    resolver.unstable_conditionNames = ['browser'];
    config.serializer.getModulesRunBeforeMainModule = () => [];
    config.serializer.getPolyfills = () => [];
    resolver.resolveRequest = (context, name, platform) =>
      context.resolveRequest(
        { ...context, preferNativePlatform: false },
        name === 'react-native' ? 'react-native-web' : name,
        platform
      );
  }
  return config;
}
module.exports = { configFor, projectRoot, libraryRoot };
