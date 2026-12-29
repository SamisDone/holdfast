import { secondsUntil, type OrderStatus } from "./hold";

export type Order = {
  id: number;
  status: OrderStatus;
  created_at: string;
  hold_expires_at: string;
  secondsLeft: number;
  items: { product: number; sku: string; quantity: number; unit_price: string }[];
};

export function addTimeLeft(order: Omit<Order, "secondsLeft">, response: Response): Order {
  return {
    ...order,
    secondsLeft: secondsUntil(order.hold_expires_at, response.headers.get("date")),
  };
}

/** Passes Django's answer to the browser, with the time left added to an order. */
export async function orderReply(response: Response) {
  const body = await response.json();
  return Response.json(response.ok ? addTimeLeft(body, response) : body, {
    status: response.status,
  });
}
