const ALLOWED_TAGS = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "code",
  "div",
  "em",
  "figcaption",
  "figure",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "i",
  "img",
  "li",
  "ol",
  "p",
  "pre",
  "span",
  "strong",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "ul",
])

const GLOBAL_ALLOWED_ATTRS = new Set<string>()
const TAG_ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "title", "target", "rel"]),
  img: new Set(["src", "alt", "title", "width", "height"]),
}

function isSafeUrl(value: string): boolean {
  try {
    const url = new URL(value, window.location.origin)
    return ["http:", "https:", "mailto:"].includes(url.protocol)
  } catch {
    return false
  }
}

function stripDangerousHtml(html: string): string {
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son\w+=("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(href|src)=["']?\s*javascript:[^"'\s>]*/gi, "")
}

export function sanitizeArticleHtml(html: string): string {
  if (!html) return ""

  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return stripDangerousHtml(html)
  }

  const parser = new DOMParser()
  const document = parser.parseFromString(html, "text/html")

  document.body.querySelectorAll("*").forEach((element) => {
    const tagName = element.tagName.toLowerCase()

    if (!ALLOWED_TAGS.has(tagName)) {
      element.replaceWith(...Array.from(element.childNodes))
      return
    }

    Array.from(element.attributes).forEach((attribute) => {
      const attrName = attribute.name.toLowerCase()
      const allowedAttrs = TAG_ALLOWED_ATTRS[tagName]
      const isAllowed = GLOBAL_ALLOWED_ATTRS.has(attrName) || allowedAttrs?.has(attrName)

      if (!isAllowed || attrName.startsWith("on")) {
        element.removeAttribute(attribute.name)
        return
      }

      if ((attrName === "href" || attrName === "src") && !isSafeUrl(attribute.value)) {
        element.removeAttribute(attribute.name)
      }
    })

    if (tagName === "a") {
      element.setAttribute("target", "_blank")
      element.setAttribute("rel", "noopener noreferrer")
    }
  })

  return document.body.innerHTML
}
