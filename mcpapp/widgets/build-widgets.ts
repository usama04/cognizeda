import { build } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

// ES module compatible __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const srcDir = path.resolve(__dirname, "src");
const outDir = path.resolve(__dirname, "assets");

// Find all widgets
const entries = fs.readdirSync(srcDir, { withFileTypes: true });
const widgets = entries
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(srcDir, e.name, "index.tsx")))
  .map((e) => e.name);

if (widgets.length === 0) {
  console.log("No widgets found in src/");
  process.exit(0);
}

console.log(`Found ${widgets.length} widget(s): ${widgets.join(", ")}`);

// Clear assets
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// Build each widget separately (prevents code splitting)
for (const name of widgets) {
  console.log(`\nBuilding ${name}...`);

  await build({
    plugins: [tailwindcss(), react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      outDir,
      emptyOutDir: false,
      minify: "esbuild",
      cssCodeSplit: false,
      rollupOptions: {
        input: path.join(srcDir, name, "index.tsx"),
        output: {
          format: "es",
          entryFileNames: `${name}.js`,
          assetFileNames: `${name}.css`,
          inlineDynamicImports: true, // Critical: no code splitting!
        },
      },
    },
    logLevel: "warn",
  });

  console.log(`  Built ${name}`);
}

console.log("\nAll widgets built successfully!");
