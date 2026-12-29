import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';

// Next.js only reads .env files next to this app, but ours lives at the monorepo root.
// Variables that are already set take precedence.
const rootEnvFile = resolve(process.cwd(), '../../.env');
if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

const isDev = process.env.NODE_ENV !== 'production';

// Next.js and the theme script in the layout use inline scripts, hence 'unsafe-inline'
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://*.statcounter.com${isDev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.statcounter.com",
  "font-src 'self'",
  `connect-src 'self' https://*.statcounter.com${isDev ? ' ws:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@ai-scanner/shared', '@ai-scanner/parser', '@ai-scanner/security', '@ai-scanner/scanner-core', '@ai-scanner/reports'],
  env: {
    // Vercel refuses request bodies over 4.5 MB
    MAX_UPLOAD_MB: process.env.VERCEL ? '4' : '50',
  },
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        // Keeps scan addresses out of what other sites see
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
      ],
    },
    // Private data must not stay in any cache
    { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
  ],
};

export default nextConfig;
