import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

import Link from "next/link";
import { ArrowRight, MapPin, Package, ShoppingBag } from "lucide-react";

type DropPickupDate = {
  pickup_date: string;
  pickup_start_time: string;
  pickup_end_time: string;
};

type UpcomingDrop = {
  id: string;
  name: string;
  description: string | null;
  slug: string;
  banner_image_path: string | null;
  pickup_date: string | null;
  pickup_start_time: string | null;
  pickup_end_time: string | null;
  order_closes_at: string | null;
  pickup_dates: DropPickupDate[] | null;
  upcomingDates: DropPickupDate[];
};

function formatTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);

  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatPickupDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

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
  description,
  banner_image_path,
  pickup_date,
  pickup_start_time,
  pickup_end_time,
  order_closes_at,
  pickup_dates:drop_pickup_dates (
    pickup_date,
    pickup_start_time,
    pickup_end_time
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
      const schedules = [
        ...(drop.pickup_dates ?? []),
        ...(drop.pickup_date
          ? [
              {
                pickup_date: drop.pickup_date,
                pickup_start_time: drop.pickup_start_time ?? "",
                pickup_end_time: drop.pickup_end_time ?? "",
              },
            ]
          : []),
      ];

      const uniqueSchedules = Array.from(
        new Map(
          schedules.map((schedule) => [
            `${schedule.pickup_date}-${schedule.pickup_start_time}-${schedule.pickup_end_time}`,
            schedule,
          ]),
        ).values(),
      )
        .filter((schedule) => schedule.pickup_date >= today)
        .sort((a, b) => a.pickup_date.localeCompare(b.pickup_date));

      return {
        ...drop,
        upcomingDates: uniqueSchedules,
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

      <div className="mx-auto mt-12 flex w-full max-w-4xl flex-col gap-8 px-4">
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
              className="group relative block overflow-hidden rounded-3xl bg-[#095E8E] shadow-md transition duration-300 hover:-translate-y-1 hover:shadow-xl"
            >
              {/* Banner image */}
              <div className="relative h-100 sm:h-115">
                {bannerImageUrl ? (
                  <img
                    src={bannerImageUrl}
                    alt={drop.name}
                    className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 bg-[#095E8E]" />
                )}

                {/* Image overlay */}
                <div className="absolute inset-0 bg-linear-to-b from-black/40 via-black/10 to-black/60" />

                {/* Order deadline */}
                {drop.order_closes_at && (
                  <div className="absolute left-5 top-5 z-10 rounded-full bg-[#E6582D] px-4 py-2 text-xs font-bold tracking-wide text-white shadow-md sm:left-7 sm:top-7 sm:text-sm">
                    {" "}
                    Order By{" "}
                    {new Intl.DateTimeFormat("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: "America/Los_Angeles",
                    }).format(new Date(drop.order_closes_at))}
                  </div>
                )}

                {/* Drop title */}
                <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10">
                  <div className="mb-6">
                    <h2 className="text-5xl font-bold text-white sm:text-4xl">
                      {drop.name}
                    </h2>

                    {drop.description && (
                      <div className="mt-4 inline-block max-w-2xl rounded-xl border border-white/20 bg-black/45 px-4 py-3 shadow-lg backdrop-blur-sm">
                        <p className="line-clamp-2 text-sm leading-relaxed text-white sm:text-base">
                          {drop.description}
                        </p>
                      </div>
                    )}

                    <div className="mt-5">
                      <span className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#095E8E] transition hover:bg-[#FAF6EE]">
                        Explore Drop
                        <ArrowRight size={16} />
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pickup information panel */}
              <div className="relative z-20 border-t border-[#E5E0D8] bg-white px-6 py-5 sm:px-10 sm:py-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#317DA2]">
                      Pickup Schedule
                    </p>

                    <div className="mt-3 flex flex-col gap-3">
                      {drop.upcomingDates.map((schedule) => (
                        <div
                          key={`${schedule.pickup_date}-${schedule.pickup_start_time}-${schedule.pickup_end_time}`}
                          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#25313A] sm:text-base"
                        >
                          <span className="font-semibold">
                            {formatPickupDate(schedule.pickup_date)}
                          </span>

                          <span className="text-[#317DA2]">•</span>

                          <span>
                            {formatTime(schedule.pickup_start_time)}
                            {" – "}
                            {formatTime(schedule.pickup_end_time)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="hidden shrink-0 items-center gap-2 pt-1 text-sm font-semibold text-[#095E8E] sm:flex">
                    View Details
                    <ArrowRight size={17} />
                  </div>
                </div>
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
    <main className="bg-[#FAF6EE] text-[#25313A]">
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
    </main>
  );
}
