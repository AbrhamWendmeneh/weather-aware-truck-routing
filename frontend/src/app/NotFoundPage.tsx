import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="mt-2 text-ink-muted">This address does not match any page in the app.</p>
      <Link to="/" className="mt-4 inline-block font-medium text-brand underline">
        Go to route planner
      </Link>
    </main>
  );
}
