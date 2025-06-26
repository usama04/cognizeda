import axios from './client';
import type { ComponentResponse } from '../types/api';

const API_BASE = '/api/v1/symbols';

export interface SymbolGenerateRequest {
  canvas_data: any;
  symbol_name: string;
  reference?: string;
  value?: string;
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
  }
};
