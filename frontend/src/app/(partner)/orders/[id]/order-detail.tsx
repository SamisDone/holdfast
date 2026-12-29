"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/button";
import { PendingLink } from "@/components/pending-link";
import { callApi } from "@/lib/call-api";
import { formatCountdown, statusLabel } from "@/lib/hold";
import type { Order } from "@/lib/orders";
import { useCountdown } from "@/lib/use-countdown";
import { useHydrated } from "@/lib/use-hydrated";
import { usePolling } from "@/lib/use-polling";
import { Invoice } from "./invoice";

const REFRESH_MS = 5_000;

type Decision = "confirm" | "cancel";

const REFUSED: Record<Decision, string> = {
  confirm: "This order was not confirmed.",
  cancel: "This order was not cancelled.",
};

type Props = { initialOrder: Order; initialInvoiceReady: boolean };

export function OrderDetail({ initialOrder, initialInvoiceReady }: Props) {
  const [order, setOrder] = useState(initialOrder);
  const [running, setRunning] = useState<Decision | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const secondsLeft = useCountdown(order);
  const statusLine = useRef<HTMLParagraphElement>(null);
  const decisions = useRef(0);

  const held = order.status === "HELD";
  const ranOut = held && secondsLeft === 0;
  const status = statusLabel({ status: order.status, secondsLeft });
  const canDecide = useHydrated() && running === null && !ranOut;

  async function reload() {
    const decisionsBefore = decisions.current;
    const reply = await callApi<Order>(`orders/${order.id}`);
    // A reply from before a confirm or cancel would bring the old status back.
    if (reply.ok && decisions.current === decisionsBefore) setOrder(reply.data);
  }

  // Polling starts again after every decision, so a refused one also reloads the order.
  usePolling(reload, held && !running ? REFRESH_MS : null);

  const reloadAtZero = useEffectEvent(reload);
  useEffect(() => {
    if (ranOut) reloadAtZero();
  }, [ranOut]);

  async function decide(decision: Decision) {
    setRunning(decision);
    setMessage(null);
    const reply = await callApi<Order>(`orders/${order.id}/${decision}`, { method: "POST" });
    decisions.current += 1;
    if (reply.ok) {
      setOrder(reply.data);
      // The buttons are about to disappear, which would lose the keyboard position.
      statusLine.current?.focus();
    } else if (reply.status === 409) {
      setMessage(`${REFUSED[decision]} ${reply.detail}`);
    } else {
      setMessage(
        "The server did not answer. Wait for the status above to update before trying again.",
      );
    }
    setRunning(null);
  }

  return (
    <>
      <p ref={statusLine} tabIndex={-1} className="mt-2">
        Status: <strong className="font-semibold">{status}</strong>
      </p>

      <table className="mt-6 w-full text-left">
        <thead>
          <tr className="border-b border-field">
            <th scope="col" className="py-2 pr-3 font-semibold">SKU</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Quantity</th>
            <th scope="col" className="py-2 text-right font-semibold">Unit price</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.product} className="border-b border-line">
              <td className="py-3 pr-3">{item.sku}</td>
              <td className="py-3 pr-3 text-right">{item.quantity}</td>
              <td className="py-3 text-right">{item.unit_price}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6">
        {held && !ranOut && (
          <p className="mb-4">
            Confirm within{" "}
            <strong role="timer" className="font-semibold">
              {formatCountdown(secondsLeft)}
            </strong>
            , or the units go back on sale.
          </p>
        )}
        {status === "Expired" && (
          <p role="status" className="mb-4">
            The hold has run out, so this order can no longer be confirmed.
          </p>
        )}
        {held && (
          <div className="flex gap-4">
            <Button
              disabled={!canDecide}
              onClick={() => decide("confirm")}
              className="w-32"
            >
              {running === "confirm" ? "Confirming" : "Confirm"}
            </Button>
            <Button
              look="secondary"
              disabled={!canDecide}
              onClick={() => decide("cancel")}
              className="w-32"
            >
              {running === "cancel" ? "Cancelling" : "Cancel"}
            </Button>
          </div>
        )}
        {order.status === "CONFIRMED" && (
          <Invoice orderId={order.id} initiallyReady={initialInvoiceReady} />
        )}
        {(status === "Expired" || status === "Cancelled") && (
          <PendingLink href="/products">Place a new order</PendingLink>
        )}
        {message && (
          <p role="alert" className="mt-4 text-danger">
            {message}
          </p>
        )}
      </div>
    </>
  );
}
