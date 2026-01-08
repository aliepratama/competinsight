import React from 'react';
import { Minus, Square, X } from '@phosphor-icons/react';

const WindowControls = () => {
  const handleMinimize = () => {
    window.electronAPI.minimize();
  };

  const handleMaximize = () => {
    window.electronAPI.maximize();
  };

  const handleClose = () => {
    window.electronAPI.close();
  };

  return (
    <div className="flex items-center h-full no-drag-region">
      <button 
        onClick={handleMinimize}
        className="h-full px-4 hover:bg-accent text-muted-foreground hover:text-foreground transition-colors focus:outline-none"
        title="Minimize"
      >
        <Minus className="w-4 h-4" />
      </button>
      <button 
        onClick={handleMaximize}
        className="h-full px-4 hover:bg-accent text-muted-foreground hover:text-foreground transition-colors focus:outline-none"
        title="Maximize"
      >
        <Square className="w-4 h-4" />
      </button>
      <button 
        onClick={handleClose}
        className="h-full px-4 hover:bg-red-600 hover:text-white text-muted-foreground transition-colors focus:outline-none"
        title="Close"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export default WindowControls;
