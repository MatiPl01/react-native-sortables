import { type PropsWithChildren, useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { MeasurementsContextType } from '../../types';

type Props = PropsWithChildren<{
  horizontal: boolean;
  itemKey: string;
  onMeasure: MeasurementsContextType['handleItemMeasurement'];
  requests: Set<() => void>;
}>;

export default function CollapsibleContent({
  children,
  horizontal,
  itemKey,
  onMeasure,
  requests
}: Props) {
  const [measuring, setMeasuring] = useState(false);

  useLayoutEffect(() => {
    const request = () => setMeasuring(true);
    requests.add(request);
    return () => {
      requests.delete(request);
    };
  }, [requests]);

  // Fabric exposes the natural size during commit. Restore shrinking before paint.
  const measure = (view: null | View) => {
    if (!view) return;
    const { offsetHeight: height, offsetWidth: width } = view;
    if (height && width) onMeasure(itemKey, { height, width });
    setMeasuring(false);
  };

  return (
    <View
      ref={measuring ? measure : undefined}
      style={[horizontal && styles.row, !measuring && styles.shrink]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  shrink: { flexShrink: 1 }
});
