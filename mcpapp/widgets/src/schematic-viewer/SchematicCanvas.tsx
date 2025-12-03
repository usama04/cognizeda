import React, { useRef, useState, useCallback, useEffect } from "react";
import { Stage, Layer, Rect, Line, Group, Text, Circle, Path } from "react-konva";
import type Konva from "konva";
import type { CanvasObject, GridConfig } from "../types";
import { parseKiCadSymbol, type SymbolShape } from "../kicadSymbolParser";

// Canvas modes
export type CanvasMode = "select" | "pan" | "wire" | "text" | "net_label" | "measure";

interface TitleBlockInfo {
  sheetNumber: number;
  totalSheets: number;
  fileName: string;
  title: string;
  size: string;
  date: string;
  revision: string;
}

interface Point {
  x: number;
  y: number;
}

interface SchematicCanvasProps {
  width?: number;
  height: number;
  objects: CanvasObject[];
  gridConfig: GridConfig;
  pageSize: string;
  orientation: string;
  theme: "light" | "dark";
  mode?: CanvasMode;
  showTitleBlock?: boolean;
  titleBlockInfo?: TitleBlockInfo;
  zoom?: number;
  onZoomChange?: (zoom: number) => void;
  onModeChange?: (mode: CanvasMode) => void;
  onObjectsChange?: (objects: CanvasObject[]) => void;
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
  objects: initialObjects,
  gridConfig,
  pageSize,
  orientation,
  theme,
  mode = "pan",
  showTitleBlock = true,
  titleBlockInfo,
  zoom: externalZoom,
  onZoomChange,
  onModeChange,
  onObjectsChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const [internalZoom, setInternalZoom] = useState(1);
  const zoom = externalZoom !== undefined ? externalZoom : internalZoom;
  const [offset, setOffset] = useState({ x: 100, y: 80 });
  const [isPanning, setIsPanning] = useState(false);
  const [lastPointerPosition, setLastPointerPosition] = useState({ x: 0, y: 0 });
  const [containerWidth, setContainerWidth] = useState(width || 800);

  // Tool states
  const [objects, setObjects] = useState<CanvasObject[]>(initialObjects);
  const [selectedObjectIds, setSelectedObjectIds] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<Point | null>(null);
  const [currentWire, setCurrentWire] = useState<Point[]>([]);
  const [previewPoint, setPreviewPoint] = useState<Point | null>(null);
  const [measurePoints, setMeasurePoints] = useState<Point[]>([]);

  // Sync objects when initialObjects change
  useEffect(() => {
    setObjects(initialObjects);
  }, [initialObjects]);

  // Notify parent of object changes
  useEffect(() => {
    if (onObjectsChange && objects !== initialObjects) {
      onObjectsChange(objects);
    }
  }, [objects, onObjectsChange, initialObjects]);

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

  // Snap to grid
  const snapToGrid = useCallback((point: Point): Point => {
    if (!gridConfig.snap) return point;
    const gridSize = gridConfig.size;
    return {
      x: Math.round(point.x / gridSize) * gridSize,
      y: Math.round(point.y / gridSize) * gridSize,
    };
  }, [gridConfig]);

  // Get world coordinates from stage pointer
  const getWorldPosition = useCallback((stage: Konva.Stage): Point | null => {
    const pointer = stage.getPointerPosition();
    if (!pointer) return null;
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    return transform.point(pointer);
  }, []);

  // Handle zoom change
  const handleZoomChange = useCallback((newZoom: number) => {
    const actualZoom = Math.max(0.1, Math.min(5, newZoom));
    if (externalZoom === undefined) {
      setInternalZoom(actualZoom);
    }
    onZoomChange?.(actualZoom);
  }, [externalZoom, onZoomChange]);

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
      const newScale = direction > 0 ? oldScale * 1.1 : oldScale / 1.1;

