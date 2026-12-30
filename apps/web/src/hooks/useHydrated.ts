import { useSyncExternalStore } from 'react';

const never = () => () => undefined;

/** False in the server's HTML, true once React handles events. Lets a form refuse to submit before then. */
export function useHydrated() {
  return useSyncExternalStore(never, () => true, () => false);
}
