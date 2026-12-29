"use client";

import { useSyncExternalStore } from "react";

const FORMAT: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" };

function format(iso: string, timeZone?: string) {
  return new Intl.DateTimeFormat("en-GB", { ...FORMAT, timeZone }).format(new Date(iso));
}

const neverChanges = () => () => {};

/** The server does not know the partner's time zone, so it sends UTC and the browser converts it. */
export function LocalTime({ iso }: { iso: string }) {
  const text = useSyncExternalStore(
    neverChanges,
    () => format(iso),
    () => `${format(iso, "UTC")} UTC`,
  );
  return <time dateTime={iso}>{text}</time>;
}
