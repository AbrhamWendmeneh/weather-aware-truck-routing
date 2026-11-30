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

export function readConfig(env: Record<string, string | undefined>): AppConfig {
  const timeout = Number(env["VITE_API_TIMEOUT_MS"]);
  return {
    apiBaseUrl: (env["VITE_API_BASE_URL"] ?? "http://localhost:8001").replace(/\/+$/, ""),
    // No backend exists yet, so the demo adapter is the default until explicitly disabled.
    useMockApi: readBool(env["VITE_USE_MOCK_API"], true),
    apiTimeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : 20000,
    mapStyleUrl: env["VITE_MAP_STYLE_URL"] || "https://tiles.openfreemap.org/styles/positron",
  };
}

export const config: AppConfig = readConfig(import.meta.env as Record<string, string | undefined>);
