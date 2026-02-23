"use client"

import { useEffect, useState, useRef } from "react"

/**
 * Animates from 0 (or previous value) to `target` over `duration` ms.
 * Returns the current value to display. When !enabled, returns target immediately.
 */
export function useCountUp(
  target: number,
  options?: { duration?: number; enabled?: boolean }
): number {
  const { duration = 700, enabled = true } = options ?? {}
  const [display, setDisplay] = useState(0)
  const rafRef = useRef<number | null>(null)
  const valueRef = useRef(0)
  valueRef.current = display

  useEffect(() => {
    if (!enabled) {
      setDisplay(target)
      return
    }
    const startValue = valueRef.current
    const startTime = performance.now()

    const tick = (now: number) => {
      const elapsed = now - startTime
      const t = Math.min(elapsed / duration, 1)
      const eased = 1 - (1 - t) ** 4
      const current = Math.round(startValue + (target - startValue) * eased)
      setDisplay(current)
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick)
      }
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
    }
  }, [target, enabled, duration])

  useEffect(() => {
    if (!enabled) setDisplay(target)
  }, [target, enabled])

  return display
}
