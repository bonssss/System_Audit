'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { Analytics } from '@vercel/analytics/next';

/** Counts visits with Vercel Analytics and Statcounter */
export function SiteAnalytics() {
  // Its address holds a code that can change someone's password, so outside scripts stay off that page
  if (usePathname() === '/reset-password') return null;

  return (
    <>
      <Analytics />

      {/* Statcounter Code */}
      <Script id="statcounter-config" strategy="afterInteractive">
        {`
          var sc_project=13353564; 
          var sc_invisible=1; 
          var sc_security="d1397a02"; 
        `}
      </Script>
      <Script
        src="https://www.statcounter.com/counter/counter.js"
        strategy="afterInteractive"
      />
      <noscript>
        <div className="statcounter">
          <a
            title="Web Analytics Made Easy - Statcounter"
            href="https://statcounter.com/"
            target="_blank"
            rel="noreferrer"
          >
            <img
              className="statcounter"
              src="https://c.statcounter.com/13353564/0/d1397a02/1/"
              alt="Web Analytics Made Easy - Statcounter"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </a>
        </div>
      </noscript>
    </>
  );
}
