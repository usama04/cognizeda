import React from 'react';
import Header from './Header';
import Sidebar from './Sidebar';

interface LayoutProps {
  children: React.ReactNode;
  leftSidebar?: React.ReactNode;
  rightSidebar?: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children, leftSidebar, rightSidebar }) => {
  return (
    <div className="flex flex-col h-screen bg-background text-text-primary">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        {leftSidebar ?? <Sidebar />}
        <main className="flex-1 p-4 overflow-y-auto">
          {children}
        </main>
        {rightSidebar && (
          <aside className="w-80 flex-shrink-0 border-l border-border-primary overflow-y-auto">
            {rightSidebar}
          </aside>
        )}
      </div>
    </div>
  );
};

export default Layout; 