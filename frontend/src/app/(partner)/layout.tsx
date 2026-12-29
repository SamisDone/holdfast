export default function PartnerLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto max-w-4xl px-4">
      <header className="py-3">
        <span className="font-semibold">Holdfast</span>
      </header>
      <main className="py-6">{children}</main>
    </div>
  );
}
