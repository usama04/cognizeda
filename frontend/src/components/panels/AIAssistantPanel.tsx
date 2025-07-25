import React from 'react';
import { Bot, Send, Mic } from 'lucide-react';

interface AIAssistantPanelProps {
  // Props will be added here in the future
}

export const AIAssistantPanel: React.FC<AIAssistantPanelProps> = () => {
  return (
    <div className="flex flex-col h-full bg-panel text-text-primary w-80 border-l border-border-primary">
      {/* Panel Header */}
      <div className="p-4 border-b border-border-primary flex items-center gap-3">
        <Bot className="w-6 h-6 text-primary" />
        <h3 className="font-semibold">AI Assistant</h3>
      </div>

      {/* Chat Area */}
      <div className="flex-1 p-4 overflow-y-auto space-y-4">
        {/* Welcome Message */}
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-primary flex-shrink-0 flex items-center justify-center">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div className="bg-background p-3 rounded-lg max-w-xs">
            <p className="text-sm">Hello! I'm your AI design assistant. How can I help you design your circuit today?</p>
          </div>
        </div>
        
        {/* Placeholder for user message */}
        <div className="flex items-start gap-3 justify-end">
           <div className="bg-blue-800/50 p-3 rounded-lg max-w-xs">
            <p className="text-sm">"Create a 5V power supply using an LM7805 regulator."</p>
          </div>
        </div>
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-border-primary">
        <div className="relative">
          <textarea
            rows={2}
            placeholder="Ask the AI to make changes..."
            className="w-full bg-background border border-border-secondary rounded-lg p-2 pr-20 text-sm resize-none focus:ring-1 focus:ring-primary outline-none"
            disabled
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <button className="p-2 text-text-tertiary hover:text-primary rounded-full disabled:text-text-tertiary/50" disabled>
                <Mic className="w-4 h-4" />
            </button>
            <button className="p-2 bg-primary text-white rounded-md disabled:bg-primary/50" disabled>
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
        <p className="text-xs text-text-tertiary mt-2 text-center">AI Assistant is currently in visual-only mode.</p>
      </div>
    </div>
  );
}; 