import { logOut } from "../login/actions";

export default function PartnerLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto max-w-4xl px-4">
      <header className="flex items-center justify-between py-3">
        <span className="font-semibold">Holdfast</span>
        <form action={logOut}>
          <button className="-mr-3 h-11 rounded px-3 text-accent transition duration-100 hover:underline active:scale-96">
            Log out
          </button>
        </form>
      </header>
      <main className="py-6">{children}</main>
    </div>
  );
}
