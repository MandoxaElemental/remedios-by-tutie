import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import ItemsTable from "./components/ItemsTable";

export type Item = {
  id: string;
  name: string;
  description: string | null;
  base_price: number;
  tax_rate: number;
  is_active: boolean;
  category_id: string | null;
  allow_special_instructions: boolean;
  created_at: string;

  item_categories: {
    category_id: string;
    categories:
      | {
          id: string;
          name: string;
        }
      | {
          id: string;
          name: string;
        }[]
      | null;
  }[];

  item_images:
    | {
        storage_path: string;
        is_primary: boolean;
      }[]
    | null;
};

function ItemsLoading() {
  return (
    <div className="rounded-xl border border-(--admin-border) bg-(--admin-surface) p-8 text-center">
      <p className="text-sm text-(--admin-muted)">Loading items...</p>
    </div>
  );
}

async function ItemsContent() {
  const supabase = await createClient();

  const { data: items, error } = await supabase
    .from("items")
    .select(
      `
        id,
        name,
        description,
        base_price,
        tax_rate,
        is_active,
        category_id,
        allow_special_instructions,
        created_at,
        item_categories(
          category_id,
          categories(
            id,
            name
          )
        ),
        item_images(storage_path, is_primary)
      `,
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("SUPABASE ITEMS ERROR:", {
      message: error.message,
      details: error.details,
      hint: error.hint,
      code: error.code,
    });

    return (
      <div className="rounded-lg border border-red-300 bg-red-50 p-4">
        <p className="font-semibold text-red-700">Supabase Error</p>
        <p className="mt-2 text-sm text-red-600">{error.message}</p>
        <p className="mt-1 text-xs text-red-500">Code: {error.code}</p>
      </div>
    );
  }

  return <ItemsTable items={(items ?? []) as Item[]} />;
}

export default function ItemsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-(--admin-text)">Products</h1>
        <p className="mt-1 text-sm text-(--admin-muted)">
          Manage your bakery's products, prices, and options.
        </p>
      </div>

      <Suspense fallback={<ItemsLoading />}>
        <ItemsContent />
      </Suspense>
    </div>
  );
}
