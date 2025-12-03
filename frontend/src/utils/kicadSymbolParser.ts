/**
 * KiCad Symbol Parser
 * Parses KiCad symbol data and converts to drawable shapes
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
  orientation: 'R' | 'L' | 'U' | 'D'; // Right, Left, Up, Down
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

// KiCad uses 100mil = 2.54mm units, we'll convert to pixels
const KICAD_TO_PIXEL = 10; // 1 KiCad unit = 10 pixels

// S-expression token types
type Token = {
  type: 'lparen' | 'rparen' | 'symbol' | 'string' | 'number';
  value: string;
};

// Tokenize S-expression
function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  
  while (i < input.length) {
    // Skip whitespace
    if (/\s/.test(input[i])) {
      i++;
      continue;
    }
    
    // Left parenthesis
    if (input[i] === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    
    // Right parenthesis
    if (input[i] === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    
    // Quoted string
    if (input[i] === '"') {
      let j = i + 1;
      while (j < input.length && input[j] !== '"') {
        if (input[j] === '\\') j++; // Skip escaped characters
        j++;
      }
      tokens.push({ type: 'string', value: input.substring(i + 1, j) });
      i = j + 1;
      continue;
    }
    
    // Number or symbol
    let j = i;
    while (j < input.length && !/[\s()"]/.test(input[j])) {
      j++;
    }
    const value = input.substring(i, j);
    
    // Check if it's a number
    if (/^-?\d+(\.\d+)?$/.test(value)) {
      tokens.push({ type: 'number', value });
    } else {
      tokens.push({ type: 'symbol', value });
    }
    i = j;
  }
  
  return tokens;
}

// Parse S-expression tokens into nested arrays
function parseTokens(tokens: Token[]): any {
  let i = 0;
  
  function parseExpr(): any {
    if (i >= tokens.length) return null;
    
    const token = tokens[i];
    
    if (token.type === 'lparen') {
      i++; // Skip '('
      const list: any[] = [];
      
      while (i < tokens.length && tokens[i].type !== 'rparen') {
        const expr = parseExpr();
        if (expr !== null) list.push(expr);
      }
      
      i++; // Skip ')'
      return list;
    } else if (token.type === 'string') {
      i++;
      return token.value;
    } else if (token.type === 'number') {
      i++;
      return parseFloat(token.value);
    } else if (token.type === 'symbol') {
      i++;
      return token.value;
    }
    
    return null;
  }
  
  return parseExpr();
}

// Recursively find all elements of a specific type
function findAllElements(expr: any, callback: (item: any) => boolean): any[] {
  const results: any[] = [];
  
  function search(item: any, depth: number = 0) {
    if (!item || depth > 50) return; // Increased depth limit for complex symbols
    
    if (Array.isArray(item)) {
      if (callback(item)) {
        results.push(item);
      }
      // Search all children
      for (const child of item) {
        search(child, depth + 1);
      }
    }
  }
  
  search(expr);
  return results;
}

// Find a specific property in an expression
function findProperty(expr: any[], prop: string): any {
  for (let i = 1; i < expr.length; i++) {
    if (Array.isArray(expr[i]) && expr[i][0] === prop) {
      return expr[i];
    }
  }
  return null;
}

export function parseKiCadSymbol(symbolData: string | unknown): ParsedSymbol | null {
  // Ensure symbolData is a non-empty string
  if (!symbolData || typeof symbolData !== 'string' || symbolData.trim() === '') {
    return null;
  }
  
  try {
    // Tokenize and parse the S-expression
    const tokens = tokenize(symbolData);
    const parsed = parseTokens(tokens);
    
    if (!parsed || !Array.isArray(parsed)) {
      console.error('Failed to parse symbol data - not an array');
      return null;
    }
    
    const shapes: SymbolShape[] = [];
    const pins: SymbolPin[] = [];
    const properties: SymbolProperty[] = [];
    const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    
    // For symbol libraries, the structure is often:
    // (symbol "name" ...)
    // and then inside there might be nested (symbol "name_0_1" ...) etc
    
    // First, find the main symbol
    let mainSymbol = parsed;
    if (parsed[0] === 'symbol' && typeof parsed[1] === 'string') {
      mainSymbol = parsed;
    }
    
    // Debug: Log the structure
    console.log('Symbol structure:', mainSymbol[0], mainSymbol[1]);
    
    // Find nested symbol units (like "symbol_0_1", "symbol_1_1")
    // These contain the actual graphics
    const nestedSymbols = findAllElements(mainSymbol, item => {
      if (!Array.isArray(item) || item.length < 2) return false;
      if (item[0] !== 'symbol') return false;
      const name = item[1];
      // Check if it's a nested symbol unit (contains underscore and numbers)
      return typeof name === 'string' && /_\d+_\d+/.test(name);
    });
    
    console.log('Found nested symbols:', nestedSymbols.length);
    
    // Search for graphics in nested symbols AND at top level
    const searchScope = nestedSymbols.length > 0 ? nestedSymbols : [mainSymbol];
    
    const rectangles: any[] = [];
    const polylines: any[] = [];
    const circles: any[] = [];
    const arcs: any[] = [];
    const symbolPins: any[] = [];
    
    // Search each scope for graphics elements
    for (const scope of searchScope) {
      rectangles.push(...findAllElements(scope, item =>
        Array.isArray(item) && item[0] === 'rectangle'
      ));
      polylines.push(...findAllElements(scope, item =>
        Array.isArray(item) && item[0] === 'polyline'
      ));
      circles.push(...findAllElements(scope, item =>
        Array.isArray(item) && item[0] === 'circle'
      ));
      arcs.push(...findAllElements(scope, item =>
        Array.isArray(item) && item[0] === 'arc'
      ));
      symbolPins.push(...findAllElements(scope, item =>
        Array.isArray(item) && item[0] === 'pin'
      ));
    }
    
    console.log('Found elements:', {
      rectangles: rectangles.length,
      polylines: polylines.length,
      circles: circles.length,
      arcs: arcs.length,
      pins: symbolPins.length
    });
      
    // Process rectangles
    for (const rect of rectangles) {
      const shape = parseRectangle(rect);
      if (shape) {
        shapes.push(shape);
        updateBounds(shape.data.start, bounds);
        updateBounds(shape.data.end, bounds);
      }
    }
    
    // Process polylines
    for (const poly of polylines) {
      const shape = parsePolyline(poly);
      if (shape) {
        shapes.push(shape);
        shape.data.points.forEach((point: any) => {
          updateBounds(point, bounds);
        });
      }
    }
    
    // Process circles
    for (const circle of circles) {
      const shape = parseCircle(circle);
      if (shape) {
        shapes.push(shape);
        const circleBounds = {
          x: shape.data.center.x - shape.data.radius,
          y: shape.data.center.y - shape.data.radius
        };
        updateBounds(circleBounds, bounds);
        updateBounds({
          x: shape.data.center.x + shape.data.radius,
          y: shape.data.center.y + shape.data.radius
        }, bounds);
      }
    }
    
    // Process arcs
    for (const arc of arcs) {
      const shape = parseArc(arc);
      if (shape) {
        shapes.push(shape);
        updateBounds(shape.data.start, bounds);
        updateBounds(shape.data.mid, bounds);
        updateBounds(shape.data.end, bounds);
      }
    }
    
    // Also search for text elements (common in symbols)
    const texts = [];
    for (const scope of searchScope) {
      texts.push(...findAllElements(scope, item =>
        Array.isArray(item) && item[0] === 'text'
      ));
    }
    
    // Process text elements
    for (const text of texts) {
      const shape = parseText(text);
      if (shape) {
        shapes.push(shape);
        updateBounds({ x: shape.data.x, y: shape.data.y }, bounds);
      }
    }
    
    // Process pins
    for (const pinExpr of symbolPins) {
      const pin = parsePin(pinExpr);
      if (pin) {
        pins.push(pin);
        updateBounds({ x: pin.x, y: pin.y }, bounds);
      }
    }
    
    // Also check for graphics at the top level (for simple symbols)
    const topLevelProps = findAllElements(mainSymbol, item =>
      Array.isArray(item) && item[0] === 'property'
    );
    
    for (const propExpr of topLevelProps) {
      const prop = parseProperty(propExpr);
      if (prop) {
        properties.push(prop);
      }
    }
    
    // If we found nothing, return null
    if (shapes.length === 0 && pins.length === 0) {
      return null;
    }
    
    // Fix bounds if nothing was found
    if (bounds.minX === Infinity) {
      bounds.minX = -50;
      bounds.minY = -50;
      bounds.maxX = 50;
      bounds.maxY = 50;
    }
    
    return {
      shapes,
      pins,
      properties,
      bounds
    };
    
  } catch (error) {
    return null;
  }
}

function updateBounds(point: { x: number; y: number }, bounds: { minX: number; minY: number; maxX: number; maxY: number }) {
  bounds.minX = Math.min(bounds.minX, point.x);
  bounds.minY = Math.min(bounds.minY, point.y);
  bounds.maxX = Math.max(bounds.maxX, point.x);
  bounds.maxY = Math.max(bounds.maxY, point.y);
}

function parseRectangle(expr: any[]): SymbolShape | null {
  try {
    // KiCad format: (rectangle (start x y) (end x y) ...)
    // Also handle: ['rectangle', ['start', x, y], ['end', x, y], ...]
    
    // Find start and end - they might be direct elements or properties
    let startX = 0, startY = 0, endX = 0, endY = 0;
    let hasCoords = false;
    
    // Check if coordinates are directly in the array (older format)
    if (expr.length >= 5 && typeof expr[1] === 'number') {
      // Format: ['rectangle', x1, y1, x2, y2, ...]
      startX = expr[1];
      startY = expr[2];
      endX = expr[3];
      endY = expr[4];
      hasCoords = true;
    } else {
      // Look for start/end properties
      const start = findProperty(expr, 'start');
      const end = findProperty(expr, 'end');
      
      if (start && end && start.length >= 3 && end.length >= 3) {
        startX = parseFloat(start[1]);
        startY = parseFloat(start[2]);
        endX = parseFloat(end[1]);
        endY = parseFloat(end[2]);
        hasCoords = true;
      }
    }
    
    if (!hasCoords) {
      console.error('Rectangle missing coordinates:', JSON.stringify(expr));
      return null;
    }
    
    // Parse stroke and fill
    const stroke = findProperty(expr, 'stroke');
    const fill = findProperty(expr, 'fill');
    
    let strokeWidth = 1;
    if (stroke) {
      const width = findProperty(stroke, 'width');
      if (width && width.length >= 2) {
        strokeWidth = parseFloat(width[1]);
      }
    }
    
    let fillType = undefined;
    if (fill) {
      const type = findProperty(fill, 'type');
      if (type && type.length >= 2) {
        fillType = type[1] === 'background' ? 'white' : undefined;
      }
    }
    
    return {
      type: 'rectangle',
      data: {
        start: {
          x: startX * KICAD_TO_PIXEL,
          y: -startY * KICAD_TO_PIXEL
        },
        end: {
          x: endX * KICAD_TO_PIXEL,
          y: -endY * KICAD_TO_PIXEL
        }
      },
      strokeWidth: strokeWidth * KICAD_TO_PIXEL,
      fill: fillType,
      stroke: '#374151'
    };
  } catch (error) {
    return null;
  }
}

function parsePolyline(expr: any[]): SymbolShape | null {
  try {
    const pts = findProperty(expr, 'pts');
    if (!pts) return null;
    
    const points: { x: number; y: number }[] = [];
    
    // Parse points - they are nested as ['xy', x, y]
    for (let i = 1; i < pts.length; i++) {
      if (Array.isArray(pts[i]) && pts[i][0] === 'xy' && pts[i].length >= 3) {
        points.push({
          x: parseFloat(pts[i][1]) * KICAD_TO_PIXEL,
          y: -parseFloat(pts[i][2]) * KICAD_TO_PIXEL // Invert Y
        });
      }
    }
    
    if (points.length < 2) return null;
    
    const stroke = findProperty(expr, 'stroke');
    let strokeWidth = 1;
    if (stroke) {
      const width = findProperty(stroke, 'width');
      if (width && width.length >= 2) {
        strokeWidth = parseFloat(width[1]);
      }
    }
    
    return {
      type: 'polyline',
      data: { points },
      strokeWidth: strokeWidth * KICAD_TO_PIXEL,
      stroke: '#374151'
    };
  } catch (error) {
    return null;
  }
}

function parseCircle(expr: any[]): SymbolShape | null {
  try {
    const center = findProperty(expr, 'center');
    const radius = findProperty(expr, 'radius');
    
    if (!center || !radius || center.length < 3 || radius.length < 2) return null;
    
    const stroke = findProperty(expr, 'stroke');
    let strokeWidth = 1;
    if (stroke) {
      const width = findProperty(stroke, 'width');
      if (width && width.length >= 2) {
        strokeWidth = parseFloat(width[1]);
      }
    }
    
    const fill = findProperty(expr, 'fill');
    let fillType = undefined;
    if (fill) {
      const type = findProperty(fill, 'type');
      if (type && type.length >= 2 && type[1] !== 'none') {
        fillType = 'white';
      }
    }
    
    return {
      type: 'circle',
      data: {
        center: {
          x: parseFloat(center[1]) * KICAD_TO_PIXEL,
          y: -parseFloat(center[2]) * KICAD_TO_PIXEL // Invert Y
        },
        radius: parseFloat(radius[1]) * KICAD_TO_PIXEL
      },
      strokeWidth: strokeWidth * KICAD_TO_PIXEL,
      fill: fillType,
      stroke: '#374151'
    };
  } catch (error) {
    return null;
  }
}

function parseArc(expr: any[]): SymbolShape | null {
  try {
    const start = findProperty(expr, 'start');
    const mid = findProperty(expr, 'mid');
    const end = findProperty(expr, 'end');
    
    if (!start || !mid || !end || start.length < 3 || mid.length < 3 || end.length < 3) return null;
    
    const stroke = findProperty(expr, 'stroke');
    let strokeWidth = 1;
    if (stroke) {
      const width = findProperty(stroke, 'width');
      if (width && width.length >= 2) {
        strokeWidth = parseFloat(width[1]);
      }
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
      strokeWidth: strokeWidth * KICAD_TO_PIXEL,
      stroke: '#374151'
    };
  } catch (error) {
    return null;
  }
}

function parsePin(expr: any[]): SymbolPin | null {
  try {
    // Pin type is the second element
    const pinType = expr.length > 1 ? expr[1] : 'passive';
    
    const at = findProperty(expr, 'at');
    const length = findProperty(expr, 'length');
    const name = findProperty(expr, 'name');
    const number = findProperty(expr, 'number');
    
    if (!at || !length || at.length < 3 || length.length < 2) return null;
    
    const angle = at.length >= 4 ? parseFloat(at[3]) : 0;
    let orientation: 'R' | 'L' | 'U' | 'D' = 'R';
    
    // Convert angle to orientation
    if (angle === 0) orientation = 'R';
    else if (angle === 90) orientation = 'U';
    else if (angle === 180) orientation = 'L';
    else if (angle === 270) orientation = 'D';
    
    return {
      number: number && number.length > 1 ? number[1] : '?',
      name: name && name.length > 1 ? name[1] : '',
      x: parseFloat(at[1]) * KICAD_TO_PIXEL,
      y: -parseFloat(at[2]) * KICAD_TO_PIXEL, // Invert Y
      length: parseFloat(length[1]) * KICAD_TO_PIXEL,
      orientation,
      type: pinType
    };
  } catch (error) {
    return null;
  }
}

function parseText(expr: any[]): SymbolShape | null {
  try {
    // Text format: ['text', 'content', ['at', x, y, angle], ...]
    if (expr.length < 2) return null;
    
    const content = expr[1];
    const at = findProperty(expr, 'at');
    
    if (!at || at.length < 3) return null;
    
    const x = parseFloat(at[1]) * KICAD_TO_PIXEL;
    const y = -parseFloat(at[2]) * KICAD_TO_PIXEL;
    const angle = at.length >= 4 ? parseFloat(at[3]) : 0;
    
    const effects = findProperty(expr, 'effects');
    let fontSize = 12;
    
    if (effects) {
      const font = findProperty(effects, 'font');
      if (font) {
        const size = findProperty(font, 'size');
        if (size && size.length >= 2) {
          fontSize = parseFloat(size[1]) * KICAD_TO_PIXEL;
        }
      }
    }
    
    return {
      type: 'text',
      data: {
        x,
        y,
        text: content,
        angle,
        fontSize
      },
      stroke: '#374151'
    };
  } catch (error) {
    return null;
  }
}

function parseProperty(expr: any[]): SymbolProperty | null {
  try {
    // Property format: ['property', 'key', 'value', ...]
    if (expr.length < 3) return null;
    
    const key = expr[1];
    const value = expr[2];
    
    const at = findProperty(expr, 'at');
    const effects = findProperty(expr, 'effects');
    
    let x = 0, y = 0, size = 12;
    
    if (at && at.length >= 3) {
      x = parseFloat(at[1]) * KICAD_TO_PIXEL;
      y = -parseFloat(at[2]) * KICAD_TO_PIXEL;
    }
    
    if (effects) {
      const font = findProperty(effects, 'font');
      if (font) {
        const sizeArr = findProperty(font, 'size');
        if (sizeArr && sizeArr.length >= 2) {
          size = parseFloat(sizeArr[1]) * KICAD_TO_PIXEL;
        }
      }
    }
    
    const hidden = expr.some(item => item === 'hide');
    
    return {
      key,
      value,
      x,
      y,
      size,
      hidden
    };
  } catch (error) {
    return null;
  }
}
