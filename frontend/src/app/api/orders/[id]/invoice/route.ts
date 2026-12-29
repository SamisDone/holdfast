import { djangoFetch, djangoPageData, orderPath } from "@/lib/django";

type Context = RouteContext<"/api/orders/[id]/invoice">;

/** Tells the order page whether the PDF is ready, without sending it. */
export async function HEAD(_request: Request, { params }: Context) {
  const { id } = await params;
  const response = await djangoFetch(orderPath(id, "invoice/"), { method: "HEAD" });
  return new Response(null, { status: response.status });
}

/** Opened as a link, so a lost session leads to the login page. */
export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const response = await djangoPageData(orderPath(id, "invoice/"));
  return new Response(response.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="order-${id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
