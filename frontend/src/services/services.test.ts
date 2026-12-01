import { afterEach, describe, expect, it, vi } from "vitest";
import { readConfig } from "@/config/env";
import { createRouteService } from "@/services";
import { demoAnalysis, REQUEST } from "@/test/fixtures";
import { createApiClient } from "./api/client";
import { createHttpRouteService } from "./api/routes";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const serviceWith = (fetchImpl: typeof fetch, timeoutMs = 1000) =>
  createHttpRouteService(createApiClient({ baseUrl: "http://api.test", timeoutMs, fetchImpl }));

afterEach(() => vi.useRealTimers());

describe("adapter selection", () => {
  it("uses the demo adapter by default", async () => {
    const service = await createRouteService(readConfig({}));
    expect(service.mode).toBe("mock");
    expect(service.demo).toBeDefined();
  });

  it("uses the HTTP adapter when VITE_USE_MOCK_API=false", async () => {
    const service = await createRouteService(readConfig({ VITE_USE_MOCK_API: "false" }));
    expect(service.mode).toBe("http");
    expect(service.demo).toBeUndefined();
  });

  it("uses the real API on the same origin by default in production", async () => {
    const cfg = readConfig({}, true);
    expect(cfg).toMatchObject({ useMockApi: false, apiBaseUrl: "" });
    expect((await createRouteService(cfg)).mode).toBe("http");
  });

  it("keeps the demo adapter available in production when asked for", () => {
    expect(readConfig({ VITE_USE_MOCK_API: "true" }, true).useMockApi).toBe(true);
  });

  it("normalizes configuration", () => {
    const cfg = readConfig({ VITE_API_BASE_URL: "https://x.test//", VITE_API_TIMEOUT_MS: "nope" });
    expect(cfg.apiBaseUrl).toBe("https://x.test");
    expect(cfg.apiTimeoutMs).toBe(180_000);
  });
});

describe("HTTP adapter", () => {
  it("posts the request as JSON and returns the analysis", async () => {
    const analysis = demoAnalysis("clear");
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(json(analysis));
    await expect(serviceWith(fetchImpl).analyzeRoute(REQUEST)).resolves.toEqual(analysis);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe("http://api.test/api/v1/route-analyses/");
    expect(init).toMatchObject({ method: "POST", body: JSON.stringify(REQUEST) });
  });

  it("builds the other endpoint URLs", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async () => json([]));
    const service = serviceWith(fetchImpl);
    await service.searchLocations("salt lake");
    await service.getRouteDetails("a/1", "r1");
    await service.getCheckpointDetails("a1", "r1", "c1");
    expect(fetchImpl.mock.calls.map((c) => c[0])).toEqual([
      "http://api.test/api/v1/locations/?q=salt+lake",
      "http://api.test/api/v1/route-analyses/a%2F1/routes/r1/",
      "http://api.test/api/v1/route-analyses/a1/routes/r1/checkpoints/c1/",
    ]);
  });

  it("surfaces the documented error format", async () => {
    const body = {
      error: { code: "validation_error", message: "Bad.", details: { origin: ["x"] } },
    };
    await expect(
      serviceWith(async () => json(body, 400)).analyzeRoute(REQUEST),
    ).rejects.toMatchObject({ status: 400, code: "validation_error", details: { origin: ["x"] } });
  });

  it("understands DRF default errors and HTML error pages", async () => {
    await expect(
      serviceWith(async () => json({ detail: "Throttled." }, 429)).analyzeRoute(REQUEST),
    ).rejects.toMatchObject({ message: "Throttled.", status: 429 });
    await expect(
      serviceWith(async () => new Response("<h1>500</h1>", { status: 500 })).analyzeRoute(REQUEST),
    ).rejects.toMatchObject({ status: 500, code: "http_error" });
  });

  it("rejects unreadable and mismatched responses", async () => {
    await expect(
      serviceWith(async () => new Response("<html>")).analyzeRoute(REQUEST),
    ).rejects.toMatchObject({ code: "invalid_json" });
    await expect(
      serviceWith(async () => json({ routes: [{}] })).analyzeRoute(REQUEST),
    ).rejects.toMatchObject({ code: "contract_mismatch" });
  });

  it("reports network failures and timeouts", async () => {
    const failing = () => Promise.reject(new TypeError("Failed to fetch"));
    await expect(serviceWith(failing).analyzeRoute(REQUEST)).rejects.toMatchObject({
      code: "network_error",
    });
    const hanging: typeof fetch = (_url, init) =>
      new Promise((_, reject) =>
        init!.signal!.addEventListener("abort", () => reject(new DOMException("", "AbortError"))),
      );
    await expect(serviceWith(hanging, 10).analyzeRoute(REQUEST)).rejects.toMatchObject({
      code: "timeout",
    });
  });
});
