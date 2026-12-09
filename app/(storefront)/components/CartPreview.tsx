"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ShoppingBag, X } from "lucide-react";
import { useCart } from "./CartProvider";

export default function CartPreview() {
  const [isOpen, setIsOpen] = useState(false);

  const cartPreviewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        cartPreviewRef.current &&
        !cartPreviewRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);
  const { items, itemCount, subtotal } = useCart();

  const formatPrice = (price: number) =>
    price.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
    });

  return (
    <div ref={cartPreviewRef} className="relative">
      {/* Cart Trigger */}
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={`Shopping cart, ${itemCount} items`}
        className="relative flex cursor-pointer items-center gap-2 text-[#095E8E] transition hover:text-[#317DA2]"
      >
        <ShoppingBag size={23} strokeWidth={1.7} />

        {itemCount > 0 && (
          <span className="absolute -right-3 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E6582D] px-1 text-[10px] font-bold text-white">
            {itemCount}
          </span>
        )}
      </button>

      {/* Cart Dropdown */}
      {isOpen && (
        <div className="absolute right-0 top-full z-60 mt-4 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-xl border border-[#E5E0D8] bg-white shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#E5E0D8] bg-[#095E8E] px-5 py-4">
            <div>
              <h2 className="font-semibold text-white">Your Cart</h2>
              <p className="text-xs text-white/60">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close cart preview"
              className="cursor-pointer rounded-full p-1 text-white/60 transition hover:bg-white/20"
            >
              <X size={19} />
            </button>
          </div>

          {/* Cart Contents */}
          {items.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <ShoppingBag size={30} className="mx-auto text-[#095E8E]/40" />

              <p className="mt-3 font-medium text-[#25313A]">
                Your cart is empty
              </p>

              <p className="mt-1 text-sm text-[#25313A]/60">
                Explore the menu and find something delicious.
              </p>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="mt-5 cursor-pointer text-sm font-semibold text-[#095E8E] hover:text-[#317DA2]"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <>
              <div className="max-h-[55vh] space-y-4 overflow-y-auto px-5 py-4">
                {items.map((item) => (
                  <div key={item.id} className="flex gap-3">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.imageAlt}
                        className="h-16 w-16 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-[#FAF6EE]">
                        <ShoppingBag size={22} className="text-[#095E8E]/40" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#25313A]">
                          {item.name}
                        </h3>

                        <span className="shrink-0 text-sm font-semibold text-[#095E8E]">
                          {formatPrice(item.unitPrice * item.quantity)}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-[#25313A]/60">
                        Qty: {item.quantity}
                      </p>

                      {item.selections.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {item.selections.map((selection) => (
                            <p
                              key={selection.optionId}
                              className="text-xs text-[#25313A]/65"
                            >
                              {selection.groupName}: {selection.optionName}
                            </p>
                          ))}
                        </div>
                      )}

                      {item.specialInstructions && (
                        <p className="mt-1 text-xs text-[#25313A]/60">
                          Note: {item.specialInstructions}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Subtotal and Actions */}
              <div className="border-t border-[#E5E0D8] bg-[#FAF6EE] px-5 py-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#25313A]">Subtotal</span>

                  <span className="text-lg font-bold text-[#095E8E]">
                    {formatPrice(subtotal)}
                  </span>
                </div>

                <Link
                  href="/cart"
                  onClick={() => setIsOpen(false)}
                  className="mt-4 block rounded-full bg-[#095E8E] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#074D75]"
                >
                  View Cart
                </Link>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="mt-3 w-full cursor-pointer text-sm font-medium text-[#095E8E] hover:text-[#317DA2]"
                >
                  Continue Shopping
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
