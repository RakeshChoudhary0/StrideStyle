import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/Button";

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[65vh] flex-col items-center justify-center px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[#4F46E5] mb-4">
        <Compass className="h-6 w-6" />
      </div>
      <p className="font-mono text-xs font-semibold text-[#4F46E5]">404</p>
      <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">
        Page not found
      </h1>
      <p className="mt-2 max-w-sm text-sm text-[var(--text-secondary)]">
        The admin route you requested does not exist or may have been moved.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button variant="outline" onClick={() => navigate(-1)}>
          Go Back
        </Button>
        <Button onClick={() => navigate("/")}>Return to Dashboard</Button>
      </div>
    </div>
  );
};
