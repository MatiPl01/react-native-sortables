module.exports = api => {
  const web = api.caller(caller => caller?.platform === 'web');
  return {
    presets: ['module:@react-native/babel-preset'],
    plugins: [
      '@babel/plugin-transform-export-namespace-from',
      ['react-native-worklets/plugin', { omitNativeOnlyData: web }]
    ]
  };
};
