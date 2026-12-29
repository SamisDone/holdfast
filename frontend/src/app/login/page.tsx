import { PendingLink } from "@/components/pending-link";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { reason } = await searchParams;
  const notice =
    reason === "no-partner"
      ? "This account is not linked to a partner, so it cannot order here."
      : undefined;
  const { DEMO_USERNAME, DEMO_PASSWORD } = process.env;

  return (
    <main className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-2xl font-semibold">Log in to Holdfast</h1>
      {DEMO_USERNAME && DEMO_PASSWORD && (
        <p className="mt-2">
          To try it, log in as <strong className="font-semibold">{DEMO_USERNAME}</strong> with the
          password <strong className="font-semibold">{DEMO_PASSWORD}</strong>.
        </p>
      )}
      <LoginForm notice={notice} />
      <PendingLink href="/how-it-works" className="mt-4">How it works</PendingLink>
    </main>
  );
}
