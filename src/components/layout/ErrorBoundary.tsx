import * as React from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "An unexpected error occurred.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 text-center text-[var(--text-primary)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400 mb-4">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-semibold">
            Something went wrong
          </h1>
          <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
            {this.state.message}
          </p>
          <Button
            className="mt-5"
            onClick={() => {
              this.setState({ hasError: false, message: "" });
              window.location.href = "/";
            }}
          >
            Reload Console
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
