import { PendingLink } from "@/components/pending-link";
import { logOut } from "../login/actions";
import { Nav } from "./nav";

export default function PartnerLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto max-w-4xl px-4">
      <header className="flex items-center gap-4 py-3">
        <span className="hidden font-semibold sm:inline">Holdfast</span>
        <Nav />
        <form action={logOut} className="ml-auto">
          <button className="-mr-3 h-11 rounded px-3 text-accent transition duration-100 hover:underline active:scale-96">
            Log out
          </button>
        </form>
      </header>
      <main className="py-6">{children}</main>
      <footer className="pb-6">
        <PendingLink href="/how-it-works">How it works</PendingLink>
      </footer>
    </div>
  );
}
