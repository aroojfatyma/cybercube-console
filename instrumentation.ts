/**
 * Next.js instrumentation hook — runs once when the server process starts, before
 * any request is handled. Used here to configure TLS behaviour for the drp-be
 * backend.
 *
 * The drp-be backend is frequently reachable only by IP (e.g. https://51.21.168.24),
 * whose TLS certificate cannot list the IP as a subject alternative name. Node's
 * fetch therefore rejects the handshake and every proxied API call fails with
 * "Network error: Unable to reach API server ...".
 *
 * When the backend is such a host (or DRP_BE_INSECURE_TLS=true), we disable TLS
 * certificate verification for outbound server-side requests. Node's built-in fetch
 * offers no reliable per-host override, so this is process-wide; only ever point the
 * backend at a bare IP over https in dev/staging, never in production.
 */
export async function register() {
  // Only relevant to the Node.js server runtime (not edge / browser bundles).
  if (process.env.NEXT_RUNTIME !== 'nodejs') return

  const { shouldSkipDrpBeTlsVerification } = await import('./lib/api-config')

  if (shouldSkipDrpBeTlsVerification()) {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
    console.warn(
      '[instrumentation] TLS certificate verification is DISABLED for outbound ' +
        'requests because the drp-be backend is an IP-based https host or ' +
        'DRP_BE_INSECURE_TLS=true. Do not use this configuration in production.'
    )
  }
}
