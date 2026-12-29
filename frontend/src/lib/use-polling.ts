import { useEffect, useEffectEvent } from "react";

/**
 * Runs `poll` now and then again `intervalMs` after each run ends, while the page is visible.
 * An interval of null stops it.
 */
export function usePolling(poll: () => Promise<void>, intervalMs: number | null) {
  const runPoll = useEffectEvent(poll);

  useEffect(() => {
    if (intervalMs === null) return;
    let timer: number | undefined;
    let running = false;
    let stopped = false;

    async function run() {
      if (running) return;
      running = true;
      await runPoll();
      running = false;
      if (!stopped && !document.hidden) timer = window.setTimeout(run, intervalMs!);
    }

    function onVisibilityChange() {
      window.clearTimeout(timer);
      if (!document.hidden) run();
    }

    if (!document.hidden) run();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [intervalMs]);
}
