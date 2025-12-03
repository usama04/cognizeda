import React, { useRef, useState, useCallback, useEffect } from "react";
import { Stage, Layer, Rect, Line, Group, Text, Circle, Path } from "react-konva";
import type Konva from "konva";
import type { CanvasObject, GridConfig, Point } from "../types";
import { parseKiCadSymbol, type ParsedSymbol, type SymbolShape } from "../kicadSymbolParser";

interface SchematicCanvasProps {
  width?: number;
  height: number;
  objects: CanvasObject[];
  gridConfig: GridConfig;
  pageSize: string;
  orientation: string;
  theme: "light" | "dark";
}

// Page sizes in mm
const pageSizes: Record<string, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  A3: { width: 297, height: 420 },
  A2: { width: 420, height: 594 },
  A1: { width: 594, height: 841 },
  Letter: { width: 216, height: 279 },
};

export const SchematicCanvas: React.FC<SchematicCanvasProps> = ({
  width,
  height,
  objects,
  gridConfig,
  pageSize,
  orientation,
  theme,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 100, y: 80 });
  const [isPanning, setIsPanning] = useState(false);
  const [lastPointerPosition, setLastPointerPosition] = useState({ x: 0, y: 0 });
  const [containerWidth, setContainerWidth] = useState(width || 800);

  // Handle container resize
  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current && !width) {
        setContainerWidth(containerRef.current.offsetWidth);
      }
    };
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, [width]);

  // Calculate page dimensions
  const size = pageSizes[pageSize] || pageSizes.A4;
  const pageWidth = orientation === "landscape" ? size.height : size.width;
  const pageHeight = orientation === "landscape" ? size.width : size.height;
  const pageScale = 3.5;
  const pixelWidth = pageWidth * pageScale;
  const pixelHeight = pageHeight * pageScale;
  const pageX = 100;
  const pageY = 80;

  // Handle wheel for zoom
  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;

      const oldScale = zoom;
      const pointer = stage.getPointerPosition();
      if (!pointer) return;

      const mousePointTo = {
        x: (pointer.x - stage.x()) / oldScale,
        y: (pointer.y - stage.y()) / oldScale,
      };

      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const newScale = Math.max(0.1, Math.min(5, direction > 0 ? oldScale * 1.1 : oldScale / 1.1));

      setZoom(newScale);
      setOffset({
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      });
    },
    [zoom]
  );

  // Handle mouse down for panning
  const handleMouseDown = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    // Right click or middle click or space+click for pan
    if (e.evt.button === 1 || e.evt.button === 2 || e.evt.button === 0) {
      setIsPanning(true);
      const stage = stageRef.current;
      if (stage) {
        const pointer = stage.getPointerPosition();
        if (pointer) {
          setLastPointerPosition(pointer);
        }
      }
    }
  }, []);

  // Handle mouse move for panning
  const handleMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (!isPanning) return;
      const stage = stageRef.current;
      if (!stage) return;

      const pointer = stage.getPointerPosition();
      if (!pointer) return;

      const dx = pointer.x - lastPointerPosition.x;
      const dy = pointer.y - lastPointerPosition.y;

      setOffset({
        x: offset.x + dx,
        y: offset.y + dy,
      });
      setLastPointerPosition(pointer);
    },
    [isPanning, lastPointerPosition, offset]
  );

  // Handle mouse up
  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
  }, []);

  const actualWidth = width || containerWidth;
  const bgColor = theme === "dark" ? "#0A0A0A" : "#F5F5F5";
  const gridColor = theme === "dark" ? "#333333" : "#DDDDDD";
  const majorGridColor = theme === "dark" ? "#444444" : "#CCCCCC";

  return (
    <div
      ref={containerRef}
      className="w-full h-full"
      style={{ cursor: isPanning ? "grabbing" : "grab" }}
    >
      <Stage
        ref={stageRef}
        width={actualWidth}
        height={height}
        x={offset.x}
        y={offset.y}
        scaleX={zoom}
        scaleY={zoom}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onContextMenu={(e) => e.evt.preventDefault()}
      >
        {/* Background and Grid Layer */}
        <Layer listening={false}>
          {/* Canvas background */}
          <Rect
            x={-offset.x / zoom}
            y={-offset.y / zoom}
            width={actualWidth / zoom}
            height={height / zoom}
            fill={bgColor}
          />

          {/* Page border */}
          <Rect
            x={pageX}
            y={pageY}
            width={pixelWidth}
            height={pixelHeight}
            fill={theme === "dark" ? "#111111" : "#FFFFFF"}
            stroke={theme === "dark" ? "#444444" : "#CCCCCC"}
            strokeWidth={1}
          />

          {/* Grid */}
          {gridConfig.visible && (
            <Grid
              pageX={pageX}
              pageY={pageY}
              pageWidth={pixelWidth}
              pageHeight={pixelHeight}
              gridSize={gridConfig.size}
              majorSize={gridConfig.majorSize}
              gridColor={gridColor}
              majorGridColor={majorGridColor}
            />
          )}
        </Layer>

        {/* Objects Layer */}
        <Layer>
          {/* Render wires first (below components) */}
          {objects
            .filter((obj) => obj.type === "wire")
            .map((wire) => (
              <WireRenderer key={wire.id} wire={wire} theme={theme} />
            ))}

          {/* Render components */}
          {objects
            .filter((obj) => obj.type === "component")
            .map((comp) => (
              <ComponentRenderer key={comp.id} component={comp} theme={theme} />
            ))}

          {/* Render net labels */}
          {objects
            .filter((obj) => obj.type === "net_label")
            .map((label) => (
              <NetLabelRenderer key={label.id} label={label} theme={theme} />
            ))}

          {/* Render text */}
          {objects
            .filter((obj) => obj.type === "text")
            .map((textObj) => (
              <TextRenderer key={textObj.id} textObj={textObj} theme={theme} />
            ))}
        </Layer>
      </Stage>

      {/* Zoom indicator */}
      <div
        className={`absolute bottom-2 right-2 px-2 py-1 rounded text-xs ${
          theme === "dark" ? "bg-gray-800 text-gray-300" : "bg-gray-200 text-gray-700"
        }`}
      >
        {Math.round(zoom * 100)}%
      </div>
    </div>
  );
};

