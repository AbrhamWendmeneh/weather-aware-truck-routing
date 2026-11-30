import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import { config } from "@/config/env";
import { createRouteService } from "@/services";
import "@/styles/index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

const service = await createRouteService(config);

createRoot(root).render(
  <StrictMode>
    <App service={service} />
  </StrictMode>,
);
