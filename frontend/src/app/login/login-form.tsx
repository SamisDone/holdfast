"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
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
      <Button disabled={pending} className="w-full">
        Log in
      </Button>
      {message && (
        <p role="alert" className="text-danger">
          {message}
        </p>
      )}
    </form>
  );
}
