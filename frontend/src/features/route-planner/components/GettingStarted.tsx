import { CloudSun, Gauge, MapPinned } from "lucide-react";

const STEPS = [
  {
    icon: MapPinned,
    title: "Describe the trip",
    text: "Origin, destination, departure time and load weight.",
  },
  {
    icon: CloudSun,
    title: "Check weather along the way",
    text: "Forecasts are sampled every 10, 25 or 50 miles for when the truck gets there.",
  },
  {
    icon: Gauge,
    title: "Compare and choose",
    text: "See risk exposure, travel time and the recommended route with the reasons behind it.",
  },
];

export function GettingStarted() {
  return (
    <section aria-label="How it works" className="panel p-5">
      <h2 className="text-base font-semibold">Compare routes before the truck leaves</h2>
      <ol className="mt-3 grid gap-5 md:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="flex gap-3">
            <Icon size={20} className="mt-0.5 shrink-0 text-brand" aria-hidden />
            <div>
              <h3 className="font-medium">
                {i + 1}. {title}
              </h3>
              <p className="mt-0.5 text-ink-muted">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
