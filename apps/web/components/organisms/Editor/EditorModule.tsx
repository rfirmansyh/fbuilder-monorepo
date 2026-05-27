import { IFRAME_URL } from '@workspace/core/constants/editor.constant';
import type { TBlockTypes } from '@workspace/core/types/editory.type';
import { useCallback, useEffect, useRef } from 'react';
import EditorContent from './EditorContent';
import EditorSidebar from './EditorSidebar';

const EditorModule = () => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const handleAddBlock = useCallback((type: TBlockTypes) => {
    iframeRef?.current?.contentWindow?.postMessage(
      {
        source: 'editor.action',
        action: 'addBlock',
        payload: {
          type,
        },
      },
      IFRAME_URL,
    );
  }, []);
  const handleReload = useCallback(() => {
    if (iframeRef?.current) {
      iframeRef.current.src = '';
      iframeRef.current.src = IFRAME_URL;
    }
  }, []);

  useEffect(() => {
    window.addEventListener('message', (event: any) => {
      if (event.origin !== IFRAME_URL || event.data?.source !== 'editor.action') return;

      console.log(event.data);
    });
  }, []);

  return (
    <div className="bg-blue-100 h-full grid grid-cols-[280px_1fr]">
      <div className="bg-white">
        <EditorSidebar onClickBlock={handleAddBlock} onClickReload={handleReload} />
      </div>
      <div className="bg-neutral-50 p-4">
        <EditorContent iframeRef={iframeRef} iframeSrc={IFRAME_URL} />
      </div>
    </div>
  );
};

export default EditorModule;
