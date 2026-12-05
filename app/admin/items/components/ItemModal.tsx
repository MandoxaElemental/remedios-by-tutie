"use client";

import { X } from "lucide-react";
import ItemForm from "./ItemForm";
import type { Item } from "../page";

type ItemModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  item?: Item | null;
};

export default function ItemModal({
  isOpen,
  onClose,
  onSuccess,
  item,
}: ItemModalProps) {
  if (!isOpen) return null;

  const isEditing = Boolean(item);

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {" "}
        {/* Header */}
        <div className="flex items-center justify-between border-b border-(--admin-border) px-6 py-5">
          <div>
            <h2 className="text-xl font-semibold text-(--admin-text)">
              {isEditing ? "Edit Item" : "Add New Item"}
            </h2>
            <p className="mt-1 text-sm text-(--admin-muted)">
              {isEditing
                ? "Update your bakery product details."
                : "Add a new product to your bakery catalog."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-(--admin-hover)"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>
        {/* Form */}
        <div className="overflow-y-auto p-6">
          <ItemForm
            item={item ?? null}
            onCancel={onClose}
            onSuccess={onSuccess}
          />
        </div>
      </div>
    </div>
  );
}
