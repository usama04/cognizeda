import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

/**
 * Generates standalone HTML files for all widgets.
 * Scripts and styles are inlined so ChatGPT can render them without fetching extra files.
 */

// ES module compatible __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const assetsDir = path.resolve(__dirname, "assets");

const readIfExists = (filePath: string) =>
  fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf-8") : "";

function buildHtmlFiles() {
  if (!fs.existsSync(assetsDir)) {
    console.log("No assets directory found. Run build-widgets.ts first.");
    process.exit(1);
  }

  const files = fs.readdirSync(assetsDir);
  const jsFiles = files.filter((f) => f.endsWith(".js"));

  if (jsFiles.length === 0) {
    console.log("No widget JS files found in assets/");
    process.exit(0);
  }

  console.log(`Generating HTML for ${jsFiles.length} widget(s)...`);

  for (const jsFile of jsFiles) {
    const widgetName = jsFile.replace(".js", "");
    const widgetJs = readIfExists(path.join(assetsDir, jsFile));
    const widgetCss = readIfExists(path.join(assetsDir, `${widgetName}.css`));

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CognizEDA - ${widgetName}</title>
  <style>
${widgetCss}
  </style>
</head>
<body>
  <div id="${widgetName}-root"></div>
  <script type="module">
${widgetJs}
  </script>
</body>
</html>`;

    fs.writeFileSync(path.join(assetsDir, `${widgetName}.html`), html, "utf-8");
    console.log(`  Generated ${widgetName}.html with inlined assets`);
  }

  console.log("\nAll HTML files generated successfully!");
}

buildHtmlFiles();
