import React, { useCallback, ReactNode } from 'react';

interface ResizableBoxProps {
  children: ReactNode;
  height: number;
  onHeightChange: (newHeight: number) => void;
  minHeight?: number;
  maxHeight?: number;
}

export const ResizableBox: React.FC<ResizableBoxProps> = ({ children, height, onHeightChange, minHeight = 50, maxHeight = 500 }) => {

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = height;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaY = moveEvent.clientY - startY;
      const newHeight = startHeight + deltaY;
      onHeightChange(Math.max(minHeight, Math.min(newHeight, maxHeight)));
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  }, [height, minHeight, maxHeight, onHeightChange]);

  return (
    <div className="relative" style={{ height: `${height}px` }}>
      {children}
      <div
        onMouseDown={handleMouseDown}
        className="absolute bottom-0 left-0 w-full h-2 cursor-ns-resize flex items-center justify-center group"
      >
        <div className="w-8 h-1 bg-gray-500 rounded-full group-hover:bg-cyan-400 transition-colors"></div>
      </div>
    </div>
  );
};