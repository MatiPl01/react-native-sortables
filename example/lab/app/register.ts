import type { ComponentType } from 'react';
import { AppRegistry, Platform } from 'react-native';

const key = 'react-native-sortables-fabric';
export function register(App: ComponentType) {
  AppRegistry.registerComponent(key, () => App);
  if (Platform.OS === 'web') {
    AppRegistry.runApplication(key, {
      rootTag: document.getElementById('root')
    });
  }
}
