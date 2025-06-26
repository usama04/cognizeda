import React, { useState, useCallback, useRef } from 'react';
import { Group, Rect, Line, Circle } from 'react-konva';
import { useCanvasStore } from '../../stores/canvasStore';
import { getComponentPins } from './ComponentSymbols';
import type { Point } from '../../types/canvas';
import Konva from 'konva';

interface SelectionToolProps {
  isActive: boolean;
}

type DragMode = 'object' | 'wire-point' | 'selection-box';

interface WirePointDrag {
  wireId: string;
  pointIndex: number;
}

export const useSelectionTool = ({ isActive }: SelectionToolProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState<DragMode>('object');
  const [dragStart, setDragStart] = useState<Point | null>(null);
  const [draggedObjectIds, setDraggedObjectIds] = useState<string[]>([]);
  const [wirePointDrag, setWirePointDrag] = useState<WirePointDrag | null>(null);
  const [selectionBox, setSelectionBox] = useState<{ start: Point; end: Point } | null>(null);
  const [nearbyPin, setNearbyPin] = useState<{position: Point, componentId: string, pinNumber: string} | null>(null);
  const lastPointerPosition = useRef<Point | null>(null);
  const [isMouseDown, setIsMouseDown] = useState(false);

  const { 
    objects, 
    selectedObjects, 
    selectObject, 
    deselectAll, 
    updateObject,
    gridConfig 
  } = useCanvasStore();

  // Snap point to grid if enabled
  const snapToGrid = useCallback((point: Point): Point => {
    if (!gridConfig.snap) return point;
    
    const gridSize = gridConfig.size;
    return {
      x: Math.round(point.x / gridSize) * gridSize,
      y: Math.round(point.y / gridSize) * gridSize,
    };
  }, [gridConfig]);

  // Pin snapping configuration
  const PIN_SNAP_DISTANCE = 15; // Distance in pixels for pin snapping
  const PIN_DISCONNECT_DISTANCE = 25; // Distance to disconnect from a pin

  // Snap point to nearby component pins
  const snapToPin = useCallback((point: Point, currentWirePoint?: Point): Point => {
    // Get all component pins from placed components
    const allPins: Array<{position: Point, componentId: string, pinNumber: string}> = [];
    
    objects
      .filter(obj => obj.type === 'component' && obj.visible && obj.componentData)
      .forEach(component => {
        const pins = getComponentPins(
          component.componentData,
          component.x,
          component.y,
          component.rotation || 0
        );
        
        pins.forEach(pin => {
          allPins.push({
            position: pin.position,
            componentId: component.id,
            pinNumber: pin.pinNumber
          });
        });
      });
    
    // Check if we're currently connected to a pin
    let currentPin = null;
    if (currentWirePoint) {
      currentPin = allPins.find(pin => 
        Math.abs(pin.position.x - currentWirePoint.x) < 1 && 
        Math.abs(pin.position.y - currentWirePoint.y) < 1
      );
    }
    
    // If connected to a pin, check if we should disconnect
    if (currentPin) {
      const distanceFromCurrentPin = Math.sqrt(
        Math.pow(point.x - currentPin.position.x, 2) + 
        Math.pow(point.y - currentPin.position.y, 2)
      );
      
      // If dragged far enough away, disconnect
      if (distanceFromCurrentPin > PIN_DISCONNECT_DISTANCE) {
        setNearbyPin(null);
        return point; // Don't snap, allow free movement
      } else {
        // Still close enough, stay connected
        setNearbyPin(currentPin);
        return currentPin.position;
      }
    }
    
    // Find the closest pin within snap distance
    let closestPin = null;
    let minDistance = PIN_SNAP_DISTANCE;
    
    for (const pin of allPins) {
      const distance = Math.sqrt(
        Math.pow(point.x - pin.position.x, 2) + 
        Math.pow(point.y - pin.position.y, 2)
      );
      
      if (distance < minDistance) {
        minDistance = distance;
        closestPin = pin;
      }
    }
    
    // Update nearby pin state for visual feedback
    setNearbyPin(closestPin);
    
    if (closestPin) {
      console.log(`Wire point snapping to pin ${closestPin.pinNumber} on component ${closestPin.componentId}`);
      return closestPin.position;
    }
    
    return point;
  }, [objects, PIN_SNAP_DISTANCE, PIN_DISCONNECT_DISTANCE]);
  
  // Combined snapping function - first try pin snap, then grid snap
  const snapPoint = useCallback((point: Point, currentWirePoint?: Point): Point => {
    const pinSnappedPoint = snapToPin(point, currentWirePoint);
    if (pinSnappedPoint !== point) {
      // Pin snapping took precedence
      return pinSnappedPoint;
    }
    // Fall back to grid snapping
    return snapToGrid(point);
  }, [snapToPin, snapToGrid]);

  // Check if a point is near a wire endpoint (for individual point editing)
  const getWirePointAt = useCallback((clickPoint: Point, wireId: string): number | null => {
    const wire = objects.find(obj => obj.id === wireId && obj.type === 'wire');
    if (!wire || !wire.points) return null;

    const POINT_RADIUS = 8; // Radius for detecting wire point clicks

    for (let i = 0; i < wire.points.length; i++) {
      const point = wire.points[i];
      const distance = Math.sqrt(
        Math.pow(clickPoint.x - point.x, 2) + 
        Math.pow(clickPoint.y - point.y, 2)
      );
      
      if (distance <= POINT_RADIUS) {
        return i;
      }
    }
    
    return null;
  }, [objects]);

  // Handle component/wire click for drag preparation
  const handleComponentClick = useCallback((objectId: string, e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;

    const stage = e.target.getStage();
    if (!stage) return;

    const pointerPosition = stage.getPointerPosition();
    if (!pointerPosition) return;

    // Convert screen coordinates to world coordinates
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const worldPosition = transform.point(pointerPosition);

    console.log('Object clicked:', objectId, 'current selection:', selectedObjects);

    // Check if this is a wire and if we clicked on a specific point
    const obj = objects.find(o => o.id === objectId);
    if (obj && obj.type === 'wire') {
      const pointIndex = getWirePointAt(worldPosition, objectId);
      
      if (pointIndex !== null) {
        // Clicked on a wire endpoint - start wire point editing
        console.log('Clicked on wire point', pointIndex, 'of wire', objectId);
        setIsDragging(true);
        setDragMode('wire-point');
        setWirePointDrag({ wireId: objectId, pointIndex });
        setDragStart(worldPosition);
        lastPointerPosition.current = worldPosition;
        return;
      }
    }

    // Regular object dragging - prepare but don't start dragging yet
    setDragMode('object');
    setDragStart(worldPosition);
    setIsMouseDown(true);
    
    // Get fresh state to account for any recent selections
    const currentStore = useCanvasStore.getState();
    const currentSelectedObjects = currentStore.selectedObjects;
    
    // Determine which objects to drag
    let objectsToDrag: string[];
    if (currentSelectedObjects.includes(objectId)) {
      // Object is already selected, drag all selected objects
      objectsToDrag = currentSelectedObjects;
    } else {
      // Object was just selected, drag it
      objectsToDrag = [objectId];
    }
    
    setDraggedObjectIds(objectsToDrag);
    lastPointerPosition.current = worldPosition;
    
    console.log('Prepared for object drag with objects:', objectsToDrag);
  }, [isActive, objects, getWirePointAt, selectedObjects]);

  // Handle mouse down for selection box (empty space clicks)
  const handleMouseDown = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;

    const stage = e.target.getStage();
    if (!stage) return;

    const pointerPosition = stage.getPointerPosition();
    if (!pointerPosition) return;

    // Convert screen coordinates to world coordinates
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const worldPosition = transform.point(pointerPosition);

    // Only handle clicks on the stage itself (empty space)
    const clickedOnStage = e.target === stage;
    
    if (clickedOnStage) {
      // Clicked on empty space - start selection box or deselect
      if (!e.evt.ctrlKey && !e.evt.metaKey) {
        deselectAll();
      }
      
      // Start selection box
      setSelectionBox({
        start: worldPosition,
        end: worldPosition
      });
      setDragMode('selection-box');
    }
  }, [isActive, deselectAll]);

  // Handle mouse up
  const handleMouseUp = useCallback(() => {
    if (!isActive) return;

    console.log('Mouse up - isDragging:', isDragging, 'dragMode:', dragMode);

    if (dragMode === 'selection-box' && selectionBox) {
      // Complete selection box - select objects within the box
      const { start, end } = selectionBox;
      const minX = Math.min(start.x, end.x);
      const maxX = Math.max(start.x, end.x);
      const minY = Math.min(start.y, end.y);
      const maxY = Math.max(start.y, end.y);

      // Find objects within selection box
      const objectsInBox = objects.filter(obj => {
        if (obj.type === 'wire' && obj.points) {
          // For wires, check if any point is within the selection box
          return obj.points.some(point => 
            point.x >= minX && point.x <= maxX && 
            point.y >= minY && point.y <= maxY
          );
        } else {
          // For components, check if the center point is within the selection box
          return obj.x >= minX && obj.x <= maxX && 
                 obj.y >= minY && obj.y <= maxY;
        }
      });

      // Select them
      objectsInBox.forEach(obj => {
        selectObject(obj.id, true);
      });

      setSelectionBox(null);
    }

    // End all dragging operations
    if (isDragging) {
      console.log('Ending drag operation');
    }
    
    setIsDragging(false);
    setIsMouseDown(false);
    setDragMode('object');
    setDragStart(null);
    setDraggedObjectIds([]);
    setWirePointDrag(null);
    setNearbyPin(null);
    lastPointerPosition.current = null;
  }, [isActive, dragMode, selectionBox, objects, selectObject, isDragging]);

  // Handle mouse move for drag and selection box
  const handleMouseMove = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;

    const stage = e.target.getStage();
    if (!stage) return;

    const pointerPosition = stage.getPointerPosition();
    if (!pointerPosition) return;

    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const worldPosition = transform.point(pointerPosition);

    // Check if mouse button is actually down
    const isLeftMouseDown = e.evt.buttons === 1;

    if (dragMode === 'selection-box' && selectionBox && isLeftMouseDown) {
      // Update selection box
      setSelectionBox(prev => prev ? {
        ...prev,
        end: worldPosition
      } : null);
    } else if (dragMode === 'wire-point' && isDragging && wirePointDrag && lastPointerPosition.current && isLeftMouseDown) {
      // Move individual wire point
      const wire = objects.find(obj => obj.id === wirePointDrag.wireId);
      if (wire && wire.points) {
        const newPoints = [...wire.points];
        const currentWirePoint = wire.points[wirePointDrag.pointIndex];
        
        // Apply pin snapping first, then grid snapping to the moved point
        const snappedPosition = snapPoint(worldPosition, currentWirePoint);
        newPoints[wirePointDrag.pointIndex] = snappedPosition;
        
        console.log('Moving wire point', wirePointDrag.pointIndex, 'to', snappedPosition);
        
        updateObject(wirePointDrag.wireId, {
          points: newPoints,
          // Update x,y for consistency (first point)
          x: newPoints[0].x,
          y: newPoints[0].y
        });
      }
    } else if (dragMode === 'object' && isMouseDown && dragStart && lastPointerPosition.current && draggedObjectIds.length > 0 && isLeftMouseDown) {
      // Start dragging if we haven't already
      if (!isDragging) {
        const moveThreshold = 3; // pixels
        const distance = Math.sqrt(
          Math.pow(worldPosition.x - dragStart.x, 2) + 
          Math.pow(worldPosition.y - dragStart.y, 2)
        );
        
        if (distance > moveThreshold) {
          setIsDragging(true);
          console.log('Starting object drag');
        } else {
          return; // Don't move until threshold is exceeded
        }
      }
      
      // Drag entire objects
      const deltaX = worldPosition.x - lastPointerPosition.current.x;
      const deltaY = worldPosition.y - lastPointerPosition.current.y;

      console.log('Dragging objects:', draggedObjectIds, 'delta:', deltaX, deltaY);

      draggedObjectIds.forEach(objectId => {
        const obj = objects.find(o => o.id === objectId);
        if (obj) {
          if (obj.type === 'wire' && obj.points) {
            // Handle wire movement - move all points
            const newPoints = obj.points.map(point => ({
              x: point.x + deltaX,
              y: point.y + deltaY
            }));
            
            // Apply grid snapping to all points if enabled
            const snappedPoints = newPoints.map(point => snapToGrid(point));
            
            console.log('Moving entire wire', objectId, 'by delta', deltaX, deltaY);
            
            updateObject(objectId, {
              points: snappedPoints,
              // Also update x,y for consistency (first point)
              x: snappedPoints[0].x,
              y: snappedPoints[0].y
            });
          } else {
            // Handle component movement - move x,y position
            const newPosition = {
              x: obj.x + deltaX,
              y: obj.y + deltaY
            };
            
            // Apply grid snapping if enabled
            const snappedPosition = snapToGrid(newPosition);
            
            console.log('Moving component', objectId, 'by delta', deltaX, deltaY);
            
            updateObject(objectId, {
              x: snappedPosition.x,
              y: snappedPosition.y
            });
          }
        }
      });

      lastPointerPosition.current = worldPosition;
    } else if (!isLeftMouseDown && (isDragging || isMouseDown)) {
      // Mouse button was released but we didn't get mouseup event
      // This can happen when mouse leaves the canvas
      handleMouseUp();
    }
  }, [isActive, dragMode, selectionBox, isDragging, wirePointDrag, draggedObjectIds, objects, updateObject, snapToGrid, snapPoint, isMouseDown, dragStart, handleMouseUp]);

  // Render selection box
  const renderSelectionBox = () => {
    if (!selectionBox) return null;

    const { start, end } = selectionBox;
    const x = Math.min(start.x, end.x);
    const y = Math.min(start.y, end.y);
    const width = Math.abs(end.x - start.x);
    const height = Math.abs(end.y - start.y);

    return (
      <Rect
        x={x}
        y={y}
        width={width}
        height={height}
        stroke="#007ACC"
        strokeWidth={1}
        dash={[5, 5]}
        fill="rgba(0, 122, 204, 0.1)"
        listening={false}
      />
    );
  };

  // Render pin snap indicator
  const renderPinSnapIndicator = () => {
    if (!nearbyPin || dragMode !== 'wire-point') return null;

    return (
      <Circle
        x={nearbyPin.position.x}
        y={nearbyPin.position.y}
        radius={8}
        fill="transparent"
        stroke="#10b981"
        strokeWidth={2}
        opacity={0.8}
        listening={false}
      />
    );
  };

  return {
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleComponentClick,
    renderSelectionBox,
    renderPinSnapIndicator,
    isDragging,
    dragMode,
    selectionBox: selectionBox !== null
  };
};

