import { draggable } from '@atlaskit/pragmatic-drag-and-drop/element/adapter';
import { cn } from '@workspace/ui/lib/utils';
import { type ComponentPropsWithoutRef, useEffect, useRef, useState } from 'react';

type BoxProps = ComponentPropsWithoutRef<'div'> & {
  data: any;
};

const Draggable = ({ data, children }: BoxProps) => {
  const ref = useRef(null);
  const [dragging, setDragging] = useState(false);

  const rootClass = cn({
    'row bg-pink-50 block-el': true,
    [`c-start-${data?.start ?? 0}`]: !dragging,
    [`c-end-${data?.end ?? 0}`]: !dragging,
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return draggable({
      element: el,
      getInitialData: () => ({ id: data?.id }),
      onDragStart: () => setDragging(true),
      onDrop: () => setDragging(false),
    });
  }, [data?.id]);

  return (
    <div
      ref={ref}
      style={{
        opacity: dragging ? 0.3 : 1,
        cursor: 'grab',
        userSelect: 'none',
      }}
      tabIndex={0}
      className={rootClass}
    >
      {children}
    </div>
  );
};

export default Draggable;
