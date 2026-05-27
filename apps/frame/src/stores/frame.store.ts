import { createStore } from 'zustand';
import { immer } from 'zustand/middleware/immer';

type TOutcome =
  | {
      type: 'column-reorder';
      columnId: string;
      startIndex: number;
      finishIndex: number;
    }
  | {
      type: 'card-reorder';
      columnId: string;
      startIndex: number;
      finishIndex: number;
    }
  | {
      type: 'card-move';
      finishColumnId: string;
      itemIndexInStartColumn: number;
      itemIndexInFinishColumn: number;
    };
type TTrigger = 'pointer' | 'keyboard';
type TOperation = {
  trigger: TTrigger;
  outcome: TOutcome;
};

export type TBlock = {
  id: string;
  type: 'text';
  children: any;
};
export type TColumnType = {
  title: string;
  columnId: string;
  items: TBlock[];
};
export type TColumnMap = { [columnId: string]: TColumnType };

export type TFrameState = {
  instanceId: any;
  columnMap: TColumnMap;
  orderedColumnIds: string[];
  lastOperation: TOperation | null;
};

export type TFrameAction = {
  getColumns: () => void;
  reorderColumn: () => void;
  reorderCard: () => void;
  moveCard: () => void;
  registerCard: () => void;
  registerColumn: () => void;
};

export type TFrameStore = TFrameState & TFrameAction;

let sharedLookupIndex: number = 0;

export const getBlock = (): TBlock => {
  sharedLookupIndex++;
  return {
    id: `id:${sharedLookupIndex}`,
    type: 'text',
    children: [{ text: 'testt' }],
  };
};
export const getBlocks = ({ amount }: { amount: number }): TBlock[] => {
  return Array.from({ length: amount }, () => getBlock());
};

export const getBasicData = () => {
  const columnMap: TColumnMap = {
    confluence: {
      title: 'Confluence',
      columnId: 'confluence',
      items: getBlocks({ amount: 3 }),
    },
    jira: {
      title: 'Jira',
      columnId: 'jira',
      items: getBlocks({ amount: 3 }),
    },
    trello: {
      title: 'Trello',
      columnId: 'trello',
      items: getBlocks({ amount: 3 }),
    },
  };

  const orderedColumnIds = ['confluence', 'jira', 'trello'];

  return {
    columnMap,
    orderedColumnIds,
  };
};

const initialFrameState: TFrameState = {
  ...getBasicData(),
  instanceId: Symbol('instance-id'),
  lastOperation: null,
};
