"use client"

import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const isDark = resolvedTheme === "dark" || resolvedTheme === "cyber-cube"

  useEffect(() => {
    if (!mounted) return
    document.documentElement.classList.toggle("dark", isDark)
  }, [mounted, isDark])

  return (
    <button
      onClick={() => {
        const nextTheme = isDark ? "light" : "dark"
        setTheme(nextTheme)
        document.documentElement.classList.toggle("dark", nextTheme === "dark")
      }}
      className="w-10 h-10 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-400 flex items-center justify-center transition-all duration-300 hover:scale-110"
      aria-label="Toggle theme"
    >
      {mounted && (isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />)}
    </button>
  )
}
