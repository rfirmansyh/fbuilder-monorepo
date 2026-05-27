import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine';
import { draggable, dropTargetForElements } from '@atlaskit/pragmatic-drag-and-drop/element/adapter';
import { centerUnderPointer } from '@atlaskit/pragmatic-drag-and-drop/element/center-under-pointer';
import { setCustomNativeDragPreview } from '@atlaskit/pragmatic-drag-and-drop/element/set-custom-native-drag-preview';
import { autoScrollForElements } from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element';
import { attachClosestEdge, type Edge, extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge';
import { cn } from '@workspace/ui/lib/utils';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import invariant from 'tiny-invariant';
import { useBoardContext } from './BoardContext';
import { ColumnType } from './BoardExample';
import { ColumnContext, ColumnContextProps } from './ColumnContext';

/**
 * Note: not making `'is-dragging'` a `State` as it is
 * a _parallel_ state to `'is-column-over'`.
 *
 * Our board allows you to be over the column that is currently dragging
 */
type State = { type: 'idle' } | { type: 'is-card-over' } | { type: 'is-column-over'; closestEdge: Edge | null } | { type: 'generate-safari-column-preview'; container: HTMLElement } | { type: 'generate-column-preview' };

// preventing re-renders with stable state objects
const idle: State = { type: 'idle' };
const isCardOver: State = { type: 'is-card-over' };

const Column = ({ column }: { column: ColumnType }) => {
  const columnId = column.columnId;
  const columnRef = useRef<HTMLDivElement | null>(null);
  const columnInnerRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const scrollableRef = useRef<HTMLDivElement | null>(null);
  const stableItems = useRef(column.items);

  const { instanceId, registerColumn } = useBoardContext();

  // note: this state not used because i'm not applied the style
  const [state, setState] = useState<State>(idle);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const getCardIndex = useCallback((id: string) => {
    return stableItems.current.findIndex((item: any) => item.id === id);
  }, []);
  const getNumCards = useCallback(() => {
    return stableItems.current.length;
  }, []);

  const contextValue: ColumnContextProps = useMemo(() => {
    return { columnId, getCardIndex, getNumCards };
  }, [columnId, getCardIndex, getNumCards]);

  useEffect(() => {
    stableItems.current = column.items;
  }, [column.items]);
  useEffect(() => {
    invariant(columnRef.current);
    invariant(columnInnerRef.current);
    invariant(headerRef.current);
    invariant(scrollableRef.current);

    return combine(
      registerColumn({
        columnId,
        entry: {
          element: columnRef.current,
        },
      }),
      draggable({
        element: columnRef.current,
        dragHandle: headerRef.current,
        getInitialData: () => ({ columnId, type: 'column', instanceId }),
        onGenerateDragPreview: ({ nativeSetDragImage }) => {
          const isSafari: boolean = navigator.userAgent.includes('AppleWebKit') && !navigator.userAgent.includes('Chrome');

          if (!isSafari) {
            setState({ type: 'generate-column-preview' });
            return;
          }

          setCustomNativeDragPreview({
            getOffset: centerUnderPointer,
            render: ({ container }) => {
              setState({
                type: 'generate-safari-column-preview',
                container,
              });
              return () => setState(idle);
            },
            nativeSetDragImage,
          });
        },
        onDragStart: () => {
          setIsDragging(true);
        },
        onDrop() {
          setState(idle);
          setIsDragging(false);
        },
      }),
      dropTargetForElements({
        element: columnInnerRef.current,
        getData: () => ({ columnId }),
        canDrop: ({ source }) => {
          return source.data.instanceId === instanceId && source.data.type === 'card';
        },
        getIsSticky: () => true,
        onDragEnter: () => setState(isCardOver),
        onDragLeave: () => setState(idle),
        onDragStart: () => setState(isCardOver),
        onDrop: () => setState(idle),
      }),
      dropTargetForElements({
        element: columnRef.current,
        canDrop: ({ source }) => {
          return source.data.instanceId === instanceId && source.data.type === 'column';
        },
        getIsSticky: () => true,
        // todo: coba" ini
        getData: ({ input, element }) => {
          const data = {
            columnId,
          };
          return attachClosestEdge(data, {
            input,
            element,
            allowedEdges: ['left', 'right'],
          });
        },
        onDragEnter: (args) => {
          setState({
            type: 'is-column-over',
            closestEdge: extractClosestEdge(args.self.data),
          });
        },
        onDrag: (args) => {
          // skip react re-render if edge is not changing
          setState((current) => {
            const closestEdge: Edge | null = extractClosestEdge(args.self.data);
            if (current.type === 'is-column-over' && current.closestEdge === closestEdge) {
              return current;
            }
            return {
              type: 'is-column-over',
              closestEdge,
            };
          });
        },
        onDragLeave: () => {
          setState(idle);
        },
        onDrop: () => {
          setState(idle);
        },
      }),
      autoScrollForElements({
        element: scrollableRef.current,
        canScroll: ({ source }) => source.data.instanceId === instanceId && source.data.type === 'card',
      }),
    );
  }, [columnId, registerColumn, instanceId]);

  return (
    <ColumnContext.Provider value={contextValue}>
      {/* flex */}
      <div ref={columnRef} className="flex gap-2 w-[250px] rounded-sm relative">
        {/* stack 1 */}
        <div ref={columnInnerRef} className="flex flex-row gap-4 flex-grow-1 min-h-[0]">
          {/* stack 2 */}
          <div className="flex flex-col border-x-1 flex-grow-1 min-h-[0]">
            <h3 ref={headerRef} className="py-4 bg-pink-100">
              {column.title}
            </h3>
            {/* box scroll */}
            <div ref={scrollableRef} className="h-full overflow-y-auto">
              {/* stack 3 */}
              <div className="box-border min-h-[100%] p-2 gap-2">
                {column.items.map((item) => (
                  <div key={item.id}>tes so far</div>
                ))}
              </div>
            </div>
          </div>
        </div>
        {state.type === 'is-column-over' && state.closestEdge && (
          // <DropIndicator edge={state.closestEdge} gap={token('space.200', '0')} />
          <div
            className={cn('absolute top-0 bottom-0 flex-shrink-0 w-[2px] rounded-sm bg-red-900 gap-x-2', {
              'left-0': state.closestEdge === 'left',
              'right-0': state.closestEdge === 'right',
            })}
          />
        )}
      </div>
    </ColumnContext.Provider>
  );
};

export default memo(Column);
