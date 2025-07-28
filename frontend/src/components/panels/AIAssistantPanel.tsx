import React, { useState, useRef, useCallback } from 'react';
import { Bot, Send, Paperclip, ChevronDown } from 'lucide-react';

interface AIAssistantPanelProps {
  width?: number;
  onWidthChange?: (width: number) => void;
}

export const AIAssistantPanel: React.FC<AIAssistantPanelProps> = ({ 
  width: externalWidth, 
  onWidthChange 
}) => {
  const [mode, setMode] = useState<'ask' | 'agent'>('ask');
  const [selectedModel, setSelectedModel] = useState('claude-3.5-sonnet');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [internalWidth, setInternalWidth] = useState(320);
  const [isResizing, setIsResizing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  
  const width = externalWidth ?? internalWidth;

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsResizing(true);
    e.preventDefault();
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isResizing) return;
    
    const newWidth = window.innerWidth - e.clientX;
    const minWidth = 280;
    const maxWidth = 600;
    
    const clampedWidth = Math.min(Math.max(newWidth, minWidth), maxWidth);
    
    if (onWidthChange) {
      onWidthChange(clampedWidth);
    } else {
      setInternalWidth(clampedWidth);
    }
  }, [isResizing, onWidthChange]);

  const handleMouseUp = useCallback(() => {
    setIsResizing(false);
  }, []);

  React.useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    } else {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, handleMouseMove, handleMouseUp]);

  return (
    <div 
      ref={panelRef}
      className="flex flex-col h-full bg-panel text-text-primary relative"
      style={{ width: `${width}px` }}
    >
      {/* Resize handle */}
      <div
        className="absolute left-0 top-0 w-1 h-full cursor-col-resize hover:bg-primary/30 transition-colors z-10"
        onMouseDown={handleMouseDown}
      />
      {/* Chat Area */}
      <div className="flex-1 p-4 overflow-y-auto space-y-4">
        {/* User Request */}
        <div className="flex justify-end">
          <div className="bg-blue-800/50 p-3 rounded-lg max-w-xs">
            <p className="text-sm">
              {mode === 'ask' 
                ? "What's the best way to create a 5V power supply?"
                : "Add decoupling capacitors to my microcontroller circuit"
              }
            </p>
          </div>
        </div>

        {/* AI Response with tool calls */}
        <div className="bg-background p-3 rounded-lg">
          {mode === 'ask' ? (
            <div>
              <p className="text-sm mb-2">For a 5V power supply, I recommend using a linear regulator like the LM7805 or a switching regulator for better efficiency. Here are the key components:</p>
              <ul className="text-xs space-y-1 text-text-secondary">
                <li>• Input capacitor (100µF electrolytic)</li>
                <li>• Output capacitor (10µF ceramic)</li>
                <li>• Protection diodes</li>
                <li>• Heat sink for linear regulators</li>
              </ul>
            </div>
          ) : (
            <div>
              <p className="text-sm mb-3">I'll add decoupling capacitors to your microcontroller circuit:</p>
              
              {/* Tool calls */}
              <div className="space-y-2 text-xs">
                <div className="bg-gray-800/50 p-2 rounded border-l-2 border-blue-500">
                  <div className="font-mono text-blue-300">🛠️ Read("circuit.kicad_sch")</div>
                  <div className="text-gray-300 mt-1">Loading schematic file to analyze components</div>
                </div>
                
                <div className="bg-gray-800/50 p-2 rounded border-l-2 border-green-500">
                  <div className="font-mono text-green-300">🛠️ Grep("microcontroller", type="component")</div>
                  <div className="text-gray-300 mt-1">Found U1: STM32F103C8T6 at (50.8, 76.2)</div>
                </div>
                
                <div className="bg-gray-800/50 p-2 rounded border-l-2 border-purple-500">
                  <div className="font-mono text-purple-300">🛠️ Edit("circuit.kicad_sch")</div>
                  <div className="text-gray-300 mt-1">Adding C1: 100nF ceramic capacitor at (45.72, 73.66)</div>
                </div>
                
                <div className="bg-gray-800/50 p-2 rounded border-l-2 border-orange-500">
                  <div className="font-mono text-orange-300">🛠️ Edit("circuit.kicad_sch")</div>
                  <div className="text-gray-300 mt-1">Adding wire from C1.1 to U1.VCC (pin 24)</div>
                </div>

                <div className="bg-gray-800/50 p-2 rounded border-l-2 border-cyan-500">
                  <div className="font-mono text-cyan-300">🛠️ Edit("circuit.kicad_sch")</div>
                  <div className="text-gray-300 mt-1">Adding wire from C1.2 to GND net</div>
                </div>
              </div>
              
              <p className="text-sm mt-3 text-green-400">✓ Added decoupling capacitor C1 with proper connections</p>
            </div>
          )}
        </div>

        {/* Another example for agent mode */}
        {mode === 'agent' && (
          <>
            <div className="flex justify-end">
              <div className="bg-blue-800/50 p-3 rounded-lg max-w-xs">
                <p className="text-sm">Optimize this symbol for better readability</p>
              </div>
            </div>
            
            <div className="bg-background p-3 rounded-lg">
              <p className="text-sm mb-3">I'll optimize your symbol file:</p>
              
              <div className="space-y-2 text-xs">
                <div className="bg-gray-800/50 p-2 rounded border-l-2 border-yellow-500">
                  <div className="font-mono text-yellow-300">🛠️ Read("STM32F103.kicad_sym")</div>
                  <div className="text-gray-300 mt-1">Loading symbol definition file</div>
                </div>
                
                <div className="bg-gray-800/50 p-2 rounded border-l-2 border-cyan-500">
                  <div className="font-mono text-cyan-300">🛠️ MultiEdit("STM32F103.kicad_sym")</div>
                  <div className="text-gray-300 mt-1">Adjusting pin lengths from 2.54mm to 5.08mm</div>
                </div>
                
                <div className="bg-gray-800/50 p-2 rounded border-l-2 border-pink-500">
                  <div className="font-mono text-pink-300">🛠️ MultiEdit("STM32F103.kicad_sym")</div>
                  <div className="text-gray-300 mt-1">Repositioning pin labels for better spacing</div>
                </div>

                <div className="bg-gray-800/50 p-2 rounded border-l-2 border-red-500">
                  <div className="font-mono text-red-300">🛠️ MultiEdit("STM32F103.kicad_sym")</div>
                  <div className="text-gray-300 mt-1">Enabling pin numbers visibility</div>
                </div>

                <div className="bg-gray-800/50 p-2 rounded border-l-2 border-indigo-500">
                  <div className="font-mono text-indigo-300">🛠️ Write("STM32F103.kicad_sym")</div>
                  <div className="text-gray-300 mt-1">Saving optimized symbol file</div>
                </div>
              </div>
              
              <p className="text-sm mt-3 text-green-400">✓ Symbol optimized: improved pin spacing and visibility</p>
            </div>
          </>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-border-primary">
        {/* File Attachments Display */}
        {attachedFiles.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {attachedFiles.map((file, index) => (
              <div key={index} className="flex items-center gap-2 bg-background border border-border-primary rounded-md px-2 py-1 text-xs">
                <span className="text-text-secondary">{file.name}</span>
                <button
                  onClick={() => setAttachedFiles(files => files.filter((_, i) => i !== index))}
                  className="text-text-tertiary hover:text-red-400"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="relative">
          <textarea
            rows={2}
            placeholder={mode === 'ask' ? "Ask the AI to make changes..." : "Describe what you want the agent to do..."}
            className="w-full bg-background border border-border-secondary rounded-lg p-2 pr-20 text-sm resize-none focus:ring-1 focus:ring-primary outline-none"
            disabled
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <input
              type="file"
              multiple
              accept="image/*,.pdf,.txt,.doc,.docx"
              onChange={(e) => {
                if (e.target.files) {
                  setAttachedFiles(prev => [...prev, ...Array.from(e.target.files!)]);
                }
              }}
              className="hidden"
              id="file-upload"
              disabled
            />
            <label htmlFor="file-upload">
              <button 
                type="button"
                className="p-2 text-text-tertiary hover:text-primary rounded-full disabled:text-text-tertiary/50 cursor-pointer" 
                disabled
                onClick={() => document.getElementById('file-upload')?.click()}
              >
                <Paperclip className="w-4 h-4" />
              </button>
            </label>
            <button className="p-2 bg-primary text-white rounded-md disabled:bg-primary/50" disabled>
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
        
        {/* Small dropdowns at bottom */}
        <div className="flex items-center gap-2 mt-2">
          {/* Mode Dropdown */}
          <div className="relative">
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as 'ask' | 'agent')}
              className="bg-gradient-to-r from-purple-900/20 to-blue-900/20 border border-purple-500/20 text-text-primary rounded px-2 py-0.5 text-xs appearance-none cursor-pointer focus:ring-1 focus:ring-purple-500 focus:border-transparent pr-6 [&>option]:bg-background [&>option]:text-text-primary"
            >
              <option value="ask">Ask</option>
              <option value="agent">Agent</option>
            </select>
            <ChevronDown className="absolute right-1 top-1/2 -translate-y-1/2 w-3 h-3 text-text-tertiary pointer-events-none" />
          </div>

          {/* Model Selection */}
          <div className="relative flex-1">
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full bg-background border border-border-primary text-text-primary rounded px-2 py-0.5 text-xs appearance-none cursor-pointer focus:ring-1 focus:ring-primary focus:border-transparent pr-6"
            >
              <option value="claude-3.5-sonnet">Claude 3.5 Sonnet</option>
              <option value="claude-3-haiku">Claude 3 Haiku</option>
              <option value="gpt-4">GPT-4</option>
              <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
            </select>
            <ChevronDown className="absolute right-1 top-1/2 -translate-y-1/2 w-3 h-3 text-text-tertiary pointer-events-none" />
          </div>
        </div>
      </div>
    </div>
  );
}; 