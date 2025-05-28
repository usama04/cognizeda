import { Line } from 'react-konva';
import type { GridConfig } from '../../types/canvas';

interface GridProps {
  width: number;
  height: number;
  config: GridConfig;
  scale: number;
}

export const Grid: React.FC<GridProps> = ({ width, height, config, scale }) => {
  if (!config.visible) {
    return null;
  }

  const lines: React.ReactElement[] = [];
  
  // Calculate grid spacing based on zoom level
  const gridSize = config.size * scale;
  
  // Calculate the number of lines needed
  const verticalLines = Math.ceil(width / gridSize);
  const horizontalLines = Math.ceil(height / gridSize);
  
  // Draw vertical lines
  for (let i = 0; i <= verticalLines; i++) {
    const x = i * gridSize;
    const isMajor = i % (config.majorSize / config.size) === 0;
    
    lines.push(
      <Line
        key={`v-${i}`}
        points={[x, 0, x, height]}
        stroke={isMajor ? config.majorColor : config.color}
        strokeWidth={isMajor ? 1 : 0.5}
        listening={false}
        perfectDrawEnabled={false}
      />
    );
  }
  
  // Draw horizontal lines
  for (let i = 0; i <= horizontalLines; i++) {
    const y = i * gridSize;
    const isMajor = i % (config.majorSize / config.size) === 0;
    
    lines.push(
      <Line
        key={`h-${i}`}
        points={[0, y, width, y]}
        stroke={isMajor ? config.majorColor : config.color}
        strokeWidth={isMajor ? 1 : 0.5}
        listening={false}
        perfectDrawEnabled={false}
      />
    );
  }
  
  return <>{lines}</>;
}; 