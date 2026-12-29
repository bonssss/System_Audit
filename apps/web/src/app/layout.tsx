import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';
import { AppNav } from '@/components/layout/AppNav';
import { AuthProvider } from '@/lib/auth-context';
import { ThemeProvider } from '@/lib/theme-context';

export const metadata: Metadata = {
  title: 'System Audit: know what to fix before you ship',
  description: 'Scan a project for security problems, risky packages and messy code, and get a short list of what to fix first.',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('ai_scanner_theme_preference');
                  var supportDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
                  if (theme === 'light' || (theme !== 'dark' && !supportDarkMode)) {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.classList.add('light');
                  } else {
                    document.documentElement.classList.add('dark');
                    document.documentElement.classList.remove('light');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="bg-background text-foreground min-h-screen flex flex-col antialiased selection:bg-primary selection:text-primary-foreground">
        <ThemeProvider>
          <AuthProvider>
            <AppNav />
            <main className="flex-1 min-w-0 flex flex-col">{children}</main>
          </AuthProvider>
        </ThemeProvider>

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
      </body>
    </html>
  );
}