// Grid component
const Grid: React.FC<{
  pageX: number;
  pageY: number;
  pageWidth: number;
  pageHeight: number;
  gridSize: number;
  majorSize: number;
  gridColor: string;
  majorGridColor: string;
}> = ({ pageX, pageY, pageWidth, pageHeight, gridSize, majorSize, gridColor, majorGridColor }) => {
  const lines: React.ReactElement[] = [];
  const margin = 35; // 10mm * 3.5
  const gridX = pageX + margin;
  const gridY = pageY + margin;
  const gridWidth = pageWidth - margin * 2;
  const gridHeight = pageHeight - margin * 2;

  // Minor grid
  for (let x = 0; x <= gridWidth / gridSize; x++) {
    const xPos = gridX + x * gridSize;
    lines.push(
      <Line
        key={`gv-${x}`}
        points={[xPos, gridY, xPos, gridY + gridHeight]}
        stroke={gridColor}
        strokeWidth={0.5}
        opacity={0.6}
      />
    );
  }
  for (let y = 0; y <= gridHeight / gridSize; y++) {
    const yPos = gridY + y * gridSize;
    lines.push(
      <Line
        key={`gh-${y}`}
        points={[gridX, yPos, gridX + gridWidth, yPos]}
        stroke={gridColor}
        strokeWidth={0.5}
        opacity={0.6}
      />
    );
  }

  // Major grid
  for (let x = 0; x <= gridWidth / majorSize; x++) {
    const xPos = gridX + x * majorSize;
    lines.push(
      <Line
        key={`mgv-${x}`}
        points={[xPos, gridY, xPos, gridY + gridHeight]}
        stroke={majorGridColor}
        strokeWidth={1}
        opacity={0.8}
      />
    );
  }
  for (let y = 0; y <= gridHeight / majorSize; y++) {
    const yPos = gridY + y * majorSize;
    lines.push(
      <Line
        key={`mgh-${y}`}
        points={[gridX, yPos, gridX + gridWidth, yPos]}
        stroke={majorGridColor}
        strokeWidth={1}
        opacity={0.8}
      />
    );
  }

  return <Group>{lines}</Group>;
};

