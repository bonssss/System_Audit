import type { Metadata } from 'next';
import { Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import localFont from 'next/font/local';
import './globals.css';
import { AppNav } from '@/components/layout/AppNav';
import { SiteAnalytics } from '@/components/layout/SiteAnalytics';
import { AuthProvider } from '@/lib/auth-context';
import { ThemeProvider } from '@/lib/theme-context';

const sans = Instrument_Sans({ subsets: ['latin'], variable: '--font-sans' });
const code = JetBrains_Mono({ subsets: ['latin'], variable: '--font-code', preload: false });
// A file, because this Next.js version doesn't list the font yet
const headline = localFont({
  src: [
    { path: './fonts/libre-caslon-condensed-normal.woff2', weight: '400 700', style: 'normal' },
    { path: './fonts/libre-caslon-condensed-italic.woff2', weight: '400 700', style: 'italic' },
  ],
  variable: '--font-headline',
});

const title = 'System Audit: ship with a clear head';
const description = 'Scan a project for security problems, risky packages and messy code, and get a short list of what to fix first.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, siteName: 'System Audit', type: 'website' },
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
    <html lang="en" suppressHydrationWarning className={`dark ${sans.variable} ${code.variable} ${headline.variable}`}>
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

        <SiteAnalytics />
      </body>
    </html>
  );
}
