import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

// ES module compatible __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Automatically discover all widgets in src/
 * Each widget should be in its own directory with index.tsx
 */
function discoverWidgets() {
  const srcDir = path.resolve(__dirname, "src");
  const widgets: Record<string, string> = {};

  if (!fs.existsSync(srcDir)) {
    return widgets;
  }

  // Find all index.tsx files in subdirectories
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const widgetPath = path.join(srcDir, entry.name, "index.tsx");
      if (fs.existsSync(widgetPath)) {
        widgets[entry.name] = widgetPath;
      }
    }
  }

  return widgets;
}

const widgetEntries = discoverWidgets();

/**
 * Dev server plugin to serve widget HTML files
 */
function devServerPlugin(): Plugin {
  return {
    name: "widget-dev-server",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.method !== "GET" || !req.url) return next();

        const url = req.url.split("?")[0];

        // Serve widget HTML files
        if (url.endsWith(".html")) {
          const widgetName = url.replace(/^\//, "").replace(/\.html$/, "");
          if (widgetEntries[widgetName]) {
            const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CognizEDA - ${widgetName}</title>
  <script type="module" src="/src/${widgetName}/index.tsx"></script>
  <link rel="stylesheet" href="/src/index.css">
</head>
<body>
  <div id="${widgetName}-root"></div>
</body>
</html>`;
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.end(html);
            return;
          }
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    devServerPlugin(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: "assets",
    emptyOutDir: true,
    rollupOptions: {
      input: widgetEntries,
      output: {
        entryFileNames: "[name].js",
        assetFileNames: "[name].[ext]",
      },
    },
  },
  server: {
    port: 4444,
    cors: true,
  },
});