// Wire renderer
const WireRenderer: React.FC<{ wire: CanvasObject; theme: "light" | "dark" }> = ({ wire, theme }) => {
  if (!wire.points || wire.points.length < 2) return null;

  const flatPoints = wire.points.flatMap((p) => [p.x, p.y]);
  const wireColor = wire.color || (theme === "dark" ? "#00FF00" : "#008800");

  return (
    <Group>
      <Line points={flatPoints} stroke={wireColor} strokeWidth={2} lineCap="round" lineJoin="round" />
      {/* Junction dots at endpoints */}
      {wire.points.map((point, idx) => (
        <Circle key={idx} x={point.x} y={point.y} radius={3} fill={wireColor} />
      ))}
    </Group>
  );
};

// Render a single shape from parsed symbol data
const renderShape = (shape: SymbolShape, index: number, strokeColor: string): React.ReactNode => {
  const stroke = shape.stroke || strokeColor;

  switch (shape.type) {
    case 'rectangle': {
      const { start, end } = shape.data;
      return (
        <Rect
          key={`rect-${index}`}
          x={Math.min(start.x, end.x)}
          y={Math.min(start.y, end.y)}
          width={Math.abs(end.x - start.x)}
          height={Math.abs(end.y - start.y)}
          fill={shape.fill}
          stroke={stroke}
          strokeWidth={shape.strokeWidth || 1}
        />
      );
    }
    case 'polyline': {
      const points = shape.data.points.flatMap((p: {x: number, y: number}) => [p.x, p.y]);
      return (
        <Line
          key={`poly-${index}`}
          points={points}
          stroke={stroke}
          strokeWidth={shape.strokeWidth || 1}
          fill="transparent"
        />
      );
    }
    case 'circle':
      return (
        <Circle
          key={`circle-${index}`}
          x={shape.data.center.x}
          y={shape.data.center.y}
          radius={shape.data.radius}
          fill={shape.fill}
          stroke={stroke}
          strokeWidth={shape.strokeWidth || 1}
        />
      );
    case 'arc': {
      const arcStart = shape.data.start;
      const arcMid = shape.data.mid;
      const arcEnd = shape.data.end;
      const path = `M ${arcStart.x},${arcStart.y} Q ${arcMid.x},${arcMid.y} ${arcEnd.x},${arcEnd.y}`;
      return (
        <Path
          key={`arc-${index}`}
          data={path}
          stroke={stroke}
          strokeWidth={shape.strokeWidth || 1}
          fill="transparent"
        />
      );
    }
    case 'text':
      return (
        <Text
          key={`text-${index}`}
          x={shape.data.x}
          y={shape.data.y}
          text={shape.data.text}
          fontSize={shape.data.fontSize || 12}
          rotation={shape.data.angle || 0}
          fill={stroke}
          fontFamily="Arial"
        />
      );
    default:
      return null;
  }
};

