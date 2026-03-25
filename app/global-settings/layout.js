/** @type {import('next').Metadata} */
export const metadata = {
  title: "CyberCube | Global Settings",
}

/** Server-only root layout: no React imports so this file is never treated as a Client Component (Next.js 16). */
export default function GlobalSettingsLayout({ children }) {
  return children
}
