import { apiClient } from './client';
import type {
  ComponentResponse,
  ComponentCreate,
  ComponentUpdate,
  ComponentSearchParams,
  FootprintResponse,
  FootprintSearchParams,
  ProjectResponse,
  ProjectCreate,
  SchematicResponse,
  SchematicCreate,
  PCBResponse,
  PCBCreate
} from '../types/api';

// Re-export symbolApi
export { symbolApi } from './symbols';

// Component API
export const componentApi = {
  // Search components
  search: async (params: ComponentSearchParams = {}): Promise<ComponentResponse[]> => {
    const response = await apiClient.get('/components/search', { params });
    return response.data;
  },

  // Get component by ID
  getById: async (id: string): Promise<ComponentResponse> => {
    const response = await apiClient.get(`/components/${id}`);
    return response.data;
  },

  // Get all libraries
  getLibraries: async (): Promise<string[]> => {
    const response = await apiClient.get('/components/libraries');
    return response.data;
  },

  // Get components in a library
  getByLibrary: async (
    libraryName: string, 
    params: { is_active?: boolean; limit?: number; offset?: number } = {}
  ): Promise<ComponentResponse[]> => {
    const response = await apiClient.get(`/components/library/${libraryName}`, { params });
    return response.data;
  },

  // Create component
  create: async (data: ComponentCreate): Promise<ComponentResponse> => {
    const response = await apiClient.post('/components', data);
    return response.data;
  },

  // Update component
  update: async (id: string, data: ComponentUpdate): Promise<ComponentResponse> => {
    const response = await apiClient.put(`/components/${id}`, data);
    return response.data;
  },

  // Delete component
  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/components/${id}`);
  },

  // Download component symbol file
  download: async (id: string): Promise<string> => {
    const response = await apiClient.get(`/components/${id}/download`, {
      responseType: 'blob'
    });
    return URL.createObjectURL(response.data);
  },
};

// Footprint API
export const footprintApi = {
  // Search footprints
  search: async (params: FootprintSearchParams = {}): Promise<FootprintResponse[]> => {
    const response = await apiClient.get('/footprints/search', { params });
    return response.data;
  },

  // Get footprint by ID
  getById: async (id: string): Promise<FootprintResponse> => {
    const response = await apiClient.get(`/footprints/${id}`);
    return response.data;
  },

  // Get all libraries
  getLibraries: async (): Promise<string[]> => {
    const response = await apiClient.get('/footprints/libraries');
    return response.data;
  },

  // Get footprints in a library
  getByLibrary: async (
    libraryName: string,
    params: { is_active?: boolean; limit?: number; offset?: number } = {}
  ): Promise<FootprintResponse[]> => {
    const response = await apiClient.get(`/footprints/library/${libraryName}`, { params });
    return response.data;
  },

  // Get footprints by pad count
  getByPadCount: async (
    padCount: number,
    params: { is_active?: boolean; limit?: number; offset?: number } = {}
  ): Promise<FootprintResponse[]> => {
    const response = await apiClient.get(`/footprints/by-pad-count/${padCount}`, { params });
    return response.data;
  },
};

// Project API
export const projectApi = {
  // Get all projects
  getAll: async (params: { status?: string; limit?: number; offset?: number } = {}): Promise<ProjectResponse[]> => {
    // Trailing slash avoids proxy-induced scheme downgrades from 301/307 redirects
    const response = await apiClient.get('/projects/', { params });
    return response.data;
  },

  // Get project by ID
  getById: async (id: string): Promise<ProjectResponse> => {
    const response = await apiClient.get(`/projects/${id}`);
    return response.data;
  },

  // Get project with relations
  getFullById: async (id: string): Promise<ProjectResponse> => {
    const response = await apiClient.get(`/projects/${id}/full`);
    return response.data;
  },

  // Create project
  create: async (data: ProjectCreate): Promise<ProjectResponse> => {
    const response = await apiClient.post('/projects', data);
    return response.data;
  },

  // Update project
  update: async (id: string, data: Partial<ProjectCreate>): Promise<ProjectResponse> => {
    const response = await apiClient.put(`/projects/${id}`, data);
    return response.data;
  },

  // Delete project
  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/projects/${id}`);
  },
};

