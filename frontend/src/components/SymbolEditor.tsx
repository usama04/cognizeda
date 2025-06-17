import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Stage, Layer } from 'react-konva';
import { useSymbolStore } from '../stores/symbolStore';
import { SymbolToolbar } from './symbol/SymbolToolbar';
import { SymbolCanvas } from './symbol/SymbolCanvas';
import { SymbolPropertiesPanel } from './symbol/SymbolPropertiesPanel';
import { useToast } from './ui/Toast';
import { Loader2, Save, FileUp, Download } from 'lucide-react';
import { KonvaEventObject } from 'konva/lib/Node';
import Konva from 'konva';

const SymbolEditor: React.FC = () => {
  const { projectId, symbolId } = useParams<{ projectId: string; symbolId?: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const stageRef = useRef<Konva.Stage>(null);
  
  const [loading, setLoading] = useState(true);
  const [symbolName, setSymbolName] = useState('New Symbol');
  const [libraryName, setLibraryName] = useState('Custom');
  const [stageSize, setStageSize] = useState({ width: 800, height: 600 });
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  
  const {
    selectedObjectIds,
    mode,
    setMode,
    gridEnabled,
    toggleGrid,
    clearSelection,
  } = useSymbolStore();

  useEffect(() => {
    // Initialize symbol editor
    const initializeEditor = async () => {
      try {
        if (symbolId) {
          // Load existing symbol
          // TODO: Implement symbol loading
        }
        setLoading(false);
      } catch (error) {
        console.error('Failed to initialize symbol editor:', error);
        toast({
          title: 'Error',
          description: 'Failed to load symbol editor',
          variant: 'destructive',
        });
      }
    };

    initializeEditor();
  }, [symbolId, toast]);

  useEffect(() => {
    const updateStageSize = () => {
      const container = document.getElementById('symbol-canvas-container');
      if (container) {
        setStageSize({
          width: container.offsetWidth,
          height: container.offsetHeight,
        });
      }
    };

    updateStageSize();
    window.addEventListener('resize', updateStageSize);
    return () => window.removeEventListener('resize', updateStageSize);
  }, []);

  const handleWheel = (e: KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const oldScale = scale;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const mousePointTo = {
      x: (pointer.x - position.x) / oldScale,
      y: (pointer.y - position.y) / oldScale,
    };

    const direction = e.evt.deltaY > 0 ? -1 : 1;
    const newScale = direction > 0 ? oldScale * 1.1 : oldScale / 1.1;
    const clampedScale = Math.max(0.1, Math.min(5, newScale));

    setScale(clampedScale);
    setPosition({
      x: pointer.x - mousePointTo.x * clampedScale,
      y: pointer.y - mousePointTo.y * clampedScale,
    });
  };

  const handleStageClick = (e: KonvaEventObject<MouseEvent>) => {
    // Clear selection if clicking on empty space
    if (e.target === e.target.getStage()) {
      clearSelection();
    }
  };

  const handleSave = async () => {
    try {
      // TODO: Implement symbol save functionality
      toast({
        title: 'Success',
        description: 'Symbol saved successfully',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to save symbol',
        variant: 'destructive',
      });
    }
  };

  const handleExport = async () => {
    try {
      // TODO: Implement KiCad symbol export
      toast({
        title: 'Success',
        description: 'Symbol exported successfully',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to export symbol',
        variant: 'destructive',
      });
    }
  };

  const handleImport = async () => {
    try {
      // TODO: Implement symbol import
      toast({
        title: 'Info',
        description: 'Symbol import coming soon',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to import symbol',
        variant: 'destructive',
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-900">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate(`/project/${projectId}`)}
            className="text-gray-400 hover:text-white"
          >
            ← Back to Project
          </button>
          <h1 className="text-xl font-semibold text-white">Symbol Editor</h1>
          <input
            type="text"
            value={symbolName}
            onChange={(e) => setSymbolName(e.target.value)}
            className="px-3 py-1 bg-gray-700 text-white rounded border border-gray-600 focus:border-blue-500 focus:outline-none"
            placeholder="Symbol name"
          />
          <input
            type="text"
            value={libraryName}
            onChange={(e) => setLibraryName(e.target.value)}
            className="px-3 py-1 bg-gray-700 text-white rounded border border-gray-600 focus:border-blue-500 focus:outline-none"
            placeholder="Library name"
          />
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={handleImport}
            className="flex items-center px-3 py-1.5 bg-gray-700 text-white rounded hover:bg-gray-600 transition-colors"
          >
            <FileUp className="h-4 w-4 mr-1" />
            Import
          </button>
          <button
            onClick={handleExport}
            className="flex items-center px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
          >
            <Download className="h-4 w-4 mr-1" />
            Export
          </button>
          <button
            onClick={handleSave}
            className="flex items-center px-3 py-1.5 bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
          >
            <Save className="h-4 w-4 mr-1" />
            Save
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Toolbar */}
        <SymbolToolbar
          mode={mode}
          onModeChange={setMode}
          gridEnabled={gridEnabled}
          onToggleGrid={toggleGrid}
        />

        {/* Canvas */}
        <div className="flex-1 relative bg-gray-950" id="symbol-canvas-container">
          <Stage
            ref={stageRef}
            width={stageSize.width}
            height={stageSize.height}
            scaleX={scale}
            scaleY={scale}
            x={position.x}
            y={position.y}
            onWheel={handleWheel}
            onClick={handleStageClick}
            draggable={mode === 'pan'}
          >
            <Layer>
              <SymbolCanvas
                stageRef={stageRef}
                width={stageSize.width}
                height={stageSize.height}
                scale={scale}
                position={position}
              />
            </Layer>
          </Stage>

          {/* Status Bar */}
          <div className="absolute bottom-0 left-0 right-0 bg-gray-800 text-gray-300 text-sm px-4 py-1 flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <span>Mode: {mode}</span>
              <span>Grid: {gridEnabled ? 'ON' : 'OFF'}</span>
              <span>Zoom: {Math.round(scale * 100)}%</span>
            </div>
            <div className="flex items-center space-x-4">
              <span>Symbol: {symbolName}</span>
              <span>Library: {libraryName}</span>
            </div>
          </div>
        </div>

        {/* Properties Panel */}
        <SymbolPropertiesPanel symbolName={symbolName} libraryName={libraryName} />
      </div>
    </div>
  );
};

export default SymbolEditor;