      handleZoomChange(newScale);
      setOffset({
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      });
    },
    [zoom, handleZoomChange]
  );

  // Check if point is inside an object
  const getObjectAt = useCallback((point: Point): CanvasObject | null => {
    // Check in reverse order (top to bottom)
    for (let i = objects.length - 1; i >= 0; i--) {
      const obj = objects[i];
      if (obj.type === "component") {
        const halfWidth = (obj.width || 40) / 2;
        const halfHeight = (obj.height || 20) / 2;
        if (
          point.x >= obj.x - halfWidth &&
          point.x <= obj.x + halfWidth &&
          point.y >= obj.y - halfHeight &&
          point.y <= obj.y + halfHeight
        ) {
          return obj;
        }
      } else if (obj.type === "wire" && obj.points && obj.points.length >= 2) {
        // Simple wire hit detection - check if point is near any segment
        for (let j = 0; j < obj.points.length - 1; j++) {
          const p1 = obj.points[j];
          const p2 = obj.points[j + 1];
          const distance = pointToSegmentDistance(point, p1, p2);
          if (distance < 5) return obj;
        }
      } else if (obj.type === "text" || obj.type === "net_label") {
        const textWidth = ((obj.text?.length || 3) * 7) + 8;
        if (
          point.x >= obj.x &&
          point.x <= obj.x + textWidth &&
          point.y >= obj.y - 10 &&
          point.y <= obj.y + 10
        ) {
          return obj;
        }
      }
    }
    return null;
  }, [objects]);

  // Distance from point to line segment
  const pointToSegmentDistance = (point: Point, p1: Point, p2: Point): number => {
    const A = point.x - p1.x;
    const B = point.y - p1.y;
    const C = p2.x - p1.x;
    const D = p2.y - p1.y;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;
    if (lenSq !== 0) param = dot / lenSq;

    let xx, yy;
    if (param < 0) {
      xx = p1.x;
      yy = p1.y;
    } else if (param > 1) {
      xx = p2.x;
      yy = p2.y;
    } else {
      xx = p1.x + param * C;
      yy = p1.y + param * D;
    }

    const dx = point.x - xx;
    const dy = point.y - yy;
    return Math.sqrt(dx * dx + dy * dy);
  };

  // Handle mouse down
  const handleMouseDown = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    const stage = stageRef.current;
    if (!stage) return;

    const worldPos = getWorldPosition(stage);
    if (!worldPos) return;

    if (mode === "pan" || e.evt.button === 1 || e.evt.button === 2) {
      setIsPanning(true);
      const pointer = stage.getPointerPosition();
      if (pointer) setLastPointerPosition(pointer);
      return;
    }

    if (mode === "select") {
      const clickedObject = getObjectAt(worldPos);
      if (clickedObject) {
        // Toggle selection
        if (e.evt.shiftKey) {
          setSelectedObjectIds(prev =>
            prev.includes(clickedObject.id)
              ? prev.filter(id => id !== clickedObject.id)
              : [...prev, clickedObject.id]
          );
        } else if (!selectedObjectIds.includes(clickedObject.id)) {
          setSelectedObjectIds([clickedObject.id]);
        }
        setIsDragging(true);
        setDragStart(worldPos);
      } else {
        // Clicked empty space
        setSelectedObjectIds([]);
      }
    } else if (mode === "wire") {
      const snappedPos = snapToGrid(worldPos);
      if (currentWire.length === 0) {
        // Start new wire
        setCurrentWire([snappedPos]);
      } else {
        // Add point to wire
        setCurrentWire([...currentWire, snappedPos]);
      }
    } else if (mode === "measure") {
      const snappedPos = snapToGrid(worldPos);
      if (measurePoints.length < 2) {
        setMeasurePoints([...measurePoints, snappedPos]);
      } else {
        setMeasurePoints([snappedPos]);
      }
    }
  }, [mode, getWorldPosition, getObjectAt, selectedObjectIds, currentWire, snapToGrid, measurePoints]);

  // Handle mouse move
  const handleMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      const stage = stageRef.current;
      if (!stage) return;

      const pointer = stage.getPointerPosition();
      if (!pointer) return;

      if (isPanning) {
        const dx = pointer.x - lastPointerPosition.x;
        const dy = pointer.y - lastPointerPosition.y;
        setOffset({
          x: offset.x + dx,
          y: offset.y + dy,
        });
        setLastPointerPosition(pointer);
        return;
      }

      const worldPos = getWorldPosition(stage);
      if (!worldPos) return;

      if (mode === "select" && isDragging && dragStart && selectedObjectIds.length > 0) {
        const snappedPos = snapToGrid(worldPos);
        const dx = snappedPos.x - dragStart.x;
        const dy = snappedPos.y - dragStart.y;

        // Move selected objects
        setObjects(prev =>
          prev.map(obj =>
            selectedObjectIds.includes(obj.id)
              ? { ...obj, x: obj.x + dx, y: obj.y + dy }
              : obj
          )
        );
        setDragStart(snappedPos);
      } else if (mode === "wire" && currentWire.length > 0) {
        setPreviewPoint(snapToGrid(worldPos));
      } else if (mode === "measure" && measurePoints.length === 1) {
        setPreviewPoint(snapToGrid(worldPos));
      }
    },
    [isPanning, lastPointerPosition, offset, mode, isDragging, dragStart, selectedObjectIds, currentWire, snapToGrid, getWorldPosition, measurePoints]
  );

  // Handle mouse up
  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    setIsDragging(false);
  }, []);

  // Handle key press for wire completion
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (mode === "wire" && e.key === "Escape") {
        if (currentWire.length >= 2) {
          // Complete wire
          const newWire: CanvasObject = {
            id: `wire_${Date.now()}`,
            type: "wire",
            x: currentWire[0].x,
            y: currentWire[0].y,
            points: currentWire,
          };
          setObjects(prev => [...prev, newWire]);
        }
        setCurrentWire([]);
        setPreviewPoint(null);
      } else if (mode === "wire" && e.key === "Enter") {
        if (currentWire.length >= 2) {
          // Complete wire
          const newWire: CanvasObject = {
            id: `wire_${Date.now()}`,
            type: "wire",
            x: currentWire[0].x,
            y: currentWire[0].y,
            points: currentWire,
          };
          setObjects(prev => [...prev, newWire]);
        }
        setCurrentWire([]);
        setPreviewPoint(null);
      } else if (e.key === "Delete" && selectedObjectIds.length > 0) {
        setObjects(prev => prev.filter(obj => !selectedObjectIds.includes(obj.id)));
        setSelectedObjectIds([]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mode, currentWire, selectedObjectIds]);

  const actualWidth = width || containerWidth;
  const bgColor = theme === "dark" ? "#0A0A0A" : "#F5F5F5";
  const gridColor = theme === "dark" ? "#333333" : "#DDDDDD";
  const majorGridColor = theme === "dark" ? "#444444" : "#CCCCCC";

  // Cursor based on mode
  const getCursor = () => {
    if (isPanning) return "grabbing";
    switch (mode) {
      case "pan": return "grab";
      case "select": return isDragging ? "grabbing" : "default";
      case "wire": return "crosshair";
      case "text": return "text";
      case "net_label": return "text";
      case "measure": return "crosshair";
      default: return "default";
    }
  };

  return (
    <div
      ref={containerRef}
      className="w-full h-full relative"
      style={{ cursor: getCursor() }}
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
          <Rect
            x={-offset.x / zoom}
            y={-offset.y / zoom}
            width={actualWidth / zoom}
            height={height / zoom}
            fill={bgColor}
          />
          <Rect
            x={pageX}
            y={pageY}
            width={pixelWidth}
            height={pixelHeight}
            fill={theme === "dark" ? "#111111" : "#FFFFFF"}
            stroke="#E10000"
            strokeWidth={2}
          />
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
          {showTitleBlock && (
            <TitleBlock
              pageX={pageX}
              pageY={pageY}
              pageWidth={pixelWidth}
              pageHeight={pixelHeight}
              theme={theme}
              titleBlockInfo={titleBlockInfo || {
                sheetNumber: 1,
                totalSheets: 1,
                fileName: "Schematic.kicad_sch",
                title: "Schematic",
                size: pageSize,
                date: new Date().toISOString().split('T')[0],
                revision: "1.0",
              }}
            />
          )}
        </Layer>

        {/* Objects Layer */}
        <Layer>
          {objects
            .filter((obj) => obj.type === "wire")
            .map((wire) => (
              <WireRenderer
                key={wire.id}
                wire={wire}
                theme={theme}
                isSelected={selectedObjectIds.includes(wire.id)}
              />
            ))}
          {objects
            .filter((obj) => obj.type === "component")
            .map((comp) => (
              <ComponentRenderer
                key={comp.id}
                component={comp}
                theme={theme}
                isSelected={selectedObjectIds.includes(comp.id)}
              />
            ))}
          {objects
            .filter((obj) => obj.type === "net_label")
            .map((label) => (
              <NetLabelRenderer
                key={label.id}
                label={label}
                theme={theme}
                isSelected={selectedObjectIds.includes(label.id)}
              />
            ))}
          {objects
            .filter((obj) => obj.type === "text")
            .map((textObj) => (
              <TextRenderer
                key={textObj.id}
                textObj={textObj}
                theme={theme}
                isSelected={selectedObjectIds.includes(textObj.id)}
              />
            ))}

          {/* Preview wire */}
          {mode === "wire" && currentWire.length > 0 && previewPoint && (
            <Line
              points={[...currentWire, previewPoint].flatMap(p => [p.x, p.y])}
              stroke={theme === "dark" ? "#00FF00" : "#008800"}
              strokeWidth={2}
              dash={[5, 5]}
            />
          )}

          {/* Measurement line */}
          {mode === "measure" && measurePoints.length > 0 && (
            <Group>
              {measurePoints.length === 1 && previewPoint && (
                <>
                  <Line
                    points={[measurePoints[0].x, measurePoints[0].y, previewPoint.x, previewPoint.y]}
                    stroke={theme === "dark" ? "#FFFF00" : "#FF8800"}
                    strokeWidth={2}
                    dash={[5, 5]}
                  />
                  <Text
                    x={(measurePoints[0].x + previewPoint.x) / 2}
                    y={(measurePoints[0].y + previewPoint.y) / 2 - 15}
                    text={`${Math.sqrt(
                      Math.pow(previewPoint.x - measurePoints[0].x, 2) +
                      Math.pow(previewPoint.y - measurePoints[0].y, 2)
                    ).toFixed(2)} px`}
                    fontSize={12}
                    fill={theme === "dark" ? "#FFFF00" : "#FF8800"}
                  />
                </>
              )}
              {measurePoints.length === 2 && (
                <>
                  <Line
                    points={[measurePoints[0].x, measurePoints[0].y, measurePoints[1].x, measurePoints[1].y]}
                    stroke={theme === "dark" ? "#FFFF00" : "#FF8800"}
                    strokeWidth={2}
                  />
                  <Text
                    x={(measurePoints[0].x + measurePoints[1].x) / 2}
                    y={(measurePoints[0].y + measurePoints[1].y) / 2 - 15}
                    text={`${Math.sqrt(
                      Math.pow(measurePoints[1].x - measurePoints[0].x, 2) +
                      Math.pow(measurePoints[1].y - measurePoints[0].y, 2)
                    ).toFixed(2)} px`}
                    fontSize={12}
                    fill={theme === "dark" ? "#FFFF00" : "#FF8800"}
                    fontStyle="bold"
                  />
                </>
              )}
            </Group>
          )}
        </Layer>
      </Stage>

      {/* Instructions overlay */}
      {mode === "wire" && currentWire.length > 0 && (
        <div className={`absolute top-2 left-1/2 transform -translate-x-1/2 px-3 py-1 rounded text-xs ${
          theme === "dark" ? "bg-gray-800 text-gray-300" : "bg-gray-200 text-gray-700"
        }`}>
          Click to add points • Press Enter or Esc to finish wire
        </div>
      )}
      {mode === "measure" && (
        <div className={`absolute top-2 left-1/2 transform -translate-x-1/2 px-3 py-1 rounded text-xs ${
          theme === "dark" ? "bg-gray-800 text-gray-300" : "bg-gray-200 text-gray-700"
        }`}>
          Click two points to measure distance
        </div>
      )}
    </div>
  );
};

