import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import OrdersBoard from "./components/OrdersBoard";

export type OrderItem = {
  id: string;
  order_id: string;
  item_id: string | null;
  drop_item_id: string | null;
  item_name: string;
  item_description: string | null;
  quantity: number;
  unit_price: number;
  tax_rate: number;
  line_subtotal: number;
  line_tax: number;
  special_instructions: string | null;
  is_packed: boolean;
  created_at: string;
};

export type Order = {
  id: string;
  order_number: string;
  customer_id: string;
  drop_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;

  fulfillment_type: "pickup" | "delivery";
  pickup_date: string | null;
  pickup_time: string | null;
  pickup_start_time: string | null;
  pickup_end_time: string | null;
  pickup_location: string | null;

  delivery_address_line1: string | null;
  delivery_address_line2: string | null;
  delivery_city: string | null;
  delivery_state: string | null;
  delivery_postal_code: string | null;
  delivery_country: string | null;
  delivery_instructions: string | null;

  status:
    | "pending"
    | "confirmed"
    | "preparing"
    | "ready"
    | "out_for_delivery"
    | "completed"
    | "cancelled";

  payment_status: string;
  subtotal: number;
  tax_total: number;
  delivery_fee: number;
  total: number;

  customer_notes: string | null;
  admin_notes: string | null;

  confirmed_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;

  created_at: string;
  updated_at: string;

  order_items: OrderItem[];
};

function OrdersLoading() {
  return (
    <div className="rounded-xl border border-(--admin-border) bg-(--admin-surface) p-8 text-center">
      <p className="text-sm text-(--admin-muted)">Loading orders...</p>
    </div>
  );
}

async function OrdersContent() {
  await connection();
  const supabase = await createClient();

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
    .neq("status", "cancelled")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error loading orders:", error);

    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        We couldn't load your orders. Please check your permissions and try
        again.
      </div>
    );
  }

  const orders = (data ?? []) as Order[];

  return <OrdersBoard initialOrders={orders} />;
}

export default function OrdersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-(--admin-text)">Orders</h1>

        <p className="mt-1 text-sm text-(--admin-muted)">
          Manage and prepare customer orders.
        </p>
      </div>

      <Suspense fallback={<OrdersLoading />}>
        <OrdersContent />
      </Suspense>
    </div>
  );
}
