import { Rect } from 'react-konva';

export const OriginMarker = () => {
  const markerLength = 10000; // A large number to ensure it crosses the screen
  return (
    <>
      {/* Horizontal line */}
      <Rect
        x={-markerLength / 2}
        y={-0.5}
        width={markerLength}
        height={1}
        fill="#FF0000"
        opacity={0.3}
        listening={false}
      />
      {/* Vertical line */}
      <Rect
        x={-0.5}
        y={-markerLength / 2}
        width={1}
        height={markerLength}
        fill="#FF0000"
        opacity={0.3}
        listening={false}
      />
    </>
  );
}; 