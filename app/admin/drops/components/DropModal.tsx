"use client";

import { X } from "lucide-react";
import type { Drop } from "../page";
import DropForm from "./DropForm";

type DropModalProps = {
  drop: Drop | null;
  onClose: () => void;
  onSuccess: () => void;
};

export default function DropModal({
  drop,
  onClose,
  onSuccess,
}: DropModalProps) {
  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-(--admin-border) bg-(--admin-surface) shadow-2xl">
        {/* Modal Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-(--admin-border) px-6 py-4">
          <div>
            <h2 className="text-xl font-bold text-(--admin-text)">
              {drop ? "Edit Drop" : "Create a Drop"}
            </h2>

            <p className="mt-1 text-sm text-(--admin-muted)">
              Manage your event, menu, and customer reminders.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-(--admin-hover) hover:text-(--admin-text)"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <DropForm drop={drop} onClose={onClose} onSuccess={onSuccess} />
        </div>
      </div>
    </div>
  );
}
