"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Item } from "../page";
import ItemImageUploader from "./ItemImageUploader";
import { Loader2, Plus, X } from "lucide-react";

type ExistingImage = {
  id: string;
  storage_path: string;
};

type Category = {
  id: string;
  name: string;
  description: string | null;
};

type ItemFormProps = {
  item: Item | null;
  onCancel: () => void;
  onSuccess: () => void;
};

export default function ItemForm({ item, onCancel, onSuccess }: ItemFormProps) {
  const [loadingData, setLoadingData] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [basePrice, setBasePrice] = useState(
    item?.base_price?.toString() ?? "",
  );

  // Categories
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  // Add category popup
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState("");

  // Images
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [existingImage, setExistingImage] = useState<ExistingImage | null>(
    null,
  );
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);

  useEffect(() => {
    async function loadData() {
      const supabase = createClient();

      // Load reusable categories
      const { data: categoryData, error: categoryLoadError } = await supabase
        .from("categories")
        .select("id, name, description")
        .eq("is_active", true)
        .order("display_order", { ascending: true })
        .order("name", { ascending: true });

      if (categoryLoadError) {
        setError(categoryLoadError.message);
      } else {
        setCategories(categoryData ?? []);
      }

      setLoadingCategories(false);

      // Load existing item's primary image
      if (item) {
        const { data, error: imageError } = await supabase
          .from("item_images")
          .select("id, storage_path")
          .eq("item_id", item.id)
          .eq("is_primary", true)
          .maybeSingle();

        if (imageError) {
          setError(imageError.message);
        } else if (data) {
          setExistingImage(data);

          const { data: publicUrl } = supabase.storage
            .from("product-images")
            .getPublicUrl(data.storage_path);

          setImageUrl(publicUrl.publicUrl);
        }
        // Load categories already assigned to this item
        if (item) {
          const { data: assignedCategories, error: assignedError } =
            await supabase
              .from("item_categories")
              .select("category_id")
              .eq("item_id", item.id);

          if (assignedError) {
            setError(assignedError.message);
          } else {
            setSelectedCategoryIds(
              (assignedCategories ?? []).map(
                (category) => category.category_id,
              ),
            );
          }
        }
      }

      setLoadingData(false);
    }

    loadData();
  }, [item]);

  function toggleCategory(categoryId: string) {
    setSelectedCategoryIds((current) =>
      current.includes(categoryId)
        ? current.filter((id) => id !== categoryId)
        : [...current, categoryId],
    );
  }

  async function handleCreateCategory(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCategoryError("");

    if (!newCategoryName.trim()) {
      setCategoryError("Please enter a category name.");
      return;
    }

    function toggleCategory(categoryId: string) {
      setSelectedCategoryIds((current) =>
        current.includes(categoryId)
          ? current.filter((id) => id !== categoryId)
          : [...current, categoryId],
      );
    }

    setSavingCategory(true);

    try {
      const supabase = createClient();

      const { data, error: insertError } = await supabase
        .from("categories")
        .insert({
          name: newCategoryName.trim(),
          description: newCategoryDescription.trim() || null,
        })
        .select("id, name, description")
        .single();

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error("A category with this name already exists.");
        }

        throw new Error(insertError.message);
      }

      // Add the category to the dropdown and select it.
      setCategories((current) =>
        [...current, data].sort((a, b) => a.name.localeCompare(b.name)),
      );

      setSelectedCategoryIds((current) =>
        current.includes(data.id) ? current : [...current, data.id],
      );
      // Reset and close the popup.
      setNewCategoryName("");
      setNewCategoryDescription("");
      setIsCategoryModalOpen(false);
    } catch (err) {
      setCategoryError(
        err instanceof Error
          ? err.message
          : "Something went wrong while creating the category.",
      );
    } finally {
      setSavingCategory(false);
    }
  }

  async function saveImage(
    supabase: ReturnType<typeof createClient>,
    itemId: string,
  ) {
    if (imageFile) {
      const safeName = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");

      const newPath = `${itemId}/${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(newPath, imageFile, {
          contentType: imageFile.type,
          upsert: false,
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      if (existingImage) {
        const { error: deleteError } = await supabase
          .from("item_images")
          .delete()
          .eq("id", existingImage.id);

        if (deleteError) {
          await supabase.storage.from("product-images").remove([newPath]);

          throw new Error(deleteError.message);
        }
      }

      const { error: insertError } = await supabase.from("item_images").insert({
        item_id: itemId,
        storage_path: newPath,
        alt_text: name.trim(),
        display_order: 0,
        is_primary: true,
      });

      if (insertError) {
        await supabase.storage.from("product-images").remove([newPath]);

        throw new Error(insertError.message);
      }

      if (existingImage) {
        await supabase.storage
          .from("product-images")
          .remove([existingImage.storage_path]);
      }

      return;
    }

    if (removeExistingImage && existingImage) {
      const { error: deleteError } = await supabase
        .from("item_images")
        .delete()
        .eq("id", existingImage.id);

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      const { error: storageError } = await supabase.storage
        .from("product-images")
        .remove([existingImage.storage_path]);

      if (storageError) {
        throw new Error(storageError.message);
      }
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Please enter an item name.");
      return;
    }

    if (basePrice.trim() === "") {
      setError("Please enter a base price.");
      return;
    }

    const price = Number(basePrice);

    if (!Number.isFinite(price) || price < 0) {
      setError("Please enter a valid price.");
      return;
    }

    setSaving(true);

    const supabase = createClient();

    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        base_price: price,
        // Keep the original column temporarily for backwards compatibility.
        category_id: selectedCategoryIds[0] ?? null,
        // Defaults for settings configured separately later.
        tax_rate: item?.tax_rate ?? 0,
        is_active: item?.is_active ?? true,
        allow_special_instructions: item?.allow_special_instructions ?? false,
      };

      let itemId: string;

      if (item) {
        const { error: updateError } = await supabase
          .from("items")
          .update(payload)
          .eq("id", item.id);

        if (updateError) {
          throw new Error(updateError.message);
        }

        itemId = item.id;
      } else {
        const { data, error: insertError } = await supabase
          .from("items")
          .insert(payload)
          .select("id")
          .single();

        if (insertError) {
          throw new Error(insertError.message);
        }

        itemId = data.id;
      }

      // Replace the item's category assignments
      const { error: deleteCategoriesError } = await supabase
        .from("item_categories")
        .delete()
        .eq("item_id", itemId);

      if (deleteCategoriesError) {
        throw new Error(deleteCategoriesError.message);
      }

      // Insert the newly selected categories
      if (selectedCategoryIds.length > 0) {
        const categoryAssignments = selectedCategoryIds.map((categoryId) => ({
          item_id: itemId,
          category_id: categoryId,
        }));

        const { error: categoryInsertError } = await supabase
          .from("item_categories")
          .insert(categoryAssignments);

        if (categoryInsertError) {
          throw new Error(categoryInsertError.message);
        }
      }

      await saveImage(supabase, itemId);

      onSuccess();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while saving the item.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loadingData) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="animate-spin text(--admin-muted)" size={22} />
        <span className="ml-2 text-sm text(--admin-muted)">
          Loading item...
        </span>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Image */}
        <section>
          <ItemImageUploader
            file={imageFile}
            imageUrl={imageUrl}
            onFileChange={setImageFile}
            onRemove={() => {
              setImageFile(null);
              setImageUrl(null);
              setRemoveExistingImage(true);
            }}
          />

          <p className="mt-2 text-xs text(--admin-muted)">
            Recommended size is 750px × 750px.
          </p>
        </section>

        {/* Name */}
        <section>
          <label
            htmlFor="item-name"
            className="mb-1.5 block text-sm font-medium text(--admin-text)"
          >
            Name
          </label>

          <input
            id="item-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter item name"
            className="w-full rounded-lg border border(--admin-border) bg(--admin-surface) px-3 py-2.5 text-sm text(--admin-text) outline-none transition focus:border(--brand-primary)"
          />
        </section>

        {/* Description */}
        <section>
          <label
            htmlFor="item-description"
            className="mb-1.5 block text-sm font-medium text(--admin-text)"
          >
            Description
          </label>

          <textarea
            id="item-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your item..."
            className="w-full resize-y rounded-lg border border(--admin-border) bg(--admin-surface) px-3 py-2.5 text-sm text(--admin-text) outline-none transition focus:border(--brand-primary)"
          />
        </section>

        {/* Categories */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <div>
              <label className="block text-sm font-medium text-(--admin-text)">
                Categories
              </label>
              <p className="mt-1 text-xs text-(--admin-muted)">
                Select all categories that apply.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setCategoryError("");
                setIsCategoryModalOpen(true);
              }}
              className="cursor-pointer flex items-center gap-1 text-xs font-medium text-(--brand-primary) transition hover:underline"
            >
              <Plus size={14} />
              Add Category
            </button>
          </div>

          {loadingCategories ? (
            <div className="flex items-center gap-2 py-3 text-sm text-(--admin-muted)">
              <Loader2 size={15} className="animate-spin" />
              Loading categories...
            </div>
          ) : categories.length === 0 ? (
            <p className="rounded-lg border border-dashed border-(--admin-border) p-4 text-sm text-(--admin-muted)">
              No categories yet. Click Add Category to create one.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => {
                const selected = selectedCategoryIds.includes(category.id);

                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => toggleCategory(category.id)}
                    aria-pressed={selected}
                    className={`cursor-pointer rounded-full border px-3 py-2 text-sm font-medium transition ${
                      selected
                        ? "border-(--brand-primary) bg-(--brand-primary) text-white"
                        : "border-(--admin-border) bg-(--admin-surface) text-(--admin-text) hover:border-(--brand-primary)"
                    }`}
                  >
                    {selected && <span className="mr-1">✓</span>}
                    {category.name}
                  </button>
                );
              })}
            </div>
          )}

          <p className="mt-2 text-xs text-(--admin-muted)">
            {selectedCategoryIds.length}{" "}
            {selectedCategoryIds.length === 1 ? "category" : "categories"}{" "}
            selected
          </p>
        </section>

        {/* Base Price */}
        <section>
          <label
            htmlFor="item-price"
            className="mb-1.5 block text-sm font-medium text(--admin-text)"
          >
            Base Price
          </label>

          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text(--admin-muted)">
              $
            </span>

            <input
              id="item-price"
              required
              type="number"
              min="0"
              step="0.01"
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-lg border border(--admin-border) bg(--admin-surface) py-2.5 pl-8 pr-3 text-sm text(--admin-text) outline-none transition focus:border(--brand-primary)"
            />
          </div>
        </section>

        {/* Error */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 border-t border(--admin-border) pt-5">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="cursor-pointer rounded-lg border border(--admin-border) px-4 py-2.5 text-sm font-medium text(--admin-text) transition hover:bg(--admin-hover) disabled:opacity-60"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className="cursor-pointer flex items-center gap-2 rounded-lg bg-var[(--admin-sidebar px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            {saving ? "Saving..." : item ? "Save Changes" : "Create Item"}
          </button>
        </div>
      </form>

      {/* Add Category Popup */}
      {isCategoryModalOpen && (
        <div
          className="fixed inset-0 z-120 flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !savingCategory) {
              setIsCategoryModalOpen(false);
            }
          }}
        >
          <div className="w-full max-w-sm rounded-xl bg(--admin-surface) p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text(--admin-text)">
                  Add Category
                </h3>
                <p className="mt-1 text-xs text(--admin-muted">
                  Create a category to reuse across your items.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                disabled={savingCategory}
                className="cursor-pointer rounded-lg p-2 text(--admin-muted) transition hover:bg(--admin-hover) disabled:opacity-50"
                aria-label="Close category popup"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="space-y-4">
              <div>
                <label
                  htmlFor="new-category-name"
                  className="mb-1.5 block text-sm font-medium text(--admin-text)"
                >
                  Category Name
                </label>

                <input
                  id="new-category-name"
                  autoFocus
                  required
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g. Cookies"
                  className="w-full rounded-lg border border(--admin-border) bg(--admin-surface) px-3 py-2.5 text-sm text(--admin-text) outline-none focus:border(--brand-primary)"
                />
              </div>

              <div>
                <label
                  htmlFor="new-category-description"
                  className="mb-1.5 block text-sm font-medium text(--admin-text)"
                >
                  Description
                  <span className="ml-1 font-normal text(--admin-muted">
                    (Optional)
                  </span>
                </label>

                <textarea
                  id="new-category-description"
                  rows={2}
                  value={newCategoryDescription}
                  onChange={(e) => setNewCategoryDescription(e.target.value)}
                  placeholder="A short description..."
                  className="w-full resize-none rounded-lg border border(--admin-border) bg(--admin-surface) px-3 py-2.5 text-sm text(--admin-text) outline-none focus:border(--brand-primary"
                />
              </div>

              {categoryError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {categoryError}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border(--admin-border) pt-4">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  disabled={savingCategory}
                  className="cursor-pointer rounded-lg border border(--admin-border) px-3 py-2 text-sm font-medium text(--admin-text) hover:bg(--admin-hover)"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={savingCategory}
                  className="cursor-pointer flex items-center gap-2 rounded-lg bg(--admin-sidebar) px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  {savingCategory && (
                    <Loader2 size={15} className="animate-spin" />
                  )}
                  {savingCategory ? "Creating..." : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
