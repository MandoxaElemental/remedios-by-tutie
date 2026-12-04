"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Upload, X } from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type DropImageUploaderProps = {
  storagePath: string | null;
  onChange: (storagePath: string | null, imageUrl: string | null) => void;
};

const BUCKET = "drop-images";
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export default function DropImageUploader({
  storagePath,
  onChange,
}: DropImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // Restore the existing image URL when editing or reopening a draft.
  useEffect(() => {
    if (!storagePath) {
      setImageUrl(null);
      return;
    }

    const supabase = createClient();

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);

    setImageUrl(data.publicUrl);
  }, [storagePath]);

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Please upload a JPEG, PNG, WebP, or AVIF image.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("The image must be smaller than 10 MB.");
      event.target.value = "";
      return;
    }

    setUploading(true);

    try {
      const supabase = createClient();

      const safeName = file.name.toLowerCase().replace(/[^a-z0-9.-]/g, "-");

      const filePath = `banners/${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from(BUCKET).getPublicUrl(filePath);

      setImageUrl(data.publicUrl);
      onChange(filePath, data.publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to upload image.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  function handleRemove() {
    setError("");

    // Do not delete from Storage until the draft has been saved.
    setImageUrl(null);
    onChange(null, null);
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        {storagePath && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={uploading}
            className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
          >
            <X size={14} />
            Remove
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={handleUpload}
        className="hidden"
      />

      <button
        type="button"
        disabled={uploading}
        onClick={() => fileInputRef.current?.click()}
        className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-lg border border-(--admin-border) px-4 py-2.5 text-sm font-medium text-(--admin-text) transition hover:bg-(--admin-hover) disabled:cursor-not-allowed disabled:opacity-50"
      >
        {uploading ? (
          "Uploading..."
        ) : imageUrl ? (
          <>
            <Upload size={16} />
            Replace Drop Image
          </>
        ) : (
          <>
            <ImagePlus size={16} />
            Upload Drop Image
          </>
        )}
      </button>

      <p className="text-xs text-(--admin-muted)">
        Recommended ratio: 16:6. Maximum file size: 10 MB. JPEG, PNG, WebP, or
        AVIF.
      </p>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
