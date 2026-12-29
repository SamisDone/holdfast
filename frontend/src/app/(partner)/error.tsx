"use client";

import { Button } from "@/components/button";

export default function LoadError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert">
      <h1 className="text-2xl font-semibold">This page could not be loaded</h1>
      <p className="mt-2 mb-6">The server did not answer as expected. Nothing was changed.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </div>
  );
}
