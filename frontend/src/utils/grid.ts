export interface Point {
  x: number;
  y: number;
}

/**
 * Snap a point to the nearest grid position
 * Supports KiCad-compatible grid sizes:
 * - 100 mil (2.54mm) = 10 pixels (main grid)
 * - 50 mil (1.27mm) = 5 pixels (sub-grid)
 * - 25 mil (0.635mm) = 2.5 pixels (fine grid)
 */
export const snapToGrid = (point: Point, gridSize: number): Point => {
  return {
    x: Math.round(point.x / gridSize) * gridSize,
    y: Math.round(point.y / gridSize) * gridSize,
  };
};

/**
 * Get the appropriate grid size based on zoom level and modifier keys
 * Returns the grid size in pixels that should be used for snapping
 */
export const getActiveGridSize = (baseGridSize: number, zoomLevel: number, useFinestGrid: boolean = false): number => {
  // If explicitly requesting finest grid (e.g., with Alt key), use 25 mil grid
  if (useFinestGrid && zoomLevel > 2) {
    return baseGridSize / 4; // 25 mil = 2.5 pixels
  }
  
  // Otherwise, use appropriate grid based on zoom level
  if (zoomLevel > 3) {
    return baseGridSize / 4; // 25 mil when highly zoomed
  } else if (zoomLevel > 1.5) {
    return baseGridSize / 2; // 50 mil at medium zoom
  }
  
  return baseGridSize; // 100 mil default
};

/**
 * Ensure a coordinate value is KiCad-grid compatible
 * This is important for symbol pins to ensure they can connect to wires
 */
export const ensureKiCadGridAlignment = (value: number, pixelToMm: number = 0.254): number => {
  // Convert to mm
  const mm = value * pixelToMm;
  
  // KiCad's finest grid is 25 mil = 0.635mm
  const finestGridMm = 0.635;
  
  // Snap to nearest 25 mil grid point
  const snappedMm = Math.round(mm / finestGridMm) * finestGridMm;
  
  // Convert back to pixels
  return snappedMm / pixelToMm;
};