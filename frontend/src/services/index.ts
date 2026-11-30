import type { AppConfig } from "@/config/env";
import { createApiClient } from "./api/client";
import { createHttpRouteService } from "./api/routes";
import type { RouteService } from "./routeService";

export type { DemoControls, RouteService } from "./routeService";

/**
 * Picks the adapter from configuration. The mock adapter is imported on demand, so its fixtures
 * stay in a separate chunk that is never downloaded when the real API is enabled.
 */
export async function createRouteService(cfg: AppConfig): Promise<RouteService> {
  if (cfg.useMockApi) {
    const { createMockRouteService } = await import("./mock/mockRouteService");
    return createMockRouteService();
  }
  return createHttpRouteService(
    createApiClient({ baseUrl: cfg.apiBaseUrl, timeoutMs: cfg.apiTimeoutMs }),
  );
}
