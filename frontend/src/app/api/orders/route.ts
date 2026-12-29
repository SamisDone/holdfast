import { djangoFetch } from "@/lib/django";
import { orderReply } from "@/lib/orders";

export async function POST(request: Request) {
  return orderReply(
    await djangoFetch("orders/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await request.text(),
    }),
  );
}
