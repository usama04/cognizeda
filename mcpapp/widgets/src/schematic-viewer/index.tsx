import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { useWidgetProps } from "../use-widget-props";
import { useTheme, useMaxHeight, useDisplayMode } from "../use-openai-global";
import { useRequestFullscreen } from "../use-widget-state";
import type { SchematicViewerProps, GridConfig } from "../types";
import { GridUnits } from "../types";
import { SchematicCanvas, type CanvasMode } from "./SchematicCanvas";
import "../index.css";

/**
 * Schematic Viewer Widget
 *
 * Displays an interactive schematic viewer with:
 * - Konva-based canvas rendering
 * - Pan and zoom controls
 * - Component, wire, and net label visualization
 * - Grid display
 * - Toolbar with tools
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
  objects: [],
  gridConfig: defaultGridConfig,
};

// Tool button component
const ToolButton: React.FC<{
  icon: string;
  label: string;
  isActive?: boolean;
  onClick: () => void;
  theme: "light" | "dark";
}> = ({ icon, label, isActive, onClick, theme }) => {
  const activeClass = isActive
    ? theme === "dark"
      ? "bg-blue-600 text-white"
      : "bg-blue-500 text-white"
    : theme === "dark"
    ? "hover:bg-gray-700 text-gray-300"
    : "hover:bg-gray-200 text-gray-700";

  return (
    <button
      onClick={onClick}
      className={`p-1.5 rounded text-xs transition-colors ${activeClass}`}
      title={label}
    >
      {icon}
    </button>
  );
};

function App() {
  const props = useWidgetProps<SchematicViewerProps>(defaultProps);
  const theme = useTheme();
  const maxHeight = useMaxHeight();
  const displayMode = useDisplayMode();
  const requestFullscreen = useRequestFullscreen();

  const { schematic, objects, gridConfig: initialGridConfig, project } = props;

  // Local state for controls
  const [mode, setMode] = useState<CanvasMode>("pan");
  const [zoom, setZoom] = useState(1);
  const [gridConfig, setGridConfig] = useState<GridConfig>(initialGridConfig || defaultGridConfig);

  // Calculate canvas dimensions based on display mode
  const canvasHeight = displayMode === "fullscreen" ? window.innerHeight - 100 : Math.min(maxHeight - 100, 500);

  const toggleGrid = () => {
    setGridConfig((prev) => ({ ...prev, visible: !prev.visible }));
  };

  const toggleSnap = () => {
    setGridConfig((prev) => ({ ...prev, snap: !prev.snap }));
  };

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev * 1.2, 5));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev / 1.2, 0.1));
  };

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

      {/* Toolbar */}
      <div
        className={`flex items-center gap-2 px-2 py-1.5 border-b ${
          theme === "dark" ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-gray-50"
        }`}
      >
        {/* Tool Selection */}
        <div className={`flex items-center gap-1 p-0.5 rounded ${
          theme === "dark" ? "bg-gray-700" : "bg-gray-100"
        }`}>
          <ToolButton
            icon="🖱️"
            label="Select (S)"
            isActive={mode === "select"}
            onClick={() => setMode("select")}
            theme={theme}
          />
          <ToolButton
            icon="✋"
            label="Pan (Space)"
            isActive={mode === "pan"}
            onClick={() => setMode("pan")}
            theme={theme}
          />
          <ToolButton
            icon="🔌"
            label="Wire (W)"
            isActive={mode === "wire"}
            onClick={() => setMode("wire")}
            theme={theme}
          />
          <ToolButton
            icon="T"
            label="Text"
            isActive={mode === "text"}
            onClick={() => setMode("text")}
            theme={theme}
          />
          <ToolButton
            icon="🏷️"
            label="Net Label"
            isActive={mode === "net_label"}
            onClick={() => setMode("net_label")}
            theme={theme}
          />
          <ToolButton
            icon="📏"
            label="Measure"
            isActive={mode === "measure"}
            onClick={() => setMode("measure")}
            theme={theme}
          />
        </div>

        <div className="flex-1" />

        {/* Zoom Controls */}
        <div className={`flex items-center gap-1 p-0.5 rounded ${
          theme === "dark" ? "bg-gray-700" : "bg-gray-100"
        }`}>
          <ToolButton icon="−" label="Zoom Out" onClick={handleZoomOut} theme={theme} />
          <span className={`px-2 text-xs min-w-[50px] text-center ${
            theme === "dark" ? "text-gray-300" : "text-gray-600"
          }`}>
            {Math.round(zoom * 100)}%
          </span>
          <ToolButton icon="+" label="Zoom In" onClick={handleZoomIn} theme={theme} />
        </div>

        {/* Grid Controls */}
        <div className={`flex items-center gap-1 p-0.5 rounded ${
          theme === "dark" ? "bg-gray-700" : "bg-gray-100"
        }`}>
          <ToolButton
            icon="⊞"
            label={`Grid: ${gridConfig.visible ? "On" : "Off"}`}
            isActive={gridConfig.visible}
            onClick={toggleGrid}
            theme={theme}
          />
          <ToolButton
            icon="🧲"
            label={`Snap: ${gridConfig.snap ? "On" : "Off"}`}
            isActive={gridConfig.snap}
            onClick={toggleSnap}
            theme={theme}
          />
          <span className={`px-2 text-xs ${
            theme === "dark" ? "text-gray-400" : "text-gray-500"
          }`}>
            {gridConfig.units === GridUnits.METRIC ? "mm" : "in"}
          </span>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 relative overflow-hidden">
        <SchematicCanvas
          height={canvasHeight}
          objects={objects}
          gridConfig={gridConfig}
          pageSize={schematic.page_size || "A4"}
          orientation={schematic.orientation || "landscape"}
          theme={theme}
          mode={mode}
          zoom={zoom}
          showTitleBlock={true}
          titleBlockInfo={{
            sheetNumber: schematic.sheet_number || 1,
            totalSheets: 1,
            fileName: `${schematic.name}.kicad_sch`,
            title: schematic.name || "Schematic",
            size: schematic.page_size || "A4",
            date: new Date(schematic.created_at || Date.now()).toISOString().split('T')[0],
            revision: `v${schematic.version || 1}`,
          }}
          onZoomChange={setZoom}
        />
      </div>

      {/* Footer */}
      <div
        className={`flex items-center justify-between px-4 py-1.5 text-xs border-t ${
          theme === "dark" ? "border-gray-700 bg-gray-800 text-gray-400" : "border-gray-200 bg-gray-50 text-gray-500"
        }`}
      >
        <span>CognizEDA Schematic Viewer</span>
        <span>Scroll to zoom • Drag to pan • Right-click for context menu</span>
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
