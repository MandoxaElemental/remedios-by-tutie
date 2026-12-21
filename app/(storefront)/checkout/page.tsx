"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useCart } from "../components/CartProvider";
import SquareCardForm from "./SquareCardForm";
import { ArrowLeft, Loader2, MapPin, ShoppingBag, Truck } from "lucide-react";

type DropDetails = {
  id: string;
  name: string;
  allows_pickup: boolean;
  allows_delivery: boolean;
  delivery_fee: number;
  delivery_instructions: string | null;
  pickup_location: string | null;
  pickup_location_id: string | null;
  saved_location:
    | {
        name: string;
        address: string;
        instructions: string | null;
      }[]
    | null;
};

type PickupDate = {
  id: string;
  pickup_date: string;
  pickup_start_time: string;
  pickup_end_time: string;
};

type CustomerForm = {
  fullName: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  deliveryInstructions: string;
};

const emptyCustomer: CustomerForm = {
  fullName: "",
  email: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  deliveryInstructions: "",
};

function formatPrice(price: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(price);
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

export default function CheckoutPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const { items, itemCount, subtotal, pickup, setPickup } = useCart();

  const dropId = items[0]?.dropId;

  const [customer, setCustomer] = useState<CustomerForm>(emptyCustomer);
  const [drop, setDrop] = useState<DropDetails | null>(null);
  const [pickupDates, setPickupDates] = useState<PickupDate[]>([]);
  const [fulfillmentType, setFulfillmentType] = useState<
    "pickup" | "delivery" | ""
  >("");

  const [pickupDate, setPickupDate] = useState(pickup?.pickupDate ?? "");
  const [pickupTime, setPickupTime] = useState(pickup?.pickupTime ?? "");

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [orderTotal, setOrderTotal] = useState<number | null>(null);
  // Load signed-in customer information.
  useEffect(() => {
    let cancelled = false;

    async function loadCustomer() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (cancelled || !user) return;

      const metadata = user.user_metadata ?? {};

      const { data: customerRecord } = await supabase
        .from("customers")
        .select("full_name, phone")
        .eq("auth_user_id", user.id)
        .maybeSingle();

      if (cancelled) return;

      setCustomer((current) => ({
        ...current,
        fullName:
          customerRecord?.full_name ?? metadata.full_name ?? current.fullName,
        email: user.email ?? current.email,
        phone: customerRecord?.phone ?? metadata.phone ?? current.phone,
      }));

      // Use the most recent delivery address, if available.
      const { data: previousOrder } = await supabase
        .from("orders")
        .select(
          "delivery_address_line1, delivery_address_line2, delivery_city, delivery_state, delivery_postal_code, delivery_instructions",
        )
        .eq(
          "customer_id",
          (
            await supabase
              .from("customers")
              .select("id")
              .eq("auth_user_id", user.id)
              .maybeSingle()
          ).data?.id ?? "",
        )
        .eq("fulfillment_type", "delivery")
        .not("delivery_address_line1", "is", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (cancelled || !previousOrder) return;

      setCustomer((current) => ({
        ...current,
        addressLine1: previousOrder.delivery_address_line1 ?? "",
        addressLine2: previousOrder.delivery_address_line2 ?? "",
        city: previousOrder.delivery_city ?? "",
        state: previousOrder.delivery_state ?? "",
        postalCode: previousOrder.delivery_postal_code ?? "",
        deliveryInstructions: previousOrder.delivery_instructions ?? "",
      }));
    }

    loadCustomer().finally(() => {
      if (!cancelled) setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [supabase]);

  // Load the Drop and its pickup schedule.
  useEffect(() => {
    let cancelled = false;

    async function loadDrop() {
      if (!dropId) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      const { data: dropData, error: dropError } = await supabase
        .from("drops")
        .select(
          `
  id,
  name,
  allows_pickup,
  allows_delivery,
  delivery_fee,
  delivery_instructions,
  pickup_location,
  pickup_location_id,
  saved_location:pickup_locations!pickup_location_id (
    name,
    address,
    instructions
  )
`,
        )
        .eq("id", dropId)
        .single();

      if (cancelled) return;

      if (dropError || !dropData) {
        setError("We couldn't load the details for this Drop.");
        setIsLoading(false);
        return;
      }

      setDrop(dropData);

      const availableTypes = [
        ...(dropData.allows_pickup ? ["pickup" as const] : []),
        ...(dropData.allows_delivery ? ["delivery" as const] : []),
      ];

      setFulfillmentType((current) =>
        current && availableTypes.includes(current)
          ? current
          : (availableTypes[0] ?? ""),
      );

      if (dropData.allows_pickup) {
        const { data: dates, error: datesError } = await supabase
          .from("drop_pickup_dates")
          .select("id, pickup_date, pickup_start_time, pickup_end_time")
          .eq("drop_id", dropId)
          .order("pickup_date", { ascending: true });

        if (cancelled) return;

        if (!datesError && dates && dates.length > 0) {
          setPickupDates(dates);
        } else {
          // Support older Drops using the original pickup fields.
          const { data: legacyDrop } = await supabase
            .from("drops")
            .select("pickup_date, pickup_start_time, pickup_end_time")
            .eq("id", dropId)
            .single();

          if (cancelled) return;

          if (
            legacyDrop?.pickup_date &&
            legacyDrop.pickup_start_time &&
            legacyDrop.pickup_end_time
          ) {
            setPickupDates([
              {
                id: `legacy-${dropId}`,
                pickup_date: legacyDrop.pickup_date,
                pickup_start_time: legacyDrop.pickup_start_time,
                pickup_end_time: legacyDrop.pickup_end_time,
              },
            ]);
          }
        }
      }

      setIsLoading(false);
    }

    loadDrop();

    return () => {
      cancelled = true;
    };
  }, [dropId, supabase]);

  const selectedPickupDate = pickupDates.find(
    (date) => date.pickup_date === pickupDate,
  );

  const availablePickupTimes = selectedPickupDate
    ? generatePickupTimes(
        selectedPickupDate.pickup_start_time,
        selectedPickupDate.pickup_end_time,
      )
    : [];

  const deliveryFee =
    fulfillmentType === "delivery" ? Number(drop?.delivery_fee ?? 0) : 0;

  // Display-only estimate. The server will calculate the actual total.
  const estimatedTotal = subtotal + deliveryFee;

  function updateCustomer(field: keyof CustomerForm, value: string) {
    setCustomer((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handlePickupDateChange(value: string) {
    const selected = pickupDates.find((date) => date.pickup_date === value);

    setPickupDate(value);
    setPickupTime("");

    if (selected) {
      setPickup({
        pickupDate: selected.pickup_date,
        pickupTime: "",
        pickupStartTime: selected.pickup_start_time,
        pickupEndTime: selected.pickup_end_time,
      });
    } else {
      setPickup(null);
    }
  }

  function handlePickupTimeChange(value: string) {
    if (!selectedPickupDate) return;

    setPickupTime(value);

    setPickup({
      pickupDate: selectedPickupDate.pickup_date,
      pickupTime: value,
      pickupStartTime: selectedPickupDate.pickup_start_time,
      pickupEndTime: selectedPickupDate.pickup_end_time,
    });
  }

  function validateForm() {
    if (!customer.fullName.trim()) {
      return "Please enter your full name.";
    }

    if (!customer.email.trim()) {
      return "Please enter your email address.";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
      return "Please enter a valid email address.";
    }

    if (!customer.phone.trim()) {
      return "Please enter your phone number.";
    }

    if (!fulfillmentType) {
      return "Please select a fulfillment method.";
    }

    if (fulfillmentType === "pickup") {
      if (!pickupDate || !pickupTime) {
        return "Please select a pickup date and time.";
      }
    }

    if (fulfillmentType === "delivery") {
      if (
        !customer.addressLine1.trim() ||
        !customer.city.trim() ||
        !customer.state.trim() ||
        !customer.postalCode.trim()
      ) {
        return "Please complete your delivery address.";
      }
    }

    return null;
  }

  async function handleCheckout() {
    setError(null);

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    if (!dropId || !drop) {
      setError("Unable to identify your selected collection.");
      return;
    }

    // Ensure every cart item belongs to the same Drop.
    if (items.some((item) => item.dropId !== dropId)) {
      setError("Your cart contains items from different collections.");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        dropId,

        customer: {
          fullName: customer.fullName.trim(),
          email: customer.email.trim(),
          phone: customer.phone.trim(),
        },

        fulfillmentType,

        pickup:
          fulfillmentType === "pickup"
            ? {
                date: pickupDate,
                time: pickupTime,
              }
            : undefined,

        delivery:
          fulfillmentType === "delivery"
            ? {
                addressLine1: customer.addressLine1,
                addressLine2: customer.addressLine2,
                city: customer.city,
                state: customer.state,
                postalCode: customer.postalCode,
                instructions: customer.deliveryInstructions,
              }
            : undefined,

        items: items.map((item) => ({
          itemId: item.itemId,
          quantity: item.quantity,

          selectedOptions: item.selections.map((selection) => ({
            optionGroupId: selection.optionGroupId,
            optionId: selection.optionId,
          })),

          specialInstructions: item.specialInstructions,
        })),
      };

      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? "We couldn't create your order.");
      }

      if (!result.orderId || !result.orderNumber || result.total == null) {
        throw new Error(
          "The order was created, but payment details were not returned.",
        );
      }

      setOrderId(result.orderId);
      setOrderNumber(result.orderNumber);
      setOrderTotal(Number(result.total));
    } catch (error) {
      console.error("Checkout submission error:", error);

      setError(
        error instanceof Error
          ? error.message
          : "We couldn't complete checkout. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (items.length === 0) {
    return (
      <main className="min-h-screen bg-[#FAF6EE] px-4 py-20">
        <div className="mx-auto max-w-xl rounded-xl border border-[#E5E0D8] bg-white p-10 text-center shadow-sm">
          <ShoppingBag className="mx-auto h-10 w-10 text-[#095E8E]" />

          <h1 className="mt-5 text-2xl font-bold text-[#095E8E]">
            Your cart is empty
          </h1>

          <p className="mt-2 text-sm text-[#25313A]/65">
            Add something delicious before checking out.
          </p>

          <Link
            href="/"
            className="mt-6 inline-flex rounded-full bg-[#095E8E] px-6 py-3 text-sm font-semibold text-white hover:bg-[#074D75]"
          >
            Browse the Menu
          </Link>
        </div>
      </main>
    );
  }

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FAF6EE]">
        <div className="flex items-center gap-3 text-sm text-[#095E8E]">
          <Loader2 className="h-5 w-5 animate-spin" />
          Preparing your checkout...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FAF6EE] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/cart"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#095E8E] hover:text-[#074D75]"
        >
          <ArrowLeft size={16} />
          Back to Cart
        </Link>

        <div className="mb-8 mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#317DA2]">
            Remedios by Tutie
          </p>

          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#095E8E] sm:text-4xl">
            Checkout
          </h1>

          <p className="mt-2 text-sm text-[#25313A]/65">
            Almost there! Please review your details below.
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-[#E6582D]/30 bg-[#E6582D]/10 px-4 py-3 text-sm text-[#9B351D]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            {/* Customer Information */}
            <section className="rounded-xl border border-[#E5E0D8] bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-lg font-bold text-[#095E8E]">
                Contact Information
              </h2>

              <p className="mt-1 text-sm text-[#25313A]/60">
                We'll use these details for order updates.
              </p>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-2 block text-sm font-semibold text-[#25313A]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    autoComplete="name"
                    value={customer.fullName}
                    onChange={(e) => updateCustomer("fullName", e.target.value)}
                    className="w-full rounded-lg border border-[#E5E0D8] px-4 py-3 text-sm outline-none focus:border-[#095E8E]"
                    placeholder="Your full name"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#25313A]">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    autoComplete="email"
                    value={customer.email}
                    onChange={(e) => updateCustomer("email", e.target.value)}
                    className="w-full rounded-lg border border-[#E5E0D8] px-4 py-3 text-sm outline-none focus:border-[#095E8E]"
                    placeholder="you@example.com"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#25313A]">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    autoComplete="tel"
                    value={customer.phone}
                    onChange={(e) => updateCustomer("phone", e.target.value)}
                    className="w-full rounded-lg border border-[#E5E0D8] px-4 py-3 text-sm outline-none focus:border-[#095E8E]"
                    placeholder="(555) 555-5555"
                  />
                </div>
              </div>
            </section>

            {/* Fulfillment */}
            <section className="rounded-xl border border-[#E5E0D8] bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-lg font-bold text-[#095E8E]">
                How would you like to receive your order?
              </h2>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {drop?.allows_pickup && (
                  <button
                    type="button"
                    onClick={() => setFulfillmentType("pickup")}
                    className={`rounded-lg border p-5 text-left transition ${
                      fulfillmentType === "pickup"
                        ? "border-[#095E8E] bg-[#095E8E]/5 ring-1 ring-[#095E8E]"
                        : "border-[#E5E0D8] hover:border-[#317DA2]"
                    }`}
                  >
                    <MapPin className="h-6 w-6 text-[#095E8E]" />
                    <p className="mt-3 font-semibold text-[#25313A]">Pickup</p>
                    <p className="mt-1 text-xs text-[#25313A]/60">
                      Collect your order at the designated location.
                    </p>
                  </button>
                )}

                {drop?.allows_delivery && (
                  <button
                    type="button"
                    onClick={() => setFulfillmentType("delivery")}
                    className={`rounded-lg border p-5 text-left transition ${
                      fulfillmentType === "delivery"
                        ? "border-[#095E8E] bg-[#095E8E]/5 ring-1 ring-[#095E8E]"
                        : "border-[#E5E0D8] hover:border-[#317DA2]"
                    }`}
                  >
                    <Truck className="h-6 w-6 text-[#095E8E]" />
                    <p className="mt-3 font-semibold text-[#25313A]">
                      Delivery
                    </p>
                    <p className="mt-1 text-xs text-[#25313A]/60">
                      Have your order delivered to your address.
                    </p>
                    <p className="mt-2 text-sm font-semibold text-[#095E8E]">
                      {Number(drop.delivery_fee) === 0
                        ? "Free delivery"
                        : `${formatPrice(Number(drop.delivery_fee))} delivery fee`}
                    </p>
                  </button>
                )}
              </div>

              {!drop?.allows_pickup && !drop?.allows_delivery && (
                <p className="mt-4 text-sm text-red-600">
                  This Drop currently has no available fulfillment methods.
                </p>
              )}

              {/* Pickup Details */}
              {fulfillmentType === "pickup" && (
                <div className="mt-6 border-t border-[#E5E0D8] pt-6">
                  <h3 className="font-semibold text-[#25313A]">
                    Pickup Schedule
                  </h3>

                  {drop?.saved_location?.[0] && (
                    <div className="mt-3 rounded-lg bg-[#FAF6EE] p-4">
                      <p className="font-semibold text-[#095E8E]">
                        {drop.saved_location[0].name}
                      </p>
                      <p className="mt-1 text-sm text-[#25313A]/75">
                        {drop.saved_location[0].address}
                      </p>
                      {drop.saved_location[0].instructions && (
                        <p className="mt-2 text-sm text-[#25313A]/65">
                          {drop.saved_location[0].instructions}
                        </p>
                      )}
                    </div>
                  )}

                  {pickupDates.length === 0 ? (
                    <p className="mt-4 text-sm text-red-600">
                      No pickup dates are currently available for this Drop.
                    </p>
                  ) : (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#25313A]">
                          Pickup Date *
                        </label>
                        <select
                          value={pickupDate}
                          onChange={(e) =>
                            handlePickupDateChange(e.target.value)
                          }
                          className="w-full rounded-lg border border-[#E5E0D8] bg-white px-4 py-3 text-sm outline-none focus:border-[#095E8E]"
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
                        <label className="mb-2 block text-sm font-semibold text-[#25313A]">
                          Pickup Time *
                        </label>
                        <select
                          value={pickupTime}
                          disabled={!selectedPickupDate}
                          onChange={(e) =>
                            handlePickupTimeChange(e.target.value)
                          }
                          className="w-full rounded-lg border border-[#E5E0D8] bg-white px-4 py-3 text-sm outline-none focus:border-[#095E8E] disabled:bg-[#FAF6EE]"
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
                </div>
              )}

              {/* Delivery Details */}
              {fulfillmentType === "delivery" && (
                <div className="mt-6 border-t border-[#E5E0D8] pt-6">
                  <h3 className="font-semibold text-[#25313A]">
                    Delivery Address
                  </h3>

                  {drop?.delivery_instructions && (
                    <p className="mt-2 text-sm text-[#25313A]/65">
                      {drop.delivery_instructions}
                    </p>
                  )}

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-semibold text-[#25313A]">
                        Street Address *
                      </label>
                      <input
                        type="text"
                        autoComplete="address-line1"
                        value={customer.addressLine1}
                        onChange={(e) =>
                          updateCustomer("addressLine1", e.target.value)
                        }
                        className="w-full rounded-lg border border-[#E5E0D8] px-4 py-3 text-sm outline-none focus:border-[#095E8E]"
                        placeholder="Street address"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-semibold text-[#25313A]">
                        Apartment, Suite, Unit (Optional)
                      </label>
                      <input
                        type="text"
                        autoComplete="address-line2"
                        value={customer.addressLine2}
                        onChange={(e) =>
                          updateCustomer("addressLine2", e.target.value)
                        }
                        className="w-full rounded-lg border border-[#E5E0D8] px-4 py-3 text-sm outline-none focus:border-[#095E8E]"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#25313A]">
                        City *
                      </label>
                      <input
                        type="text"
                        autoComplete="address-level2"
                        value={customer.city}
                        onChange={(e) => updateCustomer("city", e.target.value)}
                        className="w-full rounded-lg border border-[#E5E0D8] px-4 py-3 text-sm outline-none focus:border-[#095E8E]"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#25313A]">
                        State *
                      </label>
                      <input
                        type="text"
                        autoComplete="address-level1"
                        value={customer.state}
                        onChange={(e) =>
                          updateCustomer("state", e.target.value)
                        }
                        className="w-full rounded-lg border border-[#E5E0D8] px-4 py-3 text-sm outline-none focus:border-[#095E8E]"
                        placeholder="CA"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#25313A]">
                        ZIP Code *
                      </label>
                      <input
                        type="text"
                        autoComplete="postal-code"
                        value={customer.postalCode}
                        onChange={(e) =>
                          updateCustomer("postalCode", e.target.value)
                        }
                        className="w-full rounded-lg border border-[#E5E0D8] px-4 py-3 text-sm outline-none focus:border-[#095E8E]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-semibold text-[#25313A]">
                        Delivery Instructions (Optional)
                      </label>
                      <textarea
                        rows={3}
                        value={customer.deliveryInstructions}
                        onChange={(e) =>
                          updateCustomer("deliveryInstructions", e.target.value)
                        }
                        className="w-full rounded-lg border border-[#E5E0D8] px-4 py-3 text-sm outline-none focus:border-[#095E8E]"
                        placeholder="Gate code, directions, or other helpful details"
                      />
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Order Summary */}
          <aside className="h-fit rounded-xl border border-[#E5E0D8] bg-white p-6 shadow-sm lg:sticky lg:top-8">
            <h2 className="text-lg font-bold text-[#095E8E]">Order Summary</h2>

            <p className="mt-1 text-xs text-[#25313A]/55">
              {drop?.name ?? "Your Drop"}
            </p>

            <div className="mt-6 space-y-5">
              {items.map((item) => (
                <div key={item.id} className="flex gap-3">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-[#FAF6EE]">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.imageAlt}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[#25313A]/40">
                        No image
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2">
                      <p className="text-sm font-semibold text-[#25313A]">
                        {item.name}
                      </p>
                      <p className="shrink-0 text-sm font-semibold text-[#095E8E]">
                        {formatPrice(item.unitPrice * item.quantity)}
                      </p>
                    </div>

                    <p className="mt-1 text-xs text-[#25313A]/55">
                      Qty: {item.quantity}
                    </p>

                    {item.selections.map((selection) => (
                      <p
                        key={`${selection.optionGroupId}-${selection.optionId}`}
                        className="mt-1 text-xs text-[#25313A]/55"
                      >
                        {selection.groupName}: {selection.optionName}
                      </p>
                    ))}

                    {item.specialInstructions && (
                      <p className="mt-1 text-xs italic text-[#25313A]/55">
                        Note: {item.specialInstructions}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 border-t border-[#E5E0D8] pt-5">
              <div className="flex justify-between text-sm text-[#25313A]/65">
                <span>Products ({itemCount})</span>
                <span>{formatPrice(subtotal)}</span>
              </div>

              <div className="mt-3 flex justify-between text-sm text-[#25313A]/65">
                <span>Delivery</span>
                <span>{formatPrice(deliveryFee)}</span>
              </div>

              <div className="mt-3 flex justify-between text-sm text-[#25313A]/65">
                <span>Tax</span>
                <span>Calculated at payment</span>
              </div>

              <div className="mt-5 flex justify-between border-t border-[#E5E0D8] pt-5">
                <span className="font-bold text-[#25313A]">
                  Estimated Total
                </span>
                <span className="text-xl font-bold text-[#095E8E]">
                  {formatPrice(estimatedTotal)}
                </span>
              </div>
            </div>

            {!orderId && (
              <button
                type="button"
                onClick={handleCheckout}
                disabled={isSubmitting || !drop}
                className="mt-6 w-full rounded-full bg-[#095E8E] px-5 py-4 text-sm font-semibold tracking-wide text-white transition hover:bg-[#074D75] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting
                  ? "CREATING YOUR ORDER..."
                  : "CONTINUE TO PAYMENT"}
              </button>
            )}

            {orderId && orderNumber && orderTotal !== null && (
              <div className="mt-6 rounded-xl border border-[#E5E0D8] bg-[#FAF6EE] p-5">
                <div className="mb-4">
                  <p className="text-sm font-semibold text-[#095E8E]">
                    Order {orderNumber} created
                  </p>
                  <p className="mt-1 text-xs text-[#25313A]/60">
                    Complete your payment securely below.
                  </p>
                  <p className="mt-3 text-lg font-bold text-[#095E8E]">
                    {formatPrice(orderTotal)}
                  </p>
                </div>

                <SquareCardForm
                  orderId={orderId}
                  orderNumber={orderNumber}
                  total={orderTotal}
                  customer={{
                    fullName: customer.fullName,
                    email: customer.email,
                    phone: customer.phone,
                  }}
                />
              </div>
            )}

            {orderNumber && (
              <div className="mt-4 rounded-lg border border-[#095E8E]/20 bg-[#095E8E]/5 p-4">
                <p className="font-semibold text-[#095E8E]">
                  Your order has been created!
                </p>

                <p className="mt-1 text-sm text-[#25313A]/75">
                  Order number: <strong>{orderNumber}</strong>
                </p>

                <p className="mt-2 text-xs text-[#25313A]/60">
                  Payment has not yet been completed. We'll connect secure
                  payment processing next.
                </p>
              </div>
            )}

            <p className="mt-4 text-center text-xs leading-5 text-[#25313A]/50">
              Your order will be finalized securely through our payment
              provider.
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}
