import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { MessagePage } from '@/components/layout/MessagePage';
import { skyButton } from '@/lib/ui';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <MessagePage
      title="Nothing but sky here"
      actions={
        <Link href="/" className={skyButton}>
          Go to the home page
        </Link>
      }
    >
      This page doesn&apos;t exist, or it has moved.
    </MessagePage>
  );
}
