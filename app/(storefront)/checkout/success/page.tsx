import { connection } from "next/server";
import Link from "next/link";
import { stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import ClearCartAfterPayment from "./ClearCartAfterPayment";
import { CheckCircle2, Clock, MapPin, Package, Truck } from "lucide-react";

type ReceiptOption = {
  group_name: string;
  option_name: string;
  price_adjustment: number;
};

type ReceiptItem = {
  id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  line_subtotal: number;
  special_instructions: string | null;
  order_item_options: ReceiptOption[];
};

type ReceiptOrder = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  fulfillment_type: "pickup" | "delivery";
  pickup_date: string | null;
  pickup_time: string | null;
  pickup_location: string | null;
  delivery_address_line1: string | null;
  delivery_address_line2: string | null;
  delivery_city: string | null;
  delivery_state: string | null;
  delivery_postal_code: string | null;
  delivery_instructions: string | null;
  payment_status: string;
  subtotal: number;
  tax_total: number;
  delivery_fee: number;
  total: number;
  order_items: ReceiptItem[];
};

const money = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(value) || 0);

function formatDate(value: string | null) {
  if (!value) return "";

  return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(value: string | null) {
  if (!value) return "";

  const [hours, minutes] = value.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  await connection();

  const { session_id: sessionId } = await searchParams;

  if (!sessionId || !/^cs_(test|live)_/.test(sessionId)) {
    return <InvalidReceipt />;
  }

  let order: ReceiptOrder | null = null;
  let stripePaymentConfirmed = false;

  try {
    // Verify the Checkout Session directly with Stripe.
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (
      session.metadata?.orderId &&
      session.metadata?.orderNumber &&
      session.payment_status === "paid"
    ) {
      const supabase = createAdminClient();

      const { data, error } = await supabase
        .from("orders")
        .select(
          `
          *,
          order_items (
            *,
            order_item_options (*)
          )
        `,
        )
        .eq("id", session.metadata.orderId)
        .eq("order_number", session.metadata.orderNumber)
        .eq("payment_reference", session.id)
        .maybeSingle();

      if (error) {
        console.error("Receipt lookup error:", error);
      } else if (data) {
        order = data as unknown as ReceiptOrder;
        stripePaymentConfirmed = true;
      }
    }
  } catch (error) {
    console.error("Checkout confirmation error:", error);
  }

  if (!order || !stripePaymentConfirmed) {
    return <PaymentPending />;
  }

  const deliveryAddress = [
    order.delivery_address_line1,
    order.delivery_address_line2,
    [order.delivery_city, order.delivery_state, order.delivery_postal_code]
      .filter(Boolean)
      .join(", "),
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <main className="min-h-screen bg-[#FAF6EE] px-4 py-12">
      <ClearCartAfterPayment />
      <div className="mx-auto max-w-2xl">
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6 shadow-sm sm:p-10">
          {/* Brand and confirmation */}
          <div className="text-center">
            {/* Logo with white circular background */}
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-white p-3 shadow-sm">
              <img
                src="https://remediosbytutie.com/Remedios.png"
                alt="Remedios by Tutie"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="mx-auto mt-8 flex h-16 w-16 items-center justify-center rounded-full bg-green-50">
              <CheckCircle2 className="h-9 w-9 text-green-600" />
            </div>

            <h1 className="mt-5 text-2xl font-semibold text-[#25313A]">
              Thank you for your order!
            </h1>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              Your payment has been received. We're looking forward to preparing
              your order.
            </p>

            <p className="mt-3 rounded-lg bg-[#FAF6EE] px-4 py-3 text-sm leading-6 text-[#095E8E]">
              Your email receipt should arrive at{" "}
              <strong>{order.customer_email}</strong>. If you don't see it in
              your main inbox, please check your Junk or Spam folder.
            </p>
          </div>

          {/* Order number */}
          <div className="mt-8 rounded-xl bg-[#FAF6EE] p-5 text-center">
            <p className="text-xs font-semibold tracking-wider text-gray-500">
              ORDER NUMBER
            </p>
            <p className="mt-1 text-xl font-bold text-[#095E8E]">
              {order.order_number}
            </p>
          </div>

          {/* Customer */}
          <section className="mt-8">
            <h2 className="font-semibold text-[#25313A]">Order information</h2>
            <div className="mt-3 space-y-1 text-sm text-gray-600">
              <p>{order.customer_name}</p>
              <p>{order.customer_email}</p>
            </div>
          </section>

          <div className="my-7 border-t border-dashed border-[#E5E0D8]" />

          {/* Items */}
          <section>
            <h2 className="font-semibold text-[#25313A]">Your order</h2>

            <div className="mt-4 space-y-5">
              {order.order_items?.map((item) => (
                <div key={item.id}>
                  <div className="flex justify-between gap-4">
                    <div>
                      <p className="font-medium text-[#25313A]">
                        {item.item_name}
                      </p>
                      <p className="text-sm text-gray-500">
                        Quantity: {item.quantity}
                      </p>
                    </div>

                    <p className="shrink-0 font-medium text-[#25313A]">
                      {money(item.line_subtotal)}
                    </p>
                  </div>

                  {item.order_item_options?.length > 0 && (
                    <div className="mt-2 pl-3 text-sm text-gray-500">
                      {item.order_item_options.map((option, index) => (
                        <p key={`${item.id}-${index}`}>
                          {option.group_name}: {option.option_name}
                          {Number(option.price_adjustment) > 0
                            ? ` (+${money(option.price_adjustment)})`
                            : ""}
                        </p>
                      ))}
                    </div>
                  )}

                  {item.special_instructions && (
                    <p className="mt-2 text-sm italic text-gray-500">
                      Instructions: {item.special_instructions}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          <div className="my-7 border-t border-dashed border-[#E5E0D8]" />

          {/* Totals */}
          <section className="space-y-3 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{money(order.subtotal)}</span>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>Tax</span>
              <span>{money(order.tax_total)}</span>
            </div>

            {Number(order.delivery_fee) > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Delivery fee</span>
                <span>{money(order.delivery_fee)}</span>
              </div>
            )}

            <div className="flex justify-between border-t border-[#E5E0D8] pt-4 text-base font-bold text-[#25313A]">
              <span>Total paid</span>
              <span className="text-[#095E8E]">{money(order.total)}</span>
            </div>
          </section>

          {/* Fulfillment */}
          <div className="my-7 border-t border-dashed border-[#E5E0D8]" />

          <section>
            <h2 className="font-semibold text-[#25313A]">
              {order.fulfillment_type === "pickup"
                ? "Pickup details"
                : "Delivery details"}
            </h2>

            <div className="mt-4 flex gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF3F8]">
                {order.fulfillment_type === "pickup" ? (
                  <MapPin className="h-5 w-5 text-[#095E8E]" />
                ) : (
                  <Truck className="h-5 w-5 text-[#095E8E]" />
                )}
              </div>

              <div className="text-sm text-gray-600">
                {order.fulfillment_type === "pickup" ? (
                  <>
                    <p className="font-medium text-[#25313A]">
                      {formatDate(order.pickup_date)}
                    </p>
                    <p>{formatTime(order.pickup_time)}</p>
                    <p className="mt-1">{order.pickup_location}</p>
                  </>
                ) : (
                  <>
                    <p className="font-medium text-[#25313A]">
                      Delivery address
                    </p>
                    <p>{deliveryAddress}</p>
                    {order.delivery_instructions && (
                      <p className="mt-2">
                        Instructions: {order.delivery_instructions}
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          </section>

          <div className="mt-9 text-center">
            <Link
              href="/"
              className="inline-flex w-full items-center justify-center rounded-lg bg-[#095E8E] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#074B72] sm:w-auto"
            >
              Return to storefront
            </Link>

            <p className="mt-5 text-xs text-gray-400">
              Thank you for supporting Remedios by Tutie!
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

function PaymentPending() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF6EE] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E0D8] bg-white p-8 text-center shadow-sm">
        <Clock className="mx-auto h-12 w-12 text-[#D9A13A]" />

        <h1 className="mt-5 text-2xl font-semibold text-[#25313A]">
          We're confirming your payment
        </h1>

        <p className="mt-3 text-sm leading-6 text-gray-500">
          Your payment hasn't been confirmed yet, or we're still retrieving your
          order details. Please allow a moment and refresh this page. If you
          were charged but still cannot see your receipt, please contact us
          before placing another order.
        </p>

        <Link
          href="/"
          className="mt-7 inline-flex rounded-lg bg-[#095E8E] px-6 py-3 text-sm font-semibold text-white hover:bg-[#074B72]"
        >
          Return to storefront
        </Link>
      </div>
    </main>
  );
}

function InvalidReceipt() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF6EE] px-4">
      <div className="max-w-md rounded-2xl border border-[#E5E0D8] bg-white p-8 text-center">
        <Package className="mx-auto h-10 w-10 text-[#095E8E]" />
        <h1 className="mt-5 text-xl font-semibold text-[#25313A]">
          We couldn't find your receipt
        </h1>
        <p className="mt-3 text-sm text-gray-500">
          Please check your order confirmation email or contact us for help.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-lg bg-[#095E8E] px-6 py-3 text-sm font-semibold text-white"
        >
          Return to storefront
        </Link>
      </div>
    </main>
  );
}
