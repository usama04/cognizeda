import type { CanvasObject } from "../types/canvas";

export const parseKicadFormatToCanvasObjects = (kicadFormat: any): CanvasObject[] => {
  if (!kicadFormat || !Array.isArray(kicadFormat.units)) {
    return [];
  }

  const canvasObjects: CanvasObject[] = [];
  const SCALE = 10;
  const centerX = 400;
  const centerY = 300;

  kicadFormat.units.forEach((unit: any) => {
    // Parse shapes
    if (Array.isArray(unit.shapes)) {
      unit.shapes.forEach((shape: any) => {
        if (shape.type === 'polyline' && Array.isArray(shape.points)) {
          canvasObjects.push({
            id: `polyline-${Math.random()}`,
            type: 'polyline',
            x: 0,
            y: 0,
            points: shape.points.map((p: [number, number]) => ({
              x: p[0] * SCALE + centerX,
              y: -p[1] * SCALE + centerY,
            })),
            rotation: 0,
            width: 0,
            height: 0,
          });
        }
      });
    }

    // Parse pins
    if (Array.isArray(unit.pins)) {
      unit.pins.forEach((pin: any) => {
        // KiCad angle conversion: KiCad's 'angle' describes the direction the pin extends FROM the symbol.
        // We need to convert it to a canvas rotation, which is the direction the pin points TO.
        let canvasRotation = 0;
        switch (pin.angle) {
          case 0: // KiCad right -> Canvas left
            canvasRotation = 180;
            break;
          case 90: // KiCad up -> Canvas down
            canvasRotation = 270;
            break;
          case 180: // KiCad left -> Canvas right
            canvasRotation = 0;
            break;
          case 270: // KiCad down -> Canvas up
            canvasRotation = 90;
            break;
          default:
            canvasRotation = pin.angle;
        }

        canvasObjects.push({
          id: `pin-${Math.random()}`,
          type: 'pin',
          x: pin.position[0] * SCALE + centerX,
          y: -pin.position[1] * SCALE + centerY,
          rotation: canvasRotation,
          width: 0,
          height: 0,
          name: pin.name,
          properties: {
            pinNumber: pin.number,
            pinName: pin.name,
            electricalType: pin.electrical_type,
            graphicStyle: pin.graphic_style,
            length: pin.length * SCALE,
          },
        });
      });
    }
  });

  return canvasObjects;
}; 