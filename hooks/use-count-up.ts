"use client"

import { useEffect, useState, useRef } from "react"

/** Min ms between setState updates to avoid flooding the main thread (throttle to ~20fps during animation). */
const TICK_INTERVAL_MS = 50

/**
 * Animates from 0 (or previous value) to `target` over `duration` ms.
 * Returns the current value to display. When !enabled, returns target immediately.
 * Throttles setState to TICK_INTERVAL_MS so the dashboard stays responsive.
 */
export function useCountUp(
  target: number,
  options?: { duration?: number; enabled?: boolean }
): number {
  const { duration = 700, enabled = true } = options ?? {}
  const [display, setDisplay] = useState(0)
  const rafRef = useRef<number | null>(null)
  const valueRef = useRef(0)
  const lastSetRef = useRef(0)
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
      const prevDisplay = valueRef.current
      if (current !== prevDisplay) {
        const sinceLast = now - lastSetRef.current
        if (sinceLast >= TICK_INTERVAL_MS || t >= 1) {
          lastSetRef.current = now
          setDisplay(current)
        }
      }
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        setDisplay(target)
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
