/** Calls one of our own API routes. Returns its data, or throws with a message fit to show. */
export async function api<T = any>(path: string, options: { method?: string; json?: unknown; form?: FormData } = {}): Promise<T> {
  const { method, json, form } = options;
  let body: any;
  let isTooLarge = false;
  try {
    const res = await fetch(path, {
      method: method ?? (json || form ? 'POST' : 'GET'),
      headers: json ? { 'Content-Type': 'application/json' } : undefined,
      body: json ? JSON.stringify(json) : form,
    });
    // The host can refuse a big upload before it reaches the app, and does not answer in JSON
    if (res.status === 413 && !res.headers.get('content-type')?.includes('json')) isTooLarge = true;
    else body = await res.json();
  } catch {
    throw new Error('The server could not be reached. Check your connection and try again.');
  }
  if (isTooLarge) throw new Error('That file is too large to upload here. Scan the project from its GitHub link instead.');
  if (!body.success) throw new Error(body.error || 'Something went wrong. Try again.');
  return body.data;
}

/** Only allows paths on this site, so a crafted link can't send people elsewhere after sign-in */
export function safeRedirect(target: string | null): string {
  if (!target || !target.startsWith('/')) return '/dashboard';
  const url = new URL(target, 'http://localhost');
  // Dots in the path can still collapse to //host, which browsers treat as another site
  if (url.origin !== 'http://localhost' || url.pathname.startsWith('//')) return '/dashboard';
  return url.pathname + url.search;
}
