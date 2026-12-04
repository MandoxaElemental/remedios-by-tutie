"use client";

import { useState } from "react";
import {
  CalendarDays,
  Clock,
  Plus,
  Settings,
  Trash2,
  Pencil,
  X,
  Check,
} from "lucide-react";

export type PickupDate = {
  id: string;
  pickup_date: string;
  pickup_start_time: string;
  pickup_end_time: string;
};

type DropPickupDateEditorProps = {
  dates: PickupDate[];
  onChange: (dates: PickupDate[]) => void;
};

function formatDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

function formatTime(time: string) {
  if (!time) return "";

  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  const period = hour >= 12 ? "PM" : "AM";

  return `${hour % 12 || 12}:${minutes} ${period}`;
}

export default function DropPickupDateEditor({
  dates,
  onChange,
}: DropPickupDateEditorProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [dateValue, setDateValue] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("14:00");

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [defaultStart, setDefaultStart] = useState("10:00");
  const [defaultEnd, setDefaultEnd] = useState("14:00");

  function openNewDate() {
    setEditingId(null);
    setDateValue("");
    setStartTime(defaultStart);
    setEndTime(defaultEnd);
    setEditorOpen(true);
  }

  function openEditDate(date: PickupDate) {
    setEditingId(date.id);
    setDateValue(date.pickup_date);
    setStartTime(date.pickup_start_time);
    setEndTime(date.pickup_end_time);
    setEditorOpen(true);
  }

  function cancelEditor() {
    setEditorOpen(false);
    setEditingId(null);
  }

  function confirmDate() {
    if (!dateValue || !startTime || !endTime) return;

    if (endTime <= startTime) return;

    if (editingId) {
      onChange(
        dates.map((date) =>
          date.id === editingId
            ? {
                ...date,
                pickup_date: dateValue,
                pickup_start_time: startTime,
                pickup_end_time: endTime,
              }
            : date,
        ),
      );
    } else {
      onChange([
        ...dates,
        {
          id: crypto.randomUUID(),
          pickup_date: dateValue,
          pickup_start_time: startTime,
          pickup_end_time: endTime,
        },
      ]);
    }

    cancelEditor();
  }

  function removeDate(id: string) {
    onChange(dates.filter((date) => date.id !== id));

    if (editingId === id) {
      cancelEditor();
    }
  }

  return (
    <div className="space-y-3">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalendarDays size={18} className="text-(--admin-muted)" />
          <span className="text-sm font-medium text-(--admin-text)">
            Pickup Dates & Times
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={openNewDate}
            aria-label="Add pickup date"
            className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-(--admin-hover) hover:text-(--brand-primary)"
          >
            <Plus size={19} />
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(!settingsOpen)}
            aria-label="Pickup settings"
            className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-(--admin-hover)"
          >
            <Settings size={18} />
          </button>
        </div>
      </div>

      {/* SETTINGS */}
      {settingsOpen && (
        <div className="space-y-3 rounded-lg border border-(--admin-border) bg-(--admin-hover) p-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-(--admin-text)">
              Default Pickup Hours
            </h4>

            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label="Close settings"
              className="cursor-pointer text-(--admin-muted)"
            >
              <X size={16} />
            </button>
          </div>

          <p className="text-xs text-(--admin-muted)">
            These hours will be used for newly added pickup dates.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-(--admin-text)">
                Default Start
              </label>
              <input
                type="time"
                value={defaultStart}
                onChange={(event) => setDefaultStart(event.target.value)}
                className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) px-2 py-2 text-sm text-(--admin-text)"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-(--admin-text)">
                Default End
              </label>
              <input
                type="time"
                value={defaultEnd}
                onChange={(event) => setDefaultEnd(event.target.value)}
                className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) px-2 py-2 text-sm text-(--admin-text)"
              />
            </div>
          </div>
        </div>
      )}

      {/* DATE LIST */}
      {dates.length === 0 && !editorOpen ? (
        <div className="rounded-xl border border-dashed border-(--admin-border) px-4 py-7 text-center">
          <CalendarDays size={25} className="mx-auto text-(--admin-muted)" />

          <p className="mt-2 text-sm font-medium text-(--admin-text)">
            No Pickup Dates Added
          </p>

          <p className="mt-1 text-xs text-(--admin-muted)">
            Add the dates customers can collect their orders.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {dates.map((date) => (
            <div
              key={date.id}
              className="rounded-xl border border-(--admin-border) p-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-(--admin-text)">
                    {formatDate(date.pickup_date)}
                  </p>

                  <p className="mt-1 flex items-center gap-1.5 text-xs text-(--admin-muted)">
                    <Clock size={13} />
                    {formatTime(date.pickup_start_time)} –{" "}
                    {formatTime(date.pickup_end_time)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditDate(date)}
                    className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-(--admin-hover) hover:text-(--brand-primary)"
                    aria-label="Edit pickup date"
                  >
                    <Pencil size={16} />
                  </button>

                  <button
                    type="button"
                    onClick={() => removeDate(date.id)}
                    className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-red-50 hover:text-red-600"
                    aria-label="Delete pickup date"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* DATE EDITOR */}
      {editorOpen && (
        <div className="space-y-4 rounded-xl border border-(--brand-primary)/30 bg-(--admin-hover) p-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-(--admin-text)">
              {editingId ? "Edit Pickup Date" : "Add Pickup Date"}
            </h4>

            <button
              type="button"
              onClick={cancelEditor}
              aria-label="Close editor"
              className="cursor-pointer text-(--admin-muted) hover:text-(--admin-text)"
            >
              <X size={17} />
            </button>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-(--admin-text)">
              Pickup Date
            </label>

            <input
              type="date"
              value={dateValue}
              onChange={(event) => setDateValue(event.target.value)}
              className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) px-3 py-2.5 text-sm text-(--admin-text) outline-none focus:border-(--brand-primary)"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-(--admin-text)">
                Start Time
              </label>

              <input
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) px-2 py-2.5 text-sm text-(--admin-text)"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-(--admin-text)">
                End Time
              </label>

              <input
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) px-2 py-2.5 text-sm text-(--admin-text)"
              />
            </div>
          </div>

          {startTime && endTime && endTime <= startTime && (
            <p className="text-xs text-red-600">
              End time must be later than start time.
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-(--admin-border) pt-3">
            <button
              type="button"
              onClick={cancelEditor}
              className="cursor-pointer rounded-lg border border-(--admin-border) px-3 py-2 text-sm font-medium text-(--admin-text) hover:bg-(--admin-surface)"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={confirmDate}
              disabled={
                !dateValue || !startTime || !endTime || endTime <= startTime
              }
              className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-(--brand-primary) px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check size={16} />
              Confirm Date
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
