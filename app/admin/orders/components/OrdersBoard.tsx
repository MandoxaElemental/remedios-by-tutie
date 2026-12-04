"use client";

import { useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  PackageCheck,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import OrderTicket from "./OrderTicket";
import type { Order } from "../page";

type OrdersBoardProps = {
  initialOrders: Order[];
};

type OrderView = "open" | "done";

export default function OrdersBoard({ initialOrders }: OrdersBoardProps) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [activeView, setActiveView] = useState<OrderView>("open");
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadingOrderId, setLoadingOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sliderRef = useRef<HTMLDivElement>(null);
  const supabase = useMemo(() => createClient(), []);

  const openOrders = orders.filter(
    (order) => order.status !== "completed" && order.status !== "cancelled",
  );

  const doneOrders = orders.filter((order) => order.status === "completed");

  const visibleOrders = activeView === "open" ? openOrders : doneOrders;

  const changeView = (view: OrderView) => {
    setActiveView(view);
    setActiveIndex(0);
    setError(null);

    sliderRef.current?.scrollTo({
      left: 0,
      behavior: "smooth",
    });
  };

  const navigate = (direction: "previous" | "next") => {
    if (!sliderRef.current) return;

    const nextIndex =
      direction === "next"
        ? Math.min(activeIndex + 1, visibleOrders.length - 1)
        : Math.max(activeIndex - 1, 0);

    setActiveIndex(nextIndex);

    const ticket = sliderRef.current.children[nextIndex] as
      | HTMLElement
      | undefined;

    ticket?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  };

  const handleScroll = () => {
    if (!sliderRef.current) return;

    const container = sliderRef.current;
    const children = Array.from(container.children) as HTMLElement[];

    if (!children.length) return;

    const containerCenter =
      container.getBoundingClientRect().left + container.clientWidth / 2;

    let closestIndex = 0;
    let closestDistance = Infinity;

    children.forEach((child, index) => {
      const childCenter =
        child.getBoundingClientRect().left + child.clientWidth / 2;

      const distance = Math.abs(containerCenter - childCenter);

      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    });

    setActiveIndex(closestIndex);
  };

  const handlePacked = async (orderId: string) => {
    setLoadingOrderId(orderId);
    setError(null);

    const { error: updateError } = await supabase
      .from("orders")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    if (updateError) {
      console.error("Error completing order:", updateError);
      setError("Couldn't mark this order as packed. Please try again.");
      setLoadingOrderId(null);
      return;
    }

    setOrders((currentOrders) =>
      currentOrders.map((order) =>
        order.id === orderId
          ? {
              ...order,
              status: "completed",
              completed_at: new Date().toISOString(),
            }
          : order,
      ),
    );

    setActiveIndex(0);
    setLoadingOrderId(null);

    sliderRef.current?.scrollTo({
      left: 0,
      behavior: "smooth",
    });
  };

  const openCount = openOrders.length;
  const doneCount = doneOrders.length;

  return (
    <div className="space-y-6">
      {/* Open / Done navigation */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex rounded-xl bg-(--admin-hover) p-1">
          <button
            type="button"
            onClick={() => changeView("open")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
              activeView === "open"
                ? "bg-(--admin-surface) text-(--admin-text) shadow-sm"
                : "text-(--admin-muted) hover:text-(--admin-text)"
            }`}
          >
            <ClipboardList size={16} />
            Open
            <span className="rounded-full bg-(--brand-primary)/10 px-2 py-0.5 text-xs text-(--brand-primary)">
              {openCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => changeView("done")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
              activeView === "done"
                ? "bg-(--admin-surface) text-(--admin-text) shadow-sm"
                : "text-(--admin-muted) hover:text-(--admin-text)"
            }`}
          >
            <PackageCheck size={16} />
            Done
            <span className="rounded-full bg-(--admin-hover) px-2 py-0.5 text-xs text-(--admin-muted)">
              {doneCount}
            </span>
          </button>
        </div>

        {/* Ticket navigation */}
        {visibleOrders.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-xs tabular-nums text-(--admin-muted)">
              {activeIndex + 1} / {visibleOrders.length}
            </span>

            <button
              type="button"
              onClick={() => navigate("previous")}
              disabled={activeIndex === 0}
              className="rounded-lg border border-(--admin-border) p-2 text-(--admin-text) transition hover:bg-(--admin-hover) disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Previous order"
            >
              <ChevronLeft size={18} />
            </button>

            <button
              type="button"
              onClick={() => navigate("next")}
              disabled={activeIndex >= visibleOrders.length - 1}
              className="rounded-lg border border-(--admin-border) p-2 text-(--admin-text) transition hover:bg-(--admin-hover) disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Next order"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Tickets */}
      {visibleOrders.length > 0 ? (
        <div
          ref={sliderRef}
          onScroll={handleScroll}
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth pb-4"
          style={{
            scrollbarWidth: "none",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {visibleOrders.map((order) => (
            <div
              key={order.id}
              className="w-full min-w-full snap-center sm:min-w-[calc(100%-2rem)] lg:min-w-[calc(50%-0.625rem)]"
            >
              <OrderTicket
                order={order}
                isDone={activeView === "done"}
                isLoading={loadingOrderId === order.id}
                onMarkPacked={() => handlePacked(order.id)}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-(--admin-border) bg-(--admin-surface) px-6 text-center">
          <div className="mb-4 rounded-full bg-(--admin-hover) p-4">
            {activeView === "open" ? (
              <ClipboardList size={28} className="text-(--admin-muted)" />
            ) : (
              <PackageCheck size={28} className="text-(--admin-muted)" />
            )}
          </div>

          <h3 className="font-semibold text-(--admin-text)">
            {activeView === "open" ? "No open orders" : "No completed orders"}
          </h3>

          <p className="mt-1 max-w-sm text-sm text-(--admin-muted)">
            {activeView === "open"
              ? "New customer orders will appear here when they come in."
              : "Orders marked as packed will appear here."}
          </p>
        </div>
      )}
    </div>
  );
}
