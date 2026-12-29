import { djangoFetch, orderPath } from "@/lib/django";
import { orderReply } from "@/lib/orders";

export async function GET(_request: Request, { params }: RouteContext<"/api/orders/[id]">) {
  const { id } = await params;
  return orderReply(await djangoFetch(orderPath(id)));
}
