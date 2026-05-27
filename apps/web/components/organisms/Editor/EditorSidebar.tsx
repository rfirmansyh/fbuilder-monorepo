import type { TBlockTypes } from '@workspace/core/types/editory.type';
import { Button } from '@workspace/ui/components/button';
import { Separator } from '@workspace/ui/components/separator';
import { Columns3, RefreshCcw, Type } from 'lucide-react';

export type TEditorSidebarProps = {
  onClickBlock: (type: TBlockTypes) => void;
  onClickReload: VoidFunction;
};

const EditorSidebar = ({ onClickBlock, onClickReload }: TEditorSidebarProps) => {
  return (
    <div>
      <div className="pt-4 px-4">
        <Button onClick={onClickReload}>
          <RefreshCcw />
          Reload Iframe
        </Button>

        <Separator className="mt-4" />
      </div>

      <ul className="menu w-full">
        <li>
          <button type="button" onClick={() => onClickBlock('row')}>
            <div className="bg-neutral-100 p-2 rounded-sm">
              <Columns3 size={16} color="currentColor" />
            </div>
            Row
          </button>
        </li>
        <li>
          <button type="button" onClick={() => onClickBlock('paragraph')}>
            <div className="bg-neutral-100 p-2 rounded-sm">
              <Type size={16} color="currentColor" />
            </div>
            Paragraph
          </button>
        </li>
      </ul>
    </div>
  );
};

export default EditorSidebar;
