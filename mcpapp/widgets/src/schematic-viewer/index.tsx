import React from "react";
import { createRoot } from "react-dom/client";
import { useWidgetProps } from "../use-widget-props";
import { useTheme, useMaxHeight, useDisplayMode } from "../use-openai-global";
import { useRequestFullscreen } from "../use-widget-state";
import type { SchematicViewerProps, GridConfig } from "../types";
import { GridUnits } from "../types";
import { SchematicCanvas } from "./SchematicCanvas";
import "../index.css";

/**
 * Schematic Viewer Widget
 *
 * Displays an interactive schematic viewer with:
 * - Konva-based canvas rendering
 * - Pan and zoom controls
 * - Component, wire, and net label visualization
 * - Grid display
 */

// Default grid configuration
const defaultGridConfig: GridConfig = {
  size: 10,
  majorSize: 50,
  visible: true,
  snap: false,
  color: "#333333",
  majorColor: "#444444",
  units: GridUnits.METRIC,
};

// Default props for local development
const defaultProps: SchematicViewerProps = {
  schematic: {
    id: "demo-schematic",
    name: "Demo Schematic",
    description: "Demo schematic for widget testing",
    project_id: "demo-project",
    s3_file_path: null,
    sheet_number: 1,
    parent_sheet_id: null,
    version: 1,
    page_size: "A4",
    orientation: "landscape",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    cached_data: null,
  },
  objects: [
    // Demo resistor
    {
      id: "comp_1",
      type: "component",
      x: 300,
      y: 200,
      width: 40,
      height: 20,
      rotation: 0,
      reference: "R1",
      value: "10k",
      componentData: {
        name: "Resistor",
        reference_prefix: "R",
        component_type: "resistor",
      },
    },
    // Demo capacitor
    {
      id: "comp_2",
      type: "component",
      x: 500,
      y: 200,
      width: 30,
      height: 30,
      rotation: 0,
      reference: "C1",
      value: "100nF",
      componentData: {
        name: "Capacitor",
        reference_prefix: "C",
        component_type: "capacitor",
      },
    },
    // Demo wire
    {
      id: "wire_1",
      type: "wire",
      x: 340,
      y: 200,
      points: [
        { x: 340, y: 200 },
        { x: 470, y: 200 },
      ],
    },
    // Demo net label
    {
      id: "label_1",
      type: "net_label",
      x: 400,
      y: 180,
      text: "VCC",
      netName: "VCC",
    },
  ],
  gridConfig: defaultGridConfig,
};

function App() {
  const props = useWidgetProps<SchematicViewerProps>(defaultProps);
  const theme = useTheme();
  const maxHeight = useMaxHeight();
  const displayMode = useDisplayMode();
  const requestFullscreen = useRequestFullscreen();

  const { schematic, objects, gridConfig, project } = props;

  // Debug: Log received objects to understand the data structure
  React.useEffect(() => {
    console.log("[SchematicViewer] Received objects:", JSON.stringify(objects, null, 2));
    objects.forEach((obj, idx) => {
      if (obj.type === "component") {
        const compData = obj.componentData as Record<string, unknown> | undefined;
        console.log(`[SchematicViewer] Component ${idx}:`, {
          id: obj.id,
          reference: obj.reference,
          componentId: obj.componentId,
          hasComponentData: !!compData,
          symbolDataType: compData?.symbol_data ? typeof compData.symbol_data : "undefined",
          symbolDataLength: typeof compData?.symbol_data === "string" ? compData.symbol_data.length : "N/A",
        });
      }
    });
  }, [objects]);

  // Calculate canvas dimensions based on display mode
  const canvasHeight = displayMode === "fullscreen" ? window.innerHeight - 60 : Math.min(maxHeight - 60, 500);
  const canvasWidth = displayMode === "fullscreen" ? window.innerWidth : "100%";

  return (
    <div
      className={`flex flex-col h-full ${
        theme === "dark" ? "bg-gray-900 text-white" : "bg-white text-gray-900"
      }`}
      style={{ maxHeight: displayMode === "fullscreen" ? "100vh" : maxHeight }}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between px-4 py-2 border-b ${
          theme === "dark" ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-gray-50"
        }`}
      >
        <div className="flex items-center gap-3">
          <span className="text-lg">📐</span>
          <div>
            <h2 className="font-semibold text-sm">{schematic.name}</h2>
            <p className="text-xs opacity-60">
              Sheet {schematic.sheet_number} • {schematic.page_size} {schematic.orientation}
              {project && ` • ${project.name}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Object count */}
          <span className="text-xs opacity-60">{objects.length} objects</span>

          {/* Fullscreen button */}
          {displayMode !== "fullscreen" && (
            <button
              onClick={requestFullscreen}
              className={`p-1.5 rounded text-xs ${
                theme === "dark"
                  ? "hover:bg-gray-700 text-gray-300"
                  : "hover:bg-gray-200 text-gray-600"
              }`}
              title="Fullscreen"
            >
              ⛶
            </button>
          )}
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 relative overflow-hidden">
        <SchematicCanvas
          width={typeof canvasWidth === "number" ? canvasWidth : undefined}
          height={canvasHeight}
          objects={objects}
          gridConfig={gridConfig || defaultGridConfig}
          pageSize={schematic.page_size || "A4"}
          orientation={schematic.orientation || "landscape"}
          theme={theme}
        />
      </div>

      {/* Footer */}
      <div
        className={`flex items-center justify-between px-4 py-1.5 text-xs border-t ${
          theme === "dark" ? "border-gray-700 bg-gray-800 text-gray-400" : "border-gray-200 bg-gray-50 text-gray-500"
        }`}
      >
        <span>CognizEDA Schematic Viewer</span>
        <span>Scroll to zoom • Drag to pan</span>
      </div>
    </div>
  );
}

// Mount the React app
const rootElement = document.getElementById("schematic-viewer-root");
if (rootElement) {
  createRoot(rootElement).render(<App />);
} else {
  console.error("Root element 'schematic-viewer-root' not found!");
}
