import puppeteerCore from "puppeteer-core"
import chromium from "@sparticuz/chromium"

export type HtmlToPdfOptions = {
  landscape?: boolean
  /** Wait for webfonts (e.g. Cairo for Arabic PDF). */
  waitForFonts?: boolean
  /** Wait briefly for HTML images to either load or error before rendering the PDF. */
  waitForImages?: boolean
  /**
   * When true (default), CSS `@page` size wins over `format` (recommended for A4 HTML).
   * Setting false forces `format` + margins only and can letterbox or scale content oddly.
   */
  preferCSSPageSize?: boolean
  /**
   * Per-page PDF margins (Chromium applies to every sheet when content breaks across pages).
   * Use for long tables so continuation pages get top/bottom spacing. Defaults to 0 (full-bleed).
   */
  pageMargins?: {
    top?: string
    right?: string
    bottom?: string
    left?: string
  }
  /**
   * Chromium prints header/footer on every PDF page (separate from document HTML).
   * Use for multi-page tables where inline HTML footers only appear once.
   * Requires sufficient bottom margin — increase pageMargins.bottom when enabling.
   */
  pdfHeaderFooter?: {
    display: boolean
    headerTemplate?: string
    footerTemplate?: string
  }
}

const defaultMargin = { top: "0", right: "0", bottom: "0", left: "0" } as const

function resolvePdfMargin(options: HtmlToPdfOptions) {
  const m = options.pageMargins
  if (!m) {
    return { ...defaultMargin }
  }
  return {
    top: m.top ?? defaultMargin.top,
    right: m.right ?? defaultMargin.right,
    bottom: m.bottom ?? defaultMargin.bottom,
    left: m.left ?? defaultMargin.left,
  }
}

/**
 * Converts full HTML document string to PDF buffer using Puppeteer.
 * Uses @sparticuz/chromium on Linux (e.g. AWS Amplify). On Windows/Mac uses full puppeteer's bundled Chrome.
 */
export async function htmlToPdfBuffer(
  html: string,
  options: HtmlToPdfOptions = {},
): Promise<Buffer> {
  const {
    landscape = false,
    waitForFonts = false,
    waitForImages = false,
    pdfHeaderFooter,
    preferCSSPageSize = true,
  } = options
  const margin = resolvePdfMargin(options)
  const useHeaderFooter = Boolean(
    pdfHeaderFooter?.display &&
      typeof pdfHeaderFooter.footerTemplate === "string" &&
      pdfHeaderFooter.footerTemplate.length > 0,
  )
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: "domcontentloaded" })
    if (waitForFonts) {
      try {
        await page.evaluate(() => document.fonts?.ready)
      } catch {
        //
      }
      await new Promise((r) => setTimeout(r, 2500))
    }
    if (waitForImages) {
      try {
        await page.evaluate(async () => {
          const images = Array.from(document.images)
          if (images.length === 0) return

          await Promise.all(
            images.map(
              (img) =>
                new Promise<void>((resolve) => {
                  if (img.complete) {
                    resolve()
                    return
                  }

                  const done = () => {
                    img.removeEventListener("load", done)
                    img.removeEventListener("error", done)
                    resolve()
                  }

                  img.addEventListener("load", done, { once: true })
                  img.addEventListener("error", done, { once: true })
                  window.setTimeout(done, 5000)
                }),
            ),
          )
        })
      } catch {
        //
      }
    }
    // Default 800×600 makes %-width layouts narrow; match ~A4 width so content fills the print area.
    const pdfViewportWidth = 1200
    await page.setViewport({
      width: pdfViewportWidth,
      height: Math.ceil((pdfViewportWidth * 297) / 210),
      deviceScaleFactor: 1,
    })
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize,
      margin,
      landscape,
      ...(useHeaderFooter
        ? {
            displayHeaderFooter: true as const,
            headerTemplate: pdfHeaderFooter?.headerTemplate ?? "<span></span>",
            footerTemplate: pdfHeaderFooter!.footerTemplate!,
          }
        : {}),
    })
    return Buffer.from(pdf)
  } finally {
    await browser.close()
  }
}

async function launchBrowser(): Promise<Awaited<ReturnType<typeof puppeteerCore.launch>>> {
  // Use @sparticuz/chromium on Linux (Amplify, Lambda, etc.). On Windows/Mac/WSL use full puppeteer's bundled Chrome.
  const useServerlessChromium = process.platform === "linux" && !process.env.WSL_DISTRO_NAME

  if (useServerlessChromium) {
    const executablePath = await chromium.executablePath()
    return puppeteerCore.launch({
      args: chromium.args ?? ["--no-sandbox", "--disable-setuid-sandbox"],
      executablePath,
      headless: (chromium as { headless?: boolean }).headless ?? true,
    })
  }

  const puppeteer = await import("puppeteer")
  return puppeteer.default.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  })
}
