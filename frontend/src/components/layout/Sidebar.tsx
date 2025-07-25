import React from 'react';
import { LayoutDashboard, FileText, Shapes, CircuitBoard, PlusCircle } from 'lucide-react';
import { cn } from '../../utils/cn';

interface SidebarItemProps {
  icon: React.ReactNode;
  text: string;
  active?: boolean;
}

const SidebarItem: React.FC<SidebarItemProps> = ({ icon, text, active }) => {
  return (
    <li>
      <a
        href="#"
        className={cn(
          "flex items-center space-x-3 text-text-secondary hover:text-text-primary hover:bg-panel p-2 rounded-md transition-colors",
          active && "bg-primary text-white hover:bg-primary/90 hover:text-white"
        )}
      >
        {icon}
        <span className="font-medium">{text}</span>
      </a>
    </li>
  );
};


const Sidebar = () => {
  return (
    <aside className="w-64 bg-panel flex flex-col border-r border-border-primary">
      <div className="p-4 border-b border-border-primary">
        <h1 className="text-xl font-bold">CognizEDA</h1>
      </div>
      <nav className="flex-1 p-4 space-y-6">
        <div>
          <h2 className="text-xs font-semibold text-text-tertiary uppercase tracking-wider mb-2">Workspace</h2>
          <ul>
            <SidebarItem icon={<LayoutDashboard size={20} />} text="Dashboard" active />
          </ul>
        </div>
        <div>
          <h2 className="text-xs font-semibold text-text-tertiary uppercase tracking-wider mb-2">Tools</h2>
          <ul>
            <SidebarItem icon={<FileText size={20} />} text="Schematics" />
            <SidebarItem icon={<Shapes size={20} />} text="Symbols" />
            <SidebarItem icon={<CircuitBoard size={20} />} text="PCBs" />
          </ul>
        </div>
      </nav>
      <div className="p-4 border-t border-border-primary">
        <button className="w-full bg-primary text-white py-2 px-4 rounded-md flex items-center justify-center space-x-2 hover:bg-blue-500 transition-colors">
          <PlusCircle size={20} />
          <span>New Project</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar; 