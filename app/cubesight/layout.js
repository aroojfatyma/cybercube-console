/** @type {import('next').Metadata} */
export const metadata = {
  title: "CyberCube | External Attack Surface Management",
}

/** Server-only root layout: no React imports so this file is never treated as a Client Component (Next.js 16). */
export default function CubeSightLayout({ children }) {
  return children
}
