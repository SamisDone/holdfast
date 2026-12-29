"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { djangoLogin, TOKEN_COOKIE } from "@/lib/django";

const TWELVE_HOURS = 12 * 60 * 60;

export type LoginFailure = { username: string; message: string };

export async function logIn(_previous: LoginFailure | null, form: FormData): Promise<LoginFailure> {
  const username = String(form.get("username"));
  const password = String(form.get("password"));

  const response = await djangoLogin(username, password).catch(() => null);
  if (response?.status === 400) return { username, message: "Wrong username or password." };
  if (response?.status === 429) {
    return { username, message: "Too many failed logins. Try again in 15 minutes." };
  }
  if (!response?.ok) return { username, message: "The server did not answer. Try again soon." };

  const { token }: { token: string } = await response.json();
  (await cookies()).set(TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: TWELVE_HOURS,
  });
  redirect("/products");
}

export async function logOut() {
  (await cookies()).delete(TOKEN_COOKIE);
  redirect("/login");
}
