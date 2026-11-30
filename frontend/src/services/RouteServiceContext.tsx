import { createContext, useContext, type ReactNode } from "react";
import type { RouteService } from "./routeService";

const RouteServiceContext = createContext<RouteService | null>(null);

export function RouteServiceProvider({
  service,
  children,
}: {
  service: RouteService;
  children: ReactNode;
}) {
  return <RouteServiceContext.Provider value={service}>{children}</RouteServiceContext.Provider>;
}

export function useRouteService(): RouteService {
  const service = useContext(RouteServiceContext);
  if (!service) throw new Error("useRouteService must be used inside RouteServiceProvider");
  return service;
}
