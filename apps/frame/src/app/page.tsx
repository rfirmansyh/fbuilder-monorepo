'use client';

/* 
todo:

- move draggable/droppable into 1 root Block component dan tambahkan flag dengan kriteria
  - move all update handler to monitor handler
- when zoom in/out the calculated movement seems buggy, need to add kind of recalculate position
*/

import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine';
import { draggable, dropTargetForElements, monitorForElements } from '@atlaskit/pragmatic-drag-and-drop/element/adapter';
import { preserveOffsetOnSource } from '@atlaskit/pragmatic-drag-and-drop/element/preserve-offset-on-source';
import { setCustomNativeDragPreview } from '@atlaskit/pragmatic-drag-and-drop/element/set-custom-native-drag-preview';
import { attachClosestEdge, type Edge, extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge';
import { getReorderDestinationIndex } from '@atlaskit/pragmatic-drag-and-drop-hitbox/util/get-reorder-destination-index';
import { DropIndicator } from '@atlaskit/pragmatic-drag-and-drop-react-drop-indicator/box';
import { APP_URL } from '@workspace/core/constants/editor.constant';
import { Button } from '@workspace/ui/components/button';
import { Separator } from '@workspace/ui/components/separator';
import { cn } from '@workspace/ui/lib/utils';
import { cloneDeep } from 'lodash';
import { Dispatch, type PropsWithChildren, useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import invariant from 'tiny-invariant';
import { useImmer } from 'use-immer';
import { v4 as uuidv4 } from 'uuid';

type TBlockType = 'block-row' | 'block-paragraph' | 'block-section';

type TBlockRaw = {
  start?: number | 'left' | 'right';
  end?: number | 'left' | 'right';
  active?: boolean;
};
type TBlock = TBlockRaw & {
  id: string;
  type?: TBlockType;
  bg?: string;
  text?: string;
  contents: Array<TBlock>;
};

type TBlockEl = {
  idx?: number;
  block: TBlock;
  onUpdate?: (action: string, targetId: string, newValue: TBlock) => void;
};

type State = { type: 'idle' } | { type: 'is-block-over'; closestEdge: Edge | null };

const idle: State = { type: 'idle' };

const tree = {
  remove(blocks: TBlock[], id: string): TBlock[] {
    return blocks
      .filter((block) => block.id !== id)
      .map((block) => {
        if (tree.hasChildren(block)) {
          return {
            ...block,
            contents: tree.remove(block.contents, id),
          };
        }
        return block;
      });
  },
  insertBefore(blocks: TBlock[], targetId: string, newBlock: TBlock): TBlock[] {
    return blocks.flatMap((block) => {
      if (block.id === targetId) {
        return [newBlock, block];
      }
      if (tree.hasChildren(block)) {
        return {
          ...block,
          contents: tree.insertBefore(block.contents, targetId, newBlock),
        };
      }
      return block;
    });
  },
  insertAfter(blocks: TBlock[], targetId: string, newBlock: TBlock): TBlock[] {
    return blocks.flatMap((block) => {
      if (block.id === targetId) {
        return [block, newBlock];
      }

      if (tree.hasChildren(block)) {
        return {
          ...block,
          contents: tree.insertAfter(block.contents, targetId, newBlock),
        };
      }

      return block;
    });
  },
  insertChild(blocks: TBlock[], targetId: string, newBlock: TBlock): TBlock[] {
    return blocks.flatMap((block) => {
      if (block.id === targetId) {
        return {
          ...block,
          contents: [newBlock, ...block.contents],
        };
      }

      if (!tree.hasChildren(block)) {
        return block;
      }

      return {
        ...block,
        contents: tree.insertChild(block.contents, targetId, newBlock),
      };
    });
  },
  insertChildDirect(blocks: TBlock[], newBlock: TBlock): TBlock[] {
    return [...blocks, newBlock];
  },
  find(blocks: TBlock[], targetId: string): TBlock | undefined {
    for (const block of blocks) {
      if (block.id === targetId) {
        return block;
      }

      if (tree.hasChildren(block)) {
        const result = tree.find(block.contents, targetId);
        if (result) {
          return result;
        }
      }
    }
  },
  findParent(blocks: TBlock[], targetId: string): TBlock | undefined {
    for (const block of blocks) {
      if (tree.hasChildren(block)) {
        // Check if the target is a direct child
        if (block.contents.some((child) => child.id === targetId)) {
          return block;
        }

        // Recursively search in nested contents
        const result = tree.findParent(block.contents, targetId);
        if (result) {
          return result;
        }
      }
    }
    return undefined;
  },
  getPathToItemIdx({ current, targetId, parentIdxs = [] }: { current?: TBlock[]; targetId: string; parentIdxs?: number[] }): number[] {
    if (!current) return [];

    for (const [index, block] of current.entries()) {
      if (block.id === targetId) {
        return parentIdxs;
      }

      const nested = tree.getPathToItemIdx({
        current: block?.contents,
        targetId,
        parentIdxs: [...parentIdxs, index],
      });

      if (nested) {
        return nested;
      }
    }
  },
  getPathToItem({ current, targetId, parentIds = [] }: { current?: TBlock[]; targetId: string; parentIds?: string[] }): string[] | undefined {
    if (!current) return [];
    for (const block of current) {
      if (block.id === targetId) {
        return parentIds;
      }
      const nested = tree.getPathToItem({
        current: block?.contents,
        targetId,
        parentIds: [...parentIds, block.id],
      });
      if (nested) {
        return nested;
      }
    }
  },
  hasChildren(block: TBlock): boolean {
    return typeof block.contents !== 'undefined' && block.contents.length > 0;
  },
  updateContentsData(block: TBlock, targetId: string, newBlock: TBlock) {
    const contentIdx = block.contents.findIndex((content) => content.id === targetId);

    if (contentIdx > -1) {
      if (block.contents[contentIdx]) {
        block.contents[contentIdx] = newBlock;
      }
    }
  },
};

const BlockBase = ({ children, start = 1, end = 1 }: PropsWithChildren<TBlock>) => {
  const rootRef = useRef<HTMLDivElement | null>(null);

  const rootClass = cn({
    'block-el z-[100]': true,
    [`s-${start}`]: start,
    [`e-${end}`]: end,
  });

  return (
    <div ref={rootRef} draggable="true" tabIndex={0} className={rootClass} data-start={start} data-end={end}>
      {children}
    </div>
  );
};

const BlockParagraph = ({ idx = -1, block, onUpdate }: TBlockEl) => {
  const { contents, start = 1, end = 1 } = block;

  const rootRef = useRef<HTMLDivElement | null>(null);

  const rootClass = cn({
    'block-el z-[100]': true,
    [`s-${start}`]: start,
    [`e-${end}`]: end,
  });

  return (
    <p ref={rootRef} className={rootClass}>
      {contents?.[0]?.text}
    </p>
  );
};

const GridTracks = ({ active = false, start = 1, end = 1 }: TBlockRaw) => {
  const uniqueId = useId();

  const rootClass = cn({
    'grid-tracks row block-el': true,
    active: active,
    [`s-${start}`]: start,
    [`e-${end}`]: end,
  });

  const blocks = useMemo(() => {
    if (start === 'right') {
      return null;
    }

    const blocks = [];

    const usedStart = start === 'left' ? 1 : +start;
    const usedEnd = end === 'right' ? 12 : +end;

    for (let i: any = usedStart; i <= usedEnd; i++) {
      blocks.push(<BlockBase key={`${uniqueId}-${i}`} start={i} end={i} />);
    }

    return blocks;
  }, [start, end]);

  return (
    <div className={rootClass}>
      <BlockBase start="left" end="left">
        tes
      </BlockBase>
      {blocks}
      <BlockBase start="right" end="right" />
    </div>
  );
};

const BlockRow = ({ idx = -1, block, onUpdate }: TBlockEl) => {
  const { type = 'block-row', bg = 'blue', active, contents, start = 1, end = 1 } = block;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const uniqueId = useId();

  const [state, setState] = useState<State>(idle);
  const [controlledIdx, setControlledIdx] = useState(-1);
  const [isDropingEl, setIsDropingEl] = useState(false);

  const bgClass =
    {
      slate: 'bg-slate-100/20',
      gray: 'bg-gray-100/20',
      zinc: 'bg-zinc-100/20',
      neutral: 'bg-neutral-100/20',
      stone: 'bg-stone-100/20',
      red: 'bg-red-100/20',
      orange: 'bg-orange-100/20',
      amber: 'bg-amber-100/20',
      yellow: 'bg-yellow-100/20',
      lime: 'bg-lime-100/20',
      green: 'bg-green-100/20',
      emerald: 'bg-emerald-100/20',
      teal: 'bg-teal-100/20',
      cyan: 'bg-cyan-100/20',
      sky: 'bg-sky-100/20',
      blue: 'bg-blue-100/20',
      indigo: 'bg-indigo-100/20',
      violet: 'bg-violet-100/20',
      purple: 'bg-purple-100/20',
      fuchsia: 'bg-fuchsia-100/20',
      pink: 'bg-pink-100/20',
      rose: 'bg-rose-100/20',
    }[bg] || 'transparent';
  const rootClass = cn(bgClass, {
    'row block-el z-[100]': true,
    [`s-${start}`]: start,
    [`e-${end}`]: end,
    [`row-index-${idx}`]: idx !== -1,
  });

  useEffect(() => {
    if (controlledIdx === -1 && idx !== -1) {
      setControlledIdx(idx);
    }
  }, [idx]);
  useEffect(() => {
    let controlledIdx = -1;

    invariant(rootRef.current);

    const closestGridTracks = rootRef.current.parentElement?.querySelector('.grid-tracks');
    const gridTracksColumns = closestGridTracks?.children;

    let mappedLeftAndEl: any = {};
    let pageXLeftDistance: number = 0;
    let emittedStart = start;
    let emittedEnd = end;
    let rootElRect = rootRef.current?.getBoundingClientRect()!;
    let maxStart = 'left';
    let maxEnd = 'right';

    if (gridTracksColumns) {
      for (const columnEl of gridTracksColumns) {
        const key = columnEl.getBoundingClientRect().left;

        mappedLeftAndEl[key] = columnEl;
      }
    }

    return combine(
      draggable({
        element: rootRef.current,
        getInitialData: () => ({ block }),
        canDrag() {
          return idx !== -1;
        },
        onDragStart(args) {
          if (controlledIdx === -1 && idx !== -1) {
            controlledIdx = idx;
          }

          const inputPageX = args.location.current.input.pageX;
          const parentRowData = rootRef.current?.parentElement?.dataset;

          if (parentRowData?.start) {
            maxStart = parentRowData?.start;
          }
          if (parentRowData?.end) {
            maxEnd = parentRowData?.end;
          }

          rootElRect = rootRef.current?.getBoundingClientRect()!;
          emittedStart = start;
          emittedEnd = end;
          // todo later: need to improve calculation since a bit buggy when window resized
          pageXLeftDistance = Math.abs(rootElRect.x - inputPageX);
        },
        onDrop(args) {
          const inputPageX = args.location.current.input.pageX;
          const moveCalculated = inputPageX - +pageXLeftDistance;

          const nearest = Object.keys(mappedLeftAndEl).reduce((prev, curr) => (Math.abs(+curr - moveCalculated) < Math.abs(+prev - moveCalculated) ? curr : prev));

          const { start: nextStart, end: nextEnd } = mappedLeftAndEl[nearest].dataset;

          const translatedMaxLeft = (() => {
            if (maxStart === 'left') return 0;
            if (maxStart === 'right') return 13;
            return +maxStart;
          })();
          const translatedMaxRight = (() => {
            if (maxEnd === 'left') return 0;
            if (maxEnd === 'right') return 13;
            return +maxEnd;
          })();

          const translatedStart = (() => {
            if (start === 'left') return translatedMaxLeft;
            if (start === 'right') return translatedMaxRight;
            return start;
          })();
          const translatedNextStart = (() => {
            if (nextStart === 'left') return translatedMaxLeft;
            if (nextStart === 'right') return translatedMaxRight;
            return nextStart;
          })();

          const translatedEnd = (() => {
            if (end === 'left') return translatedMaxLeft;
            if (end === 'right') return translatedMaxRight;
            return end;
          })();

          const startEndDif = +translatedEnd - +translatedStart;
          const startMax = translatedMaxRight - startEndDif;

          const startDiff = +translatedNextStart - +translatedStart;
          const adjustedEnd = +translatedEnd + +startDiff;

          const validStart = +translatedNextStart + startEndDif <= translatedMaxRight;
          const validEnd = adjustedEnd <= translatedMaxRight;

          if (nextStart && nextEnd) {
            emittedEnd = adjustedEnd > 12 ? 'right' : adjustedEnd;
            emittedStart = isNaN(nextStart) ? nextStart : +nextStart;

            onUpdate?.('move', block.id, {
              ...block,
              start: validStart ? emittedStart : startMax,
              end: validEnd ? emittedEnd : (maxEnd as any),
            });
          }
        },
      }),
      dropTargetForElements({
        element: rootRef.current,
        getIsSticky: () => true,
        getData: ({ input, element }) => {
          const data = { block };
          return attachClosestEdge(data, {
            input,
            element,
            allowedEdges: ['top', 'right', 'bottom', 'left'],
          });
        },
        // onDragEnter: (args) => {
        //   setState({
        //     type: 'is-block-over',
        //     closestEdge: extractClosestEdge(args.self.data),
        //   });
        // },
        // onDrag: (args) => {
        //   // skip react re-render if edge is not changing
        //   setState((current) => {
        //     const closestEdge: Edge | null = extractClosestEdge(args.self.data);
        //     if (current.type === 'is-block-over' && current.closestEdge === closestEdge) {
        //       return current;
        //     }
        //     return {
        //       type: 'is-block-over',
        //       closestEdge,
        //     };
        //   });
        // },
        onDragLeave: () => {
          setState(idle);
        },
        onDrop: () => {
          setState(idle);
        },
      }),
    );
  }, [controlledIdx, onUpdate]);

  return (
    <div ref={rootRef} tabIndex={0} data-start={start} data-end={end} className={rootClass}>
      <GridTracks active={active} start={start} end={end} />

      {contents.length > 0 &&
        contents.map((block, contentIdx) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: temporary
          <Recusive key={`row-${uniqueId}-${contentIdx}`} idx={contentIdx} block={block} onUpdate={onUpdate} />
        ))}

      {/* {state.type === 'is-block-over' && state.closestEdge && <DropIndicator edge={state.closestEdge} />} */}
    </div>
  );
};

const BlockRowNew = ({ idx = -1, block, onUpdate }: TBlockEl) => {
  const { type = 'block-row', bg = 'blue', active, contents, start = 1, end = 1 } = block;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const uniqueId = useId();

  const bgClass =
    {
      slate: 'bg-slate-100/20',
      gray: 'bg-gray-100/20',
      zinc: 'bg-zinc-100/20',
      neutral: 'bg-neutral-100/20',
      stone: 'bg-stone-100/20',
      red: 'bg-red-100/20',
      orange: 'bg-orange-100/20',
      amber: 'bg-amber-100/20',
      yellow: 'bg-yellow-100/20',
      lime: 'bg-lime-100/20',
      green: 'bg-green-100/20',
      emerald: 'bg-emerald-100/20',
      teal: 'bg-teal-100/20',
      cyan: 'bg-cyan-100/20',
      sky: 'bg-sky-100/20',
      blue: 'bg-blue-100/20',
      indigo: 'bg-indigo-100/20',
      violet: 'bg-violet-100/20',
      purple: 'bg-purple-100/20',
      fuchsia: 'bg-fuchsia-100/20',
      pink: 'bg-pink-100/20',
      rose: 'bg-rose-100/20',
    }[bg] || 'transparent';
  const rootClass = cn(bgClass, {
    'row block-el z-[100]': true,
    [`s-${start}`]: start,
    [`e-${end}`]: end,
    [`row-index-${idx}`]: idx !== -1,
  });

  useEffect(() => {
    invariant(rootRef.current);

    const closestGridTracks = rootRef.current.parentElement?.querySelector('.grid-tracks');
    const gridTracksColumns = closestGridTracks?.children;

    let initialClientXLeftDistance: any = 0;
    let clientXCalculated = 0;

    const el = rootRef.current!;
    const elRect = el.getBoundingClientRect();

    const parentEl = el.parentElement!;
    const parentElRect = parentEl.getBoundingClientRect();

    return combine(
      draggable({
        element: rootRef.current,
        getInitialData: ({ input }) => ({ ...block, initialClientXLeftDistance: Math.abs(elRect.left - input.clientX) }),
        canDrag() {
          return idx !== -1;
        },
        onDrop(args) {
          console.log('parentElRect.left', parentElRect.left);
          console.log('parentElRect.right', parentElRect.right);
        },
      }),
      dropTargetForElements({
        element: rootRef.current,
        canDrop: ({ source, input, element }) => {
          return source?.data?.id !== block.id;
        },
        getIsSticky: () => true,
        getData: ({ input, element }) => {
          const data = { ...block, initialClientXLeftDistance };
          return attachClosestEdge(data, {
            input,
            element,
            allowedEdges: ['top', 'right', 'bottom', 'left'],
          });
        },
      }),
    );
  }, [onUpdate]);

  return (
    <div ref={rootRef} tabIndex={0} data-start={start} data-end={end} className={rootClass}>
      <GridTracks active={active} start={start} end={end} />

      {contents.length > 0 &&
        contents.map((block, contentIdx) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: temporary
          <Recusive key={`row-${uniqueId}-${contentIdx}`} idx={contentIdx} block={block} onUpdate={onUpdate} />
        ))}

      {/* {state.type === 'is-block-over' && state.closestEdge && <DropIndicator edge={state.closestEdge} />} */}
    </div>
  );
};

