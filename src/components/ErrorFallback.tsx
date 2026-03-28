import type { FallbackProps } from "react-error-boundary"
import { AlertCircle } from "lucide-react"

export function ErrorFallback({ resetErrorBoundary }: FallbackProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center text-center gap-4"
      style={{ minHeight: "40vh" }}
    >
      <AlertCircle size={36} strokeWidth={1} className="text-destructive/60" />
      <p className="text-foreground font-medium">Something went wrong</p>
      <p className="text-muted-foreground text-sm max-w-xs">
        We had trouble loading this page.
      </p>
      <button
        onClick={resetErrorBoundary}
        className="mt-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
      >
        Try again
      </button>
    </div>
  )
}
