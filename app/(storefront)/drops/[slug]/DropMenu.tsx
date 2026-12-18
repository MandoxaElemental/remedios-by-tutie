"use client";

import { useState, useRef } from "react";
import ProductModal from "./ProductModal";
import { useCart } from "../../components/CartProvider";

export type MenuCategory = {
  id: string;
  name: string;
  displayOrder: number;
};

export type MenuOption = {
  id: string;
  name: string;
  priceAdjustment: number;
};

export type MenuOptionGroup = {
  id: string;
  name: string;
  selectionType: "single" | "multiple";
  isRequired: boolean;
  minSelections: number;
  maxSelections: number | null;
  options: MenuOption[];
};

export type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  imageAlt: string;
  categories: {
    id: string;
    name: string;
  }[];
  displayOrder: number;
  quantityLimit: number | null;
  optionGroups: MenuOptionGroup[];
  allowSpecialInstructions: boolean;
  specialInstructionsLabel: string | null;
  specialInstructionsMaxLength: number | null;
};

type DropMenuProps = {
  items: MenuItem[];
  categories: MenuCategory[];
  dropId: string;
  pickupDates: {
    id: string;
    pickup_date: string;
    pickup_start_time: string;
    pickup_end_time: string;
  }[];
};

export default function DropMenu({
  items,
  categories,
  dropId,
  pickupDates,
}: DropMenuProps) {
  const { addItem } = useCart();
  const [activeCategory, setActiveCategory] = useState("overview");
  const categoryNavRef = useRef<HTMLElement>(null);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const groupedItems = categories
    .map((category) => ({
      ...category,
      items: items.filter((item) =>
        item.categories.some((assigned) => assigned.id === category.id),
      ),
    }))
    .filter((category) => category.items.length > 0);

  const uncategorizedItems = items.filter(
    (item) => item.categories.length === 0,
  );

  const visibleItems =
    activeCategory === "overview"
      ? items
      : items.filter((item) =>
          item.categories.some((category) => category.id === activeCategory),
        );

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-(--storefront-border) bg-white shadow-sm lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)]">
      {/* Menu Topbar */}
      <div className="relative z-30 flex shrink-0 items-center justify-between bg-[#095E8E] px-5 py-4 sm:px-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-white/70">
            Remedios by Tutie
          </p>
          <h2 className="mt-1 text-lg font-semibold text-white">
            Explore the Menu
          </h2>
        </div>
        <div className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/30 text-lg text-white sm:flex">
          ✦
        </div>
      </div>
      {/* Category navigation */}

      {/* Category navigation */}
      <div className="relative z-20 flex shrink-0 items-center gap-2 border-b border-(--storefront-border) bg-white px-3 sm:px-4">
        {/* Left arrow */}
        <button
          type="button"
          aria-label="Scroll categories left"
          onClick={() =>
            categoryNavRef.current?.scrollBy({
              left: -200,
              behavior: "smooth",
            })
          }
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg text-(--brand-primary) transition-colors hover:bg-(--storefront-bg)"
        >
          ←
        </button>

        {/* Category tags */}
        <nav
          ref={categoryNavRef}
          className="flex min-w-0 flex-1 gap-6 overflow-x-auto py-4 scrollbar-none [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            onClick={() => setActiveCategory("overview")}
            className={`cursor-pointer shrink-0 border-b-2 pb-2 text-sm font-medium transition-colors ${
              activeCategory === "overview"
                ? "border-(--brand-primary) text-(--brand-primary)"
                : "border-transparent text-(--storefront-text)/65 hover:text-(--brand-primary)"
            }`}
          >
            Overview
          </button>

          {groupedItems.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setActiveCategory(category.id)}
              className={`cursor-pointer shrink-0 border-b-2 pb-2 text-sm font-medium transition-colors ${
                activeCategory === category.id
                  ? "border-(--brand-primary) text-(--brand-primary)"
                  : "border-transparent text-(--storefront-text)/65 hover:text-(--brand-primary)"
              }`}
            >
              {category.name}
            </button>
          ))}
        </nav>

        {/* Right arrow */}
        <button
          type="button"
          aria-label="Scroll categories right"
          onClick={() =>
            categoryNavRef.current?.scrollBy({
              left: 200,
              behavior: "smooth",
            })
          }
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg text-(--brand-primary) transition-colors hover:bg-(--storefront-bg)"
        >
          →
        </button>
      </div>

      {/* Overview: all products grouped by category */}
      {activeCategory === "overview" ? (
        <div className="min-h-0 flex-1 space-y-10 overflow-y-auto overscroll-contain px-5 py-7 sm:px-6">
          {groupedItems.map((category) => (
            <section key={category.id}>
              <h2 className="mb-5 text-xl font-semibold text-(--storefront-text)">
                {category.name}
              </h2>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {category.items.map((item) => (
                  <ProductCard
                    key={item.id}
                    item={item}
                    onClick={() => setSelectedItem(item)}
                  />
                ))}
              </div>
            </section>
          ))}
          {uncategorizedItems.length > 0 && (
            <section>
              <h2 className="mb-5 text-xl font-semibold text-(--storefront-text)">
                Other Items
              </h2>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {uncategorizedItems.map((item) => (
                  <ProductCard
                    key={item.id}
                    item={item}
                    onClick={() => setSelectedItem(item)}
                  />
                ))}
              </div>
            </section>
          )}
          {items.length === 0 && <EmptyMenu />}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-7 sm:px-6">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {visibleItems.map((item) => (
              <ProductCard
                key={item.id}
                item={item}
                onClick={() => setSelectedItem(item)}
              />
            ))}
          </div>
          {visibleItems.length === 0 && <EmptyMenu />}
        </div>
      )}

      <ProductModal
        item={selectedItem}
        isOpen={selectedItem !== null}
        onClose={() => setSelectedItem(null)}
        onAddToCart={(item, quantity, selections, specialInstructions) => {
          const optionTotal = selections.reduce(
            (total, selection) => total + selection.priceAdjustment,
            0,
          );

          addItem({
            dropId,
            itemId: item.id,
            name: item.name,
            imageUrl: item.imageUrl,
            imageAlt: item.imageAlt,
            unitPrice: item.price + optionTotal,
            quantity,
            quantityLimit: item.quantityLimit,
            selections,
            specialInstructions,
          });
        }}
      />
    </div>
  );
}

