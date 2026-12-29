import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';

// Next.js only reads .env files next to this app, but ours lives at the monorepo root.
// Variables that are already set take precedence.
const rootEnvFile = resolve(process.cwd(), '../../.env');
if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    '@ai-scanner/shared',
    '@ai-scanner/parser',
    '@ai-scanner/security',
    '@ai-scanner/scanner-core',
    '@ai-scanner/ai',
    '@ai-scanner/reports',
  ],
  experimental: {
    serverActions: {
      bodySizeLimit: '50mb',
    },
  },
};

export default nextConfig;
