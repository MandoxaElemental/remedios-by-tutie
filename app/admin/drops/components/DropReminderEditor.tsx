"use client";

import { useState } from "react";
import {
  Bell,
  Plus,
  X,
  CalendarDays,
  Clock,
  Trash2,
  Pencil,
  Check,
} from "lucide-react";

export type DropReminder = {
  id: string;
  message: string;
  scheduled_at: string;
};

type DropReminderEditorProps = {
  reminders: DropReminder[];
  onChange: (reminders: DropReminder[]) => void;
};

export default function DropReminderEditor({
  reminders,
  onChange,
}: DropReminderEditorProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [error, setError] = useState("");

  function resetEditor() {
    setMessage("");
    setScheduledAt("");
    setEditingId(null);
    setError("");
    setEditorOpen(false);
  }

  function openNewReminder() {
    setMessage("");
    setScheduledAt("");
    setEditingId(null);
    setError("");
    setEditorOpen(true);
  }

  function openEditReminder(reminder: DropReminder) {
    setMessage(reminder.message);
    setScheduledAt(reminder.scheduled_at);
    setEditingId(reminder.id);
    setError("");
    setEditorOpen(true);
  }

  function saveReminder() {
    setError("");

    if (!message.trim()) {
      setError("Please enter a reminder message.");
      return;
    }

    if (!scheduledAt) {
      setError("Please choose when the reminder should be sent.");
      return;
    }

    const newReminder: DropReminder = {
      id: editingId ?? crypto.randomUUID(),
      message: message.trim(),
      scheduled_at: scheduledAt,
    };

    if (editingId) {
      onChange(
        reminders.map((reminder) =>
          reminder.id === editingId ? newReminder : reminder,
        ),
      );
    } else {
      onChange(
        [...reminders, newReminder].sort(
          (a, b) =>
            new Date(a.scheduled_at).getTime() -
            new Date(b.scheduled_at).getTime(),
        ),
      );
    }

    resetEditor();
  }

  function deleteReminder(id: string) {
    onChange(reminders.filter((reminder) => reminder.id !== id));

    if (editingId === id) {
      resetEditor();
    }
  }

  function formatDateTime(value: string) {
    return new Date(value).toLocaleString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-(--admin-text)">
            Drop Reminders
          </h3>
          <p className="mt-1 text-sm text-(--admin-muted)">
            Schedule messages to keep customers informed about your drop.
          </p>
        </div>
      </div>

      {editorOpen && (
        <div className="space-y-4 rounded-xl border border-(--admin-border) bg-(--admin-hover) p-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-(--admin-text)">
              {editingId ? "Edit Reminder" : "New Reminder"}
            </h4>

            <button
              type="button"
              onClick={resetEditor}
              className="cursor-pointer rounded-lg p-1.5 text-(--admin-muted) hover:bg-(--admin-surface)"
            >
              <X size={18} />
            </button>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-(--admin-text)">
              Reminder Message
            </label>

            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="e.g. Our Christmas pre-orders are now open!"
              rows={3}
              className="w-full resize-none rounded-lg border border-(--admin-border) bg-(--admin-surface) px-3 py-2.5 text-sm text-(--admin-text) outline-none focus:border-(--brand-primary)"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-(--admin-text)">
              Send Reminder
            </label>

            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
              className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) px-3 py-2.5 text-sm text-(--admin-text) outline-none focus:border-(--brand-primary)"
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetEditor}
              className="cursor-pointer rounded-lg border border-(--admin-border) px-4 py-2 text-sm font-medium text-(--admin-text) hover:bg-(--admin-surface)"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={saveReminder}
              className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-(--brand-primary) px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              <Check size={16} />
              {editingId ? "Save Changes" : "Add Reminder"}
            </button>
          </div>
        </div>
      )}

      {reminders.length === 0 && !editorOpen ? (
        <div className="rounded-xl border border-dashed border-(--admin-border) px-4 py-12 text-center">
          <Bell size={34} className="mx-auto text-(--admin-muted)" />

          <h4 className="mt-3 font-semibold text-(--admin-text)">
            No Reminders Yet
          </h4>

          <p className="mt-1 text-sm text-(--admin-muted)">
            Add a message and choose when it should be sent.
          </p>

          <button
            type="button"
            onClick={openNewReminder}
            className="cursor-pointer mt-4 inline-flex items-center gap-2 rounded-lg border border-(--admin-border) px-4 py-2.5 text-sm font-medium text-(--admin-text) hover:bg-(--admin-hover)"
          >
            <Plus size={17} />
            Add Reminder
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {reminders.map((reminder) => (
            <div
              key={reminder.id}
              className="flex items-start gap-3 rounded-xl border border-(--admin-border) p-4"
            >
              <div className="rounded-lg bg-(--admin-hover) p-2 text-(--brand-primary)">
                <Bell size={18} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-(--admin-text)">
                  {reminder.message}
                </p>

                <div className="mt-2 flex items-center gap-2 text-xs text-(--admin-muted)">
                  <CalendarDays size={14} />
                  {formatDateTime(reminder.scheduled_at)}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEditReminder(reminder)}
                  title="Edit reminder"
                  className="cursor-pointer rounded-lg p-2 text-(--admin-muted) hover:bg-(--admin-hover) hover:text-(--brand-primary)"
                >
                  <Pencil size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => deleteReminder(reminder.id)}
                  title="Delete reminder"
                  className="cursor-pointer rounded-lg p-2 text-(--admin-muted) hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
