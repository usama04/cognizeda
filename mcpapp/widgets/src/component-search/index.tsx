import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { useWidgetProps } from "../use-widget-props";
import { useTheme, useMaxHeight, useDisplayMode } from "../use-openai-global";
import { useCallTool, useWidgetState } from "../use-widget-state";
import type { ComponentSearchProps, ComponentResponse } from "../types";
import { Search, Package, Cpu, Zap, CheckCircle, ExternalLink, ChevronDown, ChevronUp } from "lucide-react";
import "../index.css";

/**
 * Component Search Widget
 *
 * Displays component search results with:
 * - Visual grid/list of components
 * - Component details view
 * - Filtering and search refinement
 * - Integration with ChatGPT for follow-up actions
 */

// Default props for local development
const defaultProps: ComponentSearchProps = {
  components: [
    {
      id: "comp-1",
      name: "100k Resistor",
      description: "100k ohm 0805 SMD resistor",
      reference_prefix: "R",
      symbol_name: "R",
      symbol_data: "",
      footprint_name: "0805",
      footprint_data: null,
      library_name: "Device",
      properties: { tolerance: "5%", power: "0.125W" },
      datasheet_url: "https://example.com/datasheet.pdf",
      manufacturer: "Yageo",
      manufacturer_part_number: "RC0805FR-07100KL",
      tags: ["resistor", "smd", "0805"],
      component_type: "resistor",
      is_active: true,
      is_verified: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "comp-2",
      name: "100nF Capacitor",
      description: "100nF 0603 ceramic capacitor",
      reference_prefix: "C",
      symbol_name: "C",
      symbol_data: "",
      footprint_name: "0603",
      footprint_data: null,
      library_name: "Device",
      properties: { voltage: "50V", dielectric: "X7R" },
      datasheet_url: null,
      manufacturer: "Murata",
      manufacturer_part_number: "GRM188R71H104KA93D",
      tags: ["capacitor", "smd", "0603", "ceramic"],
      component_type: "capacitor",
      is_active: true,
      is_verified: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "comp-3",
      name: "ATmega328P",
      description: "8-bit AVR Microcontroller",
      reference_prefix: "U",
      symbol_name: "ATmega328P",
      symbol_data: "",
      footprint_name: "TQFP-32",
      footprint_data: null,
      library_name: "MCU_Microchip_ATmega",
      properties: { flash: "32KB", ram: "2KB", speed: "20MHz" },
      datasheet_url: "https://ww1.microchip.com/downloads/en/DeviceDoc/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf",
      manufacturer: "Microchip",
      manufacturer_part_number: "ATMEGA328P-AU",
      tags: ["mcu", "avr", "arduino"],
      component_type: "ic",
      is_active: true,
      is_verified: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ],
  query: "resistor",
  total_count: 3,
};

// Component type icon mapping
function getTypeIcon(type: string | undefined | null) {
  if (!type) return <Package className="w-5 h-5" />;
  switch (type.toLowerCase()) {
    case "resistor":
    case "capacitor":
    case "inductor":
      return <Package className="w-5 h-5" />;
    case "ic":
    case "microcontroller":
    case "processor":
    case "mcu":
      return <Cpu className="w-5 h-5" />;
    case "connector":
    case "switch":
    case "relay":
      return <Zap className="w-5 h-5" />;
    default:
      return <Package className="w-5 h-5" />;
  }
}

// Component card component
const ComponentCard: React.FC<{
  component: ComponentResponse;
  isSelected: boolean;
  onSelect: () => void;
  theme: "light" | "dark";
}> = ({ component, isSelected, onSelect, theme }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const bgColor = theme === "dark"
    ? isSelected ? "bg-blue-900/50 border-blue-500" : "bg-gray-800 border-gray-700 hover:border-gray-600"
    : isSelected ? "bg-blue-50 border-blue-500" : "bg-white border-gray-200 hover:border-gray-300";

  const textColor = theme === "dark" ? "text-white" : "text-gray-900";
  const secondaryColor = theme === "dark" ? "text-gray-400" : "text-gray-500";

  return (
    <div
      className={`rounded-lg border p-3 cursor-pointer transition-all ${bgColor}`}
      onClick={onSelect}
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div
          className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${
            theme === "dark" ? "bg-gray-700" : "bg-gray-100"
          }`}
        >
          {getTypeIcon(component.component_type)}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className={`font-medium text-sm truncate ${textColor}`}>{component.name}</h3>
            {component.is_verified && (
              <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
            )}
          </div>

          <div className={`text-xs ${secondaryColor} truncate`}>
            {component.reference_prefix} • {component.library_name}
          </div>

          {component.manufacturer && (
            <div className={`text-xs ${secondaryColor} truncate mt-0.5`}>
              {component.manufacturer}
              {component.manufacturer_part_number && ` - ${component.manufacturer_part_number}`}
            </div>
          )}

          {/* Tags */}
          {component.tags && component.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {component.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className={`px-1.5 py-0.5 rounded text-xs ${
                    theme === "dark" ? "bg-gray-700 text-gray-300" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {tag}
                </span>
              ))}
              {component.tags.length > 3 && (
                <span className={`text-xs ${secondaryColor}`}>+{component.tags.length - 3}</span>
              )}
            </div>
          )}
        </div>

        {/* Expand button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded(!isExpanded);
          }}
          className={`p-1 rounded ${theme === "dark" ? "hover:bg-gray-700" : "hover:bg-gray-100"}`}
        >
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Expanded details */}
      {isExpanded && (
        <div className={`mt-3 pt-3 border-t ${theme === "dark" ? "border-gray-700" : "border-gray-200"}`}>
          {component.description && (
            <p className={`text-xs ${secondaryColor} mb-2`}>{component.description}</p>
          )}

          {/* Properties */}
          {component.properties && Object.keys(component.properties).length > 0 && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              {Object.entries(component.properties).map(([key, value]) => (
                <div key={key} className="flex justify-between">
                  <span className={secondaryColor}>{key}:</span>
                  <span className={textColor}>{String(value)}</span>
                </div>
              ))}
            </div>
          )}

          {/* Footprint */}
          {component.footprint_name && (
            <div className={`text-xs mt-2 ${secondaryColor}`}>
              Footprint: <span className={textColor}>{component.footprint_name}</span>
            </div>
          )}

          {/* Datasheet link */}
          {component.datasheet_url && (
            <a
              href={component.datasheet_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-xs text-blue-500 hover:text-blue-600 mt-2"
            >
              <ExternalLink className="w-3 h-3" />
              Datasheet
            </a>
          )}
        </div>
      )}
    </div>
  );
};

