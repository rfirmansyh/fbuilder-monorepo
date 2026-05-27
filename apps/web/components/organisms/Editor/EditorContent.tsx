import type { Ref } from 'react';

type TEditorContentProps = {
  iframeRef: Ref<HTMLIFrameElement>;
  iframeSrc: string;
};

const EditorContent = ({ iframeRef, iframeSrc }: TEditorContentProps) => {
  return (
    <div className="w-full h-full rounded-md overflow-clip">
      <iframe ref={iframeRef} src={iframeSrc} className="w-full h-full" />
    </div>
  );
};

export default EditorContent;