// Title Block component matching KiCad style
const TitleBlock: React.FC<{
  pageX: number;
  pageY: number;
  pageWidth: number;
  pageHeight: number;
  theme: "light" | "dark";
  titleBlockInfo: TitleBlockInfo;
}> = ({ pageX, pageY, pageWidth, pageHeight, theme, titleBlockInfo }) => {
  const margin = 35;
  const blockWidth = 180;
  const blockHeight = 55;

  const blockX = pageX + pageWidth - margin - blockWidth;
  const blockY = pageY + pageHeight - margin - blockHeight;

  const borderColor = "#E10000";
  const textColor = theme === "dark" ? "#E5E5E5" : "#333333";
  const labelColor = theme === "dark" ? "#888888" : "#666666";
  const fillColor = theme === "dark" ? "#111111" : "#FFFFFF";

  return (
    <Group x={blockX} y={blockY}>
      <Rect x={0} y={0} width={blockWidth} height={blockHeight} fill={fillColor} stroke={borderColor} strokeWidth={1.5} />
      <Text x={5} y={4} text="Sheet:" fontSize={6} fill={labelColor} fontFamily="Arial" />
      <Text x={35} y={3} text={`${titleBlockInfo.sheetNumber}/${titleBlockInfo.totalSheets}`} fontSize={8} fill={textColor} fontFamily="Arial" fontStyle="bold" />
      <Text x={5} y={14} text="File:" fontSize={6} fill={labelColor} fontFamily="Arial" />
      <Text x={35} y={13} text={titleBlockInfo.fileName} fontSize={7} fill={textColor} fontFamily="Arial" />
      <Line points={[0, 24, blockWidth, 24]} stroke={borderColor} strokeWidth={1} />
      <Text x={5} y={28} text="Title:" fontSize={6} fill={labelColor} fontFamily="Arial" />
      <Text x={35} y={27} text={titleBlockInfo.title} fontSize={9} fill={textColor} fontFamily="Arial" fontStyle="bold" />
      <Line points={[0, 40, blockWidth, 40]} stroke={borderColor} strokeWidth={1} />
      <Text x={5} y={44} text={`Size: ${titleBlockInfo.size}`} fontSize={6} fill={labelColor} fontFamily="Arial" />
      <Text x={60} y={44} text={`Date: ${titleBlockInfo.date}`} fontSize={6} fill={labelColor} fontFamily="Arial" />
      <Line points={[blockWidth - 35, 40, blockWidth - 35, blockHeight]} stroke={borderColor} strokeWidth={1} />
      <Text x={blockWidth - 30} y={44} text="Rev:" fontSize={6} fill={labelColor} fontFamily="Arial" />
      <Text x={blockWidth - 15} y={44} text={titleBlockInfo.revision} fontSize={7} fill={textColor} fontFamily="Arial" fontStyle="bold" />
    </Group>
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
  const margin = 35;
  const gridX = pageX + margin;
  const gridY = pageY + margin;
  const gridWidth = pageWidth - margin * 2;
  const gridHeight = pageHeight - margin * 2;

  for (let x = 0; x <= gridWidth / gridSize; x++) {
    const xPos = gridX + x * gridSize;
    lines.push(<Line key={`gv-${x}`} points={[xPos, gridY, xPos, gridY + gridHeight]} stroke={gridColor} strokeWidth={0.5} opacity={0.6} />);
  }
  for (let y = 0; y <= gridHeight / gridSize; y++) {
    const yPos = gridY + y * gridSize;
    lines.push(<Line key={`gh-${y}`} points={[gridX, yPos, gridX + gridWidth, yPos]} stroke={gridColor} strokeWidth={0.5} opacity={0.6} />);
  }
  for (let x = 0; x <= gridWidth / majorSize; x++) {
    const xPos = gridX + x * majorSize;
    lines.push(<Line key={`mgv-${x}`} points={[xPos, gridY, xPos, gridY + gridHeight]} stroke={majorGridColor} strokeWidth={1} opacity={0.8} />);
  }
  for (let y = 0; y <= gridHeight / majorSize; y++) {
    const yPos = gridY + y * majorSize;
    lines.push(<Line key={`mgh-${y}`} points={[gridX, yPos, gridX + gridWidth, yPos]} stroke={majorGridColor} strokeWidth={1} opacity={0.8} />);
  }

  return <Group>{lines}</Group>;
};

// Wire renderer
const WireRenderer: React.FC<{ wire: CanvasObject; theme: "light" | "dark"; isSelected: boolean }> = ({ wire, theme, isSelected }) => {
  if (!wire.points || wire.points.length < 2) return null;

  const flatPoints = wire.points.flatMap((p) => [p.x, p.y]);
  const wireColor = wire.color || (theme === "dark" ? "#00FF00" : "#008800");
  const selectedColor = theme === "dark" ? "#FFFF00" : "#FF8800";

  return (
    <Group>
      <Line
        points={flatPoints}
        stroke={isSelected ? selectedColor : wireColor}
        strokeWidth={isSelected ? 3 : 2}
        lineCap="round"
        lineJoin="round"
      />
      {wire.points.map((point, idx) => (
        <Circle key={idx} x={point.x} y={point.y} radius={isSelected ? 4 : 3} fill={isSelected ? selectedColor : wireColor} />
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
      return <Line key={`poly-${index}`} points={points} stroke={stroke} strokeWidth={shape.strokeWidth || 1} fill="transparent" />;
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
      return <Path key={`arc-${index}`} data={path} stroke={stroke} strokeWidth={shape.strokeWidth || 1} fill="transparent" />;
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

// Component renderer
const ComponentRenderer: React.FC<{ component: CanvasObject; theme: "light" | "dark"; isSelected: boolean }> = ({
  component,
  theme,
  isSelected,
}) => {
  const strokeColor = isSelected ? (theme === "dark" ? "#FFFF00" : "#FF8800") : (theme === "dark" ? "#E5E5E5" : "#333333");
  const fillColor = theme === "dark" ? "#111111" : "#FAFAFA";
  const textColor = theme === "dark" ? "#E5E5E5" : "#333333";

  const compData = component.componentData as Record<string, unknown> | undefined;
  const symbolData = compData?.symbol_data;
  const width = component.width || 40;
  const height = component.height || 20;

  const parsed = (typeof symbolData === 'string' && symbolData.trim()) ? parseKiCadSymbol(symbolData) : null;

  const pinsFromData = compData?.pins as Array<{
    number: string;
    name: string;
    position: { x: number; y: number };
    angle?: number;
  }> | undefined;

  const isOpAmp = pinsFromData?.some(p => p.name === '+' || p.name === '-');

  if (parsed && parsed.shapes.length > 0) {
    const centerX = (parsed.bounds.minX + parsed.bounds.maxX) / 2;
    const centerY = (parsed.bounds.minY + parsed.bounds.maxY) / 2;

    return (
      <Group x={component.x} y={component.y} rotation={component.rotation || 0}>
        {isSelected && <Rect x={-centerX - 5} y={-centerY - 5} width={Math.abs(parsed.bounds.maxX - parsed.bounds.minX) + 10} height={Math.abs(parsed.bounds.maxY - parsed.bounds.minY) + 10} stroke="#FFFF00" strokeWidth={2} dash={[5, 5]} />}
        <Group x={-centerX} y={-centerY}>
          {parsed.shapes.map((shape, index) => renderShape(shape, index, strokeColor))}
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
        <Text x={-20} y={parsed.bounds.minY - centerY - 15} text={component.reference || "?"} fontSize={10} fill={textColor} fontStyle="bold" />
        <Text x={-20} y={parsed.bounds.maxY - centerY + 5} text={component.value || ""} fontSize={9} fill={theme === "dark" ? "#888888" : "#666666"} />
      </Group>
    );
  }

  if (pinsFromData && pinsFromData.length > 0) {
    const scale = 4;

    if (isOpAmp) {
      const triSize = 30;
      return (
        <Group x={component.x} y={component.y} rotation={component.rotation || 0}>
          {isSelected && <Rect x={-triSize - 5} y={-triSize - 5} width={triSize * 2 + 10} height={triSize * 2 + 10} stroke="#FFFF00" strokeWidth={2} dash={[5, 5]} />}
          <Line points={[-triSize, -triSize * 0.8, triSize, 0, -triSize, triSize * 0.8, -triSize, -triSize * 0.8]} stroke={strokeColor} strokeWidth={1.5} closed fill={fillColor} />
          <Text x={-triSize + 5} y={8} text="+" fontSize={12} fill={strokeColor} />
          <Text x={-triSize + 5} y={-14} text="−" fontSize={12} fill={strokeColor} />
          {pinsFromData.map((pin, idx) => {
            const px = pin.position.x * scale;
            const py = -pin.position.y * scale;
            return <Circle key={`pin-${idx}`} x={px} y={py} radius={2} fill={strokeColor} />;
          })}
          <Text x={-20} y={-triSize - 15} text={component.reference || "?"} fontSize={10} fill={textColor} fontStyle="bold" />
          <Text x={-20} y={triSize + 5} text={component.value || ""} fontSize={9} fill={theme === "dark" ? "#888888" : "#666666"} />
        </Group>
      );
    }

    const pinBounds = pinsFromData.reduce((acc, p) => ({
      minX: Math.min(acc.minX, p.position.x),
      maxX: Math.max(acc.maxX, p.position.x),
      minY: Math.min(acc.minY, p.position.y),
      maxY: Math.max(acc.maxY, p.position.y),
    }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });

    const icWidth = Math.max(40, (pinBounds.maxX - pinBounds.minX) * scale + 20);
    const icHeight = Math.max(30, (pinBounds.maxY - pinBounds.minY) * scale + 20);

    return (
      <Group x={component.x} y={component.y} rotation={component.rotation || 0}>
        {isSelected && <Rect x={-icWidth / 2 - 5} y={-icHeight / 2 - 5} width={icWidth + 10} height={icHeight + 10} stroke="#FFFF00" strokeWidth={2} dash={[5, 5]} />}
        <Rect x={-icWidth / 2} y={-icHeight / 2} width={icWidth} height={icHeight} fill={fillColor} stroke={strokeColor} strokeWidth={1.5} />
        {pinsFromData.map((pin, idx) => {
          const px = pin.position.x * scale;
          const py = -pin.position.y * scale;
          return <Circle key={`pin-${idx}`} x={px} y={py} radius={2} fill={strokeColor} />;
        })}
        <Text x={-icWidth / 2} y={-icHeight / 2 - 15} text={component.reference || "?"} fontSize={10} fill={textColor} fontStyle="bold" />
        <Text x={-icWidth / 2} y={icHeight / 2 + 5} text={component.value || ""} fontSize={9} fill={theme === "dark" ? "#888888" : "#666666"} />
      </Group>
    );
  }

  return (
    <Group x={component.x} y={component.y} rotation={component.rotation || 0}>
      {isSelected && <Rect x={-width / 2 - 5} y={-height / 2 - 5} width={width + 10} height={height + 10} stroke="#FFFF00" strokeWidth={2} dash={[5, 5]} />}
      <Rect x={-width / 2} y={-height / 2} width={width} height={height} fill={fillColor} stroke={strokeColor} strokeWidth={1.5} />
      <Text x={-width / 2} y={-height / 2 - 15} text={component.reference || "?"} fontSize={10} fill={textColor} fontStyle="bold" />
      <Text x={-width / 2} y={height / 2 + 5} text={component.value || ""} fontSize={9} fill={theme === "dark" ? "#888888" : "#666666"} />
    </Group>
  );
};

// Net label renderer
const NetLabelRenderer: React.FC<{ label: CanvasObject; theme: "light" | "dark"; isSelected: boolean }> = ({ label, theme, isSelected }) => {
  const textColor = isSelected ? (theme === "dark" ? "#FFFF00" : "#FF8800") : (theme === "dark" ? "#00BFFF" : "#0066CC");
  const bgColor = theme === "dark" ? "#001133" : "#E6F3FF";

  return (
    <Group x={label.x} y={label.y} rotation={label.rotation || 0}>
      <Rect x={-2} y={-10} width={(label.text?.length || 3) * 7 + 8} height={16} fill={bgColor} stroke={textColor} strokeWidth={isSelected ? 2 : 1} cornerRadius={2} />
      <Text x={2} y={-6} text={label.text || label.netName || ""} fontSize={10} fill={textColor} fontStyle="bold" />
    </Group>
  );
};

// Text renderer
const TextRenderer: React.FC<{ textObj: CanvasObject; theme: "light" | "dark"; isSelected: boolean }> = ({ textObj, theme, isSelected }) => {
  const textColor = isSelected ? (theme === "dark" ? "#FFFF00" : "#FF8800") : (theme === "dark" ? "#E5E5E5" : "#333333");

  return (
    <Text
      x={textObj.x}
      y={textObj.y}
      text={textObj.text || ""}
      fontSize={textObj.fontSize || 12}
      fill={textColor}
      rotation={textObj.rotation || 0}
      fontStyle={isSelected ? "bold" : "normal"}
    />
  );
};
