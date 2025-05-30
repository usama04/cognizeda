import { Group, Rect, Line } from 'react-konva';

interface PageBorderProps {
  pageSize: string;
  orientation: string;
  scale: number;
}

export const PageBorder: React.FC<PageBorderProps> = ({ pageSize, orientation, scale: zoomScale }) => {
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
  const width = orientation === 'landscape' ? size.height : size.width;
  const height = orientation === 'landscape' ? size.width : size.height;
  
  // Convert mm to pixels (using a more reasonable scale factor)
  const pixelScale = 3.5; // Increased scale: 1mm = 3.5 pixels for better visibility
  const pixelWidth = width * pixelScale;
  const pixelHeight = height * pixelScale;
  
  // Center the page in the viewport
  const pageX = 100; // More margin from left for centering
  const pageY = 80;  // More margin from top for centering
  
  // Border colors - outer border is thicker, inner margin is thinner
  const outerBorderColor = '#E10000'; // KiCad red
  const innerBorderColor = '#E10000';
  const pageColor = 'transparent'; // Make page transparent so grid shows through
  
  // Margins for the inner drawing area
  const margin = 10; // Smaller margin: 10mm instead of 20mm
  const marginPixels = margin * pixelScale;

  return (
    <Group x={pageX} y={pageY}>
      {/* Page background */}
      <Rect
        x={0}
        y={0}
        width={pixelWidth}
        height={pixelHeight}
        fill={pageColor}
        stroke="none"
        listening={false}
      />
      
      {/* Outer page border */}
      <Rect
        x={0}
        y={0}
        width={pixelWidth}
        height={pixelHeight}
        fill="transparent"
        stroke={outerBorderColor}
        strokeWidth={2}
        listening={false}
      />
      
      {/* Inner drawing area border */}
      <Rect
        x={marginPixels}
        y={marginPixels}
        width={pixelWidth - marginPixels * 2}
        height={pixelHeight - marginPixels * 2}
        fill="transparent"
        stroke={innerBorderColor}
        strokeWidth={1}
        listening={false}
      />
    </Group>
  );
};