import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

Object.defineProperty(window, "scrollTo", { writable: true, value: () => {} });
Element.prototype.scrollIntoView = () => {};
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }),
});

// jsdom has no WebGL. The stub exposes the same data the real map draws; layer building is
// covered by mapData.test.ts and rendering is verified in a real browser.
vi.mock("@/components/map/RouteMap", async () => {
  const { RouteMapStub } = await import("./RouteMapStub");
  return { default: RouteMapStub };
});
