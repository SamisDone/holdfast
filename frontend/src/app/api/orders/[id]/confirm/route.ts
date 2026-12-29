import { djangoFetch, orderPath } from "@/lib/django";
import { orderReply } from "@/lib/orders";

export async function POST(_request: Request, { params }: RouteContext<"/api/orders/[id]/confirm">) {
  const { id } = await params;
  return orderReply(await djangoFetch(orderPath(id, "confirm/"), { method: "POST" }));
}
