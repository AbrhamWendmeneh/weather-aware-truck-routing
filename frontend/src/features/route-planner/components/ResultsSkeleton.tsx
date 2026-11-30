export function ResultsSkeleton() {
  return (
    <section className="panel p-4">
      <p role="status" className="font-medium">
        Finding alternatives and checking the forecast along each one…
      </p>
      <p className="text-ink-muted">Long trips can take a minute or two.</p>
      <div aria-hidden className="mt-3 grid gap-3 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded bg-canvas" />
        ))}
      </div>
    </section>
  );
}
