/**
 * Improved KiCad Symbol Parser
 * Handles various KiCad symbol formats more robustly
 */

export interface ParsedSymbol {
  shapes: SymbolShape[];
  pins: SymbolPin[];
  properties: SymbolProperty[];
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  };
}

export interface SymbolShape {
  type: 'rectangle' | 'polyline' | 'circle' | 'arc' | 'text';
  data: any;
  stroke?: string;
  fill?: string;
  strokeWidth?: number;
}

export interface SymbolPin {
  number: string;
  name: string;
  x: number;
  y: number;
  length: number;
  orientation: 'R' | 'L' | 'U' | 'D';
  type: string;
}

export interface SymbolProperty {
  key: string;
  value: string;
  x: number;
  y: number;
  size: number;
  hidden: boolean;
}

const KICAD_TO_PIXEL = 4; // Reduced from 10 to match our pin spacing

// Simple S-expression parser
class SExprParser {
  private pos = 0;
  private input = '';

  parse(input: string): any {
    this.input = input;
    this.pos = 0;
    return this.parseExpression();
  }

  private parseExpression(): any {
    this.skipWhitespace();
    
    if (this.pos >= this.input.length) {
      return null;
    }

    const char = this.input[this.pos];
    
    if (char === '(') {
      return this.parseList();
    } else if (char === '"') {
      return this.parseString();
    } else if (char === '-' || (char >= '0' && char <= '9')) {
      return this.parseNumber();
    } else {
      return this.parseSymbol();
    }
  }

  private parseList(): any[] {
    const list: any[] = [];
    this.pos++; // Skip '('
    
    while (true) {
      this.skipWhitespace();
      
      if (this.pos >= this.input.length) {
        throw new Error('Unexpected end of input');
      }
      
      if (this.input[this.pos] === ')') {
        this.pos++; // Skip ')'
        break;
      }
      
      const expr = this.parseExpression();
      if (expr !== null) {
        list.push(expr);
      }
    }
    
    return list;
  }

  private parseString(): string {
    this.pos++; // Skip opening quote
    let result = '';
    
    while (this.pos < this.input.length && this.input[this.pos] !== '"') {
      if (this.input[this.pos] === '\\' && this.pos + 1 < this.input.length) {
        this.pos++; // Skip backslash
        result += this.input[this.pos];
        this.pos++;
      } else {
        result += this.input[this.pos];
        this.pos++;
      }
    }
    
    if (this.pos < this.input.length) {
      this.pos++; // Skip closing quote
    }
    
    return result;
  }

  private parseNumber(): number {
    let numStr = '';
    
    if (this.input[this.pos] === '-') {
      numStr += '-';
      this.pos++;
    }
    
    while (this.pos < this.input.length && 
           ((this.input[this.pos] >= '0' && this.input[this.pos] <= '9') || 
            this.input[this.pos] === '.')) {
      numStr += this.input[this.pos];
      this.pos++;
    }
    
    return parseFloat(numStr);
  }

  private parseSymbol(): string {
    let symbol = '';
    
    while (this.pos < this.input.length && 
           this.input[this.pos] !== ' ' && 
           this.input[this.pos] !== '\t' && 
           this.input[this.pos] !== '\n' && 
           this.input[this.pos] !== '\r' &&
           this.input[this.pos] !== '(' && 
           this.input[this.pos] !== ')') {
      symbol += this.input[this.pos];
      this.pos++;
    }
    
    return symbol;
  }

  private skipWhitespace(): void {
    while (this.pos < this.input.length && 
           (this.input[this.pos] === ' ' || 
            this.input[this.pos] === '\t' || 
            this.input[this.pos] === '\n' || 
            this.input[this.pos] === '\r')) {
      this.pos++;
    }
  }
}

// Find nested elements recursively
function findElements(expr: any, elementType: string): any[] {
  const results: any[] = [];
  
  function search(item: any) {
    if (!Array.isArray(item)) return;
    
    if (item[0] === elementType) {
      results.push(item);
    }
    
    for (const child of item) {
      search(child);
    }
  }
  
  search(expr);
  return results;
}

// Get a property value from an S-expression
function getProperty(expr: any[], propName: string): any {
  for (let i = 1; i < expr.length; i++) {
    if (Array.isArray(expr[i]) && expr[i][0] === propName) {
      return expr[i];
    }
  }
  return null;
}

