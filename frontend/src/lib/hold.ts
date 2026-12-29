export type OrderStatus = "HELD" | "CONFIRMED" | "EXPIRED" | "CANCELLED";

const LABELS: Record<OrderStatus, string> = {
  HELD: "Held",
  CONFIRMED: "Confirmed",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
};

/** Compares two server times, so a wrong clock on the partner's computer does not matter. */
export function secondsUntil(expiresAt: string, dateHeader: string | null) {
  if (!dateHeader) throw new Error("The response has no Date header.");
  // The Date header has no fractions, so drop them here too. Otherwise 15 minutes shows as 15:01.
  const expiresAtSecond = Math.floor(Date.parse(expiresAt) / 1000);
  return Math.max(0, expiresAtSecond - Date.parse(dateHeader) / 1000);
}

export function formatCountdown(secondsLeft: number) {
  const seconds = Math.ceil(secondsLeft);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// The API keeps saying HELD for up to a minute after the hold ran out, until its sweep runs.
export function statusLabel(order: { status: OrderStatus; secondsLeft: number }) {
  if (order.status === "HELD" && order.secondsLeft === 0) return LABELS.EXPIRED;
  return LABELS[order.status];
}
