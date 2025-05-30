import { Line, Group } from 'react-konva';
import type { GridConfig } from '../../types/canvas';

interface GridProps {
  width: number;
  height: number;
  config: GridConfig;
  scale: number;
  pageSize?: string;
  orientation?: string;
}

export const Grid: React.FC<GridProps> = ({ width, height, config, scale, pageSize = 'A4', orientation = 'landscape' }) => {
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
  const baseGridSize = config.size; // Base grid size (e.g., 10mm)
  const zoomLevel = scale;
  
  // Determine which grid levels to show based on zoom
  const gridLevels = [];
  
  // Sub-grid levels (finer grids)
  if (zoomLevel > 2) {
    // Show 1mm grid when zoomed in
    gridLevels.push({
      size: baseGridSize / 10, // 1mm grid
      color: config.color,
      strokeWidth: 0.3,
      opacity: 0.3
    });
  }
  
  if (zoomLevel > 0.5) {
    // Show 2.5mm grid at medium zoom
    gridLevels.push({
      size: baseGridSize / 4, // 2.5mm grid  
      color: config.color,
      strokeWidth: 0.4,
      opacity: 0.5
    });
  }
  
  // Main grid (always visible)
  gridLevels.push({
    size: baseGridSize, // 10mm grid
    color: config.color,
    strokeWidth: 0.6,
    opacity: 0.8
  });
  
  // Major grid (every 5th line of main grid)
  gridLevels.push({
    size: config.majorSize, // 50mm grid
    color: config.majorColor,
    strokeWidth: 1.0,
    opacity: 1.0
  });
  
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