import { PendingLink } from "@/components/pending-link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="mt-2">This page does not exist.</p>
      <PendingLink href="/products">Go to products</PendingLink>
    </main>
  );
}
