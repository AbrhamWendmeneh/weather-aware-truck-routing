import { useRouteError } from "react-router";
import { Button } from "@/components/common/Button";

/** Last-resort boundary so an unexpected render error never leaves a blank screen. */
export function RouteError() {
  const error = useRouteError();
  return (
    <main className="mx-auto max-w-xl px-4 py-20 text-center" role="alert">
      <h1 className="text-xl font-semibold">This view could not be displayed</h1>
      <p className="mt-2 text-ink-muted">
        {error instanceof Error ? error.message : "An unexpected error occurred."}
      </p>
      <Button className="mt-4" onClick={() => window.location.reload()}>
        Reload the app
      </Button>
    </main>
  );
}
