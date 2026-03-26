/** @type {import('next').Metadata} */
export const metadata = {
  title: "CyberCube | Digital Risk Protection",
}

/** Server-only root layout: no React imports so this file is never treated as a Client Component (Next.js 16). */
export default function CubeXLayout({ children }) {
  return children
}