// Component renderer using KiCad symbol parser
const ComponentRenderer: React.FC<{ component: CanvasObject; theme: "light" | "dark" }> = ({
  component,
  theme,
}) => {
  const strokeColor = theme === "dark" ? "#E5E5E5" : "#333333";
  const fillColor = theme === "dark" ? "#111111" : "#FAFAFA";
  const textColor = theme === "dark" ? "#E5E5E5" : "#333333";

  const compData = component.componentData as Record<string, unknown> | undefined;
  const symbolData = compData?.symbol_data;
  const width = component.width || 40;
  const height = component.height || 20;

  // Debug: Log what we're working with
  console.log(`[ComponentRenderer] ref=${component.reference}`, {
    hasComponentData: !!compData,
    componentDataKeys: compData ? Object.keys(compData) : [],
    symbolDataType: typeof symbolData,
    symbolDataValue: typeof symbolData === 'string'
      ? `string(${symbolData.length} chars): ${symbolData.substring(0, 100)}...`
      : symbolData,
  });

  // Try to parse KiCad symbol data - only if it's a string
  const parsed = (typeof symbolData === 'string' && symbolData.trim())
    ? parseKiCadSymbol(symbolData)
    : null;

  console.log(`[ComponentRenderer] ref=${component.reference} parsed:`, {
    parsed: !!parsed,
    shapesCount: parsed?.shapes?.length ?? 0,
    pinsCount: parsed?.pins?.length ?? 0,
  });

  // Check if we have pins data in componentData (for extended symbols that don't have their own shapes)
  const pinsFromData = compData?.pins as Array<{
    number: string;
    name: string;
    position: { x: number; y: number };
    angle?: number;
  }> | undefined;

  // Detect if this is an op-amp (has +, -, and output pins)
  const isOpAmp = pinsFromData?.some(p => p.name === '+' || p.name === '-');

  if (parsed && parsed.shapes.length > 0) {
    // Render actual KiCad symbol
    const centerX = (parsed.bounds.minX + parsed.bounds.maxX) / 2;
    const centerY = (parsed.bounds.minY + parsed.bounds.maxY) / 2;

    return (
      <Group x={component.x} y={component.y} rotation={component.rotation || 0}>
        {/* Symbol shapes centered */}
        <Group x={-centerX} y={-centerY}>
          {parsed.shapes.map((shape, index) => renderShape(shape, index, strokeColor))}

          {/* Render pins */}
          {parsed.pins.map((pin, index) => {
            let x1 = pin.x, y1 = pin.y, x2 = pin.x, y2 = pin.y;
            switch (pin.orientation) {
              case 'R': x2 += pin.length; break;
              case 'L': x2 -= pin.length; break;
              case 'U': y2 -= pin.length; break;
              case 'D': y2 += pin.length; break;
            }
            return (
              <Group key={`pin-${index}`}>
                <Line points={[x1, y1, x2, y2]} stroke="#374151" strokeWidth={1.5} />
                <Circle x={x2} y={y2} radius={1} fill="#374151" />
              </Group>
            );
          })}
        </Group>

        {/* Reference designator */}
        <Text
          x={-20}
          y={parsed.bounds.minY - centerY - 15}
          text={component.reference || "?"}
          fontSize={10}
          fill={textColor}
          fontStyle="bold"
        />

        {/* Value */}
        <Text
          x={-20}
          y={parsed.bounds.maxY - centerY + 5}
          text={component.value || ""}
          fontSize={9}
          fill={theme === "dark" ? "#888888" : "#666666"}
        />
      </Group>
    );
  }

  // For extended symbols with pins data, render using the pins
  if (pinsFromData && pinsFromData.length > 0) {
    // Scale factor for pin positions (KiCad uses mm, we use pixels)
    const scale = 4;

    if (isOpAmp) {
      // Render op-amp triangle shape
      const triSize = 30;
      return (
        <Group x={component.x} y={component.y} rotation={component.rotation || 0}>
          {/* Op-amp triangle body */}
          <Line
            points={[
              -triSize, -triSize * 0.8,  // Top left
              triSize, 0,                 // Right point (output)
              -triSize, triSize * 0.8,   // Bottom left
              -triSize, -triSize * 0.8,  // Back to top
            ]}
            stroke={strokeColor}
            strokeWidth={1.5}
            closed
            fill={fillColor}
          />
          {/* + input label */}
          <Text x={-triSize + 5} y={8} text="+" fontSize={12} fill={strokeColor} />
          {/* - input label */}
          <Text x={-triSize + 5} y={-14} text="−" fontSize={12} fill={strokeColor} />

          {/* Render pins from data */}
          {pinsFromData.map((pin, idx) => {
            const px = pin.position.x * scale;
            const py = -pin.position.y * scale; // Flip Y for screen coords
            return (
              <Group key={`pin-${idx}`}>
                <Circle x={px} y={py} radius={2} fill={strokeColor} />
              </Group>
            );
          })}

          {/* Reference */}
          <Text
            x={-20}
            y={-triSize - 15}
            text={component.reference || "?"}
            fontSize={10}
            fill={textColor}
            fontStyle="bold"
          />
          {/* Value */}
          <Text
            x={-20}
            y={triSize + 5}
            text={component.value || ""}
            fontSize={9}
            fill={theme === "dark" ? "#888888" : "#666666"}
          />
        </Group>
      );
    }

    // Generic IC with pins - render as rectangle with pin dots
    const pinBounds = pinsFromData.reduce(
      (acc, p) => ({
        minX: Math.min(acc.minX, p.position.x),
        maxX: Math.max(acc.maxX, p.position.x),
        minY: Math.min(acc.minY, p.position.y),
        maxY: Math.max(acc.maxY, p.position.y),
      }),
      { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
    );

    const icWidth = Math.max(40, (pinBounds.maxX - pinBounds.minX) * scale + 20);
    const icHeight = Math.max(30, (pinBounds.maxY - pinBounds.minY) * scale + 20);

    return (
      <Group x={component.x} y={component.y} rotation={component.rotation || 0}>
        <Rect
          x={-icWidth / 2}
          y={-icHeight / 2}
          width={icWidth}
          height={icHeight}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={1.5}
        />
        {/* Render pins */}
        {pinsFromData.map((pin, idx) => {
          const px = pin.position.x * scale;
          const py = -pin.position.y * scale;
          return <Circle key={`pin-${idx}`} x={px} y={py} radius={2} fill={strokeColor} />;
        })}
        <Text
          x={-icWidth / 2}
          y={-icHeight / 2 - 15}
          text={component.reference || "?"}
          fontSize={10}
          fill={textColor}
          fontStyle="bold"
        />
        <Text
          x={-icWidth / 2}
          y={icHeight / 2 + 5}
          text={component.value || ""}
          fontSize={9}
          fill={theme === "dark" ? "#888888" : "#666666"}
        />
      </Group>
    );
  }

  // Final fallback: simple rectangle
  return (
    <Group x={component.x} y={component.y} rotation={component.rotation || 0}>
      <Rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth={1.5}
      />
      <Text
        x={-width / 2}
        y={-height / 2 - 15}
        text={component.reference || "?"}
        fontSize={10}
        fill={textColor}
        fontStyle="bold"
      />
      <Text
        x={-width / 2}
        y={height / 2 + 5}
        text={component.value || ""}
        fontSize={9}
        fill={theme === "dark" ? "#888888" : "#666666"}
      />
    </Group>
  );
};

// Net label renderer
const NetLabelRenderer: React.FC<{ label: CanvasObject; theme: "light" | "dark" }> = ({ label, theme }) => {
  const textColor = theme === "dark" ? "#00BFFF" : "#0066CC";
  const bgColor = theme === "dark" ? "#001133" : "#E6F3FF";

  return (
    <Group x={label.x} y={label.y} rotation={label.rotation || 0}>
      <Rect
        x={-2}
        y={-10}
        width={(label.text?.length || 3) * 7 + 8}
        height={16}
        fill={bgColor}
        stroke={textColor}
        strokeWidth={1}
        cornerRadius={2}
      />
      <Text x={2} y={-6} text={label.text || label.netName || ""} fontSize={10} fill={textColor} fontStyle="bold" />
    </Group>
  );
};

// Text renderer
const TextRenderer: React.FC<{ textObj: CanvasObject; theme: "light" | "dark" }> = ({ textObj, theme }) => {
  const textColor = theme === "dark" ? "#E5E5E5" : "#333333";

  return (
    <Text
      x={textObj.x}
      y={textObj.y}
      text={textObj.text || ""}
      fontSize={textObj.fontSize || 12}
      fill={textColor}
      rotation={textObj.rotation || 0}
    />
  );
};
