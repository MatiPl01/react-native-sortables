import { useWindowDimensions } from 'react-native';

import { IS_WEB, MAX_CONTENT_WIDTH } from '@/constants';

export default function useContentWidth() {
  const { width } = useWindowDimensions();
  return IS_WEB ? Math.min(width, MAX_CONTENT_WIDTH) : width;
}
