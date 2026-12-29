import { useEffect, useState } from "react";

const TICK_MS = 250;

/** Counts down from `order.secondsLeft`, starting again whenever a new order object arrives. */
export function useCountdown(order: { secondsLeft: number }) {
  const [secondsLeft, setSecondsLeft] = useState(order.secondsLeft);

  useEffect(() => {
    // performance.now() only measures elapsed time, so changing the computer's clock has no effect.
    const receivedAt = performance.now();
    function tick() {
      const elapsed = (performance.now() - receivedAt) / 1000;
      setSecondsLeft(Math.max(0, order.secondsLeft - elapsed));
    }
    tick();
    const timer = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(timer);
  }, [order]);

  return secondsLeft;
}
