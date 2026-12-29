import type { MetadataRoute } from 'next';

/** Only the public pages belong in search results */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: ['/api/', '/dashboard', '/projects', '/scans', '/scanner', '/settings', '/reset-password'] } };
}
