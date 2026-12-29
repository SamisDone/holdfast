import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const TOKEN_COOKIE = "holdfast_token";

export function djangoUrl(path: string) {
  return `${process.env.DJANGO_URL}/api/${path}`;
}

export async function djangoGet<T>(path: string): Promise<T> {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) redirect("/login");

  const response = await fetch(djangoUrl(path), {
    headers: { Authorization: `Token ${token}` },
  });
  if (response.status === 401) redirect("/login");
  // The token is valid, but the account is staff or has no partner.
  if (response.status === 403) redirect("/login?reason=no-partner");
  if (!response.ok) throw new Error(`Django answered ${response.status} for ${path}`);
  return response.json();
}
