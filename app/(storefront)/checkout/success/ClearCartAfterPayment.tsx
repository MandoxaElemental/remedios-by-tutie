"use client";

import { useEffect } from "react";
import { useCart } from "@/app/(storefront)/components/CartProvider";

export default function ClearCartAfterPayment() {
  const { clearCart } = useCart();

  useEffect(() => {
    clearCart();
  }, [clearCart]);

  return null;
}
