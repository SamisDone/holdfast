"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/button";
import { send } from "@/lib/call-api";
import { usePolling } from "@/lib/use-polling";

const CHECK_MS = 2_000;
const MAX_CHECKS = 30;

export function Invoice({ orderId, initiallyReady }: { orderId: number; initiallyReady: boolean }) {
  const [state, setState] = useState<"preparing" | "ready" | "late">(
    initiallyReady ? "ready" : "preparing",
  );
  const checks = useRef(0);
  const path = `orders/${orderId}/invoice`;

  async function check() {
    checks.current += 1;
    const response = await send(path, { method: "HEAD" });
    if (response?.ok) setState("ready");
    else if (checks.current >= MAX_CHECKS) setState("late");
  }
  usePolling(check, state === "preparing" ? CHECK_MS : null);

  function checkAgain() {
    checks.current = 0;
    setState("preparing");
  }

  if (state === "ready") {
    return (
      <a
        href={`/api/${path}`}
        className="inline-flex h-11 items-center rounded bg-accent px-4 font-medium text-page transition duration-100 hover:bg-accent-strong active:scale-96"
      >
        Download invoice
      </a>
    );
  }
  if (state === "late") {
    return (
      <div role="status">
        <p className="mb-4">
          The invoice is taking longer than usual. The order is confirmed, so you can also come
          back for it later.
        </p>
        <Button onClick={checkAgain}>Check again</Button>
      </div>
    );
  }
  return <p role="status">Preparing invoice</p>;
}
