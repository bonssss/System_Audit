import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

const config = [
  { ignores: ['.next/**', 'next-env.d.ts'] },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    rules: {
      // API data is loosely typed in many places; tightening that is a project of its own
      '@typescript-eslint/no-explicit-any': 'off',
      // The pictures are small, already compressed and mostly moved by CSS
      '@next/next/no-img-element': 'off',
    },
  },
];

export default config;
