import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

export const TOKEN_COOKIE = "holdfast_token";

// Set by the proxy in front. Django needs them to know that the browser used HTTPS, and to limit
// failed logins by the browser's address instead of this server's.
const PROXY_HEADERS = ["x-forwarded-proto", "x-forwarded-for"];

async function callDjango(path: string, init: RequestInit) {
  const incoming = await headers();
  const outgoing = new Headers(init.headers);
  for (const name of PROXY_HEADERS) {
    const value = incoming.get(name);
    if (value) outgoing.set(name, value);
  }
  return fetch(`${process.env.DJANGO_URL}/api/${path}`, { ...init, headers: outgoing });
}

/** Sends a username and password. An old token must not go along, or Django checks that first. */
export function djangoLogin(username: string, password: string) {
  return callDjango("login/", {
    method: "POST",
    body: new URLSearchParams({ username, password }),
  });
}

/** Calls Django as the logged-in partner. Without a token Django answers 401. */
export async function djangoFetch(path: string, init: RequestInit = {}) {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  const authorization = token ? { Authorization: `Token ${token}` } : undefined;
  return callDjango(path, { ...init, headers: { ...init.headers, ...authorization } });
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
