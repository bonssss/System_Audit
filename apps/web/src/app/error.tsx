'use client';

import React, { useEffect } from 'react';
import { MessagePage } from '@/components/layout/MessagePage';
import { skyButton, skySecondaryButton } from '@/lib/ui';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MessagePage
      title="This page hit bad weather"
      actions={
        <>
          <button type="button" onClick={reset} className={skyButton}>
            Try again
          </button>
          {/* A full page load, in case the app itself is in a bad state */}
          <a href="/dashboard" className={skySecondaryButton}>
            Go to the dashboard
          </a>
        </>
      }
    >
      Something went wrong while showing it. Your projects and scans are safe.
    </MessagePage>
  );
}
