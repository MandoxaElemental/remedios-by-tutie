import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

type Customer = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  created_at: string;
};

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function CustomersLoading() {
  return (
    <div className="rounded-xl border border-(--admin-border) bg-(--admin-surface) p-8 text-center">
      <p className="text-sm text-(--admin-muted)">Loading customers...</p>
    </div>
  );
}

async function CustomersContent() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("customers")
    .select("id, full_name, phone, email, created_at")
    .order("full_name", { ascending: true });

  if (error) {
    console.error("Error loading customers:", error);

    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        We couldn't load your customers. Please check your permissions and try
        again.
      </div>
    );
  }

  const customers = (data ?? []) as Customer[];

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const newCustomers = customers.filter(
    (customer) => new Date(customer.created_at) >= thirtyDaysAgo,
  ).length;

  return (
    <>
      {/* Customer Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-(--admin-border) bg-(--admin-surface) p-5">
          <p className="text-sm text-(--admin-muted)">Total Customers</p>
          <p className="mt-2 text-3xl font-bold text-(--admin-text)">
            {customers.length}
          </p>
        </div>

        <div className="rounded-xl border border-(--admin-border) bg-(--admin-surface) p-5">
          <p className="text-sm text-(--admin-muted)">New (30 Days)</p>
          <p className="mt-2 text-3xl font-bold text-(--admin-text)">
            {newCustomers}
          </p>
        </div>
      </div>

      {/* Customer List */}
      <div className="overflow-hidden rounded-xl border border-(--admin-border) bg-(--admin-surface)">
        <div className="border-b border-(--admin-border) px-5 py-4">
          <h2 className="font-semibold text-(--admin-text)">Customer List</h2>
        </div>

        {customers.length > 0 ? (
          <div className="divide-y divide-(--admin-border)">
            {customers.map((customer) => (
              <div
                key={customer.id}
                className="flex items-center gap-4 px-5 py-4 transition hover:bg-(--admin-hover)/50"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E6F0F5] text-sm font-semibold text-[#095E8E]">
                  {getInitials(customer.full_name)}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-(--admin-text)">
                    {customer.full_name}
                  </p>

                  <p className="mt-1 text-sm text-(--admin-muted)">
                    {customer.phone}
                  </p>

                  {customer.email && (
                    <p className="truncate text-sm text-(--admin-muted)">
                      {customer.email}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="font-medium text-(--admin-text)">No customers yet</p>
            <p className="mt-1 text-sm text-(--admin-muted)">
              Customers will appear here when they place their first order.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

export default function CustomersPage() {
  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div>
        <h1 className="text-2xl font-bold text-(--admin-text)">Customers</h1>
        <p className="mt-1 text-sm text-(--admin-muted)">
          Your customer directory.
        </p>
      </div>

      <Suspense fallback={<CustomersLoading />}>
        <CustomersContent />
      </Suspense>
    </div>
  );
}
