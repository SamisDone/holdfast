import { djangoFetch } from "@/lib/django";

export async function GET() {
  const response = await djangoFetch("products/");
  return Response.json(await response.json(), { status: response.status });
}
