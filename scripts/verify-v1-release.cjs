exports.verifyRelease = (_, { nextRelease }) => {
  if (!nextRelease.version.startsWith('1.')) {
    throw new Error('The v1 branch can only publish 1.x releases.');
  }
};
