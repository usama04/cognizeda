import React, { useState, useCallback, useRef } from 'react';
import { Group, Rect } from 'react-konva';
import { useCanvasStore } from '../../stores/canvasStore';
import type { Point } from '../../types/canvas';
import Konva from 'konva';

interface SelectionToolProps {
  isActive: boolean;
}

export const useSelectionTool = ({ isActive }: SelectionToolProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<Point | null>(null);
  const [draggedObjectIds, setDraggedObjectIds] = useState<string[]>([]);
  const [selectionBox, setSelectionBox] = useState<{ start: Point; end: Point } | null>(null);
  const lastPointerPosition = useRef<Point | null>(null);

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

  // Handle component click for drag preparation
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

    console.log('Component clicked:', objectId, 'current selection:', selectedObjects);

    // Start dragging - include all currently selected objects
    setIsDragging(true);
    setDragStart(worldPosition);
    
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
    
    console.log('Starting drag with objects:', objectsToDrag);
  }, [isActive]);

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
    }
  }, [isActive, deselectAll]);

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

    if (selectionBox) {
      // Update selection box
      setSelectionBox(prev => prev ? {
        ...prev,
        end: worldPosition
      } : null);
    } else if (isDragging && lastPointerPosition.current && draggedObjectIds.length > 0) {
      // Drag selected objects
      const deltaX = worldPosition.x - lastPointerPosition.current.x;
      const deltaY = worldPosition.y - lastPointerPosition.current.y;

      console.log('Dragging objects:', draggedObjectIds, 'delta:', deltaX, deltaY);

      draggedObjectIds.forEach(objectId => {
        const obj = objects.find(o => o.id === objectId);
        if (obj) {
          const newPosition = {
            x: obj.x + deltaX,
            y: obj.y + deltaY
          };
          
          // Apply grid snapping if enabled
          const snappedPosition = snapToGrid(newPosition);
          
          console.log('Moving object', objectId, 'from', {x: obj.x, y: obj.y}, 'to', snappedPosition);
          
          updateObject(objectId, {
            x: snappedPosition.x,
            y: snappedPosition.y
          });
        }
      });

      lastPointerPosition.current = worldPosition;
    }
  }, [isActive, selectionBox, isDragging, draggedObjectIds, objects, updateObject, snapToGrid]);

  // Handle mouse up
  const handleMouseUp = useCallback(() => {
    if (!isActive) return;

    console.log('Mouse up - isDragging:', isDragging, 'selectionBox:', !!selectionBox);

    if (selectionBox) {
      // Complete selection box - select objects within the box
      const { start, end } = selectionBox;
      const minX = Math.min(start.x, end.x);
      const maxX = Math.max(start.x, end.x);
      const minY = Math.min(start.y, end.y);
      const maxY = Math.max(start.y, end.y);

      // Find objects within selection box
      const objectsInBox = objects.filter(obj => 
        obj.x >= minX && obj.x <= maxX && 
        obj.y >= minY && obj.y <= maxY
      );

      // Select them
      objectsInBox.forEach(obj => {
        selectObject(obj.id, true);
      });

      setSelectionBox(null);
    }

    // End dragging
    if (isDragging) {
      console.log('Ending drag operation');
    }
    
    setIsDragging(false);
    setDragStart(null);
    setDraggedObjectIds([]);
    lastPointerPosition.current = null;
  }, [isActive, selectionBox, objects, selectObject, isDragging]);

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

  return {
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleComponentClick,
    renderSelectionBox,
    isDragging,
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

        // Render selection box around the object
        // For now, we'll use a simple rectangle - can be enhanced based on object type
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
      })}
    </>
  );
};
