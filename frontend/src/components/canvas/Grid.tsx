import { Line, Group } from 'react-konva';
import type { GridConfig } from '../../types/canvas';

interface GridProps {
  width: number;
  height: number;
  config: GridConfig;
  scale: number;
  pageSize?: string;
  orientation?: string;
  isSymbolEditor?: boolean;
}

export const Grid: React.FC<GridProps> = ({ width, height, config, scale, pageSize = 'A4', orientation = 'landscape', isSymbolEditor = false }) => {
  if (!config.visible) {
    return null;
  }

  // Standard page sizes in mm (width × height in portrait orientation)
  const pageSizes: Record<string, { width: number; height: number }> = {
    'A4': { width: 210, height: 297 },
    'A3': { width: 297, height: 420 },
    'A2': { width: 420, height: 594 },
    'A1': { width: 594, height: 841 },
    'A0': { width: 841, height: 1189 },
    'Letter': { width: 216, height: 279 },
    'Legal': { width: 216, height: 356 },
  };

  const size = pageSizes[pageSize] || pageSizes['A4'];
  
  // For landscape orientation, swap width and height
  const pageWidth = orientation === 'landscape' ? size.height : size.width;
  const pageHeight = orientation === 'landscape' ? size.width : size.height;
  
  // Convert mm to pixels (using same scale as PageBorder)
  const pageScale = 3.5;
  const pixelWidth = pageWidth * pageScale;
  const pixelHeight = pageHeight * pageScale;
  
  // Page position (same as PageBorder)
  const pageX = 100;
  const pageY = 80;
  
  // Page margins (same as PageBorder)
  const margin = 10;
  const marginPixels = margin * pageScale;
  
  // Grid area inside the page margins
  const gridX = pageX + marginPixels;
  const gridY = pageY + marginPixels;
  const gridWidth = pixelWidth - marginPixels * 2;
  const gridHeight = pixelHeight - marginPixels * 2;

  const lines: React.ReactElement[] = [];
  
  // Multi-level grid system based on zoom level
  // KiCad-compatible grid sizes:
  // - 100 mil (2.54mm) = 10 pixels (main grid)
  // - 50 mil (1.27mm) = 5 pixels (sub-grid)
  // - 25 mil (0.635mm) = 2.5 pixels (fine grid)
  const baseGridSize = config.size; // Base grid size = 10 pixels = 100 mil
  const zoomLevel = scale;
  
  // Determine which grid levels to show based on zoom
  const gridLevels = [];
  
  if (isSymbolEditor) {
    // Symbol editor grid configuration
    // For symbol editor, show 50 mil as the fine grid and 100 mil as main
    if (zoomLevel > 1.0) {
      // Show 50 mil grid when zoomed in enough
      gridLevels.push({
        size: baseGridSize / 2, // 50 mil = 5 pixels
        color: config.color,
        strokeWidth: 0.4,
        opacity: 0.5
      });
    }
    
    // Show 100 mil grid as main grid
    gridLevels.push({
      size: baseGridSize, // 100 mil = 10 pixels
      color: config.color,
      strokeWidth: 0.6,
      opacity: 0.8
    });
    
    // Show 500 mil grid as major grid
    gridLevels.push({
      size: config.majorSize, // 500 mil = 50 pixels
      color: config.majorColor,
      strokeWidth: 1.0,
      opacity: 1.0
    });
  } else {
    // Schematic editor grid configuration
    // Sub-grid levels (finer grids) - KiCad compatible
    if (zoomLevel > 3) {
      // Show 25 mil (0.635mm) grid when highly zoomed in
      // 25 mil = 1/4 of 100 mil = 2.5 pixels
      gridLevels.push({
        size: baseGridSize / 4, // 25 mil = 2.5 pixels
        color: config.color,
        strokeWidth: 0.3,
        opacity: 0.3
      });
    }
    
    if (zoomLevel > 1.5) {
      // Show 50 mil (1.27mm) grid at medium zoom
      // 50 mil = 1/2 of 100 mil = 5 pixels
      gridLevels.push({
        size: baseGridSize / 2, // 50 mil = 5 pixels
        color: config.color,
        strokeWidth: 0.4,
        opacity: 0.5
      });
    }
    
    // Main grid (always visible) - 100 mil
    gridLevels.push({
      size: baseGridSize, // 100 mil = 10 pixels
      color: config.color,
      strokeWidth: 0.6,
      opacity: 0.8
    });
    
    // Major grid (every 5th line of main grid) - 500 mil
    gridLevels.push({
      size: config.majorSize, // 500 mil = 50 pixels
      color: config.majorColor,
      strokeWidth: 1.0,
      opacity: 1.0
    });
  }
  
  // Draw each grid level
  gridLevels.forEach((level, levelIndex) => {
    const gridSize = level.size * scale;
    
    // Skip if grid would be too dense
    if (gridSize < 2) return;
    
    const verticalLines = Math.ceil(gridWidth / gridSize);
    const horizontalLines = Math.ceil(gridHeight / gridSize);
    
    // Draw vertical lines
    for (let i = 0; i <= verticalLines; i++) {
      const x = gridX + (i * gridSize);
      if (x <= gridX + gridWidth) {
        lines.push(
          <Line
            key={`v-${levelIndex}-${i}`}
            points={[x, gridY, x, gridY + gridHeight]}
            stroke={level.color}
            strokeWidth={level.strokeWidth}
            opacity={level.opacity}
            listening={false}
            perfectDrawEnabled={false}
          />
        );
      }
    }
    
    // Draw horizontal lines
    for (let i = 0; i <= horizontalLines; i++) {
      const y = gridY + (i * gridSize);
      if (y <= gridY + gridHeight) {
        lines.push(
          <Line
            key={`h-${levelIndex}-${i}`}
            points={[gridX, y, gridX + gridWidth, y]}
            stroke={level.color}
            strokeWidth={level.strokeWidth}
            opacity={level.opacity}
            listening={false}
            perfectDrawEnabled={false}
          />
        );
      }
    }
  });
  
  return <Group>{lines}</Group>;
}; 