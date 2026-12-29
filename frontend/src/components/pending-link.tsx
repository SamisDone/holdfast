"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

/** A link that shows "Loading" at the top of the screen when the next page takes a moment. */
export function PendingLink({ children, className = "", ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      prefetch={false}
      className={`inline-flex h-11 min-w-11 items-center text-accent hover:underline ${className}`}
      {...props}
    >
      {children}
      <LoadingBar />
    </Link>
  );
}

function LoadingBar() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span
      role="status"
      className="fixed inset-x-0 top-0 bg-accent py-1 text-center text-page transition-opacity delay-200 starting:opacity-0"
    >
      Loading
    </span>
  );
}
