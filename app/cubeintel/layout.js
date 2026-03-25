/** @type {import('next').Metadata} */
export const metadata = {
  title: "CyberCube | Cyber Threat Intelligence",
}

/** Server-only root layout: no React imports so this file is never treated as a Client Component (Next.js 16). */
export default function CubeIntelLayout({ children }) {
  return children
}
