import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

export interface SymbolPin {
  id: string;
  name: string;
  number: string;
  x: number;
  y: number;
  length: number;
  orientation: 'R' | 'L' | 'U' | 'D'; // Right, Left, Up, Down
  electricalType: 'input' | 'output' | 'bidirectional' | 'passive' | 'power' | 'unspecified';
  graphicStyle: 'line' | 'inverted' | 'clock' | 'inverted_clock' | 'input_low' | 'clock_low' | 'output_low';
}

export interface SymbolShape {
  id: string;
  type: 'rectangle' | 'circle' | 'arc' | 'polyline' | 'text';
  points: number[];
  style: {
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
  };
  text?: string;
  fontSize?: number;
}

export interface SymbolObject {
  id: string;
  type: 'pin' | 'shape';
  data: SymbolPin | SymbolShape;
}

interface SymbolState {
  // Objects
  objects: SymbolObject[];
  selectedObjectIds: string[];
  
  // Mode
  mode: 'select' | 'pin' | 'rectangle' | 'circle' | 'arc' | 'polyline' | 'text' | 'pan';
  
  // Grid
  gridEnabled: boolean;
  gridSize: number;
  
  // Symbol metadata
  symbolMetadata: {
    name: string;
    reference: string;
    value: string;
    footprint: string;
    datasheet: string;
    description: string;
    keywords: string[];
  };
  
  // Actions
  addObject: (object: SymbolObject) => void;
  updateObject: (id: string, updates: Partial<SymbolObject>) => void;
  deleteObject: (id: string) => void;
  deleteSelectedObjects: () => void;
  
  // Selection
  setSelectedObjects: (ids: string[]) => void;
  addToSelection: (id: string) => void;
  removeFromSelection: (id: string) => void;
  clearSelection: () => void;
  selectAll: () => void;
  
  // Mode
  setMode: (mode: SymbolState['mode']) => void;
  
  // Grid
  toggleGrid: () => void;
  setGridSize: (size: number) => void;
  
  // Metadata
  updateMetadata: (updates: Partial<SymbolState['symbolMetadata']>) => void;
  
  // Utils
  getObject: (id: string) => SymbolObject | undefined;
  getSelectedObjects: () => SymbolObject[];
  clearAll: () => void;
}

export const useSymbolStore = create<SymbolState>()(
  subscribeWithSelector((set, get) => ({
    // Initial state
    objects: [],
    selectedObjectIds: [],
    mode: 'select',
    gridEnabled: true,
    gridSize: 50,
    symbolMetadata: {
      name: 'NewSymbol',
      reference: 'U',
      value: '',
      footprint: '',
      datasheet: '',
      description: '',
      keywords: [],
    },
    
    // Object management
    addObject: (object) => set((state) => ({
      objects: [...state.objects, object],
    })),
    
    updateObject: (id, updates) => set((state) => ({
      objects: state.objects.map((obj) =>
        obj.id === id ? { ...obj, ...updates } : obj
      ),
    })),
    
    deleteObject: (id) => set((state) => ({
      objects: state.objects.filter((obj) => obj.id !== id),
      selectedObjectIds: state.selectedObjectIds.filter((sid) => sid !== id),
    })),
    
    deleteSelectedObjects: () => set((state) => ({
      objects: state.objects.filter(
        (obj) => !state.selectedObjectIds.includes(obj.id)
      ),
      selectedObjectIds: [],
    })),
    
    // Selection management
    setSelectedObjects: (ids) => set({ selectedObjectIds: ids }),
    
    addToSelection: (id) => set((state) => ({
      selectedObjectIds: [...state.selectedObjectIds, id],
    })),
    
    removeFromSelection: (id) => set((state) => ({
      selectedObjectIds: state.selectedObjectIds.filter((sid) => sid !== id),
    })),
    
    clearSelection: () => set({ selectedObjectIds: [] }),
    
    selectAll: () => set((state) => ({
      selectedObjectIds: state.objects.map((obj) => obj.id),
    })),
    
    // Mode management
    setMode: (mode) => set({ mode }),
    
    // Grid management
    toggleGrid: () => set((state) => ({ gridEnabled: !state.gridEnabled })),
    setGridSize: (size) => set({ gridSize: size }),
    
    // Metadata management
    updateMetadata: (updates) => set((state) => ({
      symbolMetadata: { ...state.symbolMetadata, ...updates },
    })),
    
    // Utility functions
    getObject: (id) => get().objects.find((obj) => obj.id === id),
    
    getSelectedObjects: () => {
      const state = get();
      return state.objects.filter((obj) =>
        state.selectedObjectIds.includes(obj.id)
      );
    },
    
    clearAll: () => set({
      objects: [],
      selectedObjectIds: [],
    }),
  }))
);
