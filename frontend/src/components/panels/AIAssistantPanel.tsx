import React, { useState } from 'react';
import { Bot, Send, Paperclip, ChevronDown } from 'lucide-react';

interface AIAssistantPanelProps {
  // Props will be added here in the future
}

export const AIAssistantPanel: React.FC<AIAssistantPanelProps> = () => {
  const [mode, setMode] = useState<'ask' | 'agent'>('ask');
  const [selectedModel, setSelectedModel] = useState('claude-3.5-sonnet');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  return (
    <div className="flex flex-col h-full bg-panel text-text-primary w-80 border-l border-border-primary">
      {/* Panel Header */}
      <div className="p-4 border-b border-border-primary">
        <div className="flex items-center gap-3 mb-4">
          <Bot className="w-6 h-6 text-primary" />
          <h3 className="font-semibold">AI Assistant</h3>
        </div>
        
        {/* Mode and Model Selection */}
        <div className="space-y-3">
          {/* Mode Dropdown */}
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Mode</label>
            <div className="relative">
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'ask' | 'agent')}
                className="w-full bg-gradient-to-r from-purple-900/30 to-blue-900/30 border border-purple-500/30 text-text-primary rounded-md px-3 py-2 text-sm appearance-none cursor-pointer focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                <option value="ask">💬 Ask Mode</option>
                <option value="agent">🤖 Agent Mode</option>
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary pointer-events-none" />
            </div>
          </div>

          {/* Model Selection */}
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Model</label>
            <div className="relative">
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="w-full bg-background border border-border-primary text-text-primary rounded-md px-3 py-2 text-sm appearance-none cursor-pointer focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                <option value="claude-3.5-sonnet">Claude 3.5 Sonnet</option>
                <option value="claude-3-haiku">Claude 3 Haiku</option>
                <option value="gpt-4">GPT-4</option>
                <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 p-4 overflow-y-auto space-y-4">
        {/* Welcome Message */}
        <div className="flex items-start gap-3">
          <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${
            mode === 'agent' ? 'bg-gradient-to-r from-purple-600 to-blue-600' : 'bg-primary'
          }`}>
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div className="bg-background p-3 rounded-lg max-w-xs">
            <p className="text-sm">
              {mode === 'ask' 
                ? "Hello! I'm in Ask mode. I can answer questions and provide suggestions about your circuit design." 
                : "Hello! I'm in Agent mode. I can autonomously analyze your design and make direct changes to improve it."
              }
            </p>
          </div>
        </div>
        
        {/* Example conversation based on mode */}
        <div className="flex items-start gap-3 justify-end">
          <div className="bg-blue-800/50 p-3 rounded-lg max-w-xs">
            <p className="text-sm">
              {mode === 'ask' 
                ? "What's the best way to create a 5V power supply?"
                : "Optimize my power supply circuit for better efficiency"
              }
            </p>
          </div>
        </div>

        {mode === 'agent' && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-600 to-blue-600 flex-shrink-0 flex items-center justify-center">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div className="bg-background p-3 rounded-lg max-w-xs">
              <p className="text-sm">I've analyzed your circuit and made the following improvements:</p>
              <ul className="text-xs mt-2 space-y-1 text-text-secondary">
                <li>• Added input filtering capacitors</li>
                <li>• Optimized component placement</li>
                <li>• Updated trace routing</li>
              </ul>
            </div>
          </div>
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
        <p className="text-xs text-text-tertiary mt-2 text-center">
          {mode === 'ask' ? 'Ask mode: Get quick answers and suggestions' : 'Agent mode: AI will autonomously analyze and make changes'}
        </p>
      </div>
    </div>
  );
}; 