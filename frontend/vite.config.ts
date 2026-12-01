import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

/** Fails a Vercel build that would ship a frontend with no working API. */
function checkVercelEnv(mode: string) {
  if (!process.env["VERCEL"]) return;
  const env = loadEnv(mode, process.cwd(), "VITE_");
  if (["true", "1"].includes((env["VITE_USE_MOCK_API"] ?? "").toLowerCase())) return;
  if (!/^https:\/\/[^/]+\/*$/.test(env["VITE_API_BASE_URL"] ?? "")) {
    throw new Error(
      "Set VITE_API_BASE_URL to the https:// origin of the API, or VITE_USE_MOCK_API=true for a demo.",
    );
  }
}

export default defineConfig(({ command, mode }) => {
  if (command === "build") checkVercelEnv(mode);
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    // main.tsx awaits the data adapter before rendering, which needs top-level await.
    build: { target: "es2022", chunkSizeWarningLimit: 1200 },
  };
});
