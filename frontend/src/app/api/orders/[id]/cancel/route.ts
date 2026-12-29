import { djangoFetch, orderPath } from "@/lib/django";
import { orderReply } from "@/lib/orders";

export async function POST(_request: Request, { params }: RouteContext<"/api/orders/[id]/cancel">) {
  const { id } = await params;
  return orderReply(await djangoFetch(orderPath(id, "cancel/"), { method: "POST" }));
}
