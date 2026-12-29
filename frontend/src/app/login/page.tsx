import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { reason } = await searchParams;
  const notice =
    reason === "no-partner"
      ? "This account is not linked to a partner, so it cannot order here."
      : undefined;

  return (
    <main className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-2xl font-semibold">Log in to Holdfast</h1>
      <LoginForm notice={notice} />
    </main>
  );
}