function ProductCard({
  item,
  onClick,
}: {
  item: MenuItem;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full cursor-pointer items-center gap-4 overflow-hidden rounded-xl border border-(--storefront-border) bg-white p-3 text-left transition-shadow hover:shadow-md sm:block sm:p-0"
    >
      {/* Product Image */}
      {item.imageUrl ? (
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-(--storefront-bg) sm:h-auto sm:w-full sm:rounded-none sm:aspect-square">
          <img
            src={item.imageUrl}
            alt={item.imageAlt}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
      ) : (
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-(--storefront-bg) sm:aspect-square sm:h-auto sm:w-full sm:rounded-none">
          <span className="px-2 text-center text-xs text-(--storefront-text)/40">
            Image coming soon
          </span>
        </div>
      )}

      {/* Product Details */}
      <div className="min-w-0 flex-1 p-0 sm:p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-(--storefront-text)">
            {item.name}
          </h3>

          <span className="shrink-0 text-sm font-semibold text-(--brand-primary)">
            ${item.price.toFixed(2)}
          </span>
        </div>

        {item.description && (
          <p className="mt-1 line-clamp-2 text-xs text-(--storefront-text)/60">
            {item.description}
          </p>
        )}

        <p className="mt-2 text-xs font-semibold text-(--brand-primary)">
          Add to Cart →
        </p>
      </div>
    </button>
  );
}

function EmptyMenu() {
  return (
    <div className="px-5 py-12 text-center sm:px-6">
      <p className="font-medium text-(--storefront-text)">No items available</p>
      <p className="mt-1 text-sm text-(--storefront-text)/60">
        Please check back soon.
      </p>
    </div>
  );
}
