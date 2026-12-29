import { PendingLink } from "@/components/pending-link";

export default function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="mt-2">This page does not exist.</p>
      <PendingLink href="/orders">See your orders</PendingLink>
    </>
  );
}
