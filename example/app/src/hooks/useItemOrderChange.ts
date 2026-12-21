import { useIsFocused } from '@react-navigation/native';
import { useEffect, useState } from 'react';

export default function useItemOrderChange<I>(
  initialData: Array<I>,
  selectedIndex: number
): Array<I> {
  const [data, setData] = useState(initialData);
  const isFocused = useIsFocused();
  const selectedItem = initialData[selectedIndex];

  useEffect(() => {
    if (!isFocused || selectedItem === undefined || initialData.length < 2) {
      return;
    }

    const interval = setInterval(() => {
      const offset = 1 + Math.floor(Math.random() * (initialData.length - 1));
      setData(previous => {
        const from = previous.indexOf(selectedItem);
        const to = (from + offset) % previous.length;
        const next = [...previous];
        next.splice(from, 1);
        next.splice(to, 0, selectedItem);
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [initialData.length, isFocused, selectedItem]);

  return data;
}
