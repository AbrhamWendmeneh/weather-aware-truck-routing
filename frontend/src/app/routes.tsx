import type { RouteObject } from "react-router";
import { RouteError } from "@/components/feedback/RouteError";
import { AppShell } from "@/components/layout/AppShell";
import { HistoryPage } from "@/features/route-history/pages/HistoryPage";
import { PlannerPage } from "@/features/route-planner/pages/PlannerPage";
import { NotFoundPage } from "./NotFoundPage";

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <PlannerPage /> },
          { path: "history", element: <HistoryPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
