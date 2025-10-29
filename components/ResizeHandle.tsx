import React from 'react';

interface ResizeHandleProps {
  direction: 'vertical' | 'horizontal';
  onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => void;
}

export const ResizeHandle: React.FC<ResizeHandleProps> = ({ direction, onMouseDown }) => {
  const baseClasses = "bg-gray-700 hover:bg-cyan-500 transition-colors flex items-center justify-center";
  const verticalClasses = "w-2 h-full cursor-col-resize";
  const horizontalClasses = "h-2 w-full cursor-row-resize";

  return (
    <div
      onMouseDown={onMouseDown}
      className={`${baseClasses} ${direction === 'vertical' ? verticalClasses : horizontalClasses}`}
    >
        <div className={direction === 'vertical' ? 'w-0.5 h-8 bg-gray-500' : 'h-0.5 w-8 bg-gray-500'}></div>
    </div>
  );
};