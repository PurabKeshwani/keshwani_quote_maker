import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "supabase", test: /node_modules[\\/]@supabase/ }],
        },
      },
    },
  },
  preview: { host: "127.0.0.1", port: 4174, strictPort: true },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Keshwani Computers Quote Maker",
        short_name: "KC Quotes",
        theme_color: "#075c49",
        background_color: "#f3f7f6",
        display: "standalone",
        icons: [192, 512].map((size) => ({
          src: "/icons/quote-" + size + ".png",
          sizes: size + "x" + size,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,woff2,svg}"],
        navigateFallback: "index.html",
      },
    }),
  ],
});
