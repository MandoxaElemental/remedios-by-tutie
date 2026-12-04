"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  PackageCheck,
  Truck,
  Loader2,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import type { Order, OrderItem } from "../page";

type OrderTicketProps = {
  order: Order;
  isDone: boolean;
  isLoading: boolean;
  onMarkPacked: () => void;
};

export default function OrderTicket({
  order,
  isDone,
  isLoading,
  onMarkPacked,
}: OrderTicketProps) {
  const [items, setItems] = useState<OrderItem[]>(order.order_items ?? []);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  const packedCount = items.filter((item) => item.is_packed).length;
  const totalCount = items.length;

  const toggleItem = async (item: OrderItem) => {
    if (isDone || updatingItemId) return;

    const newPackedState = !item.is_packed;

    setUpdatingItemId(item.id);
    setError(null);

    const { error: updateError } = await supabase
      .from("order_items")
      .update({ is_packed: newPackedState })
      .eq("id", item.id);

    if (updateError) {
      console.error("Error updating packed item:", updateError);
      setError("Couldn't update this item. Please try again.");
      setUpdatingItemId(null);
      return;
    }

    setItems((currentItems) =>
      currentItems.map((currentItem) =>
        currentItem.id === item.id
          ? { ...currentItem, is_packed: newPackedState }
          : currentItem,
      ),
    );

    setUpdatingItemId(null);
  };

  const formatDate = (date: string | null) => {
    if (!date) return "Date not set";

    return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatTime = (time: string | null) => {
    if (!time) return null;

    const [hours, minutes] = time.split(":").map(Number);
    const date = new Date();

    date.setHours(hours, minutes, 0, 0);

    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const pickupTime =
    order.pickup_start_time && order.pickup_end_time
      ? `${formatTime(order.pickup_start_time)} – ${formatTime(
          order.pickup_end_time,
        )}`
      : null;

  const deliveryAddress = [
    order.delivery_address_line1,
    order.delivery_address_line2,
    [order.delivery_city, order.delivery_state, order.delivery_postal_code]
      .filter(Boolean)
      .join(", "),
    order.delivery_country,
  ]
    .filter(Boolean)
    .join(", ");

  const location =
    order.fulfillment_type === "pickup"
      ? order.pickup_location
      : deliveryAddress;

  return (
    <div className="overflow-hidden rounded-2xl border border-(--admin-border) bg-(--admin-surface) shadow-sm">
      {/* Ticket Header */}
      <div className="border-b border-(--admin-border) p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-(--admin-muted)">
              Customer
            </p>

            <h2 className="mt-1 truncate text-xl font-bold text-(--admin-text)">
              {order.customer_name}
            </h2>

            <p className="mt-1 text-sm text-(--admin-muted)">
              {order.customer_phone}
            </p>
          </div>

          <span
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
              isDone
                ? "bg-green-100 text-green-700"
                : "bg-blue-100 text-blue-700"
            }`}
          >
            {isDone ? "Packed" : order.status.replaceAll("_", " ")}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-(--admin-muted)">Order Number</p>
            <p className="mt-1 font-semibold text-(--admin-text)">
              {order.order_number}
            </p>
          </div>

          <div>
            <p className="text-xs text-(--admin-muted)">Order Date</p>
            <p className="mt-1 font-semibold text-(--admin-text)">
              {formatDate(order.created_at.split("T")[0])}
            </p>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <p className="text-xs text-(--admin-muted)">
              {order.fulfillment_type === "pickup"
                ? "Pickup Time"
                : "Delivery Date"}
            </p>

            <p className="mt-1 flex items-center gap-1.5 font-semibold text-(--admin-text)">
              <Clock size={15} className="text-(--admin-muted)" />
              {order.fulfillment_type === "pickup"
                ? pickupTime || "Not set"
                : formatDate(order.pickup_date)}
            </p>
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-(--admin-text)">Order Items</h3>

            <p className="mt-1 text-xs text-(--admin-muted)">
              Check off each item as it is prepared.
            </p>
          </div>

          <span className="shrink-0 rounded-full bg-(--admin-hover) px-3 py-1 text-xs font-semibold text-(--admin-muted)">
            {packedCount} / {totalCount} packed
          </span>
        </div>

        {/* Progress */}
        <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-(--admin-hover)">
          <div
            className="h-full rounded-full bg-(--brand-primary) transition-all"
            style={{
              width: `${
                totalCount > 0 ? (packedCount / totalCount) * 100 : 0
              }%`,
            }}
          />
        </div>

        <div className="divide-y divide-(--admin-border)">
          {items.map((item) => {
            const isUpdating = updatingItemId === item.id;

            return (
              <button
                key={item.id}
                type="button"
                disabled={isDone || !!updatingItemId}
                onClick={() => toggleItem(item)}
                className="flex w-full items-center gap-3 py-3 text-left transition hover:bg-(--admin-hover)/50 disabled:cursor-default"
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                    item.is_packed
                      ? "border-(--brand-primary) bg-(--brand-primary) text-white"
                      : "border-(--admin-border) bg-(--admin-surface) text-transparent"
                  }`}
                >
                  {isUpdating ? (
                    <Loader2
                      size={14}
                      className="animate-spin text-(--admin-muted)"
                    />
                  ) : (
                    <Check size={15} strokeWidth={3} />
                  )}
                </span>

                <span
                  className={`min-w-0 flex-1 text-sm font-medium ${
                    item.is_packed
                      ? "text-(--admin-muted) line-through"
                      : "text-(--admin-text)"
                  }`}
                >
                  {item.item_name}
                </span>

                <span className="shrink-0 text-sm font-semibold text-(--admin-muted)">
                  × {item.quantity}
                </span>
              </button>
            );
          })}

          {items.length === 0 && (
            <p className="py-5 text-center text-sm text-(--admin-muted)">
              No items found for this order.
            </p>
          )}
        </div>

        {/* Special instructions */}
        {items.some((item) => item.special_instructions) && (
          <div className="mt-4 space-y-3">
            {items
              .filter((item) => item.special_instructions)
              .map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg bg-(--admin-hover) p-3"
                >
                  <p className="text-xs font-semibold text-(--admin-text)">
                    {item.item_name} — Special Instructions
                  </p>

                  <p className="mt-1 text-sm text-(--admin-muted)">
                    {item.special_instructions}
                  </p>
                </div>
              ))}
          </div>
        )}

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </div>

      {/* Location Footer */}
      <div className="border-t border-(--admin-border) bg-(--admin-hover)/40 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-(--admin-surface) p-2 text-(--brand-primary)">
            {order.fulfillment_type === "pickup" ? (
              <MapPin size={19} />
            ) : (
              <Truck size={19} />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-(--admin-muted)">
              {order.fulfillment_type === "pickup"
                ? "Pickup Location"
                : "Delivery Address"}
            </p>

            <p className="mt-1 text-sm font-medium text-(--admin-text)">
              {location || "Location not provided"}
            </p>

            {order.fulfillment_type === "delivery" &&
              order.delivery_instructions && (
                <p className="mt-2 text-sm text-(--admin-muted)">
                  {order.delivery_instructions}
                </p>
              )}
          </div>
        </div>

        {order.customer_notes && (
          <div className="mt-4 rounded-lg border border-(--admin-border) bg-(--admin-surface) p-3">
            <p className="text-xs font-semibold text-(--admin-text)">
              Customer Notes
            </p>

            <p className="mt-1 text-sm text-(--admin-muted)">
              {order.customer_notes}
            </p>
          </div>
        )}

        {/* Mark as Packed */}
        {!isDone ? (
          <button
            type="button"
            onClick={onMarkPacked}
            disabled={isLoading}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-(--brand-primary) px-5 py-3 font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Updating Order...
              </>
            ) : (
              <>
                <PackageCheck size={18} />
                Mark as Packed
              </>
            )}
          </button>
        ) : (
          <div className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-green-50 px-5 py-3 font-semibold text-green-700">
            <CheckCircle2 size={18} />
            Order Packed
          </div>
        )}
      </div>
    </div>
  );
}