// Schematic API
export const schematicApi = {
  // Get schematic by ID
  getById: async (id: string): Promise<SchematicResponse> => {
    const response = await apiClient.get(`/schematics/${id}`);
    return response.data;
  },

  // Get schematics by project
  getByProject: async (projectId: string): Promise<SchematicResponse[]> => {
    const response = await apiClient.get(`/schematics/project/${projectId}`);
    return response.data;
  },

  // Create schematic
  create: async (data: SchematicCreate): Promise<SchematicResponse> => {
    const response = await apiClient.post('/schematics', data);
    return response.data;
  },

  // Update schematic
  update: async (id: string, data: Partial<SchematicCreate>): Promise<SchematicResponse> => {
    const response = await apiClient.put(`/schematics/${id}`, data);
    return response.data;
  },

  // Update schematic from canvas data
  updateFromCanvas: async (id: string, canvasData: any): Promise<SchematicResponse> => {
    console.log('=== FRONTEND updateFromCanvas START ===');
    console.log('updateFromCanvas called with:', { id, canvasDataKeys: Object.keys(canvasData) });
    
    const url = `/schematics/${id}/canvas`;
    console.log('Constructed URL:', url);
    console.log('apiClient baseURL:', apiClient.defaults.baseURL);
    console.log('Expected full URL:', `${apiClient.defaults.baseURL}${url}`);
    console.log('Request payload sample:', {
      objectCount: canvasData.objects?.length || 0,
      hasObjects: !!canvasData.objects,
      dataKeys: Object.keys(canvasData)
    });
    
    try {
      console.log('Making PUT request...');
      const response = await apiClient.put(url, canvasData);
      console.log('=== REQUEST SUCCESS ===');
      console.log('Response data:', response.data);
      return response.data;
    } catch (error) {
      console.log('=== REQUEST FAILED ===');
      console.log('Error:', error);
      if (error.response) {
        console.log('Response status:', error.response.status);
        console.log('Response data:', error.response.data);
        console.log('Response headers:', error.response.headers);
      }
      throw error;
    }
  },

  // Delete schematic
  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/schematics/${id}`);
  },

  // Upload schematic file
  uploadFile: async (id: string, file: File): Promise<void> => {
    const formData = new FormData();
    formData.append('file', file);
    await apiClient.post(`/schematics/${id}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Download schematic file
  download: async (id: string): Promise<string> => {
    const response = await apiClient.get(`/schematics/${id}/download`);
    return response.data.download_url;
  },
};

// PCB API
export const pcbApi = {
  // Get PCB by ID
  getById: async (id: string): Promise<PCBResponse> => {
    const response = await apiClient.get(`/pcbs/${id}`);
    return response.data;
  },

  // Get PCBs by project
  getByProject: async (projectId: string): Promise<PCBResponse[]> => {
    const response = await apiClient.get(`/pcbs/project/${projectId}`);
    return response.data;
  },

  // Create PCB
  create: async (data: PCBCreate): Promise<PCBResponse> => {
    const response = await apiClient.post('/pcbs', data);
    return response.data;
  },

  // Update PCB
  update: async (id: string, data: Partial<PCBCreate>): Promise<PCBResponse> => {
    const response = await apiClient.put(`/pcbs/${id}`, data);
    return response.data;
  },

  // Delete PCB
  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/pcbs/${id}`);
  },

  // Upload PCB file
  uploadFile: async (id: string, file: File): Promise<PCBResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post(`/pcbs/${id}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // Download PCB file
  download: async (id: string): Promise<string> => {
    const response = await apiClient.get(`/pcbs/${id}/download`);
    return response.data.download_url;
  },

  // Duplicate PCB
  duplicate: async (id: string, newName: string): Promise<PCBResponse> => {
    const response = await apiClient.post(`/pcbs/${id}/duplicate`, null, {
      params: { new_name: newName }
    });
    return response.data;
  },
};

// Library loader API
export const libraryLoaderApi = {
  // Upload symbol library
  uploadSymbolLibrary: async (file: File, libraryName?: string): Promise<any> => {
    const formData = new FormData();
    formData.append('file', file);
    const params = libraryName ? { library_name: libraryName } : {};
    
    const response = await apiClient.post('/library-loader/upload-symbol-library', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params
    });
    return response.data;
  },

  // Upload footprint
  uploadFootprint: async (file: File, libraryName: string): Promise<any> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await apiClient.post('/library-loader/upload-footprint', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params: { library_name: libraryName }
    });
    return response.data;
  },

  // Upload bulk libraries
  uploadBulk: async (file: File): Promise<any> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await apiClient.post('/library-loader/upload-bulk', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },

  // Get library status
  getStatus: async (): Promise<any> => {
    const response = await apiClient.get('/library-loader/status');
    return response.data;
  },
};
