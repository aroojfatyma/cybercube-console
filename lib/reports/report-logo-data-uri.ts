import fs from "fs"
import path from "path"

/** 1×1 transparent PNG — only used when no logo file exists under public/. */
const TINY_PNG_DATA_URI =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="

const PNG_CANDIDATES = ["cybercube-report-logo.png", "logo.png", "cyber-cube-logo.png"] as const
/** Full badge: correct print/PDF colors (#2d1f62 panel + gradients). Prefer over console wordmark. */
const SVG_BADGE = "cybercube-logo.svg" as const
/** Sidebar wordmark (white on transparent) — only when badge PNG/SVG are missing. */
const SVG_CONSOLE = "cybercube-logo-console.svg" as const

function readSvgDataUri(publicDir: string, filename: string): string | null {
  try {
    const svgPath = path.join(publicDir, filename)
    if (!fs.existsSync(svgPath)) return null
    const buf = fs.readFileSync(svgPath)
    if (buf.length === 0) return null
    return `data:image/svg+xml;base64,${buf.toString("base64")}`
  } catch {
    return null
  }
}

/**
 * Data URI for PDF report cover logos. PNG overrides, then badge SVG (brand
 * colors for print), then console wordmark SVG.
 */
export function getReportLogoDataUri(): string {
  const publicDir = path.join(process.cwd(), "public")
  for (const name of PNG_CANDIDATES) {
    try {
      const logoPath = path.join(publicDir, name)
      if (fs.existsSync(logoPath)) {
        const buf = fs.readFileSync(logoPath)
        if (buf.length > 0) {
          return `data:image/png;base64,${buf.toString("base64")}`
        }
      }
    } catch {
      //
    }
  }
  const badge = readSvgDataUri(publicDir, SVG_BADGE)
  if (badge) return badge
  const consoleSvg = readSvgDataUri(publicDir, SVG_CONSOLE)
  if (consoleSvg) return consoleSvg
  return TINY_PNG_DATA_URI
}

/**
 * CubeSight EASM PDF cover: always use the rounded CYBER CUBE badge
 * (`cybercube-logo.svg`) first so generic `public/*.png` files never replace it.
 */
export function getCubeSightReportLogoDataUri(): string {
  const publicDir = path.join(process.cwd(), "public")
  const badge = readSvgDataUri(publicDir, SVG_BADGE)
  if (badge) return badge
  return getReportLogoDataUri()
}
