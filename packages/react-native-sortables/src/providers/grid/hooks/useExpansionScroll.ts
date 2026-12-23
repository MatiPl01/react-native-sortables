import { EMPTY_OBJECT } from '../../../constants';
import type useAndroidExpansionScroll from './useExpansionScroll.android';

type AndroidHook = typeof useAndroidExpansionScroll;

const useExpansionScroll: (
  ...args: Parameters<AndroidHook>
) => Partial<ReturnType<AndroidHook>> = () => EMPTY_OBJECT;

export default useExpansionScroll;
