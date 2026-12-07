"use client";

import { useEffect, useState } from "react";

import {
  CalendarDays,
  MapPin,
  Plus,
  ShoppingBasket,
  Clock,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Drop } from "../page";
import DropPickupDateEditor, { PickupDate } from "./DropPickupDateEditor";
import DropMenuModal, { type DropMenuItem } from "./DropMenuModal";
import { DropLocationModal, type PickupLocation } from "./DropLocationModal";
import DropReminderEditor, { type DropReminder } from "./DropReminderEditor";
import DropImageUploader from "./DropImageUploader";
type DropFormProps = {
  drop: Drop | null;
  onClose: () => void;
  onSuccess: () => void;
};

type Section = "info" | "menu" | "schedule";

function toLocalDateTimeInput(value: string | null) {
  if (!value) return "";

  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function toIsoOrNull(value: string) {
  return value ? new Date(value).toISOString() : null;
}

export default function DropForm({ drop, onClose, onSuccess }: DropFormProps) {
  const [activeSection, setActiveSection] = useState<Section>("info");
  const [bannerImagePath, setBannerImagePath] = useState<string | null>(null);
  const [bannerImageUrl, setBannerImageUrl] = useState<string | null>(null);
  const [title, setTitle] = useState(drop?.name ?? "");
  const [description, setDescription] = useState(drop?.description ?? "");
  const [pickupDates, setPickupDates] = useState<PickupDate[]>([]);
  const [pickupLocation, setPickupLocation] = useState("");
  const [pickupLocationId, setPickupLocationId] = useState<string | null>(null);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [orderOpensAt, setOrderOpensAt] = useState("");
  const [orderClosesAt, setOrderClosesAt] = useState("");
  const [menuItems, setMenuItems] = useState<DropMenuItem[]>([]);
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [reminders, setReminders] = useState<DropReminder[]>([]);
  const sections: { id: Section; label: string }[] = [
    { id: "info", label: "Info" },
    { id: "menu", label: "Menu" },
    { id: "schedule", label: "Schedule" },
  ];

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadDropData() {
      setSaveError("");

      if (!drop) {
        setTitle("");
        setDescription("");
        setBannerImagePath(null);
        setBannerImageUrl(null);
        setPickupDates([]);
        setPickupLocation("");
        setPickupLocationId(null);
        setOrderOpensAt("");
        setOrderClosesAt("");
        setMenuItems([]);
        setReminders([]);
        return;
      }

      const supabase = createClient();

      setTitle(drop.name ?? "");
      setDescription(drop.description ?? "");
      setBannerImagePath(drop.banner_image_path ?? null);
      setPickupLocation(drop.pickup_location ?? "");
      setPickupLocationId(drop.pickup_location_id ?? null);

      setOrderOpensAt(toLocalDateTimeInput(drop.order_opens_at));
      setOrderClosesAt(toLocalDateTimeInput(drop.order_closes_at));

      if (drop.banner_image_path) {
        const { data } = supabase.storage
          .from("drop-images")
          .getPublicUrl(drop.banner_image_path);

        console.log("Banner image path:", drop.banner_image_path);
        console.log("Banner public URL:", data.publicUrl);

        setBannerImageUrl(data.publicUrl);
      } else {
        console.log("No banner image path saved for this drop.");
        setBannerImageUrl(null);
      }

      try {
        // 1. Load pickup dates.
        const { data: pickupData, error: pickupError } = await supabase
          .from("drop_pickup_dates")
          .select("*")
          .eq("drop_id", drop.id)
          .order("pickup_date", { ascending: true });

        if (pickupError) throw pickupError;

        if (cancelled) return;

        if (pickupData && pickupData.length > 0) {
          setPickupDates(
            pickupData.map((date) => ({
              id: date.id,
              pickup_date: date.pickup_date,
              pickup_start_time: date.pickup_start_time,
              pickup_end_time: date.pickup_end_time,
            })),
          );
        } else if (drop.pickup_date) {
          setPickupDates([
            {
              id: `legacy-${drop.id}`,
              pickup_date: drop.pickup_date,
              pickup_start_time: drop.pickup_start_time ?? "10:00",
              pickup_end_time: drop.pickup_end_time ?? "14:00",
            },
          ]);
        } else {
          setPickupDates([]);
        }

        // 2. Load menu item associations.
        const { data: dropItemData, error: dropItemsError } = await supabase
          .from("drop_items")
          .select("item_id, display_order")
          .eq("drop_id", drop.id)
          .order("display_order", { ascending: true });

        if (dropItemsError) throw dropItemsError;

        if (cancelled) return;

        if (dropItemData && dropItemData.length > 0) {
          const itemIds = dropItemData.map((entry) => entry.item_id);

          const { data: itemData, error: itemsError } = await supabase
            .from("items")
            .select(
              `
            id,
            name,
            description,
            base_price,
            item_images (
              storage_path,
              is_primary
            )
          `,
            )
            .in("id", itemIds);

          if (itemsError) throw itemsError;

          const itemMap = new Map(
            (itemData ?? []).map((item) => {
              const images = item.item_images ?? [];
              const primaryImage =
                images.find((image) => image.is_primary) ?? images[0];

              const imageUrl = primaryImage?.storage_path
                ? supabase.storage
                    .from("product-images")
                    .getPublicUrl(primaryImage.storage_path).data.publicUrl
                : null;

              return [
                item.id,
                {
                  id: item.id,
                  name: item.name,
                  description: item.description,
                  base_price: Number(item.base_price),
                  image_url: imageUrl,
                } satisfies DropMenuItem,
              ];
            }),
          );

          setMenuItems(
            dropItemData
              .map((entry) => itemMap.get(entry.item_id))
              .filter((item): item is DropMenuItem => Boolean(item)),
          );
        } else {
          setMenuItems([]);
        }

        // 3. Load reminders.
        const { data: reminderData, error: remindersError } = await supabase
          .from("drop_reminders")
          .select("id, message, scheduled_at")
          .eq("drop_id", drop.id)
          .order("scheduled_at", { ascending: true });

        if (remindersError) throw remindersError;

        if (cancelled) return;

        setReminders(
          (reminderData ?? []).map((reminder) => ({
            id: reminder.id,
            message: reminder.message ?? "",
            scheduled_at: toLocalDateTimeInput(reminder.scheduled_at),
          })),
        );
      } catch (error) {
        console.error("Error loading drop details:", error);

        if (!cancelled) {
          setSaveError(
            error instanceof Error
              ? error.message
              : "Couldn't load all the drop details.",
          );
        }
      }
    }

    loadDropData();

    return () => {
      cancelled = true;
    };
  }, [drop]);

  function formatPreviewDate(date?: string) {
    if (!date) return "Pickup date";

    return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }

  function formatPreviewTime(time?: string) {
    if (!time) return "";

    const [hours, minutes] = time.split(":").map(Number);
    const date = new Date();
    date.setHours(hours, minutes, 0, 0);

    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  async function saveDrop(mode: "draft" | "publish" = "draft") {
    setSaveError("");

    // Title is required for both drafts and published drops.
    if (!title.trim()) {
      setSaveError("Please enter a title for your drop.");
      setActiveSection("info");
      return;
    }

    // Additional validation before publishing.
    if (mode === "publish") {
      if (pickupDates.length === 0) {
        setSaveError("Please add at least one pickup date.");
        setActiveSection("info");
        return;
      }

      const invalidPickupDate = pickupDates.some(
        (date) =>
          !date.pickup_date ||
          !date.pickup_start_time ||
          !date.pickup_end_time ||
          date.pickup_start_time >= date.pickup_end_time,
      );

      if (invalidPickupDate) {
        setSaveError("Please check your pickup dates and times.");
        setActiveSection("info");
        return;
      }

      if (!pickupLocationId || !pickupLocation.trim()) {
        setSaveError("Please select a pickup location.");
        setActiveSection("info");
        return;
      }

      if (menuItems.length === 0) {
        setSaveError("Please add at least one item to your menu.");
        setActiveSection("menu");
        return;
      }

      if (!orderOpensAt || !orderClosesAt) {
        setSaveError(
          "Please set both the pre-order opening and closing dates.",
        );
        setActiveSection("info");
        return;
      }

      if (new Date(orderClosesAt) <= new Date(orderOpensAt)) {
        setSaveError(
          "The pre-order closing date must be after the opening date.",
        );
        setActiveSection("info");
        return;
      }
    }

    setSaving(true);

    try {
      const supabase = createClient();

      const firstPickupDate = pickupDates[0];

      const dropData = {
        name: title.trim(),
        slug: title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),
        description: description.trim() || null,

        pickup_date: firstPickupDate?.pickup_date ?? null,
        pickup_start_time: firstPickupDate?.pickup_start_time ?? null,
        pickup_end_time: firstPickupDate?.pickup_end_time ?? null,
        pickup_location: pickupLocation || null,
        pickup_location_id: pickupLocationId,

        order_opens_at: toIsoOrNull(orderOpensAt),
        order_closes_at: toIsoOrNull(orderClosesAt),

        banner_image_path: bannerImagePath,

        // Drafts stay hidden; published drops become public.
        status: mode === "publish" ? "published" : "draft",
        visibility: mode === "publish" ? "public" : "hidden",
      };

      // STEP 1: Save the main Drop.
      const { data: savedDrop, error: dropError } = drop
        ? await supabase
            .from("drops")
            .update(dropData)
            .eq("id", drop.id)
            .select("id")
            .single()
        : await supabase.from("drops").insert(dropData).select("id").single();

      if (dropError) throw dropError;

      const dropId = savedDrop.id;

      // STEP 2: Save pickup dates.
      const { error: deletePickupError } = await supabase
        .from("drop_pickup_dates")
        .delete()
        .eq("drop_id", dropId);

      if (deletePickupError) throw deletePickupError;

      if (pickupDates.length > 0) {
        const pickupRows = pickupDates.map((date) => ({
          drop_id: dropId,
          pickup_date: date.pickup_date,
          pickup_start_time: date.pickup_start_time,
          pickup_end_time: date.pickup_end_time,
        }));

        const { error: pickupInsertError } = await supabase
          .from("drop_pickup_dates")
          .insert(pickupRows);

        if (pickupInsertError) throw pickupInsertError;
      }

      // STEP 3: Save menu items.
      const { error: deleteMenuError } = await supabase
        .from("drop_items")
        .delete()
        .eq("drop_id", dropId);

      if (deleteMenuError) throw deleteMenuError;

      if (menuItems.length > 0) {
        const menuRows = menuItems.map((item, index) => ({
          drop_id: dropId,
          item_id: item.id,
          price_override: null,
          quantity_limit: null,
          is_available: true,
          display_order: index,
        }));

        const { error: menuInsertError } = await supabase
          .from("drop_items")
          .insert(menuRows);

        if (menuInsertError) throw menuInsertError;
      }

      // STEP 4: Remove deleted reminders.
      const reminderIds = reminders.map((reminder) => reminder.id);

      let deleteReminderQuery = supabase
        .from("drop_reminders")
        .delete()
        .eq("drop_id", dropId);

      if (reminderIds.length > 0) {
        deleteReminderQuery = deleteReminderQuery.not(
          "id",
          "in",
          `(${reminderIds.join(",")})`,
        );
      }

      const { error: deleteReminderError } = await deleteReminderQuery;

      if (deleteReminderError) throw deleteReminderError;

      // STEP 5: Insert or update reminders.
      if (reminders.length > 0) {
        const reminderRows = reminders.map((reminder) => ({
          id: reminder.id,
          drop_id: dropId,
          reminder_type: "custom",
          scheduled_at: new Date(reminder.scheduled_at).toISOString(),
          message: reminder.message,
        }));

        const { error: reminderSaveError } = await supabase
          .from("drop_reminders")
          .upsert(reminderRows, { onConflict: "id" });

        if (reminderSaveError) throw reminderSaveError;
      }

      onSuccess();
      onClose();
    } catch (error: unknown) {
      console.error("Error saving drop:", error);

      if (error && typeof error === "object") {
        const supabaseError = error as {
          message?: string;
          details?: string;
          hint?: string;
          code?: string;
        };

        setSaveError(
          [
            supabaseError.message,
            supabaseError.details,
            supabaseError.hint,
            supabaseError.code ? `Code: ${supabaseError.code}` : "",
          ]
            .filter(Boolean)
            .join(" — ") || "Something went wrong while saving the drop.",
        );
      } else {
        setSaveError(
          error instanceof Error
            ? error.message
            : "Something went wrong while saving the drop.",
        );
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* STOREFRONT BANNER */}
      <section className="space-y-4">
        {/* BANNER PREVIEW */}
        <div className="relative flex min-h-55 items-center overflow-hidden rounded-xl border border-(--admin-border) bg-(--admin-hover)">
          {bannerImageUrl && (
            <img
              src={bannerImageUrl}
              alt="Drop banner"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          <div className="absolute inset-0 bg-linear-to-r from-black/60 via-black/30 to-transparent" />

          <div className="relative z-10 w-full max-w-lg px-6 py-8 text-left">
            <h3 className="text-2xl font-bold text-white">
              {title || "Your Drop Title"}
            </h3>

            <p className="mt-2 text-sm text-white/85">
              {description || "Your drop description will appear here."}
            </p>

            <div className="mt-5 flex flex-col items-start gap-3 text-xs text-white/90">
              <span className="flex items-center gap-2">
                <CalendarDays size={14} className="shrink-0" />
                {formatPreviewDate(pickupDates[0]?.pickup_date)}
              </span>

              <span className="flex items-center gap-2">
                <Clock size={14} className="shrink-0" />
                {pickupDates[0]
                  ? `${formatPreviewTime(pickupDates[0].pickup_start_time)} - ${formatPreviewTime(pickupDates[0].pickup_end_time)}`
                  : "Pickup time"}
              </span>

              <span className="flex items-start gap-2 text-left">
                <MapPin size={14} className="mt-0.5 shrink-0" />
                <span className="min-w-0 wrap-break-word-words">
                  {pickupLocation || "Pickup location"}
                </span>
              </span>
            </div>
          </div>
        </div>
        <DropImageUploader
          storagePath={bannerImagePath}
          onChange={(path, url) => {
            setBannerImagePath(path);
            setBannerImageUrl(url);
          }}
        />
      </section>

      {/* SECTION NAVIGATION */}
      <div className="grid grid-cols-3 rounded-xl bg-(--admin-hover) p-1">
        {sections.map((section, index) => (
          <button
            key={section.id}
            type="button"
            onClick={() => setActiveSection(section.id)}
            className={`cursor-pointer rounded-lg px-3 py-3 text-sm font-medium transition ${
              activeSection === section.id
                ? "bg-(--admin-surface) text-(--brand-primary) shadow-sm"
                : "text-(--admin-muted) hover:text-(--admin-text)"
            }`}
          >
            <span className="mr-1.5 text-xs opacity-60">{index + 1}.</span>
            {section.label}
          </button>
        ))}
      </div>

      {/* INFO SECTION */}
      {activeSection === "info" && (
        <section className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold text-(--admin-text)">
              Drop Information
            </h3>
            <p className="mt-1 text-sm text-(--admin-muted)">
              Give your event a name and let customers know what to expect.
            </p>
          </div>

          {/* TITLE */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-(--admin-text)">
              Title
            </label>

            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Christmas Cookie Collection"
              className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) px-3 py-2.5 text-sm text-(--admin-text) outline-none focus:border-(--brand-primary)"
            />
          </div>

          {/* DESCRIPTION */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-(--admin-text)">
              Description
            </label>

            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Tell customers about this drop..."
              rows={4}
              className="w-full resize-none rounded-lg border border-(--admin-border) bg-(--admin-surface) px-3 py-2.5 text-sm text-(--admin-text) outline-none focus:border-(--brand-primary)"
            />
          </div>

          {/* PICKUP DATE & TIME */}
          <div className="space-y-3">
            <h4 className="font-semibold text-(--admin-text)">
              When Customers Pickup
            </h4>

            <DropPickupDateEditor
              dates={pickupDates}
              onChange={setPickupDates}
            />
          </div>
          {/* PICKUP LOCATION */}
          <div className="space-y-3">
            <h4 className="font-semibold text-(--admin-text)">
              Pickup Location
            </h4>

            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="cursor-pointer flex w-full items-center justify-between rounded-lg border border-(--admin-border) px-4 py-3 text-sm transition hover:bg-(--admin-hover)"
            >
              <span className="flex min-w-0 items-center gap-2 text-left">
                <MapPin size={17} className="shrink-0 text-(--brand-primary)" />

                <span className="min-w-0">
                  {pickupLocation || (
                    <span className="text-(--admin-muted)">
                      Choose a pickup location
                    </span>
                  )}
                </span>
              </span>

              <Plus size={17} className="shrink-0 text-(--admin-muted)" />
            </button>
          </div>
          <div className="space-y-4 border-t border-(--admin-border) pt-5">
            <div>
              <h4 className="font-semibold text-(--admin-text)">
                Pre-Order Window
              </h4>
              <p className="mt-1 text-sm text-(--admin-muted)">
                Set when customers can begin and when they must finish placing
                orders.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-(--admin-text)">
                  Open
                </label>
                <input
                  type="datetime-local"
                  value={orderOpensAt}
                  onChange={(event) => setOrderOpensAt(event.target.value)}
                  className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) px-3 py-2 text-sm text-(--admin-text) outline-none focus:border-(--brand-primary)"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-(--admin-text)">
                  Close
                </label>
                <input
                  type="datetime-local"
                  value={orderClosesAt}
                  onChange={(event) => setOrderClosesAt(event.target.value)}
                  className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) px-3 py-2 text-sm text-(--admin-text) outline-none focus:border-(--brand-primary)"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* MENU SECTION */}
      {activeSection === "menu" && (
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-(--admin-text)">
                Menu
              </h3>
              <p className="mt-1 text-sm text-(--admin-muted)">
                Choose which products customers can order in this drop.
              </p>
            </div>
          </div>

          {menuItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-(--admin-border) px-4 py-12 text-center">
              <ShoppingBasket
                size={34}
                className="mx-auto text-(--admin-muted)"
              />

              <h4 className="mt-3 font-semibold text-(--admin-text)">
                Your Menu is Empty
              </h4>

              <p className="mt-1 text-sm text-(--admin-muted)">
                Add some items to your drop.
              </p>

              <button
                type="button"
                onClick={() => setMenuModalOpen(true)}
                className="mt-4 cursor-pointer inline-flex items-center gap-2 rounded-lg bg-(--brand-primary) px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
              >
                <Plus size={17} />
                Add Items
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-(--admin-text)">
                  Selected Items
                </span>
                <span className="text-(--admin-muted)">
                  {menuItems.length} {menuItems.length === 1 ? "item" : "items"}
                </span>
              </div>

              {menuItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-4 rounded-xl border border-(--admin-border) p-3"
                >
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-(--admin-hover)">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <ShoppingBasket
                          size={22}
                          className="text-(--admin-muted)"
                        />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-(--admin-text)">
                      {item.name}
                    </p>
                    <p className="mt-1 text-sm text-(--admin-muted)">
                      ${item.base_price.toFixed(2)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setMenuItems((current) =>
                        current.filter((menuItem) => menuItem.id !== item.id),
                      )
                    }
                    title="Remove item"
                    className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setMenuModalOpen(true)}
                className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-(--admin-border) px-4 py-3 text-sm font-medium text-(--admin-text) transition hover:bg-(--admin-hover)"
              >
                <Plus size={17} />
                Add More Items
              </button>
            </div>
          )}
        </section>
      )}

      {/* SCHEDULE SECTION */}
      {activeSection === "schedule" && (
        <DropReminderEditor reminders={reminders} onChange={setReminders} />
      )}

      {/* FOOTER */}
      <div className="flex flex-col gap-4 border-t border-(--admin-border) pt-5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-(--admin-border) px-4 py-2.5 text-sm font-medium text-(--admin-text) transition hover:bg-(--admin-hover)"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => saveDrop("draft")}
            disabled={saving}
            className="cursor-pointer rounded-lg border border-(--admin-border) px-4 py-2.5 text-sm font-medium text-(--admin-text) transition hover:bg-(--admin-hover) disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Draft"}
          </button>
        </div>
        {saveError && (
          <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
            {saveError}
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          {activeSection !== "info" ? (
            <button
              type="button"
              onClick={() =>
                setActiveSection(activeSection === "schedule" ? "menu" : "info")
              }
              className="cursor-pointer rounded-lg border border-(--admin-border) px-4 py-2.5 text-sm font-medium text-(--admin-text) transition hover:bg-(--admin-hover)"
            >
              Previous
            </button>
          ) : (
            <div />
          )}

          {activeSection !== "schedule" ? (
            <button
              type="button"
              onClick={() =>
                setActiveSection(activeSection === "info" ? "menu" : "schedule")
              }
              className="cursor-pointer rounded-lg bg-(--brand-primary) px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={() => saveDrop("publish")}
              disabled={saving}
              className="cursor-pointer rounded-lg bg-(--brand-primary) px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Publishing..." : "Publish Drop"}
            </button>
          )}

          {/* PICKUP LOCATION MODAL */}
          {locationModalOpen && (
            <DropLocationModal
              selectedLocationId={pickupLocationId}
              onClose={() => setLocationModalOpen(false)}
              onSelect={(location: PickupLocation) => {
                setPickupLocationId(location.id);
                setPickupLocation(location.name);
              }}
            />
          )}

          {/* DROP MENU MODAL */}
          {menuModalOpen && (
            <DropMenuModal
              selectedItems={menuItems}
              onClose={() => setMenuModalOpen(false)}
              onConfirm={(items) => {
                setMenuItems(items);
                setMenuModalOpen(false);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
