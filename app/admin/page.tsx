import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  ShoppingBag,
  DollarSign,
  CalendarDays,
  MessageSquare,
  ArrowUpRight,
  Store,
} from "lucide-react";

type RecentOrder = {
  id: string;
  order_number: string;
  customer_name: string;
  total: number;
  status: string;
  payment_status: string;
  created_at: string;
};

const money = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

async function OverviewContent() {
  await connection();

  const supabase = await createClient();

  const [ordersResult, revenueResult, dropsResult, recentOrdersResult] =
    await Promise.all([
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .neq("status", "cancelled"),

      supabase
        .from("orders")
        .select("total")
        .eq("payment_status", "paid")
        .neq("status", "cancelled"),

      supabase
        .from("drops")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .eq("visibility", "public"),

      supabase
        .from("orders")
        .select(
          `
        id,
        order_number,
        customer_name,
        total,
        status,
        payment_status,
        created_at
      `,
        )
        .neq("status", "cancelled")
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

  if (ordersResult.error) {
    console.error("Overview orders count error:", ordersResult.error);
  }

  if (revenueResult.error) {
    console.error("Overview revenue error:", revenueResult.error);
  }

  if (dropsResult.error) {
    console.error("Overview drops count error:", dropsResult.error);
  }

  if (recentOrdersResult.error) {
    console.error("Overview recent orders error:", recentOrdersResult.error);
  }

  const totalOrders = ordersResult.count ?? 0;

  const revenue = (revenueResult.data ?? []).reduce(
    (sum, order) => sum + Number(order.total ?? 0),
    0,
  );

  const activeDrops = dropsResult.count ?? 0;

  const recentOrders = (recentOrdersResult.data ?? []) as RecentOrder[];

  const stats = [
    {
      label: "Total Orders",
      value: totalOrders.toString(),
      description: "Orders received",
      icon: ShoppingBag,
    },
    {
      label: "Revenue",
      value: money(revenue),
      description: "Payments received",
      icon: DollarSign,
    },
    {
      label: "Active Drops",
      value: activeDrops.toString(),
      description: "Published collections",
      icon: CalendarDays,
    },
    {
      label: "Unread Messages",
      value: "0",
      description: "Messaging coming soon",
      icon: MessageSquare,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-(--admin-text)">
            Overview
          </h1>
          <p className="mt-1 text-sm text-(--admin-muted)">
            Here's what's happening with your bakery.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex w-fit items-center gap-2 rounded-lg border border-(--admin-border) bg-(--admin-surface) px-4 py-2.5 text-sm font-medium text-(--admin-text) transition hover:bg-(--admin-hover)"
        >
          <Store size={17} />
          Return to Store
        </Link>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, description, icon: Icon }) => (
          <div
            key={label}
            className="rounded-xl border border-(--admin-border) bg-(--admin-surface) p-5"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-(--admin-muted)">
                {label}
              </p>

              <div className="rounded-lg bg-(--admin-hover) p-2 text-(--admin-text)">
                <Icon size={19} />
              </div>
            </div>

            <p className="mt-4 text-3xl font-semibold tracking-tight text-(--admin-text)">
              {value}
            </p>

            <p className="mt-1 text-xs text-(--admin-muted)">{description}</p>
          </div>
        ))}
      </div>

      {/* Lower dashboard sections */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Recent orders */}
        <section className="rounded-xl border border-(--admin-border) bg-(--admin-surface) xl:col-span-2">
          <div className="flex items-center justify-between border-b border-(--admin-border) p-5">
            <div>
              <h2 className="font-semibold text-(--admin-text)">
                Recent Orders
              </h2>
              <p className="mt-1 text-xs text-(--admin-muted)">
                Keep track of incoming orders.
              </p>
            </div>

            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-sm font-medium text-(--admin-text) transition hover:text-[#095E8E]"
            >
              View all
              <ArrowUpRight size={17} />
            </Link>
          </div>

          {recentOrders.length > 0 ? (
            <div className="divide-y divide-(--admin-border)">
              {recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href="/admin/orders"
                  className="flex flex-col gap-3 p-5 transition hover:bg-(--admin-hover) sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-(--admin-text)">
                      {order.customer_name}
                    </p>

                    <p className="mt-1 text-xs text-(--admin-muted)">
                      {order.order_number} · {formatDate(order.created_at)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className="font-semibold text-(--admin-text)">
                        {money(Number(order.total))}
                      </p>

                      <p className="mt-1 text-xs capitalize text-(--admin-muted)">
                        {order.payment_status} ·{" "}
                        {order.status.replaceAll("_", " ")}
                      </p>
                    </div>

                    <ArrowUpRight
                      size={17}
                      className="shrink-0 text-(--admin-muted)"
                    />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex min-h-56 flex-col items-center justify-center p-6 text-center">
              <div className="rounded-full bg-(--admin-hover) p-4">
                <ShoppingBag size={25} className="text-(--admin-muted)" />
              </div>

              <h3 className="mt-4 text-sm font-medium text-(--admin-text)">
                No orders yet
              </h3>

              <p className="mt-1 max-w-xs text-xs text-(--admin-muted)">
                New customer orders will appear here.
              </p>
            </div>
          )}
        </section>

        {/* Quick activity */}
        <section className="rounded-xl border border-(--admin-border) bg-(--admin-surface)">
          <div className="border-b border-(--admin-border) p-5">
            <h2 className="font-semibold text-(--admin-text)">
              Quick Activity
            </h2>
            <p className="mt-1 text-xs text-(--admin-muted)">
              Your current bakery activity.
            </p>
          </div>

          <div className="space-y-5 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-(--admin-hover) p-2">
                <ShoppingBag size={19} className="text-(--admin-text)" />
              </div>

              <div>
                <p className="text-sm font-medium text-(--admin-text)">
                  {totalOrders} total orders
                </p>
                <p className="text-xs text-(--admin-muted)">
                  Excluding cancelled orders
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-(--admin-hover) p-2">
                <DollarSign size={19} className="text-(--admin-text)" />
              </div>

              <div>
                <p className="text-sm font-medium text-(--admin-text)">
                  {money(revenue)} collected
                </p>
                <p className="text-xs text-(--admin-muted)">
                  Confirmed payments
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-(--admin-hover) p-2">
                <CalendarDays size={19} className="text-(--admin-text)" />
              </div>

              <div>
                <p className="text-sm font-medium text-(--admin-text)">
                  {activeDrops} active drops
                </p>
                <p className="text-xs text-(--admin-muted)">
                  Published and public
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function AdminOverview() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-(--admin-muted)">
          Loading dashboard...
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}
