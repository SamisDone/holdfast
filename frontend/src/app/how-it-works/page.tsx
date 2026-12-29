import type { Metadata } from "next";
import { PendingLink } from "@/components/pending-link";

export const metadata: Metadata = { title: "How it works" };

const CODE = "https://github.com/SamisDone/holdfast";
const H2 = "mt-8 text-xl font-semibold";
const TEXT = "mt-2 max-w-prose";
const LINK = "text-accent underline hover:text-accent-strong";

export default function HowItWorksPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-2xl font-semibold">How Holdfast works</h1>
      <p className={TEXT}>
        Several companies order from the same stock here. When they all want the last units at the
        same moment, Holdfast never sells more than there are. The code is{" "}
        <a href={CODE} className={LINK}>on GitHub</a>.
      </p>

      <h2 className={H2}>Placing an order: Django and PostgreSQL</h2>
      <p className={TEXT}>
        Django locks the ordered products in PostgreSQL, then counts the units that nobody else is
        holding. If there are enough, it holds them for 15 minutes. If any product is short, it
        refuses the whole order. Another order for the same product has to wait for the lock, so
        its count includes the hold that was just made.
      </p>
      <p className={TEXT}>
        A command in the project shows the difference. It places 20 orders at once for a product
        with 5 units:
      </p>
      <table className="mt-4 w-full max-w-prose text-left">
        <thead>
          <tr className="border-b border-field">
            <td className="py-2 pr-3" />
            <th scope="col" className="py-2 pr-3 text-right font-semibold">With the lock</th>
            <th scope="col" className="py-2 text-right font-semibold">Without it</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Orders accepted", 5, 20],
            ["Orders refused", 15, 0],
            ["Units oversold", 0, 15],
          ].map(([label, locked, unlocked]) => (
            <tr key={label} className="border-b border-line">
              <th scope="row" className="py-2 pr-3 font-normal">{label}</th>
              <td className="py-2 pr-3 text-right tabular-nums">{locked}</td>
              <td className="py-2 text-right tabular-nums">{unlocked}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={TEXT}>
        The locking is in{" "}
        <a href={`${CODE}/blob/main/orders/services.py`} className={LINK}>orders/services.py</a>.
      </p>

      <h2 className={H2}>Confirming it: Celery</h2>
      <p className={TEXT}>
        Confirming takes the units out of stock. The invoice is left to a Celery worker, which
        makes the PDF in the background, so nobody waits for it.
      </p>
      <p className={TEXT}>
        Celery also runs two tasks on a schedule. Every minute, one marks the holds that have run
        out as expired. Every 5 minutes, the other looks for confirmed orders without an invoice
        and queues them again. All three are in{" "}
        <a href={`${CODE}/blob/main/orders/tasks.py`} className={LINK}>orders/tasks.py</a>.
      </p>

      <h2 className={H2}>In between: Redis</h2>
      <p className={TEXT}>
        Redis carries the tasks from Django to Celery. If it is down when an order is confirmed,
        the order still goes through, and the invoice follows once Redis is back.
      </p>
      <p className={TEXT}>
        It also counts failed logins. The site runs several Django processes, and they need to
        share one count. After 10 failures, an address has to wait 15 minutes.
      </p>

      <PendingLink href="/products" className="mt-6">Go to products</PendingLink>
    </main>
  );
}
