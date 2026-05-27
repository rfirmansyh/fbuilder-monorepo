import { autoScrollWindowForElements } from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element';
import { forwardRef, type ReactNode, useEffect } from 'react';
import { useBoardContext } from './BoardContext';

type BoardProps = {
  children: ReactNode;
};

const Board = forwardRef<HTMLDivElement, BoardProps>(({ children }, ref) => {
  const { instanceId } = useBoardContext();

  useEffect(() => {
    return autoScrollWindowForElements({
      canScroll: ({ source }) => source.data.instanceId === instanceId,
    });
  }, [instanceId]);

  return (
    <div ref={ref} className="flex justify-center h-[400px]">
      {children}
    </div>
  );
});

export default Board;
