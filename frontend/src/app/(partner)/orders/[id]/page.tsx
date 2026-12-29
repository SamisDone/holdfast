import type { Metadata } from "next";
import { djangoFetch, djangoPageData, orderPath } from "@/lib/django";
import { addTimeLeft } from "@/lib/orders";
import { OrderDetail } from "./order-detail";

type Props = PageProps<"/orders/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Order ${(await params).id}` };
}

export default async function OrderPage({ params }: Props) {
  const { id } = await params;
  const response = await djangoPageData(orderPath(id));
  const order = addTimeLeft(await response.json(), response);
  const invoiceReady =
    order.status === "CONFIRMED" &&
    (await djangoFetch(orderPath(id, "invoice/"), { method: "HEAD" })).ok;

  return (
    <>
      <h1 className="text-2xl font-semibold">Order {order.id}</h1>
      <OrderDetail initialOrder={order} initialInvoiceReady={invoiceReady} />
    </>
  );
}
