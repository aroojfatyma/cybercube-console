import type { ReactNode } from "react"

/**
 * Renders AI summary strings that may use light markdown (**bold** headings, bullet lines).
 */
export function formatAiSummaryText(text: string): ReactNode[] {
  return text.split("\n").map((line, index) => {
    const trimmed = line.trim()
    if (!trimmed) return null

    const headingMatch = trimmed.match(/^\*\*(.+?)\*\*:?\s*$/)
    if (headingMatch) {
      return (
        <h4 key={index} className="text-foreground font-semibold text-sm mt-3 mb-1 first:mt-0">
          {headingMatch[1].replace(/:$/, "")}
        </h4>
      )
    }

    if (trimmed.startsWith("-") || trimmed.startsWith("•")) {
      const bulletText = trimmed.replace(/^[-•]\s*/, "").replace(/\*\*([^*]+)\*\*/g, "$1")
      return (
        <div key={index} className="flex items-start gap-2 my-1.5">
          <span className="mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
          <span className="text-sm text-foreground/90 leading-relaxed">{bulletText}</span>
        </div>
      )
    }

    const parts = trimmed.split(/(\*\*[^*]+\*\*)/g).map((segment, i) => {
      const boldMatch = segment.match(/\*\*([^*]+)\*\*/)
      if (boldMatch) return <strong key={i}>{boldMatch[1]}</strong>
      return segment
    })
    return (
      <p key={index} className="text-sm text-foreground/90 leading-relaxed my-1.5">
        {parts}
      </p>
    )
  })
}
