"use client";

import { useEffect, useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";

type Props = {
  file: File | null;
  imageUrl: string | null;
  onFileChange: (file: File | null) => void;
  onRemove: () => void;
};

export default function ItemImageUploader({
  file,
  imageUrl,
  onFileChange,
  onRemove,
}: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [file]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];

    if (!selected) return;

    setError("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ];

    if (!allowedTypes.includes(selected.type)) {
      setError("Please select a JPEG, PNG, WebP, or AVIF image.");
      e.target.value = "";
      return;
    }

    if (selected.size > 10 * 1024 * 1024) {
      setError("Images must be smaller than 10 MB.");
      e.target.value = "";
      return;
    }

    onFileChange(selected);
  }

  const displayedImage = preview ?? imageUrl;

  return (
    <section className="space-y-3">
      <div>
        <h3 className="font-semibold text-r(--admin-text)">Product Image</h3>
        <p className="mt-1 text-xs text-r(--admin-muted)">
          Upload a product photo. JPEG, PNG, WebP, or AVIF, up to 10 MB.
        </p>
      </div>

      {displayedImage ? (
        <div className="relative max-w-sm overflow-hidden rounded-xl border border-r(--admin-border)">
          <img
            src={displayedImage}
            alt="Product preview"
            className="h-56 w-full object-cover"
          />

          <button
            type="button"
            onClick={() => {
              onRemove();
              setError("");
            }}
            className="cursor-pointer absolute right-3 top-3 rounded-lg bg-white p-2 text-red-600 shadow hover:bg-red-50"
            aria-label="Remove product image"
          >
            <Trash2 size={17} />
          </button>
        </div>
      ) : (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-r(--admin-border) bg-r(--admin-hover) px-6 py-10 text-center transition hover:border-r(--admin-accent)">
          <div className="mb-3 rounded-full bg-r(--admin-surface) p-3">
            <ImagePlus size={26} className="text-r(--admin-muted)" />
          </div>

          <span className="text-sm font-medium text-r(--admin-text)">
            Click to upload an image
          </span>

          <span className="mt-1 text-xs text-r(--admin-muted)">
            Maximum file size: 10 MB
          </span>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      )}

      {displayedImage && (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-r(--admin-border) px-3 py-2 text-sm font-medium hover:bg-r(--admin-hover)">
          <Upload size={16} />
          Replace Image
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
