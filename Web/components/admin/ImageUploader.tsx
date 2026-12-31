"use client";

import * as React from "react";
import { Star, Trash2, UploadCloud } from "lucide-react";
import { adminApi } from "@/lib/api";
import { cn } from "@/lib/format";

export interface ImageUploaderProps {
  images: string[];
  onChange: (images: string[]) => void;
  maxFiles?: number;
  error?: string;
  folder?: string;
}

/**
 * Uploads directly to object storage using a signed URL from
 * POST /api/v1/admin/uploads/sign (Cloudflare R2 or Cloudinary).
 */
export function ImageUploader({
  images,
  onChange,
  maxFiles = 5,
  error,
  folder = "products",
}: ImageUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  const uploadOne = async (file: File): Promise<string> => {
    const signed = await adminApi.signUpload({
      filename: file.name,
      contentType: file.type as "image/jpeg" | "image/png" | "image/webp" | "image/avif",
      folder,
    });

    if (signed.driver === "cloudinary") {
      const form = new FormData();
      for (const [key, value] of Object.entries(signed.fields ?? {})) form.append(key, value);
      form.append("file", file);
      const response = await fetch(signed.uploadUrl, { method: "POST", body: form });
      if (!response.ok) throw new Error(`Cloudinary upload failed (${response.status}).`);
      const payload = (await response.json()) as { secure_url?: string };
      return payload.secure_url ?? signed.publicUrl;
    }

    const response = await fetch(signed.uploadUrl, {
      method: "PUT",
      headers: signed.headers ?? { "Content-Type": file.type },
      body: file,
    });
    if (!response.ok) throw new Error(`Storage upload failed (${response.status}).`);
    return signed.publicUrl;
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = Math.max(0, maxFiles - images.length);
    const files = Array.from(fileList).slice(0, remaining);
    if (files.length === 0) return;

    setUploadError(null);
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of files) urls.push(await uploadOne(file));
      onChange([...images, ...urls]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const setPrimary = (index: number) => {
    if (index === 0) return;
    const copy = [...images];
    const [picked] = copy.splice(index, 1);
    copy.unshift(picked);
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void handleFiles(event.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center border border-dashed px-4 py-6 text-center transition-colors",
          error ? "border-red-500" : "border-zinc-300 bg-zinc-50 hover:bg-zinc-100",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          className="hidden"
          onChange={(event) => {
            void handleFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <UploadCloud className="mb-2 h-6 w-6 text-zinc-500" />
        <p className="text-xs font-semibold text-zinc-800">
          {uploading ? "Uploading to storage..." : "Drop images here or click to upload"}
        </p>
        <p className="mt-0.5 text-[11px] text-zinc-500">
          JPG, PNG, WEBP or AVIF · Up to {maxFiles} images ({images.length}/{maxFiles})
        </p>
      </div>

      {(uploadError || error) && <p className="text-xs text-red-600">{uploadError ?? error}</p>}

      {images.length > 0 && (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {images.map((src, index) => (
            <div
              key={`${src}-${index}`}
              className={cn(
                "group relative aspect-square overflow-hidden border bg-zinc-100",
                index === 0 ? "border-accent ring-1 ring-accent" : "border-zinc-200",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Product image ${index + 1}`} className="h-full w-full object-cover" />
              {index === 0 && (
                <span className="absolute left-1.5 top-1.5 bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  Primary
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-1 bg-black/65 px-1.5 py-1 opacity-0 transition-opacity group-hover:opacity-100">
                {index !== 0 && (
                  <button type="button" title="Set as primary" onClick={() => setPrimary(index)} className="cursor-pointer rounded p-1 text-white hover:bg-white/20">
                    <Star className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  title="Remove image"
                  onClick={() => onChange(images.filter((_, i) => i !== index))}
                  className="cursor-pointer rounded p-1 text-red-300 hover:bg-red-500/30"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
