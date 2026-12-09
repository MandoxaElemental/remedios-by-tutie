"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useCart } from "../components/CartProvider";
import { Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type PickupDate = {
  id: string;
  pickup_date: string;
  pickup_start_time: string;
  pickup_end_time: string;
};

function generatePickupTimes(startTime: string, endTime: string) {
  const times: string[] = [];

  const toMinutes = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };

  const start = toMinutes(startTime);
  const end = toMinutes(endTime);

  for (let minutes = start; minutes < end; minutes += 10) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    times.push(
      `${String(hours).padStart(2, "0")}:${String(remainingMinutes).padStart(2, "0")}`,
    );
  }

  return times;
}

export default function CartPage() {
  const {
    items,
    itemCount,
    subtotal,
    updateQuantity,
    removeItem,
    pickup,
    setPickup,
  } = useCart();

  const [pickupDates, setPickupDates] = useState<PickupDate[]>([]);
  const [isLoadingPickupDates, setIsLoadingPickupDates] = useState(true);
  const [pickupError, setPickupError] = useState<string | null>(null);

  const supabase = createClient();

  const dropId = items[0]?.dropId;

  useEffect(() => {
    if (!dropId) {
      setIsLoadingPickupDates(false);
      return;
    }

    let cancelled = false;

    async function loadPickupDates() {
      setIsLoadingPickupDates(true);
      setPickupError(null);

      const supabase = createClient();

      // First, load the Drop's configured pickup dates.
      const { data, error } = await supabase
        .from("drop_pickup_dates")
        .select("id, pickup_date, pickup_start_time, pickup_end_time")
        .eq("drop_id", dropId)
        .order("pickup_date", { ascending: true });

      if (cancelled) return;

      if (!error && data && data.length > 0) {
        setPickupDates(data);
        setIsLoadingPickupDates(false);

        return;
      }

      // Fall back to the Drop's original pickup settings
      // if no separate pickup dates have been configured.
      const { data: drop, error: dropError } = await supabase
        .from("drops")
        .select("pickup_date, pickup_start_time, pickup_end_time")
        .eq("id", dropId)
        .single();

      if (cancelled) return;

      if (
        !dropError &&
        drop?.pickup_date &&
        drop?.pickup_start_time &&
        drop?.pickup_end_time
      ) {
        setPickupDates([
          {
            id: `legacy-${dropId}`,
            pickup_date: drop.pickup_date,
            pickup_start_time: drop.pickup_start_time,
            pickup_end_time: drop.pickup_end_time,
          },
        ]);
      } else {
        setPickupDates([]);
        setPickupError("Unable to load available pickup dates.");
      }

      setIsLoadingPickupDates(false);
    }

    loadPickupDates();

    return () => {
      cancelled = true;
    };
  }, [dropId]);

  const formatPrice = (price: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(price);

  const selectedPickupDate = pickupDates.find(
    (date) => date.pickup_date === pickup?.pickupDate,
  );

  const availablePickupTimes = selectedPickupDate
    ? generatePickupTimes(
        selectedPickupDate.pickup_start_time,
        selectedPickupDate.pickup_end_time,
      )
    : [];

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-6 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-[#095E8E]">Your Cart</h1>

        <p className="mt-2 text-[#25313A]">
          Review your selections before checkout.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E0D8] bg-white px-6 py-16 text-center">
          <h2 className="text-xl font-semibold text-[#25313A]">
            Your cart is empty
          </h2>

          <p className="mt-2 text-sm text-[#25313A]/65">
            Looks like you haven't added anything yet.
          </p>

          <Link
            href="/"
            className="mt-6 inline-flex rounded-full bg-[#095E8E] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#074D75]"
          >
            Browse the Menu
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
          {/* Cart Items */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#25313A]">
                Your Items
              </h2>

              <span className="text-sm text-[#25313A]/60">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </span>
            </div>

            {items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col gap-4 rounded-2xl border border-[#E5E0D8] bg-white p-4 sm:flex-row"
              >
                {/* Product Image */}
                <div className="relative aspect-square w-full shrink-0 overflow-hidden rounded-xl bg-[#FAF6EE] sm:h-32 sm:w-32">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-[#25313A]/45">
                      No image
                    </div>
                  )}
                </div>

                {/* Product Details */}
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-semibold text-[#25313A]">
                        {item.name}
                      </h3>

                      <p className="mt-1 text-sm text-[#25313A]/60">
                        {formatPrice(item.unitPrice)} each
                      </p>
                    </div>

                    <p className="shrink-0 font-semibold text-[#095E8E]">
                      {formatPrice(item.unitPrice * item.quantity)}
                    </p>
                  </div>

                  {/* Selected Options */}
                  {item.selections.length > 0 && (
                    <div className="mt-3 space-y-1">
                      {item.selections.map((selection) => (
                        <p
                          key={`${selection.optionGroupId}-${selection.optionId}`}
                          className="text-sm text-[#25313A]/65"
                        >
                          {selection.groupName}: {selection.optionName}
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Special Instructions */}
                  {item.specialInstructions && (
                    <div className="mt-3 rounded-lg bg-[#FAF6EE] p-3">
                      <p className="text-xs font-semibold text-[#25313A]">
                        Special Instructions
                      </p>

                      <p className="mt-1 whitespace-pre-line text-sm text-[#25313A]/70">
                        {item.specialInstructions}
                      </p>
                    </div>
                  )}

                  {/* Quantity and Remove */}
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.id, item.quantity - 1)
                        }
                        aria-label={`Decrease ${item.name} quantity`}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#E5E0D8] text-lg text-[#25313A] transition hover:bg-[#FAF6EE]"
                      >
                        −
                      </button>

                      <span className="min-w-5 text-center font-semibold tabular-nums text-[#25313A]">
                        {item.quantity}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.id, item.quantity + 1)
                        }
                        disabled={item.quantity >= (item.quantityLimit ?? 99)}
                        aria-label={`Increase ${item.name} quantity`}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#E5E0D8] text-lg text-[#25313A] transition hover:bg-[#FAF6EE] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove ${item.name} from cart`}
                      title="Remove item"
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#25313A]/55 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={18} strokeWidth={1.8} />
                    </button>
                  </div>
                </div>
              </article>
            ))}

            <Link
              href="/"
              className="inline-flex pt-2 text-sm font-semibold text-[#095E8E] transition hover:text-[#074D75]"
            >
              ← Continue Shopping
            </Link>
          </section>

          {/* Order Summary */}
          <aside className="h-fit rounded-2xl border border-[#E5E0D8] bg-white p-6 lg:sticky lg:top-6">
            <h2 className="text-lg font-semibold text-[#25313A]">
              Order Summary
            </h2>

            {/* Pickup Selection */}
            <div className="mt-6 border-b border-[#E5E0D8] pb-6">
              <h3 className="font-semibold text-[#25313A]">
                Choose Your Pickup
              </h3>

              <p className="mt-1 text-sm text-[#25313A]/60">
                Select an available date and pickup time for your order.
              </p>

              {isLoadingPickupDates ? (
                <p className="mt-4 text-sm text-[#25313A]/60">
                  Loading available pickup dates...
                </p>
              ) : pickupError ? (
                <p className="mt-4 text-sm text-red-600">{pickupError}</p>
              ) : pickupDates.length === 0 ? (
                <p className="mt-4 text-sm text-[#25313A]/60">
                  No pickup dates are currently available.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="pickup-date"
                      className="mb-2 block text-sm font-medium text-[#25313A]"
                    >
                      Pickup Date
                    </label>

                    <select
                      id="pickup-date"
                      value={pickup?.pickupDate ?? ""}
                      onChange={(event) => {
                        const selectedDate = pickupDates.find(
                          (date) => date.pickup_date === event.target.value,
                        );

                        if (selectedDate) {
                          setPickup({
                            pickupDate: selectedDate.pickup_date,
                            pickupTime: "",
                            pickupStartTime: selectedDate.pickup_start_time,
                            pickupEndTime: selectedDate.pickup_end_time,
                          });
                        } else {
                          setPickup(null);
                        }
                      }}
                      className="w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm text-[#25313A] outline-none focus:border-[#095E8E]"
                    >
                      <option value="">Choose a date</option>

                      {pickupDates.map((date) => (
                        <option key={date.id} value={date.pickup_date}>
                          {new Date(
                            `${date.pickup_date}T00:00:00`,
                          ).toLocaleDateString("en-US", {
                            weekday: "long",
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="pickup-time"
                      className="mb-2 block text-sm font-medium text-[#25313A]"
                    >
                      Pickup Time
                    </label>

                    <select
                      id="pickup-time"
                      value={pickup?.pickupTime ?? ""}
                      disabled={!selectedPickupDate}
                      onChange={(event) => {
                        if (!selectedPickupDate) return;

                        setPickup({
                          pickupDate: selectedPickupDate.pickup_date,
                          pickupTime: event.target.value,
                          pickupStartTime: selectedPickupDate.pickup_start_time,
                          pickupEndTime: selectedPickupDate.pickup_end_time,
                        });
                      }}
                      className="w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm text-[#25313A] outline-none focus:border-[#095E8E] disabled:cursor-not-allowed disabled:bg-[#FAF6EE] disabled:opacity-60"
                    >
                      <option value="">Choose a time</option>

                      {availablePickupTimes.map((time) => (
                        <option key={time} value={time}>
                          {new Date(`2000-01-01T${time}:00`).toLocaleTimeString(
                            "en-US",
                            {
                              hour: "numeric",
                              minute: "2-digit",
                            },
                          )}
                        </option>
                      ))}
                    </select>
                  </div>

                  {pickup?.pickupDate && pickup.pickupTime && (
                    <p className="rounded-lg bg-[#FAF6EE] p-3 text-sm text-[#095E8E]">
                      Your selected pickup is scheduled for{" "}
                      <strong>
                        {new Date(
                          `${pickup.pickupDate}T00:00:00`,
                        ).toLocaleDateString("en-US", {
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                        {" at "}
                        {new Date(
                          `2000-01-01T${pickup.pickupTime}:00`,
                        ).toLocaleTimeString("en-US", {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </strong>
                      .
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 space-y-4">
              <div className="flex justify-between text-sm text-[#25313A]/70">
                <span>Items ({itemCount})</span>
                <span>{formatPrice(subtotal)}</span>
              </div>

              <div className="flex justify-between text-sm text-[#25313A]/70">
                <span>Tax</span>
                <span>Calculated at checkout</span>
              </div>

              <div className="border-t border-[#E5E0D8] pt-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#25313A]">Subtotal</span>

                  <span className="text-xl font-bold text-[#095E8E]">
                    {formatPrice(subtotal)}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled
              className="mt-6 w-full cursor-not-allowed rounded-full bg-[#095E8E] px-5 py-4 text-sm font-semibold text-white opacity-60"
            >
              Checkout Coming Soon
            </button>

            <p className="mt-3 text-center text-xs leading-5 text-[#25313A]/55">
              Pickup and delivery details will be collected during checkout.
            </p>
          </aside>
        </div>
      )}
    </main>
  );
}
