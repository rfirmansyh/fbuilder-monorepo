'use client';

import EditorModule from '@/components/organisms/Editor/EditorModule';

export default function Page() {
  return (
    <div className="w-screen h-screen flex flex-col">
      <h1 className="flex-initial">Editor Builder</h1>

      <hr className="flex-initial" />

      <div className="flex-auto">
        <EditorModule />
      </div>
    </div>
  );
}
