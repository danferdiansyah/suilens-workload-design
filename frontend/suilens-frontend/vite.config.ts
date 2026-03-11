import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy: {
      "/api/lenses": {
        target: process.env.VITE_CATALOG_URL || "http://localhost:3001",
        changeOrigin: true,
      },
      "/api/orders": {
        target: process.env.VITE_ORDER_URL || "http://localhost:3002",
        changeOrigin: true,
      },
      "/api/inventory": {
        target: process.env.VITE_INVENTORY_URL || "http://localhost:3003",
        changeOrigin: true,
      },
    },
  },
});