// Parse rectangle with support for different formats
function parseRectangle(expr: any[]): SymbolShape | null {
  try {
    let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
    
    // Format 1: (rectangle (start x y) (end x y) ...)
    const start = getProperty(expr, 'start');
    const end = getProperty(expr, 'end');
    
    if (start && end && start.length >= 3 && end.length >= 3) {
      x1 = parseFloat(start[1]);
      y1 = parseFloat(start[2]);
      x2 = parseFloat(end[1]);
      y2 = parseFloat(end[2]);
    } else {
      // Format 2: Direct coordinates (older format)
      if (expr.length >= 5) {
        x1 = parseFloat(expr[1]);
        y1 = parseFloat(expr[2]);
        x2 = parseFloat(expr[3]);
        y2 = parseFloat(expr[4]);
      } else {
        return null;
      }
    }
    
    // Parse styling
    const stroke = getProperty(expr, 'stroke');
    let strokeWidth = 0.254; // Default KiCad width
    let strokeColor = '#E5E5E5';
    
    if (stroke) {
      const width = getProperty(stroke, 'width');
      const color = getProperty(stroke, 'color');
      if (width && width[1]) strokeWidth = parseFloat(width[1]);
      if (color && color[1]) strokeColor = color[1];
    }
    
    const fill = getProperty(expr, 'fill');
    let fillColor: string | undefined;
    
    if (fill) {
      const fillType = getProperty(fill, 'type');
      if (fillType && fillType[1] === 'background') {
        fillColor = '#111111';
      } else if (fillType && fillType[1] === 'outline') {
        fillColor = undefined;
      }
    }
    
    return {
      type: 'rectangle',
      data: {
        start: { x: x1 * KICAD_TO_PIXEL, y: -y1 * KICAD_TO_PIXEL },
        end: { x: x2 * KICAD_TO_PIXEL, y: -y2 * KICAD_TO_PIXEL }
      },
      stroke: strokeColor,
      fill: fillColor,
      strokeWidth: strokeWidth * KICAD_TO_PIXEL
    };
  } catch (e) {
    console.error('Error parsing rectangle:', e);
    return null;
  }
}

// Parse polyline
function parsePolyline(expr: any[]): SymbolShape | null {
  try {
    const pts = getProperty(expr, 'pts');
    if (!pts) return null;
    
    const points: {x: number, y: number}[] = [];
    
    // Parse points: (xy x y)
    for (let i = 1; i < pts.length; i++) {
      const pt = pts[i];
      if (Array.isArray(pt) && pt[0] === 'xy' && pt.length >= 3) {
        points.push({
          x: parseFloat(pt[1]) * KICAD_TO_PIXEL,
          y: -parseFloat(pt[2]) * KICAD_TO_PIXEL
        });
      }
    }
    
    if (points.length < 2) return null;
    
    // Parse styling
    const stroke = getProperty(expr, 'stroke');
    let strokeWidth = 0.254;
    
    if (stroke) {
      const width = getProperty(stroke, 'width');
      if (width && width[1]) strokeWidth = parseFloat(width[1]);
    }
    
    return {
      type: 'polyline',
      data: { points },
      stroke: '#E5E5E5',
      strokeWidth: strokeWidth * KICAD_TO_PIXEL
    };
  } catch (e) {
    console.error('Error parsing polyline:', e);
    return null;
  }
}

// Parse circle
function parseCircle(expr: any[]): SymbolShape | null {
  try {
    const center = getProperty(expr, 'center');
    const radius = getProperty(expr, 'radius');
    
    if (!center || !radius || center.length < 3 || radius.length < 2) {
      return null;
    }
    
    const cx = parseFloat(center[1]) * KICAD_TO_PIXEL;
    const cy = -parseFloat(center[2]) * KICAD_TO_PIXEL;
    const r = parseFloat(radius[1]) * KICAD_TO_PIXEL;
    
    // Parse styling
    const stroke = getProperty(expr, 'stroke');
    let strokeWidth = 0.254;
    
    if (stroke) {
      const width = getProperty(stroke, 'width');
      if (width && width[1]) strokeWidth = parseFloat(width[1]);
    }
    
    const fill = getProperty(expr, 'fill');
    let fillColor: string | undefined;
    
    if (fill) {
      const fillType = getProperty(fill, 'type');
      if (fillType && fillType[1] !== 'none') {
        fillColor = '#111111';
      }
    }
    
    return {
      type: 'circle',
      data: { center: { x: cx, y: cy }, radius: r },
      stroke: '#E5E5E5',
      fill: fillColor,
      strokeWidth: strokeWidth * KICAD_TO_PIXEL
    };
  } catch (e) {
    console.error('Error parsing circle:', e);
    return null;
  }
}

