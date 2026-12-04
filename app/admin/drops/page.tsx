import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import DropsTable from "./components/DropsTable";

export type Drop = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  pickup_date: string | null;
  pickup_start_time: string | null;
  pickup_end_time: string | null;
  pickup_location: string | null;
  pickup_location_id: string | null;
  order_opens_at: string | null;
  order_closes_at: string | null;
  visibility: "public" | "hidden";
  status: "draft" | "scheduled" | "published" | "closed" | "archived";
  allows_pickup: boolean;
  allows_delivery: boolean;
  delivery_fee: number;
  delivery_instructions: string | null;
  banner_image_path: string | null;
  created_at: string;
  updated_at: string;
};

function DropsLoading() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-40 animate-pulse rounded bg-(--admin-accent)" />
      <div className="h-32 animate-pulse rounded-xl bg-(--admin-surface)" />
    </div>
  );
}

async function DropsContent() {
  await connection();

  const supabase = await createClient();

  const { data: drops, error } = await supabase
    .from("drops")
    .select("*")
    .order("pickup_date", { ascending: true });

  if (error) {
    console.error("SUPABASE DROPS ERROR:", error);

    return (
      <div className="rounded-lg border border-red-300 bg-red-50 p-4">
        <p className="font-semibold text-red-700">Supabase Error</p>
        <p className="mt-2 text-sm text-red-600">{error.message}</p>
        <p className="mt-1 text-xs text-red-500">Code: {error.code}</p>
      </div>
    );
  }

  return <DropsTable drops={(drops ?? []) as Drop[]} />;
}

export default function DropsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-(--admin-text)">Drops</h1>
        <p className="mt-1 text-sm text-(--admin-muted)">
          Manage your bakery's current and upcoming events.
        </p>
      </div>

      <Suspense fallback={<DropsLoading />}>
        <DropsContent />
      </Suspense>
    </div>
  );
}
