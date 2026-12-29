import type { Metadata } from "next";
import { LocalTime } from "@/components/local-time";
import { PendingLink } from "@/components/pending-link";
import { djangoPageData } from "@/lib/django";
import { statusLabel } from "@/lib/hold";
import { addTimeLeft, type Order } from "@/lib/orders";

export const metadata: Metadata = { title: "Orders" };

type OrderPage = { next: string | null; previous: string | null; results: Order[] };

export default async function OrdersPage({ searchParams }: PageProps<"/orders">) {
  const page = Number((await searchParams).page ?? 1);
  const response = await djangoPageData(`orders/?page=${page}`);
  const { next, previous, results }: OrderPage = await response.json();
  const orders = results.map((order) => addTimeLeft(order, response));

  return (
    <>
      <h1 className="text-2xl font-semibold">Orders</h1>
      {orders.length === 0 ? (
        <>
          <p className="mt-4">Your company has no orders yet.</p>
          <PendingLink href="/products">Order products</PendingLink>
        </>
      ) : (
        <table className="mt-4 w-full text-left">
          <thead>
            <tr className="border-b border-field">
              <th scope="col" className="py-2 pr-3 font-semibold">Order</th>
              <th scope="col" className="hidden py-2 pr-3 font-semibold sm:table-cell">Placed</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Items</th>
              <th scope="col" className="py-2 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="border-b border-line">
                <td className="pr-3">
                  <PendingLink href={`/orders/${order.id}`}>{order.id}</PendingLink>
                </td>
                <td className="hidden py-2 pr-3 sm:table-cell">
                  <LocalTime iso={order.created_at} />
                </td>
                <td className="py-2 pr-3">
                  {order.items.map((item) => `${item.quantity} × ${item.sku}`).join(", ")}
                  <span className="block sm:hidden">
                    <LocalTime iso={order.created_at} />
                  </span>
                </td>
                <td className="py-2">{statusLabel(order)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {(previous || next) && (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-6">
          {previous && <PendingLink href={`/orders?page=${page - 1}`}>Newer</PendingLink>}
          <span>Page {page}</span>
          {next && <PendingLink href={`/orders?page=${page + 1}`}>Older</PendingLink>}
        </nav>
      )}
    </>
  );
}
