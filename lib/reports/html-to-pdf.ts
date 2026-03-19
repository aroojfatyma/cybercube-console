import puppeteerCore from "puppeteer-core"
import chromium from "@sparticuz/chromium"

export type HtmlToPdfOptions = {
  landscape?: boolean
  /** Wait for webfonts (e.g. Cairo for Arabic PDF). */
  waitForFonts?: boolean
}

const pdfOptions = {
  format: "A4" as const,
  printBackground: true,
  preferCSSPageSize: true,
  margin: { top: "0" as const, right: "0" as const, bottom: "0" as const, left: "0" as const },
}

/**
 * Converts full HTML document string to PDF buffer using Puppeteer.
 * Uses @sparticuz/chromium on Linux (e.g. AWS Amplify). On Windows/Mac uses full puppeteer's bundled Chrome.
 */
export async function htmlToPdfBuffer(
  html: string,
  options: HtmlToPdfOptions = {},
): Promise<Buffer> {
  const { landscape = false, waitForFonts = false } = options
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
    const pdf = await page.pdf({
      ...pdfOptions,
      landscape,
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
