"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Package,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  ImageIcon,
  X,
} from "lucide-react";
import type { Item } from "../page";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import ItemModal from "./ItemModal";

type ItemsTableProps = {
  items: Item[];
};

export default function ItemsTable({ items }: ItemsTableProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  const [deleteItem, setDeleteItem] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const handleSuccess = () => {
    setIsModalOpen(false);
    setSelectedItem(null);
    router.refresh();
  };

  const openCreateModal = () => {
    setSelectedItem(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: Item) => {
    setSelectedItem(item);
    setIsModalOpen(true);
  };

  const closeItemModal = () => {
    setIsModalOpen(false);
    setSelectedItem(null);
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const categoryNames =
        item.item_categories
          ?.flatMap((assignment) => {
            const category = assignment.categories;

            if (!category) return [];

            return Array.isArray(category)
              ? category.map((entry) => entry.name)
              : [category.name];
          })
          .join(" ") ?? "";

      const matchesSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        categoryNames.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && item.is_active) ||
        (statusFilter === "inactive" && !item.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [items, search, statusFilter]);
  const formatPrice = (price: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(price);

  const getImageUrl = (item: Item) => {
    const primaryImage = item.item_images?.find((image) => image.is_primary);

    if (!primaryImage) return null;

    return supabase.storage
      .from("product-images")
      .getPublicUrl(primaryImage.storage_path).data.publicUrl;
  };

  async function handleDelete() {
    if (!deleteItem) return;

    setDeleting(true);
    setDeleteError("");

    try {
      // Save image paths before deleting the item.
      const imagePaths =
        deleteItem.item_images?.map((image) => image.storage_path) ?? [];

      // Delete the item. Related database records configured
      // with ON DELETE CASCADE will be removed automatically.
      const { error } = await supabase
        .from("items")
        .delete()
        .eq("id", deleteItem.id);

      if (error) {
        throw new Error(error.message);
      }

      // Remove the associated files from Supabase Storage.
      if (imagePaths.length > 0) {
        const { error: storageError } = await supabase.storage
          .from("product-images")
          .remove(imagePaths);

        if (storageError) {
          console.error("Image cleanup failed:", storageError.message);
        }
      }

      setDeleteItem(null);
      router.refresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Something went wrong while deleting the item.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-(--admin-muted)"
          />
          <input
            type="text"
            placeholder="Search items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) py-2.5 pl-10 pr-4 text-sm text-(--admin-text) outline-none transition focus:border-(--admin-accent)"
          />
        </div>

        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="cursor-pointer rounded-lg border border-(--admin-border) bg-(--admin-surface) px-3 py-2.5 text-sm text-(--admin-text) outline-none"
          >
            <option value="all">All items</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <button
            type="button"
            onClick={openCreateModal}
            className="cursor-pointer flex shrink-0 items-center gap-2 rounded-lg bg-(--admin-sidebar) px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            <Plus size={17} />
            Add Item
          </button>
        </div>
      </div>

      {/* Items Table */}
      <div className="overflow-hidden rounded-xl border border-(--admin-border) bg-(--admin-surface)">
        <div className="flex items-center justify-between border-b border-(--admin-border) px-5 py-4">
          <div>
            <h2 className="font-semibold text-(--admin-text)">All Items</h2>
            <p className="mt-1 text-xs text-(--admin-muted)">
              {filteredItems.length} of {items.length} items
            </p>
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-4 rounded-full bg-(--admin-hover) p-4">
              <Package size={28} className="text-(--admin-muted)" />
            </div>

            <h3 className="font-medium text-(--admin-text)">
              {items.length === 0 ? "No items yet" : "No matching items"}
            </h3>

            <p className="mt-2 max-w-sm text-sm text-(--admin-muted)">
              {items.length === 0
                ? "Your bakery products will appear here once you add your first item."
                : "Try changing your search or status filter."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-200 text-left">
              <thead className="bg-(--admin-hover) text-xs uppercase tracking-wide text-(--admin-muted)">
                <tr>
                  <th className="px-5 py-3 font-medium">Item</th>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-5 py-3 font-medium">Price</th>
                  <th className="px-5 py-3 font-medium">Tax</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-(--admin-border)">
                {filteredItems.map((item) => {
                  const imageUrl = getImageUrl(item);

                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-(--admin-hover)"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-(--admin-border) bg-(--admin-hover)">
                            {imageUrl ? (
                              <img
                                src={imageUrl}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center">
                                <ImageIcon
                                  size={25}
                                  className="text-(--admin-muted)"
                                />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0">
                            <p className="font-medium text-(--admin-text)">
                              {item.name}
                            </p>
                            {item.description && (
                              <p className="mt-1 max-w-xs truncate text-xs text-(--admin-muted)">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-sm text-(--admin-muted)">
                        {item.item_categories
                          ?.flatMap((assignment) => {
                            const category = assignment.categories;

                            if (!category) return [];

                            return Array.isArray(category)
                              ? category.map((entry) => entry.name)
                              : [category.name];
                          })
                          .join(", ") || "Uncategorized"}
                      </td>

                      <td className="px-5 py-4 text-sm font-medium text-(--admin-text)">
                        {formatPrice(Number(item.base_price))}
                      </td>

                      <td className="px-5 py-4 text-sm text-(--admin-muted)">
                        {Number(item.tax_rate)}%
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            item.is_active
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {item.is_active ? "Available" : "Inactive"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title="Edit item"
                            aria-label={`Edit ${item.name}`}
                            className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-(--admin-accent) hover:text-(--admin-accent-text)"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError("");
                              setDeleteItem(item);
                            }}
                            title="Delete item"
                            aria-label={`Delete ${item.name}`}
                            className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Item Modal */}
      <ItemModal
        isOpen={isModalOpen}
        onClose={closeItemModal}
        onSuccess={handleSuccess}
        item={selectedItem}
      />

      {/* Delete Confirmation Modal */}
      {deleteItem && (
        <div
          className="fixed inset-0 z-110 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !deleting) {
              setDeleteItem(null);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-(--admin-surface) p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
                <Trash2 size={21} />
              </div>

              <button
                type="button"
                onClick={() => setDeleteItem(null)}
                disabled={deleting}
                className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-(--admin-hover) disabled:opacity-50"
                aria-label="Close confirmation"
              >
                <X size={19} />
              </button>
            </div>

            <h2 className="text-lg font-semibold text-(--admin-text)">
              Delete Item?
            </h2>

            <p className="mt-2 text-sm leading-6 text-(--admin-muted)">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-(--admin-text)">
                {deleteItem.name}
              </span>
              ? This action cannot be undone.
            </p>

            <p className="mt-2 text-xs text-(--admin-muted)">
              Items that are still assigned to a drop may not be deletable.
            </p>

            {deleteError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {deleteError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteItem(null)}
                disabled={deleting}
                className="cursor-pointer rounded-lg border border-(--admin-border) px-4 py-2.5 text-sm font-medium text-(--admin-text) transition hover:bg-(--admin-hover) disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="cursor-pointer flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleting && <Loader2 size={16} className="animate-spin" />}
                {deleting ? "Deleting..." : "Delete Item"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
