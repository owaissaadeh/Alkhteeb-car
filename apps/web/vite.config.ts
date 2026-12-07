import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// VITE_PREVIEW=1 ينتج ملف HTML واحداً للمعاينة بلا خادم
const preview = process.env.VITE_PREVIEW === "1";
export default defineConfig({
  plugins: [react(), ...(preview ? [viteSingleFile()] : [])],
  server: { proxy: { "/api": "http://localhost:3000" } },
});
