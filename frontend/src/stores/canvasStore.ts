import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { CanvasMode, GridUnits } from '../types/canvas';
import type { 
  CanvasState, 
  Point, 
  GridConfig, 
  LayerConfig,
  CanvasObject
} from '../types/canvas';

interface CanvasStore extends CanvasState {
  // Canvas objects - changed from Map to array for easier use
  objects: CanvasObject[];
  
  // Actions
  setMode: (mode: CanvasMode) => void;
  setZoom: (zoom: number) => void;
  setOffset: (offset: Point) => void;
  updateGridConfig: (config: Partial<GridConfig>) => void;
  toggleGridUnits: () => void;
  
  // Layer management
  addLayer: (layer: LayerConfig) => void;
  updateLayer: (layerId: string, updates: Partial<LayerConfig>) => void;
  deleteLayer: (layerId: string) => void;
  setActiveLayer: (layerId: string) => void;
  
  // Object management
  addObject: (object: CanvasObject) => void;
  updateObject: (objectId: string, updates: Partial<CanvasObject>) => void;
  deleteObject: (objectId: string) => void;
  deleteSelectedObjects: () => void;
  setObjects: (objects: CanvasObject[]) => void;
  clearObjects: () => void;
  
  // Selection
  selectObject: (objectId: string, multi?: boolean) => void;
  deselectObject: (objectId: string) => void;
  selectAll: () => void;
  deselectAll: () => void;
  setHoveredObject: (objectId: string | null) => void;
  
  // Utility
  getObject: (objectId: string) => CanvasObject | undefined;
  getSelectedObjects: () => CanvasObject[];
  getObjectsInLayer: (layerId: string) => CanvasObject[];
}

const defaultGridConfig: GridConfig = {
  size: 10,
  majorSize: 50,
  visible: true,
  snap: true,
  color: '#e5e7eb', // Back to light gray for grid lines
  majorColor: '#d1d5db', // Light gray for major lines
  units: GridUnits.METRIC, // Default to metric
};

const defaultLayers: LayerConfig[] = [
  {
    id: 'default',
    name: 'Default',
    visible: true,
    locked: false,
    color: '#000000',
    opacity: 1,
    order: 0,
  },
];

export const useCanvasStore = create<CanvasStore>()(
  devtools(
    (set, get) => ({
      // Initial state - center the view better for the page
      mode: CanvasMode.SELECT,
      zoom: 1,
      offset: { x: -50, y: -30 }, // Slight offset to better center the page
      gridConfig: defaultGridConfig,
      layers: defaultLayers,
      activeLayerId: 'default',
      selectedObjects: [],
      hoveredObject: null,
      objects: [], // Changed from Map to array

      // Mode and view actions
      setMode: (mode) => set({ mode }),
      setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(10, zoom)) }),
      setOffset: (offset) => set({ offset }),
      
      updateGridConfig: (config) => 
        set((state) => ({ 
          gridConfig: { ...state.gridConfig, ...config } 
        })),

      toggleGridUnits: () =>
        set((state) => ({
          gridConfig: {
            ...state.gridConfig,
            units: state.gridConfig.units === GridUnits.METRIC ? GridUnits.IMPERIAL : GridUnits.METRIC,
            // Update grid sizes based on units
            size: state.gridConfig.units === GridUnits.METRIC ? 25.4 : 10, // Switch between mm and inches
            majorSize: state.gridConfig.units === GridUnits.METRIC ? 127 : 50, // 5 inches or 50mm
          }
        })),

      // Layer management
      addLayer: (layer) => 
        set((state) => ({ 
          layers: [...state.layers, layer] 
        })),
        
      updateLayer: (layerId, updates) => 
        set((state) => ({
          layers: state.layers.map((layer) =>
            layer.id === layerId ? { ...layer, ...updates } : layer
          ),
        })),
        
      deleteLayer: (layerId) => 
        set((state) => {
          if (state.layers.length <= 1) return state;
          return {
            layers: state.layers.filter((layer) => layer.id !== layerId),
            activeLayerId: state.activeLayerId === layerId 
              ? state.layers[0].id 
              : state.activeLayerId,
          };
        }),
        
      setActiveLayer: (layerId) => set({ activeLayerId: layerId }),

      // Object management
      addObject: (object) => 
        set((state) => ({
          objects: [...state.objects, object]
        })),
        
      updateObject: (objectId, updates) => 
        set((state) => ({
          objects: state.objects.map(obj => 
            obj.id === objectId ? { ...obj, ...updates } : obj
          )
        })),
        
      deleteObject: (objectId) => 
        set((state) => ({
          objects: state.objects.filter(obj => obj.id !== objectId),
          selectedObjects: state.selectedObjects.filter(id => id !== objectId)
        })),
        
      deleteSelectedObjects: () => 
        set((state) => ({
          objects: state.objects.filter(obj => !state.selectedObjects.includes(obj.id)),
          selectedObjects: []
        })),

      setObjects: (objects) =>
        set({ objects, selectedObjects: [] }),

      clearObjects: () =>
        set({ objects: [], selectedObjects: [] }),

      // Selection
      selectObject: (objectId, multi = false) => 
        set((state) => {
          let newSelectedObjects;
          if (multi) {
            newSelectedObjects = state.selectedObjects.includes(objectId)
              ? state.selectedObjects.filter(id => id !== objectId)
              : [...state.selectedObjects, objectId];
          } else {
            newSelectedObjects = [objectId];
          }
          
          // Update the selected property on objects
          const updatedObjects = state.objects.map(obj => ({
            ...obj,
            selected: newSelectedObjects.includes(obj.id)
          }));
          
          return { 
            selectedObjects: newSelectedObjects,
            objects: updatedObjects
          };
        }),
        
      deselectObject: (objectId) => 
        set((state) => ({
          selectedObjects: state.selectedObjects.filter(id => id !== objectId),
        })),
        
      selectAll: () => 
        set((state) => ({
          selectedObjects: state.objects.map(obj => obj.id),
        })),
        
      deselectAll: () => set((state) => ({
        selectedObjects: [],
        objects: state.objects.map(obj => ({ ...obj, selected: false }))
      })),
      
      setHoveredObject: (objectId) => set({ hoveredObject: objectId }),

      // Utility methods
      getObject: (objectId) => get().objects.find(obj => obj.id === objectId),
      
      getSelectedObjects: () => {
        const state = get();
        return state.objects.filter(obj => state.selectedObjects.includes(obj.id));
      },
      
      getObjectsInLayer: (layerId) => {
        const state = get();
        return state.objects.filter(obj => obj.layerId === layerId);
      },
    }),
    {
      name: 'canvas-store',
    }
  )
); 