function App() {
  const props = useWidgetProps<ComponentSearchProps>(defaultProps);
  const theme = useTheme();
  const maxHeight = useMaxHeight();
  const displayMode = useDisplayMode();
  const callTool = useCallTool();
  const [widgetState, setWidgetState] = useWidgetState<{ selectedId: string | null }>({
    selectedId: null,
  });

  const { components, query, library_name, component_type, total_count } = props;

  const handleSelect = (component: ComponentResponse) => {
    setWidgetState({ selectedId: component.id });
  };

  const handleRefineSearch = async () => {
    // Example: call the component_search tool to refine
    try {
      await callTool("component_search", {
        query: query || "",
        library_name: library_name,
        limit: 50,
      });
    } catch (error) {
      console.error("Failed to refine search:", error);
    }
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
        className={`flex items-center justify-between px-4 py-3 border-b ${
          theme === "dark" ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-gray-50"
        }`}
      >
        <div className="flex items-center gap-3">
          <Search className="w-5 h-5 text-blue-500" />
          <div>
            <h2 className="font-semibold text-sm">Component Search Results</h2>
            <p className="text-xs opacity-60">
              {total_count} result{total_count !== 1 ? "s" : ""}
              {query && ` for "${query}"`}
              {library_name && ` in ${library_name}`}
              {component_type && ` (${component_type})`}
            </p>
          </div>
        </div>
      </div>

      {/* Component list */}
      <div className="flex-1 overflow-y-auto p-3">
        {components.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <Package className={`w-12 h-12 mb-3 ${theme === "dark" ? "text-gray-600" : "text-gray-300"}`} />
            <p className={`text-sm ${theme === "dark" ? "text-gray-400" : "text-gray-500"}`}>
              No components found
            </p>
            <p className={`text-xs mt-1 ${theme === "dark" ? "text-gray-500" : "text-gray-400"}`}>
              Try a different search term
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {components.map((component) => (
              <ComponentCard
                key={component.id}
                component={component}
                isSelected={widgetState.selectedId === component.id}
                onSelect={() => handleSelect(component)}
                theme={theme}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        className={`flex items-center justify-between px-4 py-2 text-xs border-t ${
          theme === "dark" ? "border-gray-700 bg-gray-800 text-gray-400" : "border-gray-200 bg-gray-50 text-gray-500"
        }`}
      >
        <span>CognizEDA Component Library</span>
        <span>Click to select • Expand for details</span>
      </div>
    </div>
  );
}

// Mount the React app
const rootElement = document.getElementById("component-search-root");
if (rootElement) {
  createRoot(rootElement).render(<App />);
} else {
  console.error("Root element 'component-search-root' not found!");
}
