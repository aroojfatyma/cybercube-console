import puppeteer from "puppeteer"

export type HtmlToPdfOptions = {
  landscape?: boolean
}

/**
 * Converts full HTML document string to PDF buffer using Puppeteer.
 * Use for server-side report generation (e.g. executive summary, incident report).
 */
export async function htmlToPdfBuffer(
  html: string,
  options: HtmlToPdfOptions = {},
): Promise<Buffer> {
  const { landscape = false } = options
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  })
  try {
    const page = await browser.newPage()
    await page.setContent(html, {
      waitUntil: "domcontentloaded",
    })
    const pdf = await page.pdf({
      format: "A4",
      landscape,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    })
    return Buffer.from(pdf)
  } finally {
    await browser.close()
  }
}
