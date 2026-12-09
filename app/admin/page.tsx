import Link from "next/link";
import {
  ShoppingBag,
  DollarSign,
  CalendarDays,
  MessageSquare,
  ArrowUpRight,
  Store,
} from "lucide-react";

const stats = [
  {
    label: "Total Orders",
    value: "0",
    description: "Orders received",
    icon: ShoppingBag,
  },
  {
    label: "Revenue",
    value: "$0.00",
    description: "Total sales",
    icon: DollarSign,
  },
  {
    label: "Active Drops",
    value: "0",
    description: "Currently available",
    icon: CalendarDays,
  },
  {
    label: "Unread Messages",
    value: "0",
    description: "Awaiting a response",
    icon: MessageSquare,
  },
];

export default function AdminOverview() {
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

            <ArrowUpRight size={19} className="text-(--admin-muted)" />
          </div>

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
        </section>

        {/* Quick activity */}
        <section className="rounded-xl border border-(--admin-border) bg-(--admin-surface)">
          <div className="border-b border-(--admin-border) p-5">
            <h2 className="font-semibold text-(--admin-text)">
              Quick Activity
            </h2>
            <p className="mt-1 text-xs text-(--admin-muted)">
              Recent bakery activity.
            </p>
          </div>

          <div className="flex min-h-56 flex-col items-center justify-center p-6 text-center">
            <div className="rounded-full bg-(--admin-hover) p-4">
              <CalendarDays size={25} className="text-(--admin-muted)" />
            </div>

            <h3 className="mt-4 text-sm font-medium text-(--admin-text)">
              Nothing to show yet
            </h3>

            <p className="mt-1 max-w-xs text-xs text-(--admin-muted)">
              Drop updates, orders, and messages will appear here.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
