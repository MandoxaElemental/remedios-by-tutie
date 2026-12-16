import Image from "next/image";
import Link from "next/link";

export default function StorefrontFooter() {
  return (
    <footer id="contact" className="bg-[#095E8E] text-white">
      <div className="mx-auto max-w-7xl px-6 py-14">
        <div className="flex flex-col justify-between gap-10 md:flex-row">
          {/* Logo */}
          <div className="flex flex-col items-start gap-4">
            <Link href="/" aria-label="Remedios by Tutie homepage">
              <div className="mx-auto mb-4 flex h-28 w-28 items-center justify-center rounded-full bg-white">
                <Image
                  src="/Remedios.png"
                  alt="Remedios by Tutie"
                  width={200}
                  height={200}
                  className="h-22 w-22 rounded-xl object-contain"
                />
              </div>
            </Link>
          </div>

          {/* Explore */}
          <div className="flex flex-col gap-3 text-sm">
            <span className="mb-1 font-semibold">Explore</span>

            <Link
              href="/"
              className="text-white/75 transition hover:text-white"
            >
              Home
            </Link>

            <Link
              href="/#upcoming-drops"
              className="text-white/75 transition hover:text-white"
            >
              Upcoming Drops
            </Link>

            <Link
              href="/cart"
              className="text-white/75 transition hover:text-white"
            >
              Your Cart
            </Link>
          </div>

          {/* Stay Connected */}
          <div className="flex flex-col gap-4">
            <span className="font-semibold">Stay Connected</span>

            <p className="max-w-xs text-sm leading-6 text-white/75">
              Follow along for new collections, seasonal menus, and
              announcements.
            </p>

            {/* Add the bakery's Instagram URL here when available */}
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 border-t border-white/20 pt-6">
          <p className="text-center text-xs text-white/60">
            © 2026 Remedios by Tutie. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