// Parse arc
function parseArc(expr: any[]): SymbolShape | null {
  try {
    const start = getProperty(expr, 'start');
    const mid = getProperty(expr, 'mid');
    const end = getProperty(expr, 'end');
    
    if (!start || !mid || !end || 
        start.length < 3 || mid.length < 3 || end.length < 3) {
      return null;
    }
    
    const stroke = getProperty(expr, 'stroke');
    let strokeWidth = 0.254;
    
    if (stroke) {
      const width = getProperty(stroke, 'width');
      if (width && width[1]) strokeWidth = parseFloat(width[1]);
    }
    
    return {
      type: 'arc',
      data: {
        start: {
          x: parseFloat(start[1]) * KICAD_TO_PIXEL,
          y: -parseFloat(start[2]) * KICAD_TO_PIXEL
        },
        mid: {
          x: parseFloat(mid[1]) * KICAD_TO_PIXEL,
          y: -parseFloat(mid[2]) * KICAD_TO_PIXEL
        },
        end: {
          x: parseFloat(end[1]) * KICAD_TO_PIXEL,
          y: -parseFloat(end[2]) * KICAD_TO_PIXEL
        }
      },
      stroke: '#E5E5E5',
      strokeWidth: strokeWidth * KICAD_TO_PIXEL
    };
  } catch (e) {
    console.error('Error parsing arc:', e);
    return null;
  }
}

// Parse text
function parseText(expr: any[]): SymbolShape | null {
  try {
    if (expr.length < 2) return null;
    
    const text = expr[1];
    const at = getProperty(expr, 'at');
    
    if (!at || at.length < 3) return null;
    
    const x = parseFloat(at[1]) * KICAD_TO_PIXEL;
    const y = -parseFloat(at[2]) * KICAD_TO_PIXEL;
    const angle = at.length >= 4 ? parseFloat(at[3]) : 0;
    
    const effects = getProperty(expr, 'effects');
    let fontSize = 1.27;
    
    if (effects) {
      const font = getProperty(effects, 'font');
      if (font) {
        const size = getProperty(font, 'size');
        if (size && size[1]) fontSize = parseFloat(size[1]);
      }
    }
    
    return {
      type: 'text',
      data: {
        x,
        y,
        text,
        angle,
        fontSize: fontSize * KICAD_TO_PIXEL
      },
      stroke: '#000000'
    };
  } catch (e) {
    console.error('Error parsing text:', e);
    return null;
  }
}

// Parse pin
function parsePin(expr: any[]): SymbolPin | null {
  try {
    // Pin format: (pin type line (at x y angle) (length len) (name "name") (number "num"))
    const pinType = expr.length > 1 ? expr[1] : 'passive';
    const at = getProperty(expr, 'at');
    const length = getProperty(expr, 'length');
    const name = getProperty(expr, 'name');
    const number = getProperty(expr, 'number');
    
    if (!at || !length || at.length < 3 || length.length < 2) {
      return null;
    }
    
    const x = parseFloat(at[1]) * KICAD_TO_PIXEL;
    const y = -parseFloat(at[2]) * KICAD_TO_PIXEL;
    const angle = at.length >= 4 ? parseFloat(at[3]) : 0;
    const len = parseFloat(length[1]) * KICAD_TO_PIXEL;
    
    let orientation: 'R' | 'L' | 'U' | 'D' = 'R';
    if (angle === 0) orientation = 'R';
    else if (angle === 90) orientation = 'U';
    else if (angle === 180) orientation = 'L';
    else if (angle === 270) orientation = 'D';
    
    return {
      number: number && number[1] ? String(number[1]) : '?',
      name: name && name[1] ? String(name[1]) : '',
      x,
      y,
      length: len,
      orientation,
      type: String(pinType)
    };
  } catch (e) {
    console.error('Error parsing pin:', e);
    return null;
  }
}

