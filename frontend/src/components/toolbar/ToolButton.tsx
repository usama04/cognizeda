import React from 'react';
import { cn } from '../../utils/cn';

interface ToolButtonProps {
  icon?: React.ReactNode;
  label: string;
  onClick: () => void;
  isActive?: boolean;
  disabled?: boolean;
  className?: string;
}

export const ToolButton: React.FC<ToolButtonProps> = ({
  icon,
  label,
  onClick,
  isActive = false,
  disabled = false,
  className,
}) => {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex items-center space-x-2 px-3 py-1.5 text-sm rounded-md transition-colors",
        "text-text-secondary hover:bg-panel hover:text-text-primary",
        isActive && "bg-primary text-white hover:bg-primary/90",
        disabled && "opacity-50 cursor-not-allowed",
        className
      )}
      title={label}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}; 