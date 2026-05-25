"use client"

import { useState } from "react"
import {
  getCountryFlag,
  getCountryFlagImageUrl,
  getCountryFlagPngUrl,
} from "@/lib/organization-data"
import { cn } from "@/lib/utils"

type CountryFlagProps = {
  country: string
  /** ISO 3166-1 alpha-2 — skips name lookup when provided */
  code?: string
  size?: "sm" | "md"
  className?: string
}

const sizeClass = {
  sm: "h-3 w-4",
  md: "h-4 w-6",
} as const

type FlagSource = "svg" | "png" | "emoji"

export function CountryFlag({ country, code, size = "sm", className }: CountryFlagProps) {
  const emoji = getCountryFlag(country)
  const svgSrc = getCountryFlagImageUrl(country, code)
  const pngSrc = getCountryFlagPngUrl(country, size === "sm" ? 40 : 60, code)

  const [source, setSource] = useState<FlagSource>(() => {
    if (svgSrc) return "svg"
    if (pngSrc) return "png"
    return "emoji"
  })

  if (source === "emoji") {
    if (!emoji) return null
    return (
      <span
        className={cn("shrink-0 text-sm leading-none", sizeClass[size], className)}
        aria-hidden
      >
        {emoji}
      </span>
    )
  }

  const src = source === "svg" ? svgSrc : pngSrc
  if (!src) {
    if (!emoji) return null
    return (
      <span
        className={cn("shrink-0 text-sm leading-none", sizeClass[size], className)}
        aria-hidden
      >
        {emoji}
      </span>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- external flag CDN with emoji fallback
    <img
      src={src}
      alt=""
      aria-hidden
      width={size === "sm" ? 16 : 24}
      height={size === "sm" ? 12 : 18}
      decoding="async"
      referrerPolicy="no-referrer"
      className={cn(
        "shrink-0 rounded-[2px] border border-border/40 bg-muted/30 object-contain",
        sizeClass[size],
        className,
      )}
      onError={() => {
        if (source === "svg" && pngSrc) {
          setSource("png")
          return
        }
        setSource("emoji")
      }}
    />
  )
}
