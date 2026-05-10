import fs from "fs"
import path from "path"

/** 1×1 transparent PNG — only used when no logo file exists under public/. */
const TINY_PNG_DATA_URI =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="

const PNG_CANDIDATES = ["cybercube-report-logo.png", "logo.png", "cyber-cube-logo.png"] as const
/** Same file as CubeX reports in drp-be — console branding when no PNG is present. */
const SVG_CANDIDATE = "cybercube-logo-console.svg" as const

/**
 * Data URI for PDF report cover logos. Checks `public/` for PNGs first, then
 * `cybercube-logo-console.svg` (matches CubeX / console branding).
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
  try {
    const svgPath = path.join(publicDir, SVG_CANDIDATE)
    if (fs.existsSync(svgPath)) {
      const buf = fs.readFileSync(svgPath)
      if (buf.length > 0) {
        return `data:image/svg+xml;base64,${buf.toString("base64")}`
      }
    }
  } catch {
    //
  }
  return TINY_PNG_DATA_URI
}
