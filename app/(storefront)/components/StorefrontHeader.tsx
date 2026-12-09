import Link from "next/link";
import CartPreview from "./CartPreview";

export default function StorefrontHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#E5E0D8] bg-[#FAF6EE]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center">
          <img
            src="/Remedios_Logo.png"
            alt="Remedios by Tutie"
            className="h-10 w-auto"
          />
        </Link>

        <nav className="flex items-center gap-6">
          <Link
            href="/admin/login"
            className="rounded-full border border-[#095E8E] px-5 py-2.5 text-sm font-semibold text-[#095E8E] transition hover:bg-[#095E8E] hover:text-white"
          >
            Login
          </Link>

          <CartPreview />
        </nav>
      </div>
    </header>
  );
}
