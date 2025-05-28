import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { CanvasMode } from '../types/canvas';
import type { 
  CanvasState, 
  Point, 
  GridConfig, 
  LayerConfig,
  WireObject,
  ComponentInstance,
  TextObject,
  JunctionObject
} from '../types/canvas';

type CanvasObjectTypes = WireObject | ComponentInstance | TextObject | JunctionObject;

interface CanvasStore extends CanvasState {
  // Canvas objects
  objects: Map<string, CanvasObjectTypes>;
  
  // Actions
  setMode: (mode: CanvasMode) => void;
  setZoom: (zoom: number) => void;
  setOffset: (offset: Point) => void;
  updateGridConfig: (config: Partial<GridConfig>) => void;
  
  // Layer management
  addLayer: (layer: LayerConfig) => void;
  updateLayer: (layerId: string, updates: Partial<LayerConfig>) => void;
  deleteLayer: (layerId: string) => void;
  setActiveLayer: (layerId: string) => void;
  
  // Object management
  addObject: (object: CanvasObjectTypes) => void;
  updateObject: (objectId: string, updates: Partial<CanvasObjectTypes>) => void;
  deleteObject: (objectId: string) => void;
  deleteSelectedObjects: () => void;
  
  // Selection
  selectObject: (objectId: string, multi?: boolean) => void;
  deselectObject: (objectId: string) => void;
  selectAll: () => void;
  deselectAll: () => void;
  setHoveredObject: (objectId: string | null) => void;
  
  // Utility
  getObject: (objectId: string) => CanvasObjectTypes | undefined;
  getSelectedObjects: () => CanvasObjectTypes[];
  getObjectsInLayer: (layerId: string) => CanvasObjectTypes[];
}

const defaultGridConfig: GridConfig = {
  size: 10,
  majorSize: 50,
  visible: true,
  snap: true,
  color: '#e5e7eb',
  majorColor: '#d1d5db',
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
      // Initial state
      mode: CanvasMode.SELECT,
      zoom: 1,
      offset: { x: 0, y: 0 },
      gridConfig: defaultGridConfig,
      layers: defaultLayers,
      activeLayerId: 'default',
      selectedObjects: [],
      hoveredObject: null,
      objects: new Map(),

      // Mode and view actions
      setMode: (mode) => set({ mode }),
      setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(10, zoom)) }),
      setOffset: (offset) => set({ offset }),
      
      updateGridConfig: (config) => 
        set((state) => ({ 
          gridConfig: { ...state.gridConfig, ...config } 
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
        set((state) => {
          const newObjects = new Map(state.objects);
          newObjects.set(object.id, object);
          return { objects: newObjects };
        }),
        
      updateObject: (objectId, updates) => 
        set((state) => {
          const object = state.objects.get(objectId);
          if (!object) return state;
          
          const newObjects = new Map(state.objects);
          newObjects.set(objectId, { ...object, ...updates } as CanvasObjectTypes);
          return { objects: newObjects };
        }),
        
      deleteObject: (objectId) => 
        set((state) => {
          const newObjects = new Map(state.objects);
          newObjects.delete(objectId);
          return { 
            objects: newObjects,
            selectedObjects: state.selectedObjects.filter(id => id !== objectId)
          };
        }),
        
      deleteSelectedObjects: () => 
        set((state) => {
          const newObjects = new Map(state.objects);
          state.selectedObjects.forEach(id => newObjects.delete(id));
          return { 
            objects: newObjects,
            selectedObjects: []
          };
        }),

      // Selection
      selectObject: (objectId, multi = false) => 
        set((state) => {
          if (multi) {
            return {
              selectedObjects: state.selectedObjects.includes(objectId)
                ? state.selectedObjects.filter(id => id !== objectId)
                : [...state.selectedObjects, objectId],
            };
          }
          return { selectedObjects: [objectId] };
        }),
        
      deselectObject: (objectId) => 
        set((state) => ({
          selectedObjects: state.selectedObjects.filter(id => id !== objectId),
        })),
        
      selectAll: () => 
        set((state) => ({
          selectedObjects: Array.from(state.objects.keys()),
        })),
        
      deselectAll: () => set({ selectedObjects: [] }),
      
      setHoveredObject: (objectId) => set({ hoveredObject: objectId }),

      // Utility methods
      getObject: (objectId) => get().objects.get(objectId),
      
      getSelectedObjects: () => {
        const state = get();
        return state.selectedObjects
          .map(id => state.objects.get(id))
          .filter((obj): obj is CanvasObjectTypes => obj !== undefined);
      },
      
      getObjectsInLayer: (layerId) => {
        const state = get();
        return Array.from(state.objects.values()).filter(
          obj => obj.layerId === layerId
        );
      },
    }),
    {
      name: 'canvas-store',
    }
  )
); 