"use client";

import { useEffect, useState } from "react";
import type { MenuItem } from "./DropMenu";
import Link from "next/link";

type ProductModalProps = {
  item: MenuItem | null;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (
    item: MenuItem,
    quantity: number,
    selections: {
      optionGroupId: string;
      optionId: string;
      groupName: string;
      optionName: string;
      priceAdjustment: number;
    }[],
    specialInstructions: string,
  ) => void;
};

export default function ProductModal({
  item,
  isOpen,
  onClose,
  onAddToCart,
}: ProductModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, string[]>
  >({});
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [showAddedConfirmation, setShowAddedConfirmation] = useState(false);

  const [addedItem, setAddedItem] = useState<{
    name: string;
    quantity: number;
    total: number;
    options: string[];
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuantity(1);
      setSelectedOptions({});
      setSpecialInstructions("");
      setShowAddedConfirmation(false);
      setAddedItem(null);
    }
  }, [isOpen, item?.id]);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (showAddedConfirmation) {
          setShowAddedConfirmation(false);
          setAddedItem(null);
        }
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, showAddedConfirmation]);

  if (!isOpen || !item) return null;

  const maxQuantity = item.quantityLimit ?? 99;

  const selections = item.optionGroups.flatMap((group) =>
    (selectedOptions[group.id] ?? []).flatMap((optionId) => {
      const option = group.options.find((entry) => entry.id === optionId);

      return option
        ? [
            {
              optionGroupId: group.id,
              optionId: option.id,
              groupName: group.name,
              optionName: option.name,
              priceAdjustment: option.priceAdjustment,
            },
          ]
        : [];
    }),
  );

  const selectedPrice = selections.reduce(
    (total, option) => total + option.priceAdjustment,
    item.price,
  );

  const totalPrice = selectedPrice * quantity;

  const validationErrors = item.optionGroups.filter((group) => {
    const count = (selectedOptions[group.id] ?? []).length;
    const minimum = group.isRequired
      ? Math.max(1, group.minSelections)
      : group.minSelections;

    return (
      count < minimum ||
      (group.maxSelections !== null && count > group.maxSelections)
    );
  });

  function toggleOption(
    groupId: string,
    optionId: string,
    selectionType: "single" | "multiple",
    maxSelections: number | null,
  ) {
    setSelectedOptions((current) => {
      const existing = current[groupId] ?? [];

      if (existing.includes(optionId)) {
        return {
          ...current,
          [groupId]: existing.filter((id) => id !== optionId),
        };
      }

      if (selectionType === "single") {
        return { ...current, [groupId]: [optionId] };
      }

      if (maxSelections !== null && existing.length >= maxSelections) {
        return current;
      }

      return {
        ...current,
        [groupId]: [...existing, optionId],
      };
    });
  }

  function handleAddToCart() {
    if (!item || validationErrors.length > 0) return;

    // Add the item using the existing cart functionality.
    onAddToCart(item, quantity, selections, specialInstructions);

    // Save details for the confirmation popup.
    setAddedItem({
      name: item.name,
      quantity,
      total: totalPrice,
      options: selections.map(
        (selection) => `${selection.groupName}: ${selection.optionName}`,
      ),
    });

    // Show confirmation without closing the product modal.
    setShowAddedConfirmation(true);
  }

  function handleContinueShopping() {
    setShowAddedConfirmation(false);
    setAddedItem(null);
    onClose();
  }

  return (
    <>
      {/* Product Modal */}
      <div
        className="fixed inset-0 z-100 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <div
          role="dialog"
          aria-modal={!showAddedConfirmation}
          aria-labelledby="product-modal-title"
          className="flex max-h-[95dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl"
        >
          <div className="flex shrink-0 items-center justify-between bg-[#095E8E] px-5 py-4">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-2xl text-white transition hover:bg-white/15"
            >
              ×
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {item.imageUrl ? (
              <div className="aspect-4/5 sm:aspect-video overflow-hidden bg-(--storefront-bg)">
                <img
                  src={item.imageUrl}
                  alt={item.imageAlt}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="flex aspect-4/5 sm:aspect-video items-center justify-center bg-(--storefront-bg)">
                <span className="text-sm text-(--storefront-text)/50">
                  Image coming soon
                </span>
              </div>
            )}

            <div className="space-y-6 p-5 sm:p-6">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <h3
                    id="product-modal-title"
                    className="text-xl font-semibold text-(--storefront-text)"
                  >
                    {item.name}
                  </h3>

                  <span className="shrink-0 text-lg font-semibold text-(--brand-primary)">
                    ${item.price.toFixed(2)}
                  </span>
                </div>

                {item.description && (
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-(--storefront-text)/70">
                    {item.description}
                  </p>
                )}
              </div>

              {item.optionGroups.map((group) => {
                const selected = selectedOptions[group.id] ?? [];
                const minimum = group.isRequired
                  ? Math.max(1, group.minSelections)
                  : group.minSelections;

                return (
                  <section
                    key={group.id}
                    className="border-t border-(--storefront-border) pt-5"
                  >
                    <div className="mb-3">
                      <h4 className="font-semibold text-(--storefront-text)">
                        {group.name}
                      </h4>

                      <p className="mt-1 text-xs text-(--storefront-text)/60">
                        {group.selectionType === "single"
                          ? "Choose one"
                          : "Choose your options"}
                        {minimum > 0 && ` · Minimum ${minimum}`}
                        {group.maxSelections !== null &&
                          ` · Maximum ${group.maxSelections}`}
                        {group.isRequired && " · Required"}
                      </p>
                    </div>

                    <div className="space-y-3">
                      {group.options.map((option) => {
                        const isSelected = selected.includes(option.id);

                        return (
                          <label
                            key={option.id}
                            className="flex cursor-pointer items-center justify-between gap-3"
                          >
                            <span className="flex items-center gap-3 text-sm text-(--storefront-text)">
                              <input
                                type={
                                  group.selectionType === "single"
                                    ? "radio"
                                    : "checkbox"
                                }
                                name={`option-${group.id}`}
                                checked={isSelected}
                                onChange={() =>
                                  toggleOption(
                                    group.id,
                                    option.id,
                                    group.selectionType,
                                    group.maxSelections,
                                  )
                                }
                                className="h-4 w-4 accent-[#095E8E]"
                              />
                              {option.name}
                            </span>

                            {option.priceAdjustment !== 0 && (
                              <span className="text-sm text-(--storefront-text)/65">
                                {option.priceAdjustment > 0 ? "+" : "−"}$
                                {Math.abs(option.priceAdjustment).toFixed(2)}
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>

                    {validationErrors.some(
                      (error) => error.id === group.id,
                    ) && (
                      <p className="mt-3 text-xs text-red-600">
                        Please make the required selections for this group.
                      </p>
                    )}
                  </section>
                );
              })}

              {item.allowSpecialInstructions && (
                <section className="border-t border-(--storefront-border) pt-5">
                  <label
                    htmlFor="special-instructions"
                    className="font-semibold text-(--storefront-text)"
                  >
                    {item.specialInstructionsLabel || "Special Instructions"}
                  </label>

                  <textarea
                    id="special-instructions"
                    value={specialInstructions}
                    onChange={(event) =>
                      setSpecialInstructions(event.target.value)
                    }
                    maxLength={item.specialInstructionsMaxLength ?? undefined}
                    rows={3}
                    placeholder="Let us know if you have any special requests..."
                    className="mt-3 w-full resize-y rounded-xl border border-(--storefront-border) px-4 py-3 text-sm text-(--storefront-text) outline-none transition focus:border-(--brand-primary)"
                  />

                  {item.specialInstructionsMaxLength && (
                    <p className="mt-1 text-right text-xs text-(--storefront-text)/50">
                      {specialInstructions.length} /{" "}
                      {item.specialInstructionsMaxLength}
                    </p>
                  )}
                </section>
              )}

              <section className="border-t border-(--storefront-border) pt-5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-(--storefront-text)">
                    Quantity
                  </span>

                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((current) => Math.max(1, current - 1))
                      }
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-(--storefront-border) text-lg disabled:opacity-40"
                    >
                      −
                    </button>

                    <span className="min-w-5 text-center font-semibold tabular-nums">
                      {quantity}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((current) =>
                          Math.min(maxQuantity, current + 1),
                        )
                      }
                      disabled={quantity >= maxQuantity}
                      aria-label="Increase quantity"
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-(--storefront-border) text-lg disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>

                {item.quantityLimit !== null && (
                  <p className="mt-2 text-right text-xs text-(--storefront-text)/55">
                    Maximum {item.quantityLimit} per order
                  </p>
                )}
              </section>
            </div>
          </div>

          <div className="shrink-0 border-t border-(--storefront-border) bg-white p-5 sm:px-6">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={maxQuantity < 1 || validationErrors.length > 0}
              className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-[#095E8E] px-5 py-4 font-semibold text-white transition hover:bg-[#074D75] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Add to Cart</span>
              <span>${totalPrice.toFixed(2)}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Added to Cart Confirmation */}
      {showAddedConfirmation && addedItem && (
        <div className="fixed inset-0 z-110 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="added-confirmation-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#095E8E]/10">
              <span className="text-2xl font-bold text-[#095E8E]">✓</span>
            </div>

            <h2
              id="added-confirmation-title"
              className="mt-4 text-center text-xl font-bold text-[#095E8E]"
            >
              Added to Your Cart!
            </h2>

            <div className="mt-5 rounded-xl bg-[#FAF6EE] p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-[#25313A]">
                    {addedItem.name}
                  </p>
                  <p className="mt-1 text-sm text-[#25313A]/65">
                    Quantity: {addedItem.quantity}
                  </p>
                </div>

                <p className="shrink-0 font-semibold text-[#095E8E]">
                  ${addedItem.total.toFixed(2)}
                </p>
              </div>

              {addedItem.options.length > 0 && (
                <div className="mt-3 border-t border-[#E5E0D8] pt-3">
                  {addedItem.options.map((option, index) => (
                    <p key={index} className="mt-1 text-sm text-[#25313A]/70">
                      {option}
                    </p>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 space-y-3">
              <Link
                href="/cart"
                onClick={() => {
                  setShowAddedConfirmation(false);
                  setAddedItem(null);
                  onClose();
                }}
                className="block w-full rounded-full bg-[#095E8E] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#074D75]"
              >
                Checkout
              </Link>

              <button
                type="button"
                onClick={handleContinueShopping}
                className="w-full cursor-pointer rounded-full border border-[#095E8E] px-5 py-3 text-sm font-semibold text-[#095E8E] transition hover:bg-[#FAF6EE]"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