const BlockSection = ({ block, onUpdate }: TBlockEl) => {
  const { contents } = block;

  const uniqueId = useId();
  const sectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    invariant(sectionRef.current);

    return combine(
      dropTargetForElements({
        element: sectionRef.current,
        getIsSticky: () => true,
        getData: ({ input, element }) => {
          const data = {
            type: 'block-section',
          };
          return attachClosestEdge(data, {
            input,
            element,
            allowedEdges: ['top', 'bottom'],
          });
        },
      }),
    );
  }, []);

  return (
    <section ref={sectionRef} className="section-el bg-gray-50">
      <GridTracks active={false} start="left" end="right" />

      {contents?.map((block, contentIdx) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: temporary
        <Recusive key={`row-${uniqueId}-${contentIdx}`} idx={contentIdx} block={block} onUpdate={onUpdate} />
      ))}
    </section>
  );
};

const Recusive = ({ idx = 1, block, onUpdate }: TBlockEl) => {
  switch (block.type) {
    case 'block-row':
      return <BlockRowNew idx={idx} block={block} onUpdate={onUpdate} />;
    case 'block-paragraph':
      return <BlockParagraph idx={idx} block={block} onUpdate={onUpdate} />;
    case 'block-section':
      return <BlockSection idx={idx} block={block} onUpdate={onUpdate} />;
    default:
      return null;
  }
};

