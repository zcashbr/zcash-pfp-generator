import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],

  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      // "@shared" removido: a pasta shared/ era do OAuth da Manus.
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },

  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),

  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },

  server: {
    host: true,
    port: 5173,
    // Em dev, encaminha as chamadas de API para o backend (pfp-vps) na 3000.
    // Evita CORS e permite usar o caminho relativo "/api/trpc" no cliente.
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
    // Hosts autorizados a acessar o dev server.
    // Substitua "seu-dominio.com" pelo domínio real da sua VPS, ou remova a
    // linha se for usar apenas localmente.
    allowedHosts: ["localhost", "127.0.0.1", ".seu-dominio.com"],
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});