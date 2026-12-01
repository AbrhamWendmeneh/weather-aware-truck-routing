/** All browser configuration is read here so components never touch import.meta.env. */
function readBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") return fallback;
  return value.toLowerCase() === "true" || value === "1";
}

export interface AppConfig {
  apiBaseUrl: string;
  useMockApi: boolean;
  apiTimeoutMs: number;
  mapStyleUrl: string;
}

/**
 * Development defaults to the demo adapter. Production builds default to the real API on the same
 * origin, so a missing variable can never ship sample data or call localhost.
 */
export function readConfig(
  env: Record<string, string | undefined>,
  isProduction = false,
): AppConfig {
  const timeout = Number(env["VITE_API_TIMEOUT_MS"]);
  const defaultBaseUrl = isProduction ? "" : "http://localhost:8001";
  return {
    apiBaseUrl: (env["VITE_API_BASE_URL"] ?? defaultBaseUrl).replace(/\/+$/, ""),
    useMockApi: readBool(env["VITE_USE_MOCK_API"], !isProduction),
    apiTimeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : 180_000,
    mapStyleUrl: env["VITE_MAP_STYLE_URL"] || "https://tiles.openfreemap.org/styles/positron",
  };
}

export const config: AppConfig = readConfig(
  import.meta.env as Record<string, string | undefined>,
  import.meta.env.PROD,
);