function getChildItems(blocks: TBlock[], targetId: string) {
  /**
   * An empty string is representing the root
   */
  if (targetId === '') {
    return blocks;
  }

  const targetItem = tree.find(blocks, targetId);
  invariant(targetItem);

  return targetItem.contents;
}

const updateByPath = (draft: TBlock[], path: number[], targetId: string, updater: any) => {
  let current: TBlock | undefined = draft[0]; // Start at the root

  // Traverse the path, drilling down into 'contents' arrays
  for (let i = 0; i < path.length - 1; i++) {
    const index: number = path[i] as number;
    if (!current?.contents || !current.contents?.[index]) {
      throw new Error('Invalid path'); // Or handle gracefully
    }
    current = current.contents[index]; // Move to the next level
  }

  // Now we're at the parent of the target. Apply the updater to the target item.
  if (current) {
    const finalIndex = current?.contents.findIndex((block) => block.id === targetId);
    if (current && finalIndex > -1) {
      const target = current.contents[finalIndex];
      current.contents[finalIndex] = updater(target); // Apply update and replace
    }
  }
};

function assignUniqueIds(tree: any[]) {
  const assignIds = (node: TBlock) => {
    if (!node.id) {
      node.id = uuidv4();
    }
    if (node.contents && Array.isArray(node.contents)) {
      node.contents.forEach(assignIds); // Rekursif ke nested contents
    }
    return node;
  };

  tree.forEach(assignIds); // Traverse array utama
}

