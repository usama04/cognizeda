import { useEffect, useRef, useCallback, useState } from 'react';
import { useCanvasStore } from '../stores/canvasStore';
import { schematicApi } from '../api/services';
import type { SchematicResponse, ProjectResponse } from '../types/api';
import type { CanvasObject } from '../types/canvas';
import { resolveSymbolForRendering, isExtendedSymbol } from '../utils/symbolResolver';

interface UseAutosaveOptions {
  currentSchematic: SchematicResponse | null;
  project: ProjectResponse | null | undefined;
  enabled?: boolean;
  delayMs?: number;
}

interface SerializedCanvasData {
  objects: CanvasObject[];
  lastSaved: string;
  version: number;
}

export const useAutosave = ({ 
  currentSchematic, 
  project, 
  enabled = true, 
  delayMs = 5000 
}: UseAutosaveOptions) => {
  const { objects } = useCanvasStore();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSavedDataRef = useRef<string>('');
  const [isSaving, setIsSaving] = useState(false);

  // Resolve extended symbols in canvas objects
  const resolveExtendedSymbols = useCallback(async (objects: CanvasObject[]): Promise<CanvasObject[]> => {
    const resolvedObjects = await Promise.all(
      objects.map(async (obj) => {
        // Only process component objects that have componentData
        if (obj.type === 'component' && obj.componentData && isExtendedSymbol(obj.componentData)) {
          try {
            const resolvedComponent = await resolveSymbolForRendering(obj.componentData);
            return {
              ...obj,
              componentData: resolvedComponent
            };
          } catch (error) {
            console.error('Failed to resolve extended symbol for object:', obj.id, error);
            return obj; // Return original if resolution fails
          }
        }
        return obj; // Return non-component objects unchanged
      })
    );
    return resolvedObjects;
  }, []);

  // Serialize canvas data for storage
  const serializeCanvasData = useCallback(async (objects: CanvasObject[]): Promise<SerializedCanvasData> => {
    // Resolve extended symbols before serializing
    const resolvedObjects = await resolveExtendedSymbols(objects);
    
    return {
      objects: resolvedObjects,
      lastSaved: new Date().toISOString(),
      version: 1
    };
  }, [resolveExtendedSymbols]);

  // Save function that calls the backend
  const saveToBackend = useCallback(async (objects: CanvasObject[]) => {
    if (!currentSchematic || !project || isSaving) {
      return;
    }

    try {
      setIsSaving(true);
      
      const serializedData = await serializeCanvasData(objects);
      const currentDataString = JSON.stringify(serializedData);
      
      // Skip save if data hasn't changed
      if (currentDataString === lastSavedDataRef.current) {
        return;
      }

      console.log('Autosaving schematic changes...', {
        objectCount: objects.length,
        schematicId: currentSchematic.id,
        serializedData: serializedData
      });

      console.log('Calling schematicApi.update with:', {
        schematicId: currentSchematic.id,
        updateData: { cached_data: serializedData }
      });

      // Update the schematic with the canvas data stored in cached_data
      console.log('About to call canvas endpoint with ID:', currentSchematic.id);
      console.log('Current schematic object:', currentSchematic);
      
      // Use the new canvas endpoint (this generates KiCad files)
      await schematicApi.updateFromCanvas(currentSchematic.id, serializedData);
      
      // Old endpoint only saves to cached_data, doesn't generate KiCad files
      // await schematicApi.update(currentSchematic.id, { cached_data: serializedData });

      lastSavedDataRef.current = currentDataString;
      
      console.log('Autosave completed successfully');
      
    } catch (error) {
      console.error('Autosave failed:', error);
      if (error instanceof Error) {
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
      }
      // Could emit an event or show a toast notification here
    } finally {
      setIsSaving(false);
    }
  }, [currentSchematic, project, serializeCanvasData]);

  // Debounced save effect
  useEffect(() => {
    if (!enabled || !currentSchematic) {
      return;
    }

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set new timeout for delayed save
    timeoutRef.current = setTimeout(() => {
      saveToBackend(objects);
    }, delayMs);

    // Cleanup timeout on unmount or dependency change
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [objects, enabled, currentSchematic, delayMs, saveToBackend]);

  // Manual save function that can be called immediately
  const saveNow = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    saveToBackend(objects);
  }, [objects, saveToBackend]);

  // Load canvas data when schematic changes
  const loadCanvasData = useCallback(async () => {
    if (!currentSchematic) {
      return;
    }

    try {
      // Get the latest schematic data
      const schematic = await schematicApi.getById(currentSchematic.id);
      
      // Try to load from cached_data first (faster)
      if (schematic.cached_data && typeof schematic.cached_data === 'object') {
        const canvasData = schematic.cached_data as SerializedCanvasData;
        
        if (canvasData.objects && Array.isArray(canvasData.objects)) {
          console.log('Loading canvas data from cached_data:', {
            objectCount: canvasData.objects.length,
            lastSaved: canvasData.lastSaved
          });
          
          // Update the canvas store with loaded objects
          const { setObjects } = useCanvasStore.getState();
          setObjects(canvasData.objects);
          
          // Update the reference to prevent immediate save
          lastSavedDataRef.current = JSON.stringify(serializeCanvasData(canvasData.objects));
          return;
        }
      }
      
      // If no cached_data but there's an S3 file, we could parse it
      // For now, just start with empty state for new schematics
      console.log('No cached canvas data found, starting with empty canvas');
      const { setObjects } = useCanvasStore.getState();
      setObjects([]);
      lastSavedDataRef.current = JSON.stringify(serializeCanvasData([]));
      
    } catch (error) {
      console.error('Failed to load canvas data:', error);
      if (error instanceof Error) {
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
      }
      // Ensure we start with empty state if loading fails
      const { setObjects } = useCanvasStore.getState();
      setObjects([]);
      lastSavedDataRef.current = JSON.stringify(serializeCanvasData([]));
    }
  }, [currentSchematic, serializeCanvasData]);

  // Load data when schematic changes
  useEffect(() => {
    if (currentSchematic) {
      loadCanvasData();
    } else {
      // Clear canvas when no schematic is active
      const { clearObjects } = useCanvasStore.getState();
      clearObjects();
      lastSavedDataRef.current = '';
    }
  }, [currentSchematic?.id, loadCanvasData]);

  return {
    saveNow,
    isSaving,
    loadCanvasData
  };
};
