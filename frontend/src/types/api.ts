// Project related types
export interface ProjectCreate {
  name: string;
  description?: string | null;
  project_type?: string;
  project_metadata?: Record<string, any> | null;
}

export interface ProjectResponse {
  id: string;
  name: string;
  description: string | null;
  project_type: string;
  status: string;
  version: number;
  created_at: string;
  updated_at: string;
  project_metadata: Record<string, any> | null;
  s3_project_folder: string | null;
}

export interface ProjectUpdate {
  name?: string | null;
  description?: string | null;
  project_metadata?: Record<string, any> | null;
  status?: string | null;
}

export interface ProjectWithRelations extends ProjectResponse {
  schematics?: Array<Record<string, any>>;
  pcbs?: Array<Record<string, any>>;
}

// Schematic related types
export interface SchematicCreate {
  name: string;
  description?: string | null;
  project_id: string;
  sheet_number?: number;
  parent_sheet_id?: string | null;
  page_size?: string;
  orientation?: string;
}

export interface SchematicResponse {
  id: string;
  name: string;
  description: string | null;
  project_id: string;
  s3_file_path: string | null;
  sheet_number: number;
  parent_sheet_id: string | null;
  version: number;
  page_size: string;
  orientation: string;
  created_at: string;
  updated_at: string;
  cached_data: Record<string, any> | null;
}

export interface SchematicUpdate {
  name?: string | null;
  description?: string | null;
  sheet_number?: number | null;
  page_size?: string | null;
  orientation?: string | null;
  cached_data?: Record<string, any> | null;
}

// PCB related types
export interface PCBCreate {
  name: string;
  description?: string | null;
  project_id: string;
  layer_count?: number;
  thickness?: number;
  finish?: string;
  copper_weight?: number;
}

export interface PCBResponse {
  id: string;
  name: string;
  description: string | null;
  project_id: string;
  s3_file_path: string | null;
  s3_preview_path: string | null;
  cached_data: Record<string, any> | null;
  width: number | null;
  height: number | null;
  layer_count: number;
  design_rules: Record<string, any> | null;
  version: number;
  thickness: number;
  finish: string;
  copper_weight: number;
  created_at: string;
  updated_at: string;
}

export interface PCBUpdate {
  name?: string | null;
  description?: string | null;
  design_rules?: Record<string, any> | null;
  thickness?: number | null;
  finish?: string | null;
  copper_weight?: number | null;
}

// Component related types
export interface ComponentCreate {
  name: string;
  description?: string | null;
  symbol_name: string;
  reference_prefix: string;
  library_name: string;
  symbol_data: Record<string, any>;
  properties?: Record<string, any> | null;
  datasheet_url?: string | null;
  manufacturer?: string | null;
  manufacturer_part_number?: string | null;
  tags?: string[] | null;
  component_type?: string;
}

// Component response from API
export interface ComponentResponse {
  id: string;
  name: string;
  description: string | null;
  reference_prefix: string;
  symbol_name: string;
  symbol_data: string | any;
  footprint_name: string | null;
  footprint_data: any;
  library_name: string;
  properties: Record<string, any> | null;
  datasheet_url: string | null;
  manufacturer: string | null;
  manufacturer_part_number: string | null;
  tags: string[] | null;
  component_type: string;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface ComponentUpdate {
  name?: string | null;
  description?: string | null;
  properties?: Record<string, any> | null;
  datasheet_url?: string | null;
  manufacturer?: string | null;
  manufacturer_part_number?: string | null;
  tags?: string[] | null;
  is_active?: boolean | null;
  is_verified?: boolean | null;
}

// Footprint related types
export interface FootprintCreate {
  name: string;
  description?: string | null;
  footprint_name: string;
  library_name: string;
  footprint_data: Record<string, any>;
  model_3d_path?: string | null;
  properties?: Record<string, any> | null;
  width?: number | null;
  height?: number | null;
  pad_count?: number | null;
  tags?: string[] | null;
  footprint_type?: string;
  package_type?: string | null;
}

export interface FootprintResponse {
  id: string;
  name: string;
  description: string | null;
  footprint_name: string;
  library_name: string;
  footprint_data: Record<string, any>;
  model_3d_path: string | null;
  properties: Record<string, any> | null;
  width: number | null;
  height: number | null;
  pad_count: number | null;
  tags: string[] | null;
  footprint_type: string;
  package_type: string | null;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface FootprintUpdate {
  name?: string | null;
  description?: string | null;
  properties?: Record<string, any> | null;
  model_3d_path?: string | null;
  tags?: string[] | null;
  package_type?: string | null;
  is_active?: boolean | null;
  is_verified?: boolean | null;
}

// Search parameters
export interface ComponentSearchParams {
  search_query?: string | null;
  library_name?: string | null;
  component_type?: string | null;
  tags?: string[] | null;
  is_active?: boolean;
  is_verified?: boolean | null;
  limit?: number;
  offset?: number;
}

export interface FootprintSearchParams {
  search?: string | null;
  library_name?: string | null;
  footprint_type?: string | null;
  package_type?: string | null;
  pad_count_min?: number | null;
  pad_count_max?: number | null;
  tags?: string[] | null;
  is_active?: boolean;
  is_verified?: boolean | null;
  limit?: number;
  offset?: number;
}

// Library loader types
export interface LoadResponse {
  status: string;
  message: string;
  loaded_count?: number | null;
  errors?: string[] | null;
} 