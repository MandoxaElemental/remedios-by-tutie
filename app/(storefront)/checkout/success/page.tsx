import { connection } from "next/server";
import Link from "next/link";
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
  searchParams: Promise<{ order_id?: string }>;
}) {
  await connection();

  const { order_id: orderId } = await searchParams;

  // Validate the Supabase order UUID.
  if (
    !orderId ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      orderId,
    )
  ) {
    return <InvalidReceipt />;
  }

  let order: ReceiptOrder | null = null;

  try {
    const supabase = createAdminClient();

    // Only show the receipt after Square's webhook confirms payment.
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
      .eq("id", orderId)
      .eq("payment_method", "square")
      .eq("payment_status", "paid")
      .maybeSingle();

    if (error) {
      console.error("Receipt lookup error:", error);
    } else if (data) {
      order = data as unknown as ReceiptOrder;
    }
  } catch (error) {
    console.error("Checkout confirmation error:", error);
  }

  if (!order) {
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
