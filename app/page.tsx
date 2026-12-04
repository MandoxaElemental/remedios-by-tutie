import Link from "next/link";
import { ArrowRight, MapPin, Package, ShoppingBag, Wheat } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#FAF6EE] text-[#25313A]">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-[#E5E0D8] bg-[#FAF6EE]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link href="/" className="flex flex-col">
            <span className="text-2xl font-semibold tracking-tight text-[#095E8E]">
              Remedios
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.28em] text-[#317DA2]">
              By Tutie
            </span>
          </Link>

          <Link
            href="/admin/login"
            className="rounded-full border border-[#095E8E] px-5 py-2.5 text-sm font-semibold text-[#095E8E] transition hover:bg-[#095E8E] hover:text-white"
          >
            Admin Login
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 md:grid-cols-2 md:py-28">
          <div className="relative z-10">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.25em] text-[#E6582D]">
              Handmade with love
            </p>

            <h1 className="max-w-xl text-5xl font-semibold leading-[1.12] tracking-tight text-[#095E8E] md:text-7xl">
              A little something
              <span className="block italic text-[#317DA2]">
                worth gathering for.
              </span>
            </h1>

            <p className="mt-7 max-w-lg text-lg leading-8 text-[#59636A]">
              Thoughtfully made baked goods for celebrations, special occasions,
              and the everyday moments that deserve something sweet.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <a
                href="#upcoming-drops"
                className="inline-flex items-center gap-3 rounded-full bg-[#095E8E] px-7 py-4 text-sm font-semibold text-white transition hover:bg-[#074B72]"
              >
                Explore Upcoming Drops
                <ArrowRight size={17} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming Drops */}
      <section id="upcoming-drops" className="bg-white py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#E6582D]">
              Limited-time offerings
            </p>

            <h2 className="mt-4 text-4xl font-semibold tracking-tight text-[#095E8E] md:text-5xl">
              Upcoming Drops
            </h2>

            <p className="mt-5 leading-7 text-[#69737A]">
              Special menus and seasonal favorites, available for a limited
              time. Check back to see what we're baking next.
            </p>
          </div>

          <div className="mx-auto mt-14 max-w-2xl rounded-2xl border border-dashed border-[#D9D2C7] bg-[#FAF6EE] px-8 py-14 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E6F0F5] text-[#095E8E]">
              <ShoppingBag size={27} strokeWidth={1.5} />
            </div>

            <h3 className="mt-6 text-xl font-semibold text-[#095E8E]">
              Something delicious is in the works.
            </h3>

            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#69737A]">
              Our next collection is being prepared. Keep an eye out for
              upcoming menus and pre-order announcements.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-[#EAF1F3] py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#E6582D]">
              Simple and easy
            </p>
            <h2 className="mt-4 text-4xl font-semibold text-[#095E8E]">
              How It Works
            </h2>
          </div>

          <div className="mt-14 grid gap-10 md:grid-cols-3">
            {[
              {
                number: "01",
                title: "Explore the Drop",
                description:
                  "Browse the latest seasonal collection and discover what's available.",
                icon: ShoppingBag,
              },
              {
                number: "02",
                title: "Place Your Order",
                description:
                  "Choose your favorites, provide your contact details, and submit your order.",
                icon: Package,
              },
              {
                number: "03",
                title: "Receive Your Order",
                description:
                  "Pick up your order at the designated location or arrange delivery when available.",
                icon: MapPin,
              },
            ].map((step) => {
              const Icon = step.icon;

              return (
                <div key={step.number} className="text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#095E8E]">
                    <Icon size={25} strokeWidth={1.5} />
                  </div>

                  <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-[#E6582D]">
                    {step.number}
                  </p>

                  <h3 className="mt-2 text-xl font-semibold text-[#095E8E]">
                    {step.title}
                  </h3>

                  <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-[#69737A]">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="contact" className="bg-[#095E8E] text-white">
        <div className="mx-auto max-w-7xl px-6 py-14">
          <div className="flex flex-col justify-between gap-10 md:flex-row">
            <div>
              <h2 className="text-3xl font-semibold">Remedios</h2>
              <p className="mt-1 text-xs uppercase tracking-[0.28em] text-white/65">
                By Tutie
              </p>
              <p className="mt-5 max-w-sm text-sm leading-6 text-white/75">
                Thoughtfully made baked goods for the moments worth sharing.
              </p>
            </div>

            <div className="flex flex-col gap-3 text-sm">
              <span className="mb-1 font-semibold">Explore</span>
              <a
                href="#upcoming-drops"
                className="text-white/75 hover:text-white"
              >
                Upcoming Drops
              </a>
              <a href="#contact" className="text-white/75 hover:text-white">
                Contact
              </a>
            </div>

            <div className="flex flex-col gap-4">
              <span className="font-semibold">Stay Connected</span>
              <p className="max-w-xs text-sm leading-6 text-white/75">
                Follow along for new collections and announcements.
              </p>
              <a
                href="#contact"
                aria-label="Instagram"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 transition hover:bg-white/10"
              ></a>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
