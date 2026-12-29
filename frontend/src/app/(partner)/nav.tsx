"use client";

import { usePathname } from "next/navigation";
import { PendingLink } from "@/components/pending-link";

const PAGES = [
  { href: "/products", label: "Products" },
  { href: "/orders", label: "Orders" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="flex gap-4">
      {PAGES.map(({ href, label }) => (
        <PendingLink
          key={href}
          href={href}
          aria-current={path.startsWith(href) ? "page" : undefined}
          className={path.startsWith(href) ? "underline" : ""}
        >
          {label}
        </PendingLink>
      ))}
    </nav>
  );
}
