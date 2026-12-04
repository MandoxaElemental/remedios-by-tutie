"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, X, Check, Package, Loader2, Plus } from "lucide-react";

import { createClient } from "@/lib/supabase/client";

export type DropMenuItem = {
  id: string;
  name: string;
  description: string | null;
  base_price: number;
  image_url: string | null;
};

type DropMenuModalProps = {
  selectedItems: DropMenuItem[];
  onClose: () => void;
  onConfirm: (items: DropMenuItem[]) => void;
};

export default function DropMenuModal({
  selectedItems,
  onClose,
  onConfirm,
}: DropMenuModalProps) {
  const supabase = createClient();

  const [items, setItems] = useState<DropMenuItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    selectedItems.map((item) => item.id),
  );
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadItems() {
      setLoading(true);
      setError("");

      const { data, error } = await supabase
        .from("items")
        .select(
          `
          id,
          name,
          description,
          base_price,
          item_images (
            storage_path,
            is_primary
          )
        `,
        )
        .eq("is_active", true)
        .order("name", { ascending: true });

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }

      const formattedItems: DropMenuItem[] = (data ?? []).map((item) => {
        const images = item.item_images ?? [];
        const primaryImage =
          images.find((image) => image.is_primary) ?? images[0];

        const imageUrl = primaryImage?.storage_path
          ? supabase.storage
              .from("product-images")
              .getPublicUrl(primaryImage.storage_path).data.publicUrl
          : null;

        return {
          id: item.id,
          name: item.name,
          description: item.description,
          base_price: Number(item.base_price),
          image_url: imageUrl,
        };
      });

      setItems(formattedItems);
      setLoading(false);
    }

    loadItems();
  }, [supabase]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return items;

    return items.filter((item) => item.name.toLowerCase().includes(query));
  }, [items, search]);

  function toggleItem(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((itemId) => itemId !== id)
        : [...current, id],
    );
  }

  function handleConfirm() {
    const selected = items.filter((item) => selectedIds.includes(item.id));

    onConfirm(selected);
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-(--admin-border) px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-(--admin-text)">
              Add Menu Items
            </h2>
            <p className="mt-1 text-sm text-(--admin-muted)">
              Select the items customers can order from this drop.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-(--admin-hover)"
          >
            <X size={20} />
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-(--admin-border) px-6 py-4">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-(--admin-muted)"
            />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search your items..."
              className="w-full rounded-xl border border-(--admin-border) bg-white py-3 pl-10 pr-4 text-sm text-(--admin-text) outline-none transition focus:border-(--brand-primary)"
            />
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-(--admin-muted)">
            <span>{filteredItems.length} items found</span>
            <span>{selectedIds.length} selected</span>
          </div>
        </div>

        {/* Items */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-(--admin-muted)">
              <Loader2 size={22} className="mr-2 animate-spin" />
              Loading items...
            </div>
          ) : error ? (
            <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
              Couldn't load items: {error}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Package size={32} className="mb-3 text-(--admin-muted)" />
              <p className="font-medium text-(--admin-text)">
                {items.length === 0
                  ? "No active items yet"
                  : "No matching items"}
              </p>
              <p className="mt-1 text-sm text-(--admin-muted)">
                {items.length === 0
                  ? "Create an item before adding it to a drop."
                  : "Try searching for a different item."}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredItems.map((item) => {
                const selected = selectedIds.includes(item.id);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleItem(item.id)}
                    className="cursor-pointer flex w-full items-center gap-4 rounded-xl border p-3 text-left transition hover:bg-(--admin-hover)"
                  >
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-(--admin-hover)">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-(--admin-muted)">
                          <Package size={22} />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-(--admin-text)">
                        {item.name}
                      </p>
                      {item.description && (
                        <p className="mt-1 line-clamp-1 text-xs text-(--admin-muted)">
                          {item.description}
                        </p>
                      )}
                      <p className="mt-1 text-sm font-medium text-(--admin-text)">
                        ${item.base_price.toFixed(2)}
                      </p>
                    </div>

                    <div
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? "border-(--brand-primary) bg-(--brand-primary) text-white"
                          : "border-(--admin-border)"
                      }`}
                    >
                      {selected && <Check size={14} />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-(--admin-border) px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg px-4 py-2.5 text-sm font-medium text-(--admin-muted) transition hover:bg-(--admin-hover)"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading || !!error}
            className="cursor-pointer flex items-center gap-2 rounded-lg bg-(--brand-primary) px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={16} />
            Add Selected Items ({selectedIds.length})
          </button>
        </div>
      </div>
    </div>
  );
}
