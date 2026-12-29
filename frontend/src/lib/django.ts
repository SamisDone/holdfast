import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

export const TOKEN_COOKIE = "holdfast_token";

export function djangoUrl(path: string) {
  return `${process.env.DJANGO_URL}/api/${path}`;
}

/** Calls Django as the logged-in partner. Without a token Django answers 401. */
export async function djangoFetch(path: string, init: RequestInit = {}) {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Token ${token}`);
  return fetch(djangoUrl(path), { ...init, headers });
}

/** For pages: anything but a normal answer becomes the login, not-found or error page. */
export async function djangoPageData(path: string) {
  const response = await djangoFetch(path);
  if (response.status === 401) redirect("/login");
  // The token is valid, but the account is staff or has no partner.
  if (response.status === 403) redirect("/login?reason=no-partner");
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`Django answered ${response.status} for ${path}`);
  return response;
}

/** The id comes from the URL, where "1/cancel/?" could otherwise reach another Django path. */
export function orderPath(id: string, action = "") {
  if (!/^\d+$/.test(id)) notFound();
  return `orders/${id}/${action}`;
}
