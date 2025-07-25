import { Group, Rect, Line, Text } from 'react-konva';
import { useCanvasStore } from '../../stores/canvasStore';

interface TitleBlockInfo {
  sheetNumber: number;
  totalSheets: number;
  fileName: string;
  title: string;
  size: string;
  date: string;
  revision: string;
  kicadVersion?: string;
}

interface SchematicTitleBlockProps {
  pageSize: string;
  orientation: string;
  scale: number;
  titleBlockInfo?: TitleBlockInfo;
}

export const SchematicTitleBlock: React.FC<SchematicTitleBlockProps> = ({ 
  pageSize,
  orientation,
  scale,
  titleBlockInfo 
}) => {
  const { gridConfig } = useCanvasStore();
  
  if (!gridConfig.visible || !titleBlockInfo) {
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
  const pageScale = 3.5; // Match PageBorder scale
  const pixelWidth = pageWidth * pageScale;
  const pixelHeight = pageHeight * pageScale;
  
  // Page position (same as PageBorder)
  const pageX = 100;
  const pageY = 80;
  
  // Page margins (match PageBorder)
  const margin = 10; // 10mm margin
  const marginPixels = margin * pageScale;

  // Title block dimensions (in pixels, matching KiCad style)
  const blockWidth = 160;
  const blockHeight = 50;
  
  // Position title block in bottom-right corner of the page (inside the margin)
  const blockX = pageX + pixelWidth - marginPixels - blockWidth - 5; // 5px additional margin
  const blockY = pageY + pixelHeight - marginPixels - blockHeight - 5; // 5px additional margin
  
  // Calculate field dimensions (adjusted for smaller title block)
  const fieldHeight = 10 * scale;
  const fontSize = 7 * scale;
  const labelFontSize = 5.5 * scale;
  
  // Colors matching KiCad style
  const borderColor = '#E10000'; // KiCad red
  const textColor = '#E5E5E5';
  const labelColor = '#999999';
  const fillColor = '#111111';

  return (
    <Group x={blockX} y={blockY}>
      {/* Main title block background */}
      <Rect
        x={0}
        y={0}
        width={blockWidth}
        height={blockHeight}
        fill={fillColor}
        stroke={borderColor}
        strokeWidth={1.5}
        listening={false}
      />
      
      {/* Top section - Sheet info */}
      <Group>
        {/* Sheet label */}
        <Text
          x={5}
          y={5}
          text="Sheet:"
          fontSize={labelFontSize}
          fill={labelColor}
          fontFamily="Arial"
          listening={false}
        />
        
        {/* Sheet value */}
        <Text
          x={35}
          y={5}
          text={`${titleBlockInfo.sheetNumber}/${titleBlockInfo.totalSheets}`}
          fontSize={fontSize}
          fill={textColor}
          fontFamily="Arial"
          fontStyle="bold"
          listening={false}
        />
        
        {/* File label */}
        <Text
          x={5}
          y={5 + fieldHeight}
          text="File:"
          fontSize={labelFontSize}
          fill={labelColor}
          fontFamily="Arial"
          listening={false}
        />
        
        {/* File value */}
        <Text
          x={35}
          y={5 + fieldHeight}
          text={titleBlockInfo.fileName}
          fontSize={fontSize}
          fill={textColor}
          fontFamily="Arial"
          listening={false}
        />
      </Group>
      
      {/* Separator line */}
      <Line
        points={[0, fieldHeight * 2 + 10, blockWidth, fieldHeight * 2 + 10]}
        stroke={borderColor}
        strokeWidth={1}
        listening={false}
      />
      
      {/* Title section */}
      <Group>
        <Text
          x={5}
          y={fieldHeight * 2 + 15}
          text="Title:"
          fontSize={labelFontSize}
          fill={labelColor}
          fontFamily="Arial"
          listening={false}
        />
        
        <Text
          x={35}
          y={fieldHeight * 2 + 15}
          text={titleBlockInfo.title}
          fontSize={fontSize * 1.2}
          fill={textColor}
          fontFamily="Arial"
          fontStyle="bold"
          listening={false}
        />
      </Group>
      
      {/* Bottom section dividers */}
      <Line
        points={[0, blockHeight - fieldHeight * 2, blockWidth, blockHeight - fieldHeight * 2]}
        stroke={borderColor}
        strokeWidth={1}
        listening={false}
      />
      
      {/* Bottom left - Size and Date */}
      <Group>
        <Text
          x={5}
          y={blockHeight - fieldHeight * 2 + 5}
          text="Size:"
          fontSize={labelFontSize}
          fill={labelColor}
          fontFamily="Arial"
          listening={false}
        />
        
        <Text
          x={30}
          y={blockHeight - fieldHeight * 2 + 5}
          text={titleBlockInfo.size}
          fontSize={fontSize}
          fill={textColor}
          fontFamily="Arial"
          fontStyle="bold"
          listening={false}
        />
        
        <Text
          x={80}
          y={blockHeight - fieldHeight * 2 + 5}
          text="Date:"
          fontSize={labelFontSize}
          fill={labelColor}
          fontFamily="Arial"
          listening={false}
        />
        
        <Text
          x={110}
          y={blockHeight - fieldHeight * 2 + 5}
          text={titleBlockInfo.date}
          fontSize={fontSize}
          fill={textColor}
          fontFamily="Arial"
          listening={false}
        />
      </Group>
      
      {/* Bottom right - Rev */}
      <Group>
        {/* Vertical separator */}
        <Line
          points={[blockWidth - 40, blockHeight - fieldHeight * 2, blockWidth - 40, blockHeight]}
          stroke={borderColor}
          strokeWidth={1}
          listening={false}
        />
        
        <Text
          x={blockWidth - 35}
          y={blockHeight - fieldHeight * 2 + 5}
          text="Rev:"
          fontSize={labelFontSize}
          fill={labelColor}
          fontFamily="Arial"
          listening={false}
        />
        
        <Text
          x={blockWidth - 20}
          y={blockHeight - fieldHeight * 2 + 5}
          text={titleBlockInfo.revision}
          fontSize={fontSize}
          fill={textColor}
          fontFamily="Arial"
          fontStyle="bold"
          listening={false}
        />
      </Group>
      
      {/* Bottom section - KiCad info */}
      <Group>
        <Text
          x={5}
          y={blockHeight - fieldHeight + 5}
          text={titleBlockInfo.kicadVersion || "KiCad E.D.A. kicad 7.0.8"}
          fontSize={labelFontSize}
          fill={labelColor}
          fontFamily="Arial"
          listening={false}
        />
        
        <Text
          x={blockWidth - 30}
          y={blockHeight - fieldHeight + 5}
          text={`Id: ${titleBlockInfo.sheetNumber}/${titleBlockInfo.totalSheets}`}
          fontSize={labelFontSize}
          fill={labelColor}
          fontFamily="Arial"
          listening={false}
        />
      </Group>
    </Group>
  );
};