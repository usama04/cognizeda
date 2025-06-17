import { useRef, useEffect, useState, useCallback } from 'react';
import { Stage, Layer, Rect } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useCanvasStore } from '../../stores/canvasStore';
import { Grid } from './Grid';
import { PageBorder } from './PageBorder';
import { SchematicTitleBlock } from './SchematicTitleBlock';
import { CanvasMode } from '../../types/canvas';
import type { ComponentResponse, SchematicResponse, ProjectResponse } from '../../types/api';
import { WireRenderer, useWireTool } from '../tools/WireTool';
import { ComponentRenderer, useComponentTool } from '../tools/ComponentTool';
import { useSelectionTool, SelectionIndicators } from '../tools/SelectionTool';
import { NetLabelRenderer, useNetLabelTool } from '../tools/NetLabelTool';
import { schematicApi } from '../../api/services';

interface CanvasProps {
  width: number;
  height: number;
  selectedComponent?: ComponentResponse | null;
  hasActiveSchematic?: boolean;
  currentSchematic?: SchematicResponse | null;
  project?: ProjectResponse | null;
  onComponentDoubleClick?: (componentId: string) => void;
}

export const Canvas: React.FC<CanvasProps> = ({ 
  width, 
  height, 
  selectedComponent, 
  hasActiveSchematic = false,
  currentSchematic,
  project,
  onComponentDoubleClick
}) => {
  const stageRef = useRef<any>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [lastPointerPosition, setLastPointerPosition] = useState({ x: 0, y: 0 });
  const [cursorPosition, setCursorPosition] = useState({ x: 0, y: 0 });
  const [totalSchematics, setTotalSchematics] = useState<number>(1);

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
  
  const selectionTool = useSelectionTool({
    isActive: mode === CanvasMode.SELECT,
  });
  
  const netLabelTool = useNetLabelTool({
    isActive: mode === CanvasMode.NET_LABEL,
    onLabelComplete: (label, position) => {
      console.log('Net label placed:', label, 'at', position);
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
    // Focus the canvas container when clicked to enable keyboard events
    const canvasContainer = document.getElementById('canvas-container');
    if (canvasContainer) {
      canvasContainer.focus();
    }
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
      selectionTool.handleMouseDown(event);
      return;
    }
    
    if (mode === CanvasMode.NET_LABEL) {
      netLabelTool.handleStageClick(event);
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
  }, [mode, wireTool, componentTool, selectionTool]);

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
    
    if (mode === CanvasMode.SELECT) {
      selectionTool.handleMouseMove(e);
    }
    
    if (mode === CanvasMode.NET_LABEL) {
      netLabelTool.handleMouseMove(e);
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
  }, [isPanning, lastPointerPosition, offset, setOffset, mode, wireTool, componentTool, selectionTool]);

  // Handle mouse up
  const handleMouseUp = useCallback(() => {
    // Handle tool-specific mouse up
    if (mode === CanvasMode.WIRE) {
      wireTool.handleStageMouseUp();
    }
    
    if (mode === CanvasMode.SELECT) {
      selectionTool.handleMouseUp();
    }
    
    setIsPanning(false);
  }, [mode, wireTool, selectionTool]);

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
    } else if (mode === CanvasMode.NET_LABEL) {
      container.style.cursor = 'text';
    } else if (mode === CanvasMode.MEASURE) {
      container.style.cursor = 'crosshair';
    }
  }, [mode, isPanning]);

  // Fetch total schematics for project
  useEffect(() => {
    const fetchTotalSchematics = async () => {
      if (project?.id) {
        try {
          const schematics = await schematicApi.getByProject(project.id);
          setTotalSchematics(schematics.length || 1);
        } catch (error) {
          console.error('Failed to fetch project schematics:', error);
          setTotalSchematics(1);
        }
      }
    };

    fetchTotalSchematics();
  }, [project?.id]);

  // Handle keyboard shortcuts including arrow key movement
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle keyboard events when canvas is focused or we have selected objects
      // Avoid handling events when user is typing in inputs/textareas
      const activeElement = document.activeElement;
      const isTyping = activeElement?.tagName === 'INPUT' || 
                       activeElement?.tagName === 'TEXTAREA' || 
                       activeElement?.contentEditable === 'true';
      
      if (isTyping) return;
      
      // Only handle arrow keys if we have selected objects
      const isArrowKey = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key);
      if (isArrowKey && selectedObjects.length === 0) return;
      
      // Handle Delete/Backspace
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedObjects.length > 0) {
          e.preventDefault();
          useCanvasStore.getState().deleteSelectedObjects();
        }
      } 
      // Handle Select All
      else if (e.ctrlKey && e.key === 'a') {
        e.preventDefault();
        useCanvasStore.getState().selectAll();
      }
      // Handle Arrow Key Movement
      else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        if (selectedObjects.length > 0) {
          e.preventDefault();
          
          // Calculate movement distance based on grid snap and modifiers
          const { gridConfig } = useCanvasStore.getState();
          let moveDistance = gridConfig.snap ? gridConfig.size : 10; // Default to 10px if grid snap is off
          
          // Fine movement with Shift (1px), Large movement with Ctrl (5x grid size)
          if (e.shiftKey) {
            moveDistance = 1; // Fine movement
          } else if (e.ctrlKey) {
            moveDistance = moveDistance * 5; // Large movement
          }
          
          let deltaX = 0;
          let deltaY = 0;
          
          switch (e.key) {
            case 'ArrowUp':
              deltaY = -moveDistance;
              break;
            case 'ArrowDown':
              deltaY = moveDistance;
              break;
            case 'ArrowLeft':
              deltaX = -moveDistance;
              break;
            case 'ArrowRight':
              deltaX = moveDistance;
              break;
          }
          
          // Move all selected objects
          const { objects, updateObject } = useCanvasStore.getState();
          selectedObjects.forEach(objectId => {
            const obj = objects.find(o => o.id === objectId);
            if (obj) {
              if (obj.type === 'wire' && obj.points) {
                // Handle wire movement - move all points
                const newPoints = obj.points.map(point => ({
                  x: point.x + deltaX,
                  y: point.y + deltaY
                }));
                
                updateObject(objectId, {
                  points: newPoints,
                  // Also update x,y for consistency (first point)
                  x: newPoints[0].x,
                  y: newPoints[0].y
                });
              } else {
                // Handle component movement - move x,y position
                updateObject(objectId, {
                  x: obj.x + deltaX,
                  y: obj.y + deltaY
                });
              }
            }
          });
          
          console.log(`Moved ${selectedObjects.length} object(s) by (${deltaX}, ${deltaY})`);
        }
      }
      // Handle Component Rotation with Space key
      else if (e.key === ' ' || e.key === 'Spacebar') {
        if (selectedObjects.length > 0 && mode === CanvasMode.SELECT) {
          e.preventDefault();
          
          // Only rotate components (not wires)
          const { objects, updateObject } = useCanvasStore.getState();
          let rotatedCount = 0;
          
          selectedObjects.forEach(objectId => {
            const obj = objects.find(o => o.id === objectId);
            if (obj && obj.type === 'component') {
              // Rotate by 90 degrees (components typically rotate in 90-degree increments)
              const currentRotation = obj.rotation || 0;
              const newRotation = (currentRotation + 90) % 360;
              
              updateObject(objectId, {
                rotation: newRotation
              });
              
              rotatedCount++;
            }
          });
          
          if (rotatedCount > 0) {
            console.log(`Rotated ${rotatedCount} component(s) by 90 degrees`);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedObjects]);

  return (
    <div 
      className="relative w-full h-full overflow-hidden bg-eda-canvas focus:outline-none" 
      tabIndex={0}
      onFocus={() => console.log('Canvas focused')}
      onBlur={() => console.log('Canvas blurred')}
    >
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
            fill="#f8f9fa"
          />
          {/* Only render grid when a schematic is active - inside page boundaries */}
          {hasActiveSchematic && currentSchematic && (
            <Grid
              width={width / zoom}
              height={height / zoom}
              config={gridConfig}
              scale={1}
              pageSize={currentSchematic.page_size || 'A4'}
              orientation={currentSchematic.orientation || 'landscape'}
            />
          )}
          
          {/* Render page border when schematic is active */}
          {hasActiveSchematic && currentSchematic && (
            <PageBorder
              pageSize={currentSchematic.page_size || 'A4'}
              orientation={currentSchematic.orientation || 'landscape'}
              scale={1}
            />
          )}
          
          {/* Render title block when schematic is active */}
          {hasActiveSchematic && currentSchematic && (
            <SchematicTitleBlock
              pageSize={currentSchematic.page_size || 'A4'}
              orientation={currentSchematic.orientation || 'landscape'}
              scale={1}
              titleBlockInfo={{
                sheetNumber: currentSchematic.sheet_number || 1,
                totalSheets: totalSchematics,
                fileName: `${currentSchematic.name}.kicad_sch`,
                title: currentSchematic.name,
                size: currentSchematic.page_size || 'A4',
                date: new Date(currentSchematic.created_at).toISOString().split('T')[0],
                revision: '1.0',
                kicadVersion: 'KiCad E.D.A. kicad 7.0.8'
              }}
            />
          )}
        </Layer>

        {/* Objects layer */}
        <Layer>
          {/* Render components */}
          <ComponentRenderer 
            components={objects}
            onComponentSelect={(id, event) => {
              // Handle component selection directly when in SELECT mode
              if (mode === CanvasMode.SELECT) {
                const isMultiSelect = event.evt.ctrlKey || event.evt.metaKey;
                
                // Select the component if not already selected
                if (!selectedObjects.includes(id)) {
                  selectObject(id, isMultiSelect);
                }
                
                // Start drag preparation
                selectionTool.handleComponentClick(id, event);
              }
            }}
            onComponentDoubleClick={onComponentDoubleClick}
          />
          
          {/* Render wires */}
          <WireRenderer 
            wires={objects}
            onWireSelect={(id, event) => {
              // Handle wire selection directly when in SELECT mode
              if (mode === CanvasMode.SELECT) {
                const isMultiSelect = event.evt.ctrlKey || event.evt.metaKey;
                
                // Select the wire if not already selected
                if (!selectedObjects.includes(id)) {
                  selectObject(id, isMultiSelect);
                }
                
                // Start drag preparation
                selectionTool.handleComponentClick(id, event);
              }
            }}
          />
          
          {/* Render net labels */}
          <NetLabelRenderer
            labels={objects}
            onLabelSelect={(id, event) => {
              // Handle label selection directly when in SELECT mode
              if (mode === CanvasMode.SELECT) {
                const isMultiSelect = event.evt.ctrlKey || event.evt.metaKey;
                
                // Select the label if not already selected
                if (!selectedObjects.includes(id)) {
                  selectObject(id, isMultiSelect);
                }
                
                // Start drag preparation
                selectionTool.handleComponentClick(id, event);
              }
            }}
          />
        </Layer>

        {/* Overlay layer for temporary objects like selection box and tool previews */}
        <Layer>
          {/* Wire tool preview */}
          {wireTool.renderWirePreview()}
          
          {/* Component tool preview */}
          {componentTool.renderComponentPreview()}
          
          {/* Net label tool preview */}
          {netLabelTool.renderLabelPreview()}
          
          {/* Selection indicators */}
          <SelectionIndicators 
            selectedObjectIds={selectedObjects}
            objects={objects}
          />
          
          {/* Selection box */}
          {selectionTool.renderSelectionBox()}
          
          {/* Pin snap indicator for wire editing */}
          {selectionTool.renderPinSnapIndicator()}
        </Layer>
      </Stage>

      {/* Canvas info overlay */}
      <div className="absolute bottom-4 right-4 bg-white rounded-lg shadow-sm px-3 py-2 text-sm text-gray-600">
        <span>Zoom: {Math.round(zoom * 100)}%</span>
        <span className="ml-4">Mode: {mode}</span>
        <span className="ml-4">Cursor: {Math.round(cursorPosition.x)}, {Math.round(cursorPosition.y)}</span>
        {hasActiveSchematic && (
          <span className="ml-4">Grid: {gridConfig.visible ? 'On' : 'Off'}</span>
        )}
        {selectedObjects.length > 0 && (
          <span className="ml-4 text-blue-600">Selected: {selectedObjects.length} • Use arrow keys to move</span>
        )}
      </div>
      
      {/* Schematic status message */}
      {!hasActiveSchematic && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center text-gray-500">
            <div className="text-6xl mb-4 opacity-50">
              📐
            </div>
            <h2 className="text-xl font-medium mb-2">No Schematic Active</h2>
            <p className="text-sm max-w-md">
              Create a new schematic or open an existing one from the project navigation panel to start drawing.
              The grid and drawing tools will become available once a schematic is active.
            </p>
          </div>
        </div>
      )}
      
      {/* Wire drawing instructions */}
      {mode === CanvasMode.WIRE && wireTool.isDrawing && hasActiveSchematic && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg text-sm">
          Click to add points • Double-click or press Enter to complete wire • Press Escape to cancel
        </div>
      )}
      
      {/* Movement instructions when objects are selected */}
      {selectedObjects.length > 0 && mode === CanvasMode.SELECT && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg text-sm">
          Use arrow keys to move • Press Space to rotate components • Hold Shift for fine movement • Hold Ctrl for large steps
        </div>
      )}
    </div>
  );
}; 