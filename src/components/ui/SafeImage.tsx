import * as React from "react";
import { Shirt } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SafeImageProps
  extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackLabel?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className,
  fallbackLabel,
  ...props
}) => {
  const [errored, setErrored] = React.useState(false);

  React.useEffect(() => {
    setErrored(false);
  }, [src]);

  if (!src || errored) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackLabel || "Product preview"}
        className={cn(
          "flex flex-col items-center justify-center bg-[var(--bg-muted)] text-[var(--text-muted)] border border-[var(--border-subtle)] select-none",
          className
        )}
      >
        <Shirt className="h-5 w-5 opacity-70" />
        {fallbackLabel && (
          <span className="mt-1 text-[10px] font-medium px-1 truncate max-w-full">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={cn("object-cover bg-[var(--bg-muted)]", className)}
      {...props}
    />
  );
};
