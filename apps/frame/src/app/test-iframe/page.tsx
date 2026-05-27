'use client';

import { APP_URL } from '@workspace/core/constants/editor.constant';
import { Button } from '@workspace/ui/components/button';
import { useCallback, useEffect, useState } from 'react';

const TestIframe = () => {
  const [message, setMessage] = useState('');

  const postMessage = useCallback(() => {
    window?.parent.postMessage({ source: 'editor.action', message: 'hallo bg' }, APP_URL);
  }, []);

  useEffect(() => {
    window.addEventListener('message', (event: any) => {
      if (event.origin !== APP_URL || event.data?.source !== 'editor.action') return;
      setMessage(JSON.stringify(event.data));
    });
  }, []);

  return (
    <div className="frame-canvas w-full min-h-screen flex flex-col">
      <div className="flex-initial">
        <div>PageTest {message}</div>
        <Button onClick={postMessage}>Test to parent haha</Button>
      </div>
    </div>
  );
};

export default TestIframe;
