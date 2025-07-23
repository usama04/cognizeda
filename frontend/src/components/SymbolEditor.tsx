import React, { useEffect, useState } from 'react';
import { Canvas } from './canvas/Canvas';
import { Toolbar } from './toolbar/Toolbar';
import { ProjectNavigationPanel } from './panels/ProjectNavigationPanel';
import { PropertiesPanel } from './panels/PropertiesPanel';
import { CreateSymbolModal } from './modals/CreateSymbolModal';
import type { ProjectResponse, ComponentResponse } from '../types/api';
import { useCanvasStore } from '../stores/canvasStore';
import { CanvasMode, type CanvasObject } from '../types/canvas';
import { ArrowLeft, Save, Download, FileText } from 'lucide-react';
import { componentApi, symbolApi } from '../api/services';
import { snapToGrid } from '../utils/grid';

interface SymbolEditorProps {
  project?: ProjectResponse;
  component?: ComponentResponse;
  onBackToDashboard?: () => void;
  onSwitchToSchematicEditor?: () => void;
}

export const SymbolEditor: React.FC<SymbolEditorProps> = ({ project, component, onBackToDashboard, onSwitchToSchematicEditor }) => {
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const [currentSymbol, setCurrentSymbol] = useState<ComponentResponse | null>(component || null);
  const [refreshProjectNav, setRefreshProjectNav] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [showCreateSymbol, setShowCreateSymbol] = useState(false);
  
  // Get selected objects from canvas store
  const { selectedObjects, objects, mode, setMode } = useCanvasStore();
  
  // Get the first selected object for properties panel
  const selectedObject = selectedObjects.length > 0 
    ? objects.find(obj => obj.id === selectedObjects[0]) || null
    : null;

  const normalizeAndCenterObjects = (objs: CanvasObject[]): CanvasObject[] => {
    if (objs.length === 0) {
      return [];
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    objs.forEach(obj => {
      // Consider different object types for bounding box calculation
      if (obj.type === 'rectangle' && obj.width && obj.height) {
        minX = Math.min(minX, obj.x);
        minY = Math.min(minY, obj.y);
        maxX = Math.max(maxX, obj.x + obj.width);
        maxY = Math.max(maxY, obj.y + obj.height);
      } else if (obj.type === 'circle' && obj.properties?.radius) {
        minX = Math.min(minX, obj.x - obj.properties.radius);
        minY = Math.min(minY, obj.y - obj.properties.radius);
        maxX = Math.max(maxX, obj.x + obj.properties.radius);
        maxY = Math.max(maxY, obj.y + obj.properties.radius);
      } else if (obj.type === 'pin') {
        minX = Math.min(minX, obj.x);
        minY = Math.min(minY, obj.y);
        maxX = Math.max(maxX, obj.x);
        maxY = Math.max(maxY, obj.y);
      } else if (obj.type === 'polyline' && obj.points) {
        obj.points.forEach(p => {
          minX = Math.min(minX, p.x);
          minY = Math.min(minY, p.y);
          maxX = Math.max(maxX, p.x);
          maxY = Math.max(maxY, p.y);
        });
      }
    });

    if (!isFinite(minX)) {
      return objs; // No drawable objects found
    }

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    return objs.map(obj => {
      const newObj = { ...obj };
      newObj.x -= centerX;
      newObj.y -= centerY;
      
      if (newObj.type === 'polyline' && newObj.points) {
        newObj.points = newObj.points.map(p => ({
          x: p.x - centerX,
          y: p.y - centerY,
        }));
      }
      return newObj;
    });
  };

  const handleSave = async () => {
    if (!currentSymbol || !project) return;
    
    setIsSaving(true);
    try {
      const normalizedObjects = normalizeAndCenterObjects(objects);

      // Get the KiCad symbol file content
      const canvasData = {
        objects: normalizedObjects,
        symbol_name: currentSymbol.symbol_name,
        reference: currentSymbol.reference_prefix,
        value: currentSymbol.name
      };
      
      const result = await symbolApi.parseCanvasToKicad(canvasData);
      
      if (result.success && result.symbol_content) {
        // Save symbol to S3 and update component
        await symbolApi.saveToS3({
          component_id: currentSymbol.id,
          project_id: project.id,
          symbol_content: result.symbol_content,
          symbol_name: currentSymbol.symbol_name
        });
        
        console.log('Symbol saved successfully to S3');
        
        // Refresh the current symbol to get updated data
        const updatedSymbol = await componentApi.getById(currentSymbol.id);
        setCurrentSymbol(updatedSymbol);
        
        // Refresh the project navigation to show the updated symbol
        setRefreshProjectNav(prev => prev + 1);
      } else {
        console.error('Failed to generate KiCad symbol');
        alert('Failed to generate KiCad symbol');
      }
    } catch (error: any) {
      console.error('Failed to save symbol:', error);
      alert('Failed to save symbol: ' + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownload = async () => {
    if (!currentSymbol) return;
    
    try {
      const normalizedObjects = normalizeAndCenterObjects(objects);
      // Get canvas objects and prepare data
      const canvasData = {
        objects: normalizedObjects,
        symbol_name: currentSymbol.symbol_name,
        reference: currentSymbol.reference_prefix,
        value: currentSymbol.name
      };
      
      // Use backend API to generate KiCad symbol
      const result = await symbolApi.parseCanvasToKicad(canvasData);
      
      if (result.success && result.symbol_content) {
        // Download the generated symbol file
        const blob = new Blob([result.symbol_content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${currentSymbol.symbol_name}.kicad_sym`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        console.error('Failed to generate symbol');
      }
    } catch (error: any) {
      console.error('Error generating KiCad symbol:', error);
    }
  };

  useEffect(() => {
    const updateDimensions = () => {
      const container = document.getElementById('canvas-container');
      if (container) {
        setDimensions({
          width: container.clientWidth,
          height: container.clientHeight,
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  // Reset drawing mode when no symbol is active
  useEffect(() => {
    const drawingModes = [CanvasMode.WIRE, CanvasMode.COMPONENT, CanvasMode.TEXT, CanvasMode.MEASURE, CanvasMode.NET_LABEL];
    if (!currentSymbol && drawingModes.includes(mode)) {
      setMode(CanvasMode.SELECT);
    }
  }, [currentSymbol, mode, setMode]);

  const handlePropertyChange = (property: string, value: any) => {
    console.log('Property change:', property, value);
    // TODO: Implement property updates
  };

  const handleCreateNewSymbol = () => {
    if (project) {
      setShowCreateSymbol(true);
    } else {
      console.log('No project available for symbol creation');
    }
  };

  const handleOpenSymbol = async (component: ComponentResponse) => {
    console.log('Opening symbol:', component.name, 'with data:', component.symbol_data?.substring(0, 100));
    // Clear any existing objects before loading symbol
    useCanvasStore.getState().clearObjects();
    setCurrentSymbol(component);
    
    // Only load if there's actual symbol data
    if (component.symbol_data && component.symbol_data !== '{}') {
      // Check if it's KiCad format
      if (typeof component.symbol_data === 'string' && component.symbol_data.trim().startsWith('(')) {
        console.log('Symbol has KiCad format data, parsing...');
        try {
          const result = await symbolApi.parseKicadToCanvas(component.symbol_data);
          if (result.success && result.kicad_format) {
            loadKicadSymbolToCanvas(result.kicad_format);
          } else {
            console.error('Failed to parse KiCad symbol');
            alert('Failed to parse KiCad symbol');
          }
        } catch (error: any) {
          console.error('Error parsing KiCad symbol:', error);
          alert('Error loading symbol: ' + error.message);
        }
      } else {
        // Try loading as JSON
        if (typeof component.symbol_data === 'string') {
          loadSymbolToCanvas(component.symbol_data);
        }
      }
    }
  };

  const handleSymbolCreated = (symbol: ComponentResponse) => {
    console.log('Symbol created:', symbol);
    setCurrentSymbol(symbol);
    setRefreshProjectNav(prev => prev + 1); // Trigger refresh
    // Initialize with empty canvas
    useCanvasStore.getState().clearObjects();
  };

  // Convert canvas objects to KiCad symbol format
  const convertCanvasToKicadSymbol = (canvasObjects: CanvasObject[]): any => {
    // Properly structured KiCad symbol data that matches backend expectations
    const units = [
      {
        name: `${currentSymbol?.symbol_name || 'Symbol'}_0_1`,
        pins: [],
        shapes: [
          ...canvasObjects.filter(obj => obj.type === 'rectangle').map(rect => ({
            type: 'rectangle',
            start: [rect.x, rect.y],
            end: [(rect.x + (rect.width || 0)), (rect.y + (rect.height || 0))],
            stroke: { width: 0.254, type: 'default', color: [0, 0, 0, 0] },
            fill: { type: 'none' }
          })),
          ...canvasObjects.filter(obj => obj.type === 'circle').map(circle => ({
            type: 'circle',
            center: [circle.x, circle.y],
            radius: circle.properties?.radius || 5,
            stroke: { width: 0.254, type: 'default', color: [0, 0, 0, 0] },
            fill: { type: 'none' }
          })),
          ...canvasObjects.filter(obj => obj.type === 'polyline' || obj.type === 'wire').map(poly => ({
            type: 'polyline',
            points: poly.points || [],
            stroke: { width: 0.254, type: 'default', color: [0, 0, 0, 0] },
            fill: { type: 'none' }
          }))
        ]
      },
      {
        name: `${currentSymbol?.symbol_name || 'Symbol'}_1_1`,
        pins: canvasObjects.filter(obj => obj.type === 'pin').map((pin, index) => ({
          number: pin.properties?.pinNumber || String(index + 1),
          name: pin.properties?.pinName || '~',
          electrical_type: pin.properties?.electricalType || 'passive',
          graphic_style: pin.properties?.graphicStyle || 'line',
          position: [pin.x, pin.y],
          angle: pin.rotation || 0,
          length: pin.properties?.length || 2.54,
          hide_name: false,
          hide_number: false
        })),
        shapes: []
      }
    ];

    return {
      symbol_name: currentSymbol?.symbol_name || 'Symbol',
      reference: currentSymbol?.reference_prefix || 'U',
      value: currentSymbol?.name || 'Value',
      units: units
    };
  };



  // Load KiCad parsed symbol to canvas
  const loadKicadSymbolToCanvas = (kicadFormat: any) => {
    if (!kicadFormat) {
      console.log('No KiCad format data to load');
      return;
    }

    console.log('Loading KiCad symbol to canvas:', kicadFormat);
    
    const { clearObjects, addObject, gridConfig } = useCanvasStore.getState();
    clearObjects();
    
    // KiCad to Canvas scale conversion
    // Backend uses: 1 pixel = 0.254mm
    // KiCad: 100 mil = 2.54mm
    // Therefore: 100 mil = 2.54mm = 10 pixels
    const SCALE = 10.0;
    
    // Center offset for canvas
    const centerX = 400;
    const centerY = 300;
    
    // Load shapes and pins from all units
    if (kicadFormat.units) {
      kicadFormat.units.forEach((unit: any) => {
        // Load shapes
        if (unit.shapes) {
          unit.shapes.forEach((shape: any) => {
            if (shape.type === 'rectangle' && shape.start && shape.end) {
              // Convert from KiCad coords to canvas
              const x1 = shape.start[0] * SCALE + centerX;
              const y1 = -shape.start[1] * SCALE + centerY; // Invert Y
              const x2 = shape.end[0] * SCALE + centerX;
              const y2 = -shape.end[1] * SCALE + centerY;
              
              addObject({
                id: `rect_${Date.now()}_${Math.random()}`,
                type: 'rectangle',
                x: Math.min(x1, x2),
                y: Math.min(y1, y2),
                width: Math.abs(x2 - x1),
                height: Math.abs(y2 - y1),
                rotation: 0,
                selected: false,
                locked: false,
                visible: true,
                layerId: 'default',
                properties: {}
              });
            } else if (shape.type === 'circle' && shape.center) {
              addObject({
                id: `circle_${Date.now()}_${Math.random()}`,
                type: 'circle',
                x: shape.center[0] * SCALE + centerX,
                y: -shape.center[1] * SCALE + centerY,
                rotation: 0,
                selected: false,
                locked: false,
                visible: true,
                layerId: 'default',
                properties: {
                  radius: shape.radius * SCALE || 50
                }
              });
            } else if (shape.type === 'polyline' && shape.points) {
              const points = shape.points.map((pt: number[]) => ({
                x: pt[0] * SCALE + centerX,
                y: -pt[1] * SCALE + centerY
              }));
              
              addObject({
                id: `poly_${Date.now()}_${Math.random()}`,
                type: 'polyline',
                x: 0,
                y: 0,
                points: points,
                rotation: 0,
                selected: false,
                locked: false,
                visible: true,
                layerId: 'default',
                properties: {}
              });
            } else if (shape.type === 'arc') {
              // Convert arc to polyline approximation
              const startX = shape.start[0] * SCALE + centerX;
              const startY = -shape.start[1] * SCALE + centerY;
              const midX = shape.mid[0] * SCALE + centerX;
              const midY = -shape.mid[1] * SCALE + centerY;
              const endX = shape.end[0] * SCALE + centerX;
              const endY = -shape.end[1] * SCALE + centerY;
              
              // Simple 3-point arc representation
              addObject({
                id: `arc_${Date.now()}_${Math.random()}`,
                type: 'polyline',
                x: 0,
                y: 0,
                points: [
                  { x: startX, y: startY },
                  { x: midX, y: midY },
                  { x: endX, y: endY }
                ],
                rotation: 0,
                selected: false,
                locked: false,
                visible: true,
                layerId: 'default',
                properties: { isArc: true }
              });
            }
          });
        }
        
        // Load pins
        if (unit.pins) {
          unit.pins.forEach((pin: any) => {
            // Convert pin position from KiCad to canvas
            let px = pin.position[0] * SCALE + centerX;
            let py = -pin.position[1] * SCALE + centerY;
            const length = (pin.length || 2.54) * SCALE;
            
            // Ensure pin positions are grid-aligned
            // Snap to KiCad's 25 mil (2.5 pixel) grid for precise alignment
            const snapPos = snapToGrid({ x: px, y: py }, 2.5);
            px = snapPos.x;
            py = snapPos.y;
            
            // Convert KiCad angle to canvas angle
            const kicadAngle = pin.angle || 0;
            let canvasAngle = kicadAngle;
            
            // KiCad angles represent where the pin extends FROM the symbol
            // Canvas angles represent the direction the pin points TO
            if (kicadAngle === 0) canvasAngle = 180;      // Extends right -> points left
            else if (kicadAngle === 90) canvasAngle = 90;  // Extends up -> points down  
            else if (kicadAngle === 180) canvasAngle = 0;  // Extends left -> points right
            else if (kicadAngle === 270) canvasAngle = 270; // Extends down -> points up
            
            addObject({
              id: `pin_${Date.now()}_${Math.random()}`,
              type: 'pin',
              x: px,
              y: py,
              rotation: canvasAngle,
              selected: false,
              locked: false,
              visible: true,
              layerId: 'default',
              properties: {
                pinNumber: pin.number || '1',
                pinName: pin.name || '~',
                pinType: pin.electrical_type || 'passive',
                length: length,
                nameVisible: !pin.hide_name,
                numberVisible: !pin.hide_number
              }
            });
          });
        }
      });
    }
  };

  // Load symbol data to canvas
  const loadSymbolToCanvas = (symbolDataStr: string | null) => {
    if (!symbolDataStr) {
      console.log('No symbol data to load');
      return;
    }

    try {
      const symbolData = JSON.parse(symbolDataStr);
      console.log('Loading symbol to canvas:', symbolData);
      
      const { clearObjects, addObject } = useCanvasStore.getState();
      clearObjects();
      
      // KiCad to Canvas scale conversion (inverse of export)
      const SCALE = 10.0; // Same scale as export
      
      // Load shapes from all units
      if (symbolData.units) {
        symbolData.units.forEach((unit: any) => {
          // Load shapes
          if (unit.shapes) {
            unit.shapes.forEach((shape: any) => {
              if (shape.type === 'rectangle' && shape.start && shape.end) {
                // Convert from KiCad coords back to canvas
                const x1 = shape.start[0] * SCALE + 400; // Center at canvas middle
                const y1 = -shape.start[1] * SCALE + 300;
                const x2 = shape.end[0] * SCALE + 400;
                const y2 = -shape.end[1] * SCALE + 300;
                
                addObject({
                  id: `rect_${Date.now()}_${Math.random()}`,
                  type: 'rectangle',
                  x: Math.min(x1, x2),
                  y: Math.min(y1, y2),
                  width: Math.abs(x2 - x1),
                  height: Math.abs(y2 - y1),
                  rotation: 0,
                  selected: false,
                  locked: false,
                  visible: true,
                  layerId: 'default',
                  properties: {}
                });
              } else if (shape.type === 'circle' && shape.center) {
                addObject({
                  id: `circle_${Date.now()}_${Math.random()}`,
                  type: 'circle',
                  x: shape.center[0] * SCALE + 400,
                  y: -shape.center[1] * SCALE + 300,
                  rotation: 0,
                  selected: false,
                  locked: false,
                  visible: true,
                  layerId: 'default',
                  properties: {
                    radius: shape.radius * SCALE || 50
                  }
                });
              } else if (shape.type === 'polyline' && shape.points) {
                const points = shape.points.map((pt: number[]) => ({
                  x: pt[0] * SCALE + 400,
                  y: -pt[1] * SCALE + 300
                }));
                
                addObject({
                  id: `poly_${Date.now()}_${Math.random()}`,
                  type: 'polyline',
                  x: 0,
                  y: 0,
                  points: points,
                  rotation: 0,
                  selected: false,
                  locked: false,
                  visible: true,
                  layerId: 'default',
                  properties: {}
                });
              }
            });
          }
          
          // Load pins
          if (unit.pins) {
            unit.pins.forEach((pin: any) => {
              // Convert pin position from KiCad to canvas
              const px = pin.position[0] * SCALE + 400;
              const py = -pin.position[1] * SCALE + 300;
              const length = (pin.length || 2.54) * SCALE;
              
              // Convert KiCad angle back to canvas angle
              // KiCad angle is where pin extends FROM, canvas angle is where it points TO
              const kicadAngle = pin.angle || 0;
              let canvasAngle = kicadAngle;
              if (kicadAngle === 0) canvasAngle = 180;      // Extends right -> points left
              else if (kicadAngle === 90) canvasAngle = 90;  // Extends up -> points down
              else if (kicadAngle === 180) canvasAngle = 0;  // Extends left -> points right
              else if (kicadAngle === 270) canvasAngle = 270; // Extends down -> points up
              else canvasAngle = (kicadAngle + 180) % 360;
              
              addObject({
                id: `pin_${Date.now()}_${Math.random()}`,
                type: 'pin',
                x: px,
                y: py,
                rotation: canvasAngle,
                selected: false,
                locked: false,
                visible: true,
                layerId: 'default',
                properties: {
                  pinNumber: pin.number,
                  pinName: pin.name,
                  pinType: pin.electrical_type || 'passive',
                  length: length,
                  nameVisible: !pin.hide_name,
                  numberVisible: !pin.hide_number
                }
              });
            });
          }
        });
      }
    } catch (error: any) {
      console.error('Failed to load symbol data:', error);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Header with symbol info and back button */}
      {(project || currentSymbol) && onBackToDashboard && (
        <div className="bg-white border-b border-gray-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={onBackToDashboard}
                className="flex items-center px-3 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Projects
              </button>
              <div className="h-6 border-l border-gray-300"></div>
              <div>
                <h1 className="text-lg font-semibold text-gray-900">
                  Symbol Editor {currentSymbol && `- ${currentSymbol.name}`}
                </h1>
                {currentSymbol?.description && (
                  <p className="text-sm text-gray-600">{currentSymbol.description}</p>
                )}
              </div>
            </div>
            <div className="flex items-center space-x-4 text-sm text-gray-500">
              {onSwitchToSchematicEditor && (
                <button
                  onClick={onSwitchToSchematicEditor}
                  className="flex items-center px-3 py-1 text-sm bg-blue-100 text-blue-700 hover:bg-blue-200 rounded transition-colors"
                  title="Open Schematic Editor"
                >
                  <FileText className="w-3 h-3 mr-1" />
                  Schematic Editor
                </button>
              )}
              {currentSymbol && (
                <>
                  <button
                    onClick={handleSave}
                    disabled={isSaving}
                    className="flex items-center px-3 py-1 text-sm bg-blue-100 text-blue-700 hover:bg-blue-200 rounded transition-colors disabled:opacity-50"
                    title="Save symbol"
                  >
                    <Save className="w-3 h-3 mr-1" />
                    {isSaving ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    onClick={handleDownload}
                    className="flex items-center px-3 py-1 text-sm bg-green-100 text-green-700 hover:bg-green-200 rounded transition-colors"
                    title="Download KiCad symbol file"
                  >
                    <Download className="w-3 h-3 mr-1" />
                    Export .kicad_sym
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toolbar - simplified for symbol editing */}
      <Toolbar 
        isSymbolEditor={true}
        hasActiveSymbol={currentSymbol !== null}
      />
      
      {/* Main editor area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left sidebar - Symbol library or project navigation */}
        <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
          {project ? (
            <ProjectNavigationPanel 
              project={project}
              onCreateNewSymbol={handleCreateNewSymbol}
              onOpenSymbol={handleOpenSymbol}
              isSymbolMode={true}
              activeFile={currentSymbol ? { type: 'symbol', id: currentSymbol.id } : undefined}
              refreshTrigger={refreshProjectNav}
            />
          ) : (
            <div className="p-4">
              <h3 className="text-lg font-semibold mb-4">Symbol Library</h3>
              {/* TODO: Add symbol library browser */}
              <p className="text-gray-500">Symbol library browser coming soon...</p>
            </div>
          )}
        </div>

        {/* Canvas area */}
        <div 
          id="canvas-container" 
          className="flex-1 relative focus:outline-none" 
          tabIndex={0}
          style={{ outline: 'none' }}
        >
          <Canvas 
            width={dimensions.width} 
            height={dimensions.height}
            isSymbolEditor={true}
            hasActiveSymbol={currentSymbol !== null}
            currentSymbol={currentSymbol}
            project={project}
          />
        </div>

        {/* Right sidebar - Properties */}
        <div className="w-80 bg-white border-l border-gray-200 flex flex-col">
          <PropertiesPanel 
            selectedObject={selectedObject}
            isSymbolEditor={true}
            onPropertyChange={handlePropertyChange}
          />
        </div>
      </div>

      {/* Status bar */}
      <div className="h-8 bg-gray-100 border-t border-gray-200 px-4 flex items-center text-sm text-gray-600">
        <span>{currentSymbol ? `Editing Symbol: ${currentSymbol.name}` : 'No symbol active - Create or open a symbol to start drawing'}</span>
        <div className="ml-auto flex items-center space-x-4">
          {currentSymbol && (
            <>
              <span>Grid: {useCanvasStore.getState().gridConfig.size}px</span>
              <span>Selected: {selectedObjects.length} object{selectedObjects.length !== 1 ? 's' : ''}</span>
            </>
          )}
        </div>
      </div>

      {/* Create Symbol Modal */}
      {project && (
        <CreateSymbolModal
          isOpen={showCreateSymbol}
          onClose={() => setShowCreateSymbol(false)}
          project={project}
          onSymbolCreated={handleSymbolCreated}
        />
      )}
    </div>
  );
};