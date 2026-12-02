import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The API (server folder) runs on 127.0.0.1:3001; API_URL points the dev server somewhere else
const api = process.env.API_URL ?? "http://127.0.0.1:3001";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // All packages are in the node_modules folder of the repository (npm workspaces),
  // so Vite keeps its cache there too instead of creating client/node_modules
  cacheDir: "../node_modules/.vite",
  server: {
    proxy: { "/api": api },
    // The app only calls its own address, so it needs no CORS. Vite's default would let
    // pages on other localhost ports use the API through the proxy. (`vite preview` uses this too.)
    cors: false,
    // Files the dev server may send: the app and the packages. With workspaces, Vite would
    // otherwise allow the whole repository, including the server folder with your database.
    fs: { allow: [".", "../node_modules"] },
  },
});
