"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type SubmitEvent } from "react";
import { Button } from "@/components/button";
import { callApi, type Reply } from "@/lib/call-api";
import type { Order } from "@/lib/orders";
import type { Product } from "@/lib/products";
import { useHydrated } from "@/lib/use-hydrated";
import { usePolling } from "@/lib/use-polling";

const REFRESH_MS = 5_000;

function failureMessage(reply: Extract<Reply<Order>, { ok: false }>) {
  if (reply.status === 409) {
    return `Nothing was ordered. ${reply.detail}. Change the quantity and try again.`;
  }
  if (reply.status === 400) {
    return "Nothing was ordered. Check the quantities and try again.";
  }
  return "The server did not answer, so the order may or may not have been placed. Check your orders before trying again.";
}

export function OrderForm({ initialProducts }: { initialProducts: Product[] }) {
  const router = useRouter();
  const [products, setProducts] = useState(initialProducts);
  const [outOfDate, setOutOfDate] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [openingOrder, startOpeningOrder] = useTransition();
  const hydrated = useHydrated();

  async function refreshProducts() {
    const reply = await callApi<Product[]>("products");
    if (reply.ok) setProducts(reply.data);
    setOutOfDate(!reply.ok);
  }
  usePolling(refreshProducts, REFRESH_MS);

  async function placeOrder(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const quantities = new FormData(event.currentTarget);
    const items = products
      .map(({ id }) => ({ product: id, quantity: Number(quantities.get(String(id))) }))
      .filter((item) => item.quantity > 0);
    if (items.length === 0) {
      setMessage("Enter a quantity for at least one product.");
      return;
    }

    setMessage(null);
    setSending(true);
    const reply = await callApi<Order>("orders", {
      method: "POST",
      body: JSON.stringify({ items }),
    });
    if (reply.ok) {
      startOpeningOrder(() => router.push(`/orders/${reply.data.id}`));
    } else {
      setMessage(failureMessage(reply));
      await refreshProducts();
    }
    setSending(false);
  }

  if (products.length === 0) return <p className="mt-4">There are no products to order yet.</p>;

  return (
    <form onSubmit={placeOrder}>
      <table className="mt-4 w-full text-left">
        <thead>
          <tr className="border-b border-field">
            <th scope="col" className="hidden py-2 pr-3 font-semibold sm:table-cell">SKU</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Name</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Price</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Available</th>
            <th scope="col" className="py-2 text-right font-semibold">Quantity</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id} className="border-b border-line">
              <td className="hidden py-2 pr-3 sm:table-cell">{product.sku}</td>
              <td className="py-2 pr-3">
                {product.name}
                <span className="block sm:hidden">{product.sku}</span>
              </td>
              <td className="py-2 pr-3 text-right">{product.price}</td>
              <td className="py-2 pr-3 text-right">{product.available}</td>
              <td className="py-2 text-right">
                {/* The browser keeps the value, so one typed before the code loads is not lost. */}
                <input
                  type="number"
                  name={String(product.id)}
                  inputMode="numeric"
                  min={0}
                  aria-label={`Quantity of ${product.sku}`}
                  // Scrolling over a focused number field would change the quantity.
                  onWheel={(event) => event.currentTarget.blur()}
                  className="h-11 w-16 rounded border border-field px-2 text-right"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-6 flex flex-wrap items-start gap-4">
        <Button disabled={!hydrated || sending || openingOrder} className="w-40">
          {sending || openingOrder ? "Placing order" : "Place order"}
        </Button>
        {message && (
          <p role="alert" className="flex-1 basis-60 py-2.5 text-danger">
            {message}
          </p>
        )}
      </div>
      {outOfDate && (
        <p role="status" className="mt-4">
          The units available may be out of date. Trying to refresh them.
        </p>
      )}
    </form>
  );
}
