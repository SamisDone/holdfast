import { useSyncExternalStore } from "react";

const neverChanges = () => () => {};

/** False on the server and until the page's code has loaded, so buttons can wait for it. */
export function useHydrated() {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
}
