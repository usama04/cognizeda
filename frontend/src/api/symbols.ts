import axios from './client';
import type { ComponentResponse } from '../types/api';

const API_BASE = '/symbols';

export interface SymbolGenerateRequest {
  canvas_data: any;
  symbol_name: string;
  reference?: string;
  value?: string;
}

export interface SaveSymbolRequest {
  component_id: string;
  project_id: string;
  symbol_content: string;
  symbol_name: string;
}

export const symbolApi = {
  /**
   * Generate KiCad symbol from canvas data
   */
  generateKicadSymbol: async (request: SymbolGenerateRequest) => {
    const response = await axios.post(`${API_BASE}/generate-kicad-symbol`, request);
    return response.data;
  },

  /**
   * Parse canvas objects to KiCad format
   */
  parseCanvasToKicad: async (canvasData: any) => {
    const response = await axios.post(`${API_BASE}/parse-canvas-to-kicad`, canvasData);
    return response.data;
  },

  /**
   * Save symbol to S3 and update component
   */
  saveToS3: async (request: SaveSymbolRequest) => {
    const response = await axios.post(`${API_BASE}/save-to-s3`, request);
    return response.data;
  },

  /**
   * Parse KiCad symbol content to canvas format
   */
  parseKicadToCanvas: async (symbolContent: string) => {
    const response = await axios.post(`${API_BASE}/kicad-to-canvas`, symbolContent, {
      headers: {
        'Content-Type': 'text/plain'
      }
    });
    return response.data;
  }
};
