import { PDFDocument } from "pdf-lib"

/**
 * Concatenates PDFs in order into a single buffer (e.g. cover PDF + body PDF).
 */
export async function mergePdfBuffers(buffers: Buffer[]): Promise<Buffer> {
  const merged = await PDFDocument.create()
  for (const buf of buffers) {
    const doc = await PDFDocument.load(buf)
    const copied = await merged.copyPages(doc, doc.getPageIndices())
    copied.forEach((p) => merged.addPage(p))
  }
  const out = await merged.save()
  return Buffer.from(out)
}