// Main parser function
export function parseKiCadSymbol(symbolData: string | unknown): ParsedSymbol | null {
  // Ensure symbolData is a non-empty string
  if (!symbolData || typeof symbolData !== 'string' || symbolData.trim() === '') {
    return null;
  }
  
  try {
    const parser = new SExprParser();
    const parsed = parser.parse(symbolData.trim());
    
    if (!parsed || !Array.isArray(parsed)) {
      console.error('Failed to parse symbol data');
      return null;
    }
    
    const shapes: SymbolShape[] = [];
    const pins: SymbolPin[] = [];
    const properties: SymbolProperty[] = [];
    let bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    
    // Handle different symbol formats
    let symbolRoot = parsed;
    
    // If wrapped in (symbol "name" ...), use that
    if (parsed[0] === 'symbol') {
      symbolRoot = parsed;
    }
    
    // Find all nested symbols (like "symbol_0_1", "symbol_1_1")
    const nestedSymbols = findElements(symbolRoot, 'symbol').filter(sym => {
      return sym.length > 1 && typeof sym[1] === 'string' && /_\d+_\d+/.test(sym[1]);
    });
    
    // If we have nested symbols, search in them; otherwise search in root
    const searchScopes = nestedSymbols.length > 0 ? nestedSymbols : [symbolRoot];
    
    // Search for graphics in all scopes
    for (const scope of searchScopes) {
      // Find rectangles
      const rectangles = findElements(scope, 'rectangle');
      for (const rect of rectangles) {
        const shape = parseRectangle(rect);
        if (shape) {
          shapes.push(shape);
          updateBounds(shape.data.start, bounds);
          updateBounds(shape.data.end, bounds);
        }
      }
      
      // Find polylines
      const polylines = findElements(scope, 'polyline');
      for (const poly of polylines) {
        const shape = parsePolyline(poly);
        if (shape) {
          shapes.push(shape);
          shape.data.points.forEach((pt: any) => updateBounds(pt, bounds));
        }
      }
      
      // Find circles
      const circles = findElements(scope, 'circle');
      for (const circle of circles) {
        const shape = parseCircle(circle);
        if (shape) {
          shapes.push(shape);
          const c = shape.data.center;
          const r = shape.data.radius;
          updateBounds({ x: c.x - r, y: c.y - r }, bounds);
          updateBounds({ x: c.x + r, y: c.y + r }, bounds);
        }
      }
      
      // Find arcs
      const arcs = findElements(scope, 'arc');
      for (const arc of arcs) {
        const shape = parseArc(arc);
        if (shape) {
          shapes.push(shape);
          updateBounds(shape.data.start, bounds);
          updateBounds(shape.data.mid, bounds);
          updateBounds(shape.data.end, bounds);
        }
      }
      
      // Find text
      const texts = findElements(scope, 'text');
      for (const text of texts) {
        const shape = parseText(text);
        if (shape) {
          shapes.push(shape);
          updateBounds({ x: shape.data.x, y: shape.data.y }, bounds);
        }
      }
      
      // Find pins
      const symbolPins = findElements(scope, 'pin');
      for (const pin of symbolPins) {
        const parsedPin = parsePin(pin);
        if (parsedPin) {
          pins.push(parsedPin);
          updateBounds({ x: parsedPin.x, y: parsedPin.y }, bounds);
        }
      }
    }
    
    // Find properties at top level
    const props = findElements(symbolRoot, 'property');
    for (const prop of props) {
      if (prop.length >= 3) {
        const key = prop[1];
        const value = prop[2];
        const at = getProperty(prop, 'at');
        
        let x = 0, y = 0;
        if (at && at.length >= 3) {
          x = parseFloat(at[1]) * KICAD_TO_PIXEL;
          y = -parseFloat(at[2]) * KICAD_TO_PIXEL;
        }
        
        properties.push({
          key,
          value,
          x,
          y,
          size: 12,
          hidden: prop.includes('hide')
        });
      }
    }
    
    // Default bounds if nothing found
    if (bounds.minX === Infinity) {
      bounds = { minX: -50, minY: -50, maxX: 50, maxY: 50 };
    }
    
    console.log(`Parsed symbol: ${shapes.length} shapes, ${pins.length} pins`);
    
    return {
      shapes,
      pins,
      properties,
      bounds
    };
    
  } catch (error) {
    console.error('Error parsing KiCad symbol:', error);
    return null;
  }
}

function updateBounds(point: {x: number, y: number}, bounds: any) {
  bounds.minX = Math.min(bounds.minX, point.x);
  bounds.minY = Math.min(bounds.minY, point.y);
  bounds.maxX = Math.max(bounds.maxX, point.x);
  bounds.maxY = Math.max(bounds.maxY, point.y);
}
