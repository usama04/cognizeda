import React from 'react';
import Header from './Header';
import Sidebar from './Sidebar';

interface LayoutProps {
  children: React.ReactNode;
  leftSidebar?: React.ReactNode;
  rightSidebar?: React.ReactNode;
  rightSidebarWidth?: number;
}

const Layout: React.FC<LayoutProps> = ({ children, leftSidebar, rightSidebar, rightSidebarWidth }) => {
  return (
    <div className="flex flex-col h-screen bg-background text-text-primary">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        {leftSidebar ?? <Sidebar />}
        <main 
          className="flex-1 p-4 overflow-y-auto transition-all duration-200"
          style={rightSidebarWidth ? { marginRight: `${rightSidebarWidth}px` } : {}}
        >
          {children}
        </main>
        {rightSidebar && (
          <aside 
            className="fixed right-0 top-12 bottom-0 flex-shrink-0 border-l border-border-primary overflow-y-auto transition-all duration-200"
            style={{ width: rightSidebarWidth ? `${rightSidebarWidth}px` : '320px' }}
          >
            {rightSidebar}
          </aside>
        )}
      </div>
    </div>
  );
};

export default Layout; 