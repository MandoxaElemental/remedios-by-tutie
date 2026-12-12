import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

import Link from "next/link";
import { ArrowRight, MapPin, Package, ShoppingBag } from "lucide-react";

type DropPickupDate = {
  pickup_date: string;
};

type UpcomingDrop = {
  id: string;
  name: string;
  slug: string;
  banner_image_path: string | null;
  pickup_date: string | null;
  pickup_dates: DropPickupDate[] | null;
  upcomingDates: string[];
};

async function UpcomingDrops() {
  await connection();

  const supabase = await createClient();

  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Los_Angeles",
  });

  const { data: drops, error } = await supabase
    .from("drops")
    .select(
      `
      id,
      name,
      slug,
      banner_image_path,
      pickup_date,
      pickup_dates:drop_pickup_dates (
        pickup_date
      )
    `,
    )
    .eq("status", "published")
    .eq("visibility", "public");

  if (error) {
    console.error("UPCOMING DROPS ERROR:", error);

    return (
      <p className="mt-14 text-center text-sm text-[#69737A]">
        We couldn't load upcoming collections. Please check back soon.
      </p>
    );
  }

  const upcomingDrops: UpcomingDrop[] = (drops ?? [])
    .map((drop) => {
      const dates = [
        ...new Set([
          ...(drop.pickup_dates ?? []).map((date) => date.pickup_date),
          ...(drop.pickup_date ? [drop.pickup_date] : []),
        ]),
      ]
        .filter((date) => date >= today)
        .sort();

      return {
        ...drop,
        upcomingDates: dates,
      };
    })
    .filter((drop) => drop.upcomingDates.length > 0);

  if (upcomingDrops.length === 0) {
    return (
      <div className="mx-auto mt-14 max-w-2xl rounded-2xl border border-dashed border-[#D9D2C7] bg-[#FAF6EE] px-8 py-14 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E6F0F5] text-[#095E8E]">
          <ShoppingBag size={27} strokeWidth={1.5} />
        </div>

        <h3 className="mt-6 text-xl font-semibold text-[#095E8E]">
          Something delicious is in the works.
        </h3>

        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#69737A]">
          Our next collection is being prepared. Keep an eye out for upcoming
          menus and pre-order announcements.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-6">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#E6582D]">
          Fresh from the kitchen
        </p>

        <h2 className="mt-4 text-4xl font-semibold tracking-tight text-[#095E8E] md:text-5xl">
          This Season's Drop
        </h2>

        <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-[#69737A]">
          Discover our latest collection of thoughtfully made treats, prepared
          for the season and ready to be enjoyed.
        </p>
      </div>

      <div className="mx-auto mt-12 grid w-full max-w-6xl gap-8 sm:px-2 md:grid-cols-2">
        {upcomingDrops.map((drop) => {
          const bannerImageUrl = drop.banner_image_path
            ? supabase.storage
                .from("drop-images")
                .getPublicUrl(drop.banner_image_path).data.publicUrl
            : null;

          return (
            <Link
              key={drop.id}
              href={`/drops/${drop.slug}`}
              className="group relative flex min-h-64 items-center overflow-hidden rounded-2xl bg-[#095E8E] shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
            >
              {bannerImageUrl && (
                <img
                  src={bannerImageUrl}
                  alt={drop.name}
                  className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              )}

              <div className="absolute inset-0 bg-linear-to-r from-black/65 via-black/35 to-transparent" />

              <div className="relative z-10 w-full max-w-lg px-7 py-10 text-left">
                <h3 className="mt-3 text-3xl font-bold text-white">
                  {drop.name}
                </h3>

                <div className="mt-4 flex flex-wrap gap-2">
                  {drop.upcomingDates.map((date) => (
                    <span
                      key={date}
                      className="inline-flex items-center rounded-full border border-white/40 bg-black/25 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm"
                    >
                      {new Intl.DateTimeFormat("en-US", {
                        month: "short",
                        day: "numeric",
                        timeZone: "UTC",
                      }).format(new Date(`${date}T12:00:00Z`))}
                    </span>
                  ))}
                </div>

                <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white transition group-hover:gap-3">
                  Explore Drop
                  <ArrowRight size={17} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen bg-[#FAF6EE] text-[#25313A]">
      {/* Hero */}
      <section className="bg-[#FAF6EE] px-5 py-12 md:px-8 md:py-16">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-2xl shadow-lg md:rounded-3xl">
          {/* Hero Image */}
          <img
            src="/images/hero-image.png"
            alt="An assortment of freshly baked pastries and breads from Remedios by Tutie"
            className="absolute inset-0 h-full w-full object-cover"
          />

          {/* Dark Overlay */}
          <div className="absolute inset-0 bg-linear-to-r from-black/65 via-black/35 to-black/10" />

          {/* Hero Content */}
          <div className="relative z-10 flex min-h-105 items-center px-7 py-14 sm:px-12 md:min-h-120 md:px-16">
            <div className="max-w-xl text-left">
              <p className="mb-5 text-xs font-semibold uppercase tracking-[0.25em] text-white/90">
                Flavor at its Prime
              </p>

              <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white md:text-5xl lg:text-6xl">
                Thoughtfully made,
                <span className="block">beautifully baked.</span>
              </h1>

              <p className="mt-6 max-w-lg text-base leading-7 text-white/90 md:text-lg">
                Thoughtfully made baked goods for celebrations, special
                occasions, and the everyday moments that deserve something
                sweet.
              </p>

              <div className="mt-8">
                <a
                  href="#upcoming-drops"
                  className="inline-flex items-center gap-3 rounded-full bg-white px-7 py-4 text-sm font-semibold text-[#095E8E] transition hover:bg-[#FAF6EE]"
                >
                  Explore Upcoming Drops
                  <ArrowRight size={17} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming Drops */}
      <section id="upcoming-drops" className="bg-white py-24">
        <Suspense
          fallback={
            <p className="mt-14 text-center">Loading upcoming drops...</p>
          }
        >
          <UpcomingDrops />
        </Suspense>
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
