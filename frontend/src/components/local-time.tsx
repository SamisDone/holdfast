"use client";

import { useHydrated } from "@/lib/use-hydrated";

const FORMAT: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" };

function format(iso: string, timeZone?: string) {
  return new Intl.DateTimeFormat("en-GB", { ...FORMAT, timeZone }).format(new Date(iso));
}

/** The server does not know the partner's time zone, so it sends UTC and the browser converts it. */
export function LocalTime({ iso }: { iso: string }) {
  const hydrated = useHydrated();
  return <time dateTime={iso}>{hydrated ? format(iso) : `${format(iso, "UTC")} UTC`}</time>;
}