// Component for rendering selection indicators
interface SelectionIndicatorsProps {
  selectedObjectIds: string[];
  objects: any[];
}

export const SelectionIndicators: React.FC<SelectionIndicatorsProps> = ({ 
  selectedObjectIds, 
  objects 
}) => {
  return (
    <>
      {selectedObjectIds.map(objectId => {
        const obj = objects.find(o => o.id === objectId);
        if (!obj) return null;

        if (obj.type === 'wire' && obj.points) {
          // Render selection indicators for wires
          return (
            <React.Fragment key={`selection-${objectId}`}>
              {/* Highlight the wire path */}
              <Line
                points={obj.points.flatMap(p => [p.x, p.y])}
                stroke="#007ACC"
                strokeWidth={6}
                opacity={0.3}
                dash={[8, 4]}
                listening={false}
              />
              {/* Larger selection handles at each wire point for easier clicking */}
              {obj.points.map((point, index) => (
                <Circle
                  key={`wire-handle-${objectId}-${index}`}
                  x={point.x}
                  y={point.y}
                  radius={6}
                  stroke="#007ACC"
                  strokeWidth={2}
                  fill="white"
                  listening={false}
                />
              ))}
            </React.Fragment>
          );
        } else {
          // Render selection box for components
          const padding = 5;
          const width = 60; // Approximate component width
          const height = 40; // Approximate component height

          return (
            <Rect
              key={`selection-${objectId}`}
              x={obj.x - width/2 - padding}
              y={obj.y - height/2 - padding}
              width={width + padding * 2}
              height={height + padding * 2}
              stroke="#007ACC"
              strokeWidth={2}
              dash={[4, 4]}
              fill="transparent"
              listening={false}
            />
          );
        }
      })}
    </>
  );
};
