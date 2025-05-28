import { apiClient } from './client';
import type { 
  ProjectCreate, 
  ProjectResponse, 
  ProjectUpdate, 
  ProjectWithRelations 
} from '../types/api';

export const projectsApi = {
  // Create a new project
  create: async (data: ProjectCreate): Promise<ProjectResponse> => {
    const response = await apiClient.post<ProjectResponse>('/projects/', data);
    return response.data;
  },

  // List all projects
  list: async (status: string = 'active', limit: number = 100, offset: number = 0): Promise<ProjectResponse[]> => {
    const response = await apiClient.get<ProjectResponse[]>('/projects/', {
      params: { status, limit, offset }
    });
    return response.data;
  },

  // Get a specific project
  get: async (projectId: string): Promise<ProjectResponse> => {
    const response = await apiClient.get<ProjectResponse>(`/projects/${projectId}`);
    return response.data;
  },

  // Get project with all related data
  getFull: async (projectId: string): Promise<ProjectWithRelations> => {
    const response = await apiClient.get<ProjectWithRelations>(`/projects/${projectId}/full`);
    return response.data;
  },

  // Update a project
  update: async (projectId: string, data: ProjectUpdate): Promise<ProjectResponse> => {
    const response = await apiClient.put<ProjectResponse>(`/projects/${projectId}`, data);
    return response.data;
  },

  // Delete a project (soft delete)
  delete: async (projectId: string): Promise<void> => {
    await apiClient.delete(`/projects/${projectId}`);
  }
}; 