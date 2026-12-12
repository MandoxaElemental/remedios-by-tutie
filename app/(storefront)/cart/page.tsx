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

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(time: string) {
  return new Date(`2000-01-01T${time}:00`).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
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

  const dropId = items[0]?.dropId;

  useEffect(() => {
    if (!dropId) {
      setIsLoadingPickupDates(false);
      setPickupDates([]);
      return;
    }

    let cancelled = false;

    async function loadPickupDates() {
      setIsLoadingPickupDates(true);
      setPickupError(null);

      const supabase = createClient();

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
    <main className="min-h-screen bg-[#FAF6EE] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="text-sm font-semibold text-[#095E8E] hover:text-[#074D75]"
          >
            ← Continue Shopping
          </Link>

          <h1 className="mt-5 text-3xl font-bold tracking-wide text-[#095E8E]">
            Your Order
          </h1>

          <p className="mt-2 text-sm text-[#25313A]/65">
            Review your selections before checkout.
          </p>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-[#E5E0D8] bg-white px-6 py-16 text-center shadow-sm">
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
          <section className="overflow-hidden rounded-sm border border-[#E5E0D8] bg-white shadow-md">
            {/* Receipt Header */}
            <div className="px-5 py-8 text-center sm:px-8">
              <p className="text-xs font-semibold tracking-[0.3em] text-[#317DA2]">
                REMEDIOS
              </p>

              <h2 className="mt-1 text-2xl font-bold tracking-[0.12em] text-[#095E8E]">
                BY TUTIE
              </h2>

              <p className="mt-3 text-xs tracking-wide text-[#25313A]/55">
                YOUR ORDER RECEIPT
              </p>

              <div className="mt-5 flex justify-center gap-2 text-xs text-[#25313A]/60">
                <span>
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
                <span>•</span>
                <span>Order review</span>
              </div>
            </div>

            <div className="border-t border-dashed border-[#D8D1C6]" />

            {/* Items */}
            <div className="px-5 py-6 sm:px-8">
              <h3 className="mb-5 text-xs font-bold tracking-[0.2em] text-[#095E8E]">
                ORDER DETAILS
              </h3>

              <div className="space-y-5">
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="flex items-start gap-3 sm:gap-4"
                  >
                    {/* Product Image */}
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md bg-[#FAF6EE] sm:h-24 sm:w-24">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.imageAlt}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-[#25313A]/45">
                          No image
                        </div>
                      )}
                    </div>

                    {/* Product Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="font-semibold text-[#25313A]">
                            {item.name}
                          </h4>

                          <p className="mt-1 text-xs text-[#25313A]/55">
                            {formatPrice(item.unitPrice)} each
                          </p>
                        </div>

                        <p className="shrink-0 text-sm font-bold text-[#095E8E]">
                          {formatPrice(item.unitPrice * item.quantity)}
                        </p>
                      </div>

                      {item.selections.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {item.selections.map((selection) => (
                            <p
                              key={`${selection.optionGroupId}-${selection.optionId}`}
                              className="text-xs text-[#25313A]/65"
                            >
                              {selection.groupName}: {selection.optionName}
                            </p>
                          ))}
                        </div>
                      )}

                      {item.specialInstructions && (
                        <p className="mt-2 text-xs italic text-[#25313A]/65">
                          Note: {item.specialInstructions}
                        </p>
                      )}

                      {/* Quantity and Remove */}
                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.id, item.quantity - 1)
                            }
                            aria-label={`Decrease ${item.name} quantity`}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-[#E5E0D8] text-sm text-[#25313A] hover:bg-[#FAF6EE]"
                          >
                            −
                          </button>

                          <span className="min-w-5 text-center text-sm font-semibold tabular-nums text-[#25313A]">
                            {item.quantity}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.id, item.quantity + 1)
                            }
                            disabled={
                              item.quantity >= (item.quantityLimit ?? 99)
                            }
                            aria-label={`Increase ${item.name} quantity`}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-[#E5E0D8] text-sm text-[#25313A] hover:bg-[#FAF6EE] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.name} from cart`}
                          title="Remove item"
                          className="flex cursor-pointer items-center gap-1 text-xs text-[#25313A]/50 transition hover:text-red-600"
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <div className="border-t border-dashed border-[#D8D1C6]" />

            {/* Pickup Selection */}
            <div className="px-5 py-6 sm:px-8">
              <h3 className="text-xs font-bold tracking-[0.2em] text-[#095E8E]">
                PICKUP DETAILS
              </h3>

              <p className="mt-2 text-sm text-[#25313A]/60">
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
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="pickup-date"
                      className="mb-2 block text-xs font-semibold text-[#25313A]"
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
                      className="w-full rounded-md border border-[#E5E0D8] bg-white px-3 py-3 text-sm text-[#25313A] outline-none focus:border-[#095E8E]"
                    >
                      <option value="">Choose a date</option>

                      {pickupDates.map((date) => (
                        <option key={date.id} value={date.pickup_date}>
                          {formatDate(date.pickup_date)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="pickup-time"
                      className="mb-2 block text-xs font-semibold text-[#25313A]"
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
                      className="w-full rounded-md border border-[#E5E0D8] bg-white px-3 py-3 text-sm text-[#25313A] outline-none focus:border-[#095E8E] disabled:cursor-not-allowed disabled:bg-[#FAF6EE] disabled:opacity-60"
                    >
                      <option value="">Choose a time</option>

                      {availablePickupTimes.map((time) => (
                        <option key={time} value={time}>
                          {formatTime(time)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {pickup?.pickupDate && pickup.pickupTime && (
                <div className="mt-4 rounded-md bg-[#FAF6EE] p-3 text-sm text-[#095E8E]">
                  <span className="font-semibold">Selected pickup:</span>
                  <p className="mt-1">
                    {formatDate(pickup.pickupDate)} at{" "}
                    {formatTime(pickup.pickupTime)}
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-dashed border-[#D8D1C6]" />

            {/* Totals */}
            <div className="px-5 py-6 sm:px-8">
              <div className="space-y-3">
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
                    <span className="font-bold text-[#25313A]">
                      Estimated Total
                    </span>

                    <span className="text-2xl font-bold text-[#095E8E]">
                      {formatPrice(subtotal)}
                    </span>
                  </div>
                </div>
              </div>

              <Link
                href="/checkout"
                className="mt-6 flex w-full items-center justify-center rounded-full bg-[#095E8E] px-5 py-4 text-sm font-semibold tracking-wide text-white transition hover:bg-[#074D75]"
              >
                PROCEED TO CHECKOUT
              </Link>
            </div>

            {/* Receipt Footer */}
            <div className="border-t border-dashed border-[#D8D1C6] bg-[#FAF6EE]/60 px-5 py-4 text-center sm:px-8">
              <p className="text-xs tracking-[0.15em] text-[#095E8E]">
                MADE WITH LOVE BY REMEDIOS BY TUTIE
              </p>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
