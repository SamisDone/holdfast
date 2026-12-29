"use client";

import { useActionState } from "react";
import { logIn } from "./actions";

const INPUT = "mt-1 block h-11 w-full rounded border border-field px-3";

export function LoginForm({ notice }: { notice?: string }) {
  const [failure, submit, pending] = useActionState(logIn, null);
  const message = failure?.message ?? notice;

  return (
    <form action={submit} className="mt-6 space-y-4">
      <label className="block">
        Username
        <input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          required
          defaultValue={failure?.username}
          className={INPUT}
        />
      </label>
      <label className="block">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={INPUT}
        />
      </label>
      <button
        disabled={pending}
        className="h-11 w-full rounded bg-accent font-medium text-page transition duration-100 hover:bg-accent-strong active:scale-96 disabled:opacity-60"
      >
        Log in
      </button>
      {message && (
        <p role="alert" className="text-danger">
          {message}
        </p>
      )}
    </form>
  );
}
