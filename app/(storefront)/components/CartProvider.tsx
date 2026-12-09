"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type CartSelection = {
  optionGroupId: string;
  optionId: string;
  groupName: string;
  optionName: string;
  priceAdjustment: number;
};

export type CartItem = {
  id: string;
  dropId: string;
  itemId: string;
  name: string;
  imageUrl: string | null;
  imageAlt: string;
  unitPrice: number;
  quantity: number;
  quantityLimit: number | null;
  selections: CartSelection[];
  specialInstructions: string;
};

export type CartPickup = {
  pickupDate: string;
  pickupTime: string;
  pickupStartTime: string;
  pickupEndTime: string;
};

type AddCartItemInput = Omit<CartItem, "id">;

type CartContextType = {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  addItem: (item: AddCartItemInput) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  pickup: CartPickup | null;
  setPickup: (pickup: CartPickup | null) => void;
};

const CartContext = createContext<CartContextType | null>(null);

const STORAGE_KEY = "remedios-shopping-cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [pickup, setPickup] = useState<CartPickup | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load saved cart
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(STORAGE_KEY);

      if (savedCart) {
        const parsedCart = JSON.parse(savedCart);

        // Support both the old array format and the new object format.
        if (Array.isArray(parsedCart)) {
          setItems(parsedCart);
        } else if (parsedCart && typeof parsedCart === "object") {
          setItems(Array.isArray(parsedCart.items) ? parsedCart.items : []);
          setPickup(parsedCart.pickup ?? null);
        }
      }
    } catch {
      console.error("Unable to load saved cart.");
    }

    setIsLoaded(true);
  }, []);

  // Save cart whenever it changes
  // Save cart and pickup selection whenever they change
  useEffect(() => {
    if (!isLoaded) return;

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          items,
          pickup,
        }),
      );
    } catch {
      console.error("Unable to save cart.");
    }
  }, [items, pickup, isLoaded]);
  const addItem = useCallback((newItem: AddCartItemInput) => {
    setItems((currentItems) => {
      const requestedQuantity = Math.floor(newItem.quantity);

      if (!Number.isFinite(requestedQuantity) || requestedQuantity < 1) {
        return currentItems;
      }

      const maxQuantity = newItem.quantityLimit ?? 99;
      const existingIndex = currentItems.findIndex((item) => {
        return (
          item.itemId === newItem.itemId &&
          item.dropId === newItem.dropId &&
          item.specialInstructions === newItem.specialInstructions &&
          JSON.stringify(item.selections) === JSON.stringify(newItem.selections)
        );
      });

      if (existingIndex !== -1) {
        return currentItems.map((item, index) => {
          if (index !== existingIndex) return item;

          const maxQuantity = item.quantityLimit ?? 99;

          return {
            ...item,
            quantity: Math.min(item.quantity + requestedQuantity, maxQuantity),
          };
        });
      }

      return [
        ...currentItems,
        {
          ...newItem,
          quantity: Math.min(requestedQuantity, maxQuantity),
          id: crypto.randomUUID(),
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((id: string, quantity: number) => {
    setItems((currentItems) =>
      currentItems
        .map((item) => {
          if (item.id !== id) return item;

          return {
            ...item,
            quantity: Math.min(quantity, item.quantityLimit ?? 99),
          };
        })
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((currentItems) => currentItems.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setPickup(null);
  }, []);

  const itemCount = items.reduce((total, item) => total + item.quantity, 0);

  const subtotal = items.reduce(
    (total, item) => total + item.unitPrice * item.quantity,
    0,
  );

  const value = useMemo(
    () => ({
      items,
      itemCount,
      subtotal,
      pickup,
      setPickup,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      items,
      itemCount,
      subtotal,
      pickup,
      setPickup,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
