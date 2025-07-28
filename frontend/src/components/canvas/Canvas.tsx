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
import { RectangleRenderer, useRectangleTool } from '../tools/RectangleTool';
import { PinRenderer, usePinTool } from '../tools/PinTool';
import { CircleRenderer, useCircleTool } from '../tools/CircleTool';
import { ArcRenderer, useArcTool } from '../tools/ArcTool';
import { PolylineRenderer, usePolylineTool } from '../tools/PolylineTool';
import { TextRenderer, useTextTool } from '../tools/TextTool';
import { schematicApi } from '../../api/services';
import { OriginMarker } from './OriginMarker';
import { ComponentPropertiesModal } from '../modals/ComponentPropertiesModal';
import type { CanvasObject } from '../../types/canvas';

interface CanvasProps {
  width: number;
  height: number;
  selectedComponent?: ComponentResponse | null;
  hasActiveSchematic?: boolean;
  currentSchematic?: SchematicResponse | null;
  project?: ProjectResponse | null;
  onComponentDoubleClick?: (componentId: string) => void;
  isSymbolEditor?: boolean;
  hasActiveSymbol?: boolean;
  currentSymbol?: ComponentResponse | null;
}

export const Canvas: React.FC<CanvasProps> = ({ 
  width, 
  height, 
  selectedComponent, 
  hasActiveSchematic = false,
  currentSchematic,
  project,
  onComponentDoubleClick,
  isSymbolEditor = false,
  hasActiveSymbol = false,
  currentSymbol
}) => {
  const stageRef = useRef<any>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [lastPointerPosition, setLastPointerPosition] = useState({ x: 0, y: 0 });
  const [cursorPosition, setCursorPosition] = useState({ x: 0, y: 0 });
  const [totalSchematics, setTotalSchematics] = useState<number>(1);
  const [isPropertiesModalOpen, setIsPropertiesModalOpen] = useState(false);
  const [selectedObjectForProperties, setSelectedObjectForProperties] = useState<CanvasObject | null>(null);

  const {
    mode,
    zoom,
    offset,
    gridConfig,
    selectedObjects,
    objects,
    setOffset,
    setZoom,
    selectObject,
    updateObject,
    deleteObject,
    duplicateObject,
  } = useCanvasStore();

  // Initialize tools - disable some tools in symbol editor
  const wireTool = useWireTool({
    isActive: mode === CanvasMode.WIRE && !isSymbolEditor,
    onWireComplete: (points) => {
      console.log('Wire completed:', points);
    }
  });
  
  const componentTool = useComponentTool({
    isActive: mode === CanvasMode.COMPONENT && !isSymbolEditor,
    selectedComponent,
    onComponentPlace: (component, position) => {
      console.log('Component placed:', component.name, 'at', position);
    }
  });
  
  const selectionTool = useSelectionTool({
    isActive: mode === CanvasMode.SELECT,
  });
  
  const netLabelTool = useNetLabelTool({
    isActive: mode === CanvasMode.NET_LABEL && !isSymbolEditor,
    onLabelComplete: (label, position) => {
      console.log('Net label placed:', label, 'at', position);
    }
  });
  
  const rectangleTool = useRectangleTool({
    isActive: mode === CanvasMode.RECTANGLE && isSymbolEditor,
  });
  
  const pinTool = usePinTool({
    isActive: mode === CanvasMode.PIN && isSymbolEditor,
  });
  
  const circleTool = useCircleTool({
    isActive: mode === CanvasMode.CIRCLE && isSymbolEditor,
  });
  
  const arcTool = useArcTool({
    isActive: mode === CanvasMode.ARC && isSymbolEditor,
  });
  
  const polylineTool = usePolylineTool({
    isActive: mode === CanvasMode.POLYLINE && isSymbolEditor,
  });
  
  const textTool = useTextTool({
    isActive: mode === CanvasMode.TEXT && isSymbolEditor,
    isSymbolEditor: true,
  });

  // Handle component double-click for properties
  const handleComponentDoubleClick = useCallback((componentId: string) => {
    const component = objects.find(obj => obj.id === componentId && obj.type === 'component');
    if (component) {
      setSelectedObjectForProperties(component);
      setIsPropertiesModalOpen(true);
    }
  }, [objects]);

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
    
    if (mode === CanvasMode.RECTANGLE) {
      rectangleTool.handleMouseDown(event);
      return;
    }
    
    if (mode === CanvasMode.PIN) {
      pinTool.handleMouseDown(event);
      return;
    }
    
    if (mode === CanvasMode.CIRCLE) {
      circleTool.handleMouseDown(event);
      return;
    }
    
    if (mode === CanvasMode.ARC) {
      arcTool.handleMouseDown(event);
      return;
    }
    
    if (mode === CanvasMode.POLYLINE) {
      polylineTool.handleMouseDown(event);
      return;
    }
    
    if (mode === CanvasMode.TEXT && isSymbolEditor) {
      textTool.handleMouseDown(event);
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
    
    if (mode === CanvasMode.RECTANGLE) {
      rectangleTool.handleMouseMove(e);
    }
    
    if (mode === CanvasMode.PIN) {
      pinTool.handleMouseMove(e);
    }
    
    if (mode === CanvasMode.CIRCLE) {
      circleTool.handleMouseMove(e);
    }
    
    if (mode === CanvasMode.ARC) {
      arcTool.handleMouseMove(e);
    }
    
    if (mode === CanvasMode.POLYLINE) {
      polylineTool.handleMouseMove(e);
    }
    
    if (mode === CanvasMode.TEXT && isSymbolEditor) {
      textTool.handleMouseMove(e);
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
    
    if (mode === CanvasMode.RECTANGLE) {
      rectangleTool.handleMouseUp();
    }
    
    if (mode === CanvasMode.CIRCLE) {
      circleTool.handleMouseUp();
    }
    
    if (mode === CanvasMode.ARC) {
      arcTool.handleMouseUp();
    }
    
    setIsPanning(false);
  }, [mode, wireTool, selectionTool, rectangleTool, circleTool, arcTool]);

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
      const activeElement = document.activeElement as HTMLElement;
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
      // Handle Rotation with Space key
      else if (e.key === ' ' || e.code === 'Space') {
        if (selectedObjects.length > 0) {
          e.preventDefault();
          const { updateObject } = useCanvasStore.getState();
          
          // Rotate each selected object by 90 degrees
          selectedObjects.forEach(objectId => {
            const object = objects.find(obj => obj.id === objectId);
            if (object) {
              const currentRotation = object.rotation || 0;
              const newRotation = (currentRotation + 90) % 360;
              updateObject(objectId, { rotation: newRotation });
            }
          });
        }
      }
      // Handle Select All
      else if (e.ctrlKey && e.key === 'a') {
        e.preventDefault();
        useCanvasStore.getState().selectAll();
      }
      // Handle Undo
      else if (e.ctrlKey && e.key === 'z') {
        e.preventDefault();
        useCanvasStore.getState().undo();
      }
      // Handle Redo
      else if (e.ctrlKey && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) {
        e.preventDefault();
        useCanvasStore.getState().redo();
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
      // Handle tool switching shortcuts
      else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        let modeChanged = false;
        
        if (e.key.toLowerCase() === 'v') {
          useCanvasStore.getState().setMode(CanvasMode.SELECT);
          modeChanged = true;
        } else if (e.key.toLowerCase() === 'h') {
          useCanvasStore.getState().setMode(CanvasMode.PAN);
          modeChanged = true;
        } else if (isSymbolEditor) {
          // Symbol editor shortcuts
          if (e.key.toLowerCase() === 'p') {
            useCanvasStore.getState().setMode(CanvasMode.PIN);
            modeChanged = true;
          } else if (e.key.toLowerCase() === 't') {
            useCanvasStore.getState().setMode(CanvasMode.TEXT);
            modeChanged = true;
          } else if (e.key.toLowerCase() === 'r') {
            useCanvasStore.getState().setMode(CanvasMode.RECTANGLE);
            modeChanged = true;
          } else if (e.key.toLowerCase() === 'c') {
            useCanvasStore.getState().setMode(CanvasMode.CIRCLE);
            modeChanged = true;
          } else if (e.key.toLowerCase() === 'a') {
            useCanvasStore.getState().setMode(CanvasMode.ARC);
            modeChanged = true;
          } else if (e.key.toLowerCase() === 'l') {
            useCanvasStore.getState().setMode(CanvasMode.POLYLINE);
            modeChanged = true;
          }
        } else {
          // Schematic editor shortcuts
          if (e.key.toLowerCase() === 'w') {
            useCanvasStore.getState().setMode(CanvasMode.WIRE);
            modeChanged = true;
          } else if (e.key.toLowerCase() === 'c') {
            useCanvasStore.getState().setMode(CanvasMode.COMPONENT);
            modeChanged = true;
          } else if (e.key.toLowerCase() === 't') {
            useCanvasStore.getState().setMode(CanvasMode.TEXT);
            modeChanged = true;
          } else if (e.key.toLowerCase() === 'l') {
            useCanvasStore.getState().setMode(CanvasMode.NET_LABEL);
            modeChanged = true;
          } else if (e.key.toLowerCase() === 'm') {
            useCanvasStore.getState().setMode(CanvasMode.MEASURE);
            modeChanged = true;
          }
        }
        
        if (modeChanged) {
          e.preventDefault();
          return;
        }
      }
      // Handle Component/Object Rotation with Space key
      else if (e.key === ' ' || e.key === 'Spacebar') {
        if (selectedObjects.length > 0 && mode === CanvasMode.SELECT) {
          e.preventDefault();
          
          // Rotate components and symbol editor objects (not wires)
          const { objects, updateObject } = useCanvasStore.getState();
          let rotatedCount = 0;
          
          selectedObjects.forEach(objectId => {
            const obj = objects.find(o => o.id === objectId);
            // Allow rotation for components and all symbol editor objects except polylines
            const rotatableTypes = ['component', 'pin', 'rectangle', 'circle', 'arc', 'text'];
            // Handle pin rotation specifically
            if (obj && obj.type === 'pin') {
              // For pins, we need to update the rotation AND the pin orientation
              const currentRotation = obj.rotation || 0;
              const newRotation = (currentRotation + 90) % 360;
              
              // Also update the pin's visual orientation
              const currentOrientation = obj.properties?.orientation || 0;
              const newOrientation = (currentOrientation + 90) % 360;
              
              updateObject(objectId, {
                rotation: newRotation,
                properties: {
                  ...obj.properties,
                  orientation: newOrientation
                }
              });
              
              rotatedCount++;
              console.log(`Rotated pin ${objectId} to ${newRotation} degrees`);
            } else if (obj && rotatableTypes.includes(obj.type)) {
              // Rotate by 90 degrees
              const currentRotation = obj.rotation || 0;
              const newRotation = (currentRotation + 90) % 360;
              
              updateObject(objectId, {
                rotation: newRotation
              });
              
              rotatedCount++;
            }
          });
          
          if (rotatedCount > 0) {
            console.log(`Rotated ${rotatedCount} object(s) by 90 degrees`);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedObjects, objects]);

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
        onDblClick={() => {
          if (mode === CanvasMode.WIRE) {
            wireTool.handleStageDoubleClick();
          } else if (mode === CanvasMode.POLYLINE && polylineTool.isDrawing) {
            polylineTool.handleDoubleClick();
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
            fill="#0A0A0A"
          />
          {/* Only render grid when a schematic or symbol is active */}
          {((hasActiveSchematic && currentSchematic) || (hasActiveSymbol && currentSymbol)) && (
            <Grid
              width={width / zoom}
              height={height / zoom}
              config={gridConfig}
              scale={1}
              pageSize={isSymbolEditor ? 'A4' : (currentSchematic?.page_size || 'A4')}
              orientation={isSymbolEditor ? 'portrait' : (currentSchematic?.orientation || 'landscape')}
              isSymbolEditor={isSymbolEditor}
            />
          )}

          {isSymbolEditor && <OriginMarker />}
          
          {/* Render page border when schematic is active - not for symbol editor */}
          {hasActiveSchematic && currentSchematic && !isSymbolEditor && (
            <PageBorder
              pageSize={currentSchematic.page_size || 'A4'}
              orientation={currentSchematic.orientation || 'landscape'}
              scale={1}
            />
          )}
          
          {/* Render title block when schematic is active - not for symbol editor */}
          {hasActiveSchematic && currentSchematic && !isSymbolEditor && (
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
          {/* Render rectangles (for symbol editor) */}
          {isSymbolEditor && (
            <RectangleRenderer
              rectangles={objects}
              onRectangleSelect={(id, event) => {
                if (mode === CanvasMode.SELECT) {
                  const isMultiSelect = event.evt.ctrlKey || event.evt.metaKey;
                  
                  if (!selectedObjects.includes(id)) {
                    selectObject(id, isMultiSelect);
                  }
                  
                  selectionTool.handleComponentClick(id, event);
                }
              }}
            />
          )}
          
          {/* Render pins (for symbol editor) */}
          {isSymbolEditor && (
            <PinRenderer
              pins={objects}
              onPinSelect={(id, event) => {
                if (mode === CanvasMode.SELECT) {
                  const isMultiSelect = event.evt.ctrlKey || event.evt.metaKey;
                  
                  if (!selectedObjects.includes(id)) {
                    selectObject(id, isMultiSelect);
                  }
                  
                  selectionTool.handleComponentClick(id, event);
                }
              }}
            />
          )}
          
          {/* Render circles (for symbol editor) */}
          {isSymbolEditor && (
            <CircleRenderer
              circles={objects}
              onCircleSelect={(id, event) => {
                if (mode === CanvasMode.SELECT) {
                  const isMultiSelect = event.evt.ctrlKey || event.evt.metaKey;
                  
                  if (!selectedObjects.includes(id)) {
                    selectObject(id, isMultiSelect);
                  }
                  
                  selectionTool.handleComponentClick(id, event);
                }
              }}
            />
          )}
          
          {/* Render arcs (for symbol editor) */}
          {isSymbolEditor && (
            <ArcRenderer
              arcs={objects}
              onArcSelect={(id, event) => {
                if (mode === CanvasMode.SELECT) {
                  const isMultiSelect = event.evt.ctrlKey || event.evt.metaKey;
                  
                  if (!selectedObjects.includes(id)) {
                    selectObject(id, isMultiSelect);
                  }
                  
                  selectionTool.handleComponentClick(id, event);
                }
              }}
            />
          )}
          
          {/* Render polylines (for symbol editor) */}
          {isSymbolEditor && (
            <PolylineRenderer
              polylines={objects}
              onPolylineSelect={(id, event) => {
                if (mode === CanvasMode.SELECT) {
                  const isMultiSelect = event.evt.ctrlKey || event.evt.metaKey;
                  
                  if (!selectedObjects.includes(id)) {
                    selectObject(id, isMultiSelect);
                  }
                  
                  selectionTool.handleComponentClick(id, event);
                }
              }}
            />
          )}
          
          {/* Render text (for symbol editor) */}
          {isSymbolEditor && (
            <TextRenderer
              texts={objects}
              onTextSelect={(id, event) => {
                if (mode === CanvasMode.SELECT) {
                  const isMultiSelect = event.evt.ctrlKey || event.evt.metaKey;
                  
                  if (!selectedObjects.includes(id)) {
                    selectObject(id, isMultiSelect);
                  }
                  
                  selectionTool.handleComponentClick(id, event);
                }
              }}
            />
          )}
          
          {/* Render components */}
          {!isSymbolEditor && (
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
              onComponentDoubleClick={handleComponentDoubleClick}
            />
          )}
          
          {/* Render wires */}
          {!isSymbolEditor && (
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
          )}
          
          {/* Render net labels */}
          {!isSymbolEditor && (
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
          )}
        </Layer>

        {/* Overlay layer for temporary objects like selection box and tool previews */}
        <Layer>
          {/* Wire tool preview */}
          {wireTool.renderWirePreview()}
          
          {/* Component tool preview */}
          {componentTool.renderComponentPreview()}
          
          {/* Net label tool preview */}
          {netLabelTool.renderLabelPreview()}
          
          {/* Rectangle tool preview */}
          {rectangleTool.renderPreview()}
          
          {/* Pin tool preview */}
          {pinTool.renderPreview()}
          
          {/* Circle tool preview */}
          {circleTool.renderPreview()}
          
          {/* Arc tool preview */}
          {arcTool.renderPreview()}
          
          {/* Polyline tool preview */}
          {polylineTool.renderPreview()}
          
          {/* Text tool preview */}
          {textTool.renderPreview()}
          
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
      <div className="absolute bottom-4 right-4 bg-panel border border-border-primary rounded-lg shadow-sm px-3 py-2 text-sm text-text-secondary">
        <span>Zoom: {Math.round(zoom * 100)}%</span>
        <span className="ml-4">Mode: {mode}</span>
        <span className="ml-4">Cursor: {Math.round(cursorPosition.x)}, {Math.round(cursorPosition.y)}</span>
        {(hasActiveSchematic || hasActiveSymbol) && (
          <span className="ml-4">Grid: {gridConfig.visible ? 'On' : 'Off'}</span>
        )}
        {selectedObjects.length > 0 && (
          <span className="ml-4 text-primary">Selected: {selectedObjects.length} • Use arrow keys to move</span>
        )}
      </div>
      
      {/* Status message */}
      {!hasActiveSchematic && !hasActiveSymbol && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center text-text-secondary">
            <div className="text-6xl mb-4 opacity-50">
              {isSymbolEditor ? '⚡' : '📐'}
            </div>
            <h2 className="text-xl font-medium mb-2 text-text-primary">No {isSymbolEditor ? 'Symbol' : 'Schematic'} Active</h2>
            <p className="text-sm max-w-md">
              Create a new {isSymbolEditor ? 'symbol' : 'schematic'} or open an existing one from the {isSymbolEditor ? 'library' : 'project navigation'} panel to start drawing.
              The grid and drawing tools will become available once a {isSymbolEditor ? 'symbol' : 'schematic'} is active.
            </p>
          </div>
        </div>
      )}
      
      {/* Wire drawing instructions */}
      {mode === CanvasMode.WIRE && wireTool.isDrawing && hasActiveSchematic && !isSymbolEditor && (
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
      
      {/* Symbol editor grid constraint notice */}
      {isSymbolEditor && hasActiveSymbol && (
        <div className="absolute top-4 right-4 bg-yellow-500 text-white px-3 py-1 rounded text-xs">
          Symbol editor uses 50 mil (1.27mm) grid for KiCad compatibility
        </div>
      )}
      
      {/* Arc drawing instructions */}
      {mode === CanvasMode.ARC && isSymbolEditor && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg text-sm">
          Click to set center • Click to set radius • Click to set end angle • Press Escape to cancel
        </div>
      )}
      
      {/* Polyline drawing instructions */}
      {mode === CanvasMode.POLYLINE && polylineTool.isDrawing && isSymbolEditor && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg text-sm">
          Click to add points • Double-click or press Enter to complete • Press Escape to cancel
        </div>
      )}

      {/* Component Properties Modal */}
      <ComponentPropertiesModal
        isOpen={isPropertiesModalOpen}
        onClose={() => setIsPropertiesModalOpen(false)}
        component={selectedObjectForProperties}
      />
    </div>
  );
}; 