const path = require('path');

const commonAppDir = path.resolve(__dirname, '..');

// Resolve packages from the host or shared app, including hoisted dependencies.
function getRootPath(moduleName, currentAppDir) {
  try {
    return path.dirname(
      require.resolve(`${moduleName}/package.json`, {
        paths: [currentAppDir, commonAppDir]
      })
    );
  } catch {
    return path.resolve(currentAppDir, `../../node_modules/${moduleName}`);
  }
}

function getDependencies(currentAppDir = '.') {
  const commonAppPkg = require(path.resolve(commonAppDir, 'package.json'));
  const currentAppPkg = require(path.resolve(currentAppDir, 'package.json'));

  const names = [
    ...Object.keys(commonAppPkg.dependencies ?? {}),
    ...Object.keys(commonAppPkg.devDependencies ?? {}),
    ...Object.keys(currentAppPkg.dependencies ?? {}),
    ...Object.keys(currentAppPkg.devDependencies ?? {})
  ];

  const result = {};
  for (const name of new Set(names)) {
    // CLI 21 resolves React Native separately from autolinked modules.
    if (name === 'react-native') continue;
    result[name] = { root: getRootPath(name, currentAppDir) };
  }

  return result;
}

module.exports = {
  getDependencies
};