export default function Home() {
  const [pageTree, setPageTree] = useState<TBlock[]>([]);

  const stablePageTree = useRef<TBlock[]>(pageTree);

  const handleUpdate = (action: string, targetId: string, newValue: TBlock) => {
    // if (action === 'move') {
    //   const paths = tree.getPathToItemIdx({ current: pageTree, targetId });
    //   setPageTree((draft) => {
    //     updateByPath(draft, paths, targetId, (target: any) => ({
    //       ...target,
    //       ...newValue,
    //     }));
    //   });
    //   return;
    // }
    // // todo: finish this which is replicate of tree modal-move
    // if (action === 'update') {
    //   const block = tree.find(pageTree, targetId);
    //   let result = tree.remove(pageTree, targetId);
    //   const siblingItems = getChildItems(result, targetId);
    //   if (siblingItems.length === 0) {
    //     if (targetId === '') {
    //       result = [];
    //     }
    //   }
    //   return;
    // }
  };
  const handleInitId = () => {
    // dummy
    const serverData = [
      {
        type: 'block-section',
        contents: [
          {
            type: 'block-row',
            active: true,
            start: 'left',
            end: 'right',
            contents: [
              {
                bg: 'red',
                active: false,
                type: 'block-row',
                start: 1,
                end: 6,
                contents: [],
              },
              {
                bg: 'blue',
                active: false,
                type: 'block-row',
                start: 7,
                end: 12,
                contents: [
                  { bg: 'yellow', active: false, type: 'block-row', start: 7, end: 9, contents: [] },
                  { bg: 'purple', active: false, type: 'block-row', start: 10, end: 11, contents: [] },
                ],
              },
            ],
          },
        ],
      },
    ];

    assignUniqueIds(serverData);

    setPageTree(serverData as any);
    stablePageTree.current = serverData as any;
  };

  useEffect(() => {
    handleInitId();

    monitorForElements({
      onDrop(args) {
        const idx = 0;

        const { location, source } = args;

        if (source.data.type === 'block-row') {
          // @ts-ignore
          if (source.data.initialClientXLeftDistance) {
            const cloneedTree = cloneDeep(stablePageTree.current);
            const clientXCalculated = location.current.input.clientX - Number(source.data.initialClientXLeftDistance);

            const dropTargetsFiltered = location.current.dropTargets.filter((val) => {
              const valRect = val.element.getBoundingClientRect();
              const isInsideArea = clientXCalculated > valRect.left && clientXCalculated < valRect.right;

              return isInsideArea;
            });

            const dropParentEl = dropTargetsFiltered[0]?.element!;
            const dropParent: TBlock = tree.find(cloneedTree, dropTargetsFiltered[0]?.data?.id as string)!;
            const sourceParent: any = tree.findParent(cloneedTree, source.data.id as string);

            // drop target
            const maxStart: string = dropParent.start as string;
            const maxEnd: string = dropParent.end as string;
            const closestGridTracks = dropParentEl.querySelector('.grid-tracks');
            const gridTracksColumns = closestGridTracks?.children;

            let mappedLeftAndEl: any = {};

            if (gridTracksColumns) {
              for (const columnEl of gridTracksColumns) {
                const key = columnEl.getBoundingClientRect().left;

                mappedLeftAndEl[key] = columnEl;
              }
            }

            const nearest = Object.keys(mappedLeftAndEl).reduce((prev, curr) => (Math.abs(+curr - clientXCalculated) < Math.abs(+prev - clientXCalculated) ? curr : prev));
            const start: string = String(source.data.start);
            const end: string = String(source.data.end);
            const { start: nextStart, end: nextEnd } = mappedLeftAndEl[nearest].dataset;

            /* [VERY-TODO]: This should be recursive */
            const translatedMaxLeft = (() => {
              if (maxStart === 'left') return 0;
              if (maxStart === 'right') return 13;
              return +maxStart;
            })();
            const translatedMaxRight = (() => {
              if (maxEnd === 'left') return 0;
              if (maxEnd === 'right') return 13;
              return +maxEnd;
            })();

            const translatedStart = (() => {
              if (start === 'left') return translatedMaxLeft;
              if (start === 'right') return translatedMaxRight;
              return start;
            })();
            const translatedNextStart = (() => {
              if (nextStart === 'left') return translatedMaxLeft;
              if (nextStart === 'right') return translatedMaxRight;
              return nextStart;
            })();

            const translatedEnd = (() => {
              if (end === 'left') return translatedMaxLeft;
              if (end === 'right') return translatedMaxRight;
              return end;
            })();

            const startEndDif = +translatedEnd - +translatedStart;
            const startMax = translatedMaxRight - startEndDif;

            const startDiff = +translatedNextStart - +translatedStart;
            const adjustedEnd = +translatedEnd + +startDiff;

            const validStart = +translatedNextStart + startEndDif <= translatedMaxRight;
            const validEnd = adjustedEnd <= translatedMaxRight;

            if (nextStart && nextEnd) {
              const emittedEnd = adjustedEnd > 12 ? 'right' : adjustedEnd;
              const emittedStart = isNaN(nextStart) ? nextStart : +nextStart;

              source.data.start = validStart ? emittedStart : startMax;
              source.data.end = validEnd ? emittedEnd : maxEnd;
            }
            /*  */

            sourceParent.contents = tree.remove(sourceParent.contents, source.data.id as string);
            const sourceParentWrapper = tree.findParent(cloneedTree, sourceParent.id);

            if (sourceParentWrapper) {
              tree.updateContentsData(sourceParentWrapper, sourceParent.id, sourceParent);
            }

            dropParent.contents = tree.insertChildDirect(dropParent.contents, source.data as TBlock);
            const dropParentWrapper = tree.findParent(cloneedTree, dropParent.id);

            if (dropParentWrapper) {
              tree.updateContentsData(dropParentWrapper, dropParent.id, dropParent);
            }

            setPageTree(cloneedTree);

            /**
             * todo
             * - for dropTargets check first closest row
             * - kalau row sudah ditemukan, check row start dan end
             * - space lebih maka sesuai posisi diletakkan
             * - space mepet tapi masih cukup untuk ukuran asli source, maka geser ke kiri
             * - space destinasi lebih kecil maka ukuran row source di perkecil juga
             * - last attach the source by grid section
             *  */
            // console.log('dropParent', dropParent);
          }
        }
      },
    });
  }, []);
  useEffect(() => {
    console.log(pageTree);
    stablePageTree.current = pageTree;
  }, [pageTree]);

  return (
    <div className="frame-canvas w-full">
      <main className="frame-content">
        {pageTree.map((block, idx) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: temporary
          <Recusive key={`recusive-${block.id}-${idx}`} idx={idx} block={block as TBlock} onUpdate={handleUpdate} />
        ))}
      </main>
    </div>
  );
}
