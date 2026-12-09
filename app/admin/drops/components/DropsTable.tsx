"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import {
  Plus,
  CalendarDays,
  MapPin,
  Clock,
  Package,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { Drop } from "../page";
import DropModal from "./DropModal";
import { deleteDrop } from "../actions";

type DropsTableProps = {
  drops: Drop[];
};

type DropSection = "current" | "upcoming" | "previous";

export default function DropsTable({ drops }: DropsTableProps) {
  const router = useRouter();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDrop, setSelectedDrop] = useState<Drop | null>(null);
  const [dropToDelete, setDropToDelete] = useState<Drop | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [collapsedSections, setCollapsedSections] = useState<
    Record<DropSection, boolean>
  >({
    current: false,
    upcoming: false,
    previous: false,
  });

  const sections = useMemo(() => {
    const current: Drop[] = [];
    const upcoming: Drop[] = [];
    const previous: Drop[] = [];

    drops.forEach((drop) => {
      if (drop.status === "closed" || drop.status === "archived") {
        previous.push(drop);
      } else if (drop.status === "published") {
        upcoming.push(drop);
      } else {
        upcoming.push(drop);
      }
    });

    return { current, upcoming, previous };
  }, [drops]);

  async function handleDeleteDrop() {
    if (!dropToDelete || isDeleting) return;

    setIsDeleting(true);
    setDeleteError("");

    const result = await deleteDrop(dropToDelete.id);

    setIsDeleting(false);

    if (result.success) {
      setDropToDelete(null);
      router.refresh();

      if (result.message !== "Drop deleted successfully.") {
        alert(result.message);
      }

      return;
    }

    setDeleteError(result.message);
  }

  function openCreateModal() {
    setSelectedDrop(null);
    setModalOpen(true);
  }

  function openEditModal(drop: Drop) {
    setSelectedDrop(drop);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setSelectedDrop(null);
  }

  function toggleSection(section: DropSection) {
    setCollapsedSections((current) => ({
      ...current,
      [section]: !current[section],
    }));
  }

  function formatDate(date: string) {
    return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function formatTime(time: string) {
    const [hours, minutes] = time.split(":");

    const hour = Number(hours);
    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;

    return `${displayHour}:${minutes} ${period}`;
  }

  function getStatusStyle(status: Drop["status"]) {
    switch (status) {
      case "published":
        return "bg-green-100 text-green-700";
      case "scheduled":
        return "bg-blue-100 text-blue-700";
      case "draft":
        return "bg-gray-100 text-gray-600";
      case "closed":
        return "bg-orange-100 text-orange-700";
      case "archived":
        return "bg-gray-100 text-gray-500";
      default:
        return "bg-gray-100 text-gray-600";
    }
  }
  // Displays a stored banner image from Supabase Storage.
  function DropBannerImage({ path }: { path: string }) {
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [imageError, setImageError] = useState(false);

    useEffect(() => {
      const supabase = createClient();

      const { data } = supabase.storage.from("drop-images").getPublicUrl(path);

      setImageUrl(data.publicUrl);
      setImageError(false);
    }, [path]);

    if (!imageUrl || imageError) {
      return (
        <div className="flex h-full items-center justify-center">
          <Package size={28} className="text-(--admin-accent-text)" />
        </div>
      );
    }

    return (
      <img
        src={imageUrl}
        alt="Drop banner"
        onError={() => setImageError(true)}
        className="h-full w-full object-cover"
      />
    );
  }
  function renderDrop(drop: Drop) {
    return (
      <div
        key={drop.id}
        className="flex flex-col gap-4 rounded-xl border border-(--admin-border) bg-(--admin-surface) p-4 sm:flex-row sm:items-center"
      >
        {/* Banner */}
        <div className="h-20 w-full shrink-0 overflow-hidden rounded-lg bg-(--admin-accent) sm:w-32">
          {drop.banner_image_path ? (
            <DropBannerImage path={drop.banner_image_path} />
          ) : (
            <div className="flex h-full items-center justify-center">
              <Package size={28} className="text-(--admin-accent-text)" />
            </div>
          )}
        </div>

        {/* Drop Information */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-(--admin-text)">{drop.name}</h3>

            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${getStatusStyle(
                drop.status,
              )}`}
            >
              {drop.status}
            </span>
          </div>

          {drop.description && (
            <p className="line-clamp-1 text-sm text-(--admin-muted)">
              {drop.description}
            </p>
          )}

          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-(--admin-muted)">
            <span className="flex items-center gap-1.5">
              <CalendarDays size={14} />
              {drop.pickup_date
                ? formatDate(drop.pickup_date)
                : "Date not set"}{" "}
            </span>

            <span className="flex items-center gap-1.5">
              <Clock size={14} />
              {drop.pickup_date
                ? formatDate(drop.pickup_date)
                : "Date not set"}{" "}
              {drop.pickup_end_time
                ? formatTime(drop.pickup_end_time)
                : "Not set"}{" "}
            </span>

            <span className="flex items-center gap-1.5">
              <MapPin size={14} />
              {drop.pickup_location}
            </span>
          </div>
        </div>

        {/* Drop Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openEditModal(drop)}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-(--admin-border) px-4 py-2 text-sm font-medium text-(--admin-text) transition hover:bg-(--admin-hover)"
          >
            <Pencil size={15} />
            Edit
          </button>

          <button
            type="button"
            onClick={() => {
              setDeleteError("");
              setDropToDelete(drop);
            }}
            aria-label={`Delete ${drop.name}`}
            title="Delete Drop"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-(--admin-muted) transition hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 size={17} />
          </button>
        </div>
      </div>
    );
  }

  function renderSection(
    title: string,
    section: DropSection,
    sectionDrops: Drop[],
    description: string,
  ) {
    const isCollapsed = collapsedSections[section];

    return (
      <section className="space-y-3">
        <button
          onClick={() => toggleSection(section)}
          className="cursor-pointer flex w-full items-center justify-between text-left"
        >
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-(--admin-text)">
                {title}
              </h2>

              <span className="rounded-full bg-(--admin-accent) px-2 py-0.5 text-xs font-medium text-(--admin-accent-text)">
                {sectionDrops.length}
              </span>
            </div>

            <p className="mt-0.5 text-sm text-(--admin-muted)">{description}</p>
          </div>

          {isCollapsed ? (
            <ChevronDown size={20} className="text-(--admin-muted)" />
          ) : (
            <ChevronUp size={20} className="text-(--admin-muted)" />
          )}
        </button>

        {!isCollapsed && (
          <div className="space-y-3">
            {sectionDrops.length > 0 ? (
              sectionDrops.map(renderDrop)
            ) : (
              <div className="rounded-xl border border-dashed border-(--admin-border) bg-(--admin-surface) px-4 py-8 text-center">
                <Package size={28} className="mx-auto text-(--admin-muted)" />
                <p className="mt-2 text-sm font-medium text-(--admin-text)">
                  No {title.toLowerCase()} yet
                </p>
                <p className="mt-1 text-xs text-(--admin-muted)">
                  Your drops will appear here.
                </p>
              </div>
            )}
          </div>
        )}
      </section>
    );
  }

  return (
    <>
      <div className="space-y-8">
        {/* Page Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-(--admin-text)">
              Drops
            </h1>
            <p className="mt-1 text-sm text-(--admin-muted)">
              Manage your shop's current and upcoming events.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              console.log("Create Drop clicked");
              setSelectedDrop(null);
              setModalOpen(true);
            }}
            className="cursor-pointer flex items-center justify-center gap-2 rounded-lg bg-(--brand-primary) px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            <Plus size={18} />
            Create a Drop
          </button>
        </div>

        {/* Drop Sections */}
        {renderSection(
          "Current Drops",
          "current",
          sections.current,
          "Drops currently available for customers.",
        )}

        {renderSection(
          "Upcoming Drops",
          "upcoming",
          sections.upcoming,
          "Drops coming soon, including drafts and scheduled events.",
        )}

        {renderSection(
          "Previous Drops",
          "previous",
          sections.previous,
          "Your completed and archived drops.",
        )}
      </div>

      {/* Delete Confirmation */}
      {dropToDelete && (
        <div className="fixed inset-0 z-120 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-(--admin-border) bg-(--admin-surface) p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <Trash2 size={20} />
              </div>

              <div>
                <h2 className="text-lg font-semibold text-(--admin-text)">
                  Delete this Drop?
                </h2>

                <p className="mt-1 text-sm text-(--admin-muted)">
                  Are you sure you want to permanently delete{" "}
                  <span className="font-semibold text-(--admin-text)">
                    {dropToDelete.name}
                  </span>
                  ? This action cannot be undone.
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-lg bg-(--admin-accent) p-3 text-sm text-(--admin-muted)">
              Drops with existing orders cannot be deleted. Their order history
              must be preserved, so those Drops should be archived instead.
            </p>

            {deleteError && (
              <p className="mt-3 text-sm text-red-600">{deleteError}</p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setDropToDelete(null);
                  setDeleteError("");
                }}
                className="cursor-pointer rounded-lg border border-(--admin-border) px-4 py-2 text-sm font-medium text-(--admin-text) transition hover:bg-(--admin-hover) disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDeleteDrop}
                className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isDeleting ? "Deleting..." : "Delete Drop"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <DropModal
          drop={selectedDrop}
          onClose={closeModal}
          onSuccess={() => {
            closeModal();
            router.refresh();
          }}
        />
      )}
    </>
  );
}
