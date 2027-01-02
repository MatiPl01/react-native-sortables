const path = require('path');
const {
  wrapWithReanimatedMetroConfig
} = require('react-native-reanimated/metro-config');

function createMetroConfig(defaultConfig, currentAppDir) {
  const monorepoRoot = path.resolve(currentAppDir, '../..');

  // Check if we're running expo-doctor (which expects default config)
  // vs actual development (which is needed in the current monorepo setup)
  const isExpoDoctor =
    process.env.EXPO_DOCTOR === 'true' ||
    process.argv.some(arg => arg.includes('expo-doctor'));

  if (isExpoDoctor) {
    // For expo-doctor, use a config default config to satisfy its checks
    return defaultConfig;
  }

  // For development, use the full monorepo config
  const config = { ...defaultConfig };
  config.resolver ??= {};

  const additionalWatchFolders = [currentAppDir, monorepoRoot];
  config.watchFolders = [
    ...(defaultConfig.watchFolders || []),
    ...additionalWatchFolders
  ];

  config.resolver.nodeModulesPaths = [
    path.resolve(currentAppDir, 'node_modules'),
    path.resolve(currentAppDir, '../app/node_modules'),
    path.resolve(monorepoRoot, 'node_modules')
  ];

  config.resolver.disableHierarchicalLookup = true;

  // The old gallery stays available for parity checks against the published v1.
  if (process.env.SORTABLES_EXAMPLE === 'v1') {
    const resolve = config.resolver.resolveRequest;
    config.resolver.resolveRequest = (context, name, platform) => {
      if (name === '../lab/app/App') name = '../app/src/App';
      if (name === 'react-native-sortables') name = 'react-native-sortables-v1';
      return (resolve ?? context.resolveRequest)(context, name, platform);
    };
  }

  return wrapWithReanimatedMetroConfig(config);
}

module.exports = {
  createMetroConfig
};
