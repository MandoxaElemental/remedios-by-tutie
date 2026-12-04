"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  MapPin,
  Plus,
  X,
  Check,
  Loader2,
  Trash2,
  ArrowLeft,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

export type PickupLocation = {
  id: string;
  name: string;
  address: string;
  instructions: string | null;
};

type DropLocationModalProps = {
  onClose: () => void;
  onSelect: (location: PickupLocation) => void;
  selectedLocationId: string | null;
};

export function DropLocationModal({
  onClose,
  onSelect,
  selectedLocationId,
}: DropLocationModalProps) {
  const supabase = createClient();

  const [locations, setLocations] = useState<PickupLocation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(
    selectedLocationId,
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [showCreateForm, setShowCreateForm] = useState(false);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [instructions, setInstructions] = useState("");

  useEffect(() => {
    async function loadLocations() {
      setLoading(true);
      setError("");

      const { data, error } = await supabase
        .from("pickup_locations")
        .select("id, name, address, instructions")
        .order("name", { ascending: true });

      if (error) {
        setError(error.message);
      } else {
        setLocations(data ?? []);
      }

      setLoading(false);
    }

    loadLocations();
  }, [supabase]);

  async function handleCreateLocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!name.trim() || !address.trim()) {
      setError("Please enter a location name and address.");
      return;
    }

    setSaving(true);
    setError("");

    const { data, error } = await supabase
      .from("pickup_locations")
      .insert({
        name: name.trim(),
        address: address.trim(),
        instructions: instructions.trim() || null,
      })
      .select("id, name, address, instructions")
      .single();

    if (error) {
      setError(error.message);
      setSaving(false);
      return;
    }

    setLocations((current) =>
      [...current, data].sort((a, b) => a.name.localeCompare(b.name)),
    );

    setSelectedId(data.id);

    setName("");
    setAddress("");
    setInstructions("");
    setShowCreateForm(false);
    setSaving(false);
  }

  function handleConfirmSelection() {
    const location = locations.find((item) => item.id === selectedId);

    if (!location) {
      setError("Please select a pickup location.");
      return;
    }

    onSelect(location);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-120 flex items-center justify-center bg-black/50 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-(--admin-border) bg-(--admin-surface) shadow-2xl">
        {/* HEADER */}
        <div className="flex shrink-0 items-center justify-between border-b border-(--admin-border) px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-(--admin-text)">
              {showCreateForm ? "Create a Location" : "Pickup Location"}
            </h2>

            <p className="mt-1 text-sm text-(--admin-muted)">
              {showCreateForm
                ? "Add a reusable pickup location."
                : "Choose where customers will collect their orders."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-2 text-(--admin-muted) transition hover:bg-(--admin-hover) hover:text-(--admin-text)"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* CONTENT */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {showCreateForm ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setError("");
                }}
                className="cursor-pointer inline-flex items-center gap-2 text-sm font-medium text-(--admin-muted) transition hover:text-(--admin-text)"
              >
                <ArrowLeft size={16} />
                Back to Saved Locations
              </button>

              <form
                id="create-location-form"
                onSubmit={handleCreateLocation}
                className="space-y-4"
              >
                {/* NAME */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-(--admin-text)">
                    Location Name
                  </label>

                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="e.g. Main Bakery"
                    className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) px-3 py-2.5 text-sm text-(--admin-text) outline-none focus:border-(--brand-primary)"
                  />
                </div>

                {/* ADDRESS */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-(--admin-text)">
                    Address
                  </label>

                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder="Street, City, State, ZIP"
                    className="w-full rounded-lg border border-(--admin-border) bg-(--admin-surface) px-3 py-2.5 text-sm text-(--admin-text) outline-none focus:border-(--brand-primary)"
                  />
                </div>

                {/* INSTRUCTIONS */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-(--admin-text)">
                    Pickup Instructions
                    <span className="ml-1 font-normal text-(--admin-muted)">
                      (Optional)
                    </span>
                  </label>

                  <textarea
                    value={instructions}
                    onChange={(event) => setInstructions(event.target.value)}
                    placeholder="Let customers know where to go when they arrive..."
                    rows={3}
                    className="w-full resize-none rounded-lg border border-(--admin-border) bg-(--admin-surface) px-3 py-2.5 text-sm text-(--admin-text) outline-none focus:border-(--brand-primary)"
                  />
                </div>
              </form>
            </>
          ) : (
            <>
              {/* SAVED LOCATIONS */}
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-(--admin-text)">
                  Saved Locations
                </h3>

                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setShowCreateForm(true);
                  }}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-(--brand-primary) px-3 py-2 text-sm font-medium text-white transition hover:opacity-90"
                >
                  <Plus size={16} />
                  Create a Location
                </button>
              </div>

              {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-(--admin-muted)">
                  <Loader2 size={18} className="animate-spin" />
                  Loading locations...
                </div>
              ) : locations.length === 0 ? (
                <div className="rounded-xl border border-dashed border-(--admin-border) px-4 py-10 text-center">
                  <MapPin size={32} className="mx-auto text-(--admin-muted)" />

                  <h4 className="mt-3 font-semibold text-(--admin-text)">
                    No Saved Locations
                  </h4>

                  <p className="mt-1 text-sm text-(--admin-muted)">
                    Create a location to use for this and future drops.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {locations.map((location) => {
                    const selected = selectedId === location.id;

                    return (
                      <button
                        key={location.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(location.id);
                          setError("");
                        }}
                        className="cursor-pointer flex w-full items-start gap-3 rounded-xl border p-4 text-left transition hover:bg-(--admin-hover)"
                      >
                        <MapPin
                          size={19}
                          className="mt-0.5 shrink-0 text-(--brand-primary)"
                        />

                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-(--admin-text)">
                            {location.name}
                          </span>

                          <span className="mt-1 block wrap-break-word text-sm text-(--admin-muted)">
                            {location.address}
                          </span>

                          {location.instructions && (
                            <span className="mt-2 block text-xs text-(--admin-muted)">
                              {location.instructions}
                            </span>
                          )}
                        </span>

                        <span className="shrink-0 pt-0.5">
                          {selected ? (
                            <Check
                              size={19}
                              className="text-(--brand-primary)"
                            />
                          ) : (
                            <span className="block h-5 w-5 rounded-full border border-(--admin-border)" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* FOOTER */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-(--admin-border) px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-(--admin-border) px-4 py-2.5 text-sm font-medium text-(--admin-text) transition hover:bg-(--admin-hover)"
          >
            Cancel
          </button>

          {showCreateForm ? (
            <button
              type="submit"
              form="create-location-form"
              disabled={saving}
              className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-(--brand-primary) px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              Save Location
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConfirmSelection}
              disabled={loading || !selectedId}
              className="cursor-pointer rounded-lg bg-(--brand-primary) px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Use Selected Location
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
