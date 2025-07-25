import React from 'react';
import { Bell, User, Search } from 'lucide-react';

const Header: React.FC = () => {
  return (
    <header className="flex items-center justify-between p-4 bg-panel border-b border-border-primary">
      {/* Logo */}
      <div className="text-xl font-bold">
        CognizEDA
      </div>

      {/* User Actions */}
      <div className="flex items-center gap-4">
        <button className="p-2 rounded-full hover:bg-border-primary">
          <Bell className="w-5 h-5 text-text-secondary" />
        </button>
        <button className="flex items-center gap-2 p-2 rounded-lg hover:bg-border-primary">
          <User className="w-5 h-5 text-text-secondary" />
          <span className="text-sm font-medium text-text-primary">Workspace</span>
        </button>
      </div>
    </header>
  );
};

export default Header; 