import { useRef, useEffect, useState, useCallback } from 'react';
import { Stage, Layer, Rect } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useCanvasStore } from '../../stores/canvasStore';
import { Grid } from './Grid';
import { CanvasMode } from '../../types/canvas';
import type { ComponentResponse } from '../../types/api';
import { WireRenderer, useWireTool } from '../tools/WireTool';
import { ComponentRenderer, useComponentTool } from '../tools/ComponentTool';

interface CanvasProps {
  width: number;
  height: number;
  selectedComponent?: ComponentResponse | null;
}

export const Canvas: React.FC<CanvasProps> = ({ width, height, selectedComponent }) => {
  const stageRef = useRef<any>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [lastPointerPosition, setLastPointerPosition] = useState({ x: 0, y: 0 });
  const [cursorPosition, setCursorPosition] = useState({ x: 0, y: 0 });

  const {
    mode,
    zoom,
    offset,
    gridConfig,
    selectedObjects,
    objects,
    setOffset,
    setZoom,
    deselectAll,
    selectObject,
  } = useCanvasStore();

  // Initialize tools
  const wireTool = useWireTool({
    isActive: mode === CanvasMode.WIRE,
    onWireComplete: (points) => {
      console.log('Wire completed:', points);
    }
  });
  
  const componentTool = useComponentTool({
    isActive: mode === CanvasMode.COMPONENT,
    selectedComponent,
    onComponentPlace: (component, position) => {
      console.log('Component placed:', component.name, 'at', position);
    }
  });

  // Handle wheel event for zooming
  const handleWheel = useCallback((e: KonvaEventObject<WheelEvent>) => {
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
    
    setZoom(newScale);

    const newPos = {
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    };

    setOffset(newPos);
  }, [zoom, setZoom, setOffset]);

  // Handle mouse down for panning and tools
  const handleMouseDown = useCallback((event: KonvaEventObject<MouseEvent>) => {
    // Handle tool-specific interactions
    if (mode === CanvasMode.WIRE) {
      wireTool.handleStageMouseDown(event);
      return;
    }
    
    if (mode === CanvasMode.COMPONENT) {
      componentTool.handleStageClick(event);
      return;
    }
    
    if (mode === CanvasMode.SELECT) {
      // Check if we clicked on a component
      const clickedComponent = event.target;
      const clickStage = event.target.getStage();
      
      // If we clicked on a component (not the stage itself)
      if (clickedComponent !== clickStage) {
        // Find the component in our objects
        const componentGroup = clickedComponent.findAncestor('Group');
        if (componentGroup) {
          // Extract component ID and select it
          const componentId = componentGroup.name(); // We'll need to set this
          if (componentId) {
            selectObject(componentId, event.evt.ctrlKey || event.evt.metaKey);
            return;
          }
        }
      } else {
        // Clicked on empty space - deselect all
        deselectAll();
      }
      return;
    }
    
    // Handle panning
    if (mode === CanvasMode.PAN || (event.evt.button === 1) || (event.evt.button === 0 && event.evt.altKey)) {
      setIsPanning(true);
      const panStage = stageRef.current;
      if (panStage) {
        const panPointer = panStage.getPointerPosition();
        if (panPointer) {
          setLastPointerPosition(panPointer);
        }
      }
    }
  }, [mode, wireTool, componentTool, deselectAll, selectObject]);

  // Handle mouse move for panning and tools
  const handleMouseMove = useCallback((e: KonvaEventObject<MouseEvent>) => {
    const currentStage = stageRef.current;
    if (currentStage) {
      const pointer = currentStage.getPointerPosition();
      if (pointer) {
        // Update cursor position for display
        const transform = currentStage.getAbsoluteTransform().copy();
        transform.invert();
        const worldPosition = transform.point(pointer);
        setCursorPosition(worldPosition);
      }
    }
    
    // Handle tool-specific mouse move
    if (mode === CanvasMode.WIRE) {
      wireTool.handleMouseMove(e);
    }
    
    if (mode === CanvasMode.COMPONENT) {
      componentTool.handleMouseMove(e);
    }
    
    // Handle panning
    if (!isPanning) return;

    const panStage = stageRef.current;
    if (!panStage) return;

    const panPointer = panStage.getPointerPosition();
    if (!panPointer) return;

    const dx = panPointer.x - lastPointerPosition.x;
    const dy = panPointer.y - lastPointerPosition.y;

    setOffset({
      x: offset.x + dx,
      y: offset.y + dy,
    });

    setLastPointerPosition(panPointer);
  }, [isPanning, lastPointerPosition, offset, setOffset, mode, wireTool, componentTool]);

  // Handle mouse up
  const handleMouseUp = useCallback(() => {
    // Handle tool-specific mouse up
    if (mode === CanvasMode.WIRE) {
      wireTool.handleStageMouseUp();
    }
    
    setIsPanning(false);
  }, [mode, wireTool]);

  // Set cursor based on mode
  useEffect(() => {
    const currentStage = stageRef.current;
    if (!currentStage) return;

    const container = currentStage.container();
    if (isPanning) {
      container.style.cursor = 'grabbing';
    } else if (mode === CanvasMode.PAN) {
      container.style.cursor = 'grab';
    } else if (mode === CanvasMode.SELECT) {
      container.style.cursor = 'default';
    } else if (mode === CanvasMode.WIRE) {
      container.style.cursor = 'crosshair';
    } else if (mode === CanvasMode.COMPONENT) {
      container.style.cursor = 'copy';
    } else if (mode === CanvasMode.TEXT) {
      container.style.cursor = 'text';
    } else if (mode === CanvasMode.MEASURE) {
      container.style.cursor = 'crosshair';
    }
  }, [mode, isPanning]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Implement keyboard shortcuts here
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedObjects.length > 0) {
          useCanvasStore.getState().deleteSelectedObjects();
        }
      } else if (e.ctrlKey && e.key === 'a') {
        e.preventDefault();
        useCanvasStore.getState().selectAll();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedObjects]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-eda-canvas">
      <Stage
        ref={stageRef}
        width={width}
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
        onDblClick={(e) => {
          if (mode === CanvasMode.WIRE) {
            wireTool.handleStageDoubleClick();
          }
        }}
      >
        {/* Background layer */}
        <Layer listening={false}>
          <Rect
            x={-offset.x / zoom}
            y={-offset.y / zoom}
            width={width / zoom}
            height={height / zoom}
            fill="#f9fafb"
          />
          <Grid
            width={width / zoom}
            height={height / zoom}
            config={gridConfig}
            scale={1}
          />
        </Layer>

        {/* Objects layer */}
        <Layer>
          {/* Render components */}
          <ComponentRenderer 
            components={objects}
            onComponentSelect={(id) => selectObject(id)}
          />
          
          {/* Render wires */}
          <WireRenderer 
            wires={objects}
            onWireSelect={(id) => selectObject(id)}
          />
        </Layer>

        {/* Overlay layer for temporary objects like selection box and tool previews */}
        <Layer>
          {/* Wire tool preview */}
          {wireTool.renderWirePreview()}
          
          {/* Component tool preview */}
          {componentTool.renderComponentPreview()}
        </Layer>
      </Stage>

      {/* Canvas info overlay */}
      <div className="absolute bottom-4 right-4 bg-white rounded-lg shadow-sm px-3 py-2 text-sm text-gray-600">
        <span>Zoom: {Math.round(zoom * 100)}%</span>
        <span className="ml-4">Mode: {mode}</span>
        <span className="ml-4">Cursor: {Math.round(cursorPosition.x)}, {Math.round(cursorPosition.y)}</span>
      </div>
      
      {/* Wire drawing instructions */}
      {mode === CanvasMode.WIRE && wireTool.isDrawing && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg text-sm">
          Click to add points • Double-click or press Enter to complete wire • Press Escape to cancel
        </div>
      )}
    </div>
  );
}; 