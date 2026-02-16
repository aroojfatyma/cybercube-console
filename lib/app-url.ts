/**
 * Current app (console) base URL for invite links and email logo.
 * In the browser this is the page origin; for SSR/API routes use NEXT_PUBLIC_APP_URL if set.
 */
export function getFrontendBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || '';
}
