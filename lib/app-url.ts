/**
 * Current app (console) base URL for invite links and email logo.
 * In the browser this is the page origin; for SSR/API routes use DRP_BE_URL if set.
 */
export function getFrontendBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return process.env.DRP_BE_URL?.replace(/\/$/, '') || '';
}
