import * as React from "react";
import { GripVertical, Star, Trash2, UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";
import { SafeImage } from "./SafeImage";

export interface ImageUploaderProps {
  images: string[];
  onChange: (images: string[]) => void;
  maxFiles?: number;
  error?: string;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  images,
  onChange,
  maxFiles = 5,
  error,
}) => {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [isDraggingOver, setIsDraggingOver] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState<number | null>(null);
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = Math.max(0, maxFiles - images.length);
    const files = Array.from(fileList).slice(0, remaining);
    if (files.length === 0) return;

    setUploadProgress(15);
    const urls = files.map((file) => URL.createObjectURL(file));

    // Simulate realistic upload progress bar
    setTimeout(() => setUploadProgress(65), 140);
    setTimeout(() => {
      setUploadProgress(100);
      onChange([...images, ...urls]);
      setTimeout(() => setUploadProgress(null), 220);
    }, 340);
  };

  const setPrimary = (idx: number) => {
    if (idx === 0) return;
    const copy = [...images];
    const [picked] = copy.splice(idx, 1);
    copy.unshift(picked);
    onChange(copy);
  };

  const removeImage = (idx: number) => {
    const copy = images.filter((_, i) => i !== idx);
    onChange(copy);
  };

  const handleReorderDrop = (targetIdx: number) => {
    if (dragIndex === null || dragIndex === targetIdx) return;
    const copy = [...images];
    const [moved] = copy.splice(dragIndex, 1);
    copy.splice(targetIdx, 0, moved);
    setDragIndex(null);
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex flex-col items-center justify-center rounded-[10px] border border-dashed px-4 py-6 text-center transition-colors cursor-pointer",
          isDraggingOver
            ? "border-[#4F46E5] bg-indigo-50/40 dark:bg-indigo-950/20"
            : "border-[var(--border-subtle)] bg-[var(--bg-muted)]/40 hover:bg-[var(--bg-muted)]/70",
          error && "border-red-500"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <UploadCloud className="h-6 w-6 text-[var(--text-muted)] mb-2" />
        <p className="text-xs font-medium text-[var(--text-primary)]">
          Drop variant images here or click to browse
        </p>
        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
          PNG, JPG or WEBP · Up to {maxFiles} images ({images.length}/{maxFiles})
        </p>
      </div>

      {uploadProgress !== null && (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
            <span>Uploading previews...</span>
            <span className="tabular-nums">{uploadProgress}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-muted)] overflow-hidden">
            <div
              className="h-full bg-[#4F46E5] transition-all duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {images.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
          {images.map((src, idx) => (
            <div
              key={`${src}-${idx}`}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleReorderDrop(idx)}
              className={cn(
                "group relative aspect-square rounded-[8px] border overflow-hidden bg-[var(--bg-muted)] cursor-grab active:cursor-grabbing",
                idx === 0
                  ? "border-[#4F46E5] ring-1 ring-[#4F46E5]"
                  : "border-[var(--border-subtle)]"
              )}
            >
              <SafeImage
                src={src}
                alt={`Variant view ${idx + 1}`}
                className="h-full w-full"
              />
              {idx === 0 && (
                <span className="absolute left-1.5 top-1.5 rounded bg-[#4F46E5] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  Primary
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/65 px-1.5 py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="text-white/80" title="Drag to reorder">
                  <GripVertical className="h-3.5 w-3.5" />
                </span>
                <div className="flex items-center gap-1">
                  {idx !== 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPrimary(idx);
                      }}
                      title="Set as primary image"
                      className="rounded p-1 text-white hover:bg-white/20 cursor-pointer"
                    >
                      <Star className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeImage(idx);
                    }}
                    title="Remove image"
                    className="rounded p-1 text-red-300 hover:bg-red-500/30 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
};
