'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import { Loader2, RefreshCw, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  BACKEND_AVAILABLE_EVENT,
  BACKEND_UNAVAILABLE_EVENT,
  getBackendUnavailable,
  getBackendUnavailableStatus,
  isBackendOutageStatus,
  isInternalServerStatus,
  markBackendAvailable,
  markBackendUnavailable,
  type BackendUnavailableDetail,
} from '@/lib/backend-availability'

const PROBE_INTERVAL_MS = 6_000
const OVERLAY_Z_INDEX = 2147483000

const REPAIR_STEPS = [
  'Checking systems',
  'Applying a fix',
  'Verifying connection',
] as const

function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )
}

async function probeBackend(): Promise<{ ok: boolean; status: number }> {
  try {
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('cybercube_token') ||
          localStorage.getItem('cyber_cube_auth_token')
        : null
    const response = await fetch('/api/proxy/auth/profile', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      cache: 'no-store',
    })

    if (isBackendOutageStatus(response.status)) {
      return { ok: false, status: response.status }
    }
    return { ok: true, status: response.status }
  } catch {
    return { ok: false, status: 0 }
  }
}

function copyForStatus(status: number | null) {
  if (isInternalServerStatus(status)) {
    return {
      title: "We're fixing an issue",
      description:
        "Some services are not responding right now. Our team is working on it. Please try again in a moment.",
    }
  }

  return {
    title: "We're fixing an issue",
    description:
      "Some services are temporarily unavailable while we update our systems. We'll have things back shortly.",
  }
}

function formatElapsed(seconds: number) {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')
  const s = (seconds % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

export function BackendUnavailableOverlay() {
  const isClient = useIsClient()
  const [visible, setVisible] = useState(() => getBackendUnavailable())
  const [retrying, setRetrying] = useState(false)
  const [lastStatus, setLastStatus] = useState<number | null>(() =>
    getBackendUnavailable() ? getBackendUnavailableStatus() : null,
  )
  const [visibleSince, setVisibleSince] = useState<number | null>(() =>
    getBackendUnavailable() ? Date.now() : null,
  )
  const [now, setNow] = useState(() => Date.now())
  const [stepIndex, setStepIndex] = useState(0)
  const [pointer, setPointer] = useState({ x: 50, y: 40 })
  const probingRef = useRef(false)
  const cardRef = useRef<HTMLDivElement>(null)

  const secondsVisible =
    visibleSince != null ? Math.max(0, Math.floor((now - visibleSince) / 1000)) : 0

  const silentProbe = useCallback(async () => {
    if (probingRef.current) return
    probingRef.current = true
    try {
      const result = await probeBackend()
      if (result.ok) {
        markBackendAvailable()
        window.location.reload()
        return
      }
      const status = result.status || 502
      setLastStatus(status)
      markBackendUnavailable(status)
    } finally {
      probingRef.current = false
    }
  }, [])

  const handleTryAgain = useCallback(() => {
    if (retrying) return
    setRetrying(true)
    window.location.reload()
  }, [retrying])

  const handlePointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const card = cardRef.current
    if (!card) return
    const rect = card.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * 100
    const y = ((event.clientY - rect.top) / rect.height) * 100
    setPointer({ x, y })
  }, [])

  useEffect(() => {
    const onUnavailable = (event: Event) => {
      const detail = (event as CustomEvent<BackendUnavailableDetail>).detail
      setLastStatus(detail?.status ?? 502)
      setVisible(true)
      setVisibleSince((prev) => prev ?? Date.now())
    }
    const onAvailable = () => {
      setVisible(false)
      setRetrying(false)
      setVisibleSince(null)
    }

    window.addEventListener(BACKEND_UNAVAILABLE_EVENT, onUnavailable)
    window.addEventListener(BACKEND_AVAILABLE_EVENT, onAvailable)
    return () => {
      window.removeEventListener(BACKEND_UNAVAILABLE_EVENT, onUnavailable)
      window.removeEventListener(BACKEND_AVAILABLE_EVENT, onAvailable)
    }
  }, [])

  useEffect(() => {
    if (!visible) return

    const html = document.documentElement
    const body = document.body
    const appRoot = document.getElementById('cybercube-app-root')
    const scrollY = window.scrollY

    const previousHtmlOverflow = html.style.overflow
    const previousBodyOverflow = body.style.overflow
    const previousBodyPosition = body.style.position
    const previousBodyTop = body.style.top
    const previousBodyWidth = body.style.width
    const previousBodyPaddingRight = body.style.paddingRight
    const previousAppFilter = appRoot?.style.filter ?? ''
    const previousAppWebkitFilter = appRoot?.style.getPropertyValue('-webkit-filter') ?? ''
    const previousAppTransform = appRoot?.style.transform ?? ''
    const previousAppPointerEvents = appRoot?.style.pointerEvents ?? ''

    const scrollbarGap = window.innerWidth - html.clientWidth

    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.width = '100%'
    html.classList.add('outage-overlay-open')
    body.classList.add('outage-overlay-open')
    if (scrollbarGap > 0) {
      body.style.paddingRight = `${scrollbarGap}px`
    }

    // Direct inline blur so it always applies even if CSS is overridden.
    if (appRoot) {
      appRoot.style.filter = 'blur(12px)'
      appRoot.style.setProperty('-webkit-filter', 'blur(12px)')
      appRoot.style.transform = 'scale(1.015)'
      appRoot.style.pointerEvents = 'none'
    }

    const blockScroll = (event: Event) => {
      event.preventDefault()
    }

    window.addEventListener('wheel', blockScroll, { passive: false })
    window.addEventListener('touchmove', blockScroll, { passive: false })

    const tick = window.setInterval(() => {
      setNow(Date.now())
    }, 1000)

    const steps = window.setInterval(() => {
      setStepIndex((i) => (i + 1) % REPAIR_STEPS.length)
    }, 2200)

    const probe = window.setInterval(() => {
      void silentProbe()
    }, PROBE_INTERVAL_MS)

    const initial = window.setTimeout(() => {
      void silentProbe()
    }, 2_500)

    return () => {
      if (appRoot) {
        appRoot.style.filter = previousAppFilter
        appRoot.style.setProperty('-webkit-filter', previousAppWebkitFilter)
        appRoot.style.transform = previousAppTransform
        appRoot.style.pointerEvents = previousAppPointerEvents
      }

      html.style.overflow = previousHtmlOverflow
      body.style.overflow = previousBodyOverflow
      body.style.position = previousBodyPosition
      body.style.top = previousBodyTop
      body.style.width = previousBodyWidth
      body.style.paddingRight = previousBodyPaddingRight
      html.classList.remove('outage-overlay-open')
      body.classList.remove('outage-overlay-open')
      window.scrollTo(0, scrollY)

      window.removeEventListener('wheel', blockScroll)
      window.removeEventListener('touchmove', blockScroll)

      window.clearInterval(tick)
      window.clearInterval(steps)
      window.clearInterval(probe)
      window.clearTimeout(initial)
    }
  }, [visible, silentProbe])

  if (!isClient || !visible) return null

  const copy = copyForStatus(lastStatus)

  return createPortal(
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="backend-unavailable-title"
      aria-describedby="backend-unavailable-desc"
      className="outage-overlay fixed inset-0 flex items-center justify-center overflow-hidden overscroll-none p-4 sm:p-6"
      style={{ zIndex: OVERLAY_Z_INDEX }}
    >
      <div className="outage-overlay-backdrop absolute inset-0" aria-hidden />
      {/* Catch clicks / scrolls so nothing underneath is interactive */}
      <div className="absolute inset-0" aria-hidden />
      <div
        ref={cardRef}
        onPointerMove={handlePointerMove}
        className="outage-overlay-card outage-overlay-card-surface relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border backdrop-blur-xl"
      >
        {/* Interactive pointer glow */}
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            background: `radial-gradient(420px circle at ${pointer.x}% ${pointer.y}%, rgba(124, 92, 255, 0.2), transparent 55%)`,
          }}
        />

        <div className="relative px-7 pb-9 pt-9 sm:px-10 sm:pb-10 sm:pt-10">
          <div className="outage-overlay-brand mb-8 flex items-center justify-center gap-4">
            <Image
              src="/cybercube-logo-console.svg"
              alt="CyberCube"
              width={199}
              height={84}
              className="h-10 w-auto sm:h-11"
              priority
            />
            <span className="h-8 w-px shrink-0 bg-[#3a2b63]" aria-hidden />
            <Image
              src="/saudi-tech-ar-01.svg"
              alt="Saudi Tech"
              width={156}
              height={80}
              className="h-10 w-auto sm:h-11"
              priority
            />
          </div>

          {/* Animated repair visual */}
          <div className="relative mx-auto mb-7 flex h-28 w-28 items-center justify-center">
            <div className="outage-pulse-ring absolute inset-2 rounded-full border border-[#7c5bc8]/30" />
            <div
              className="outage-pulse-ring absolute inset-2 rounded-full border border-[#7c5bc8]/15"
              style={{ animationDelay: '0.8s' }}
            />
            <div className="outage-orbit absolute inset-0 rounded-full border border-dashed border-[#7c5bc8]/30" />
            <div className="outage-orbit-rev absolute inset-3 rounded-full border border-[#6f4ab1]/20" />
            <div className="absolute inset-[22px] rounded-full bg-[#6f4ab1]/15 blur-md" />
            <div className="outage-overlay-icon-shell relative flex h-14 w-14 items-center justify-center rounded-2xl border">
              <Wrench className="h-6 w-6 text-[#a78bfa] transition-transform duration-700" />
              <span className="absolute -right-1 -top-1 flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7c5bc8]/60 opacity-70" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-[#7c5bc8]" />
              </span>
            </div>
            {/* Orbiting dots */}
            <span className="outage-orbit absolute inset-0">
              <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 rounded-full bg-[#a78bfa] shadow-[0_0_10px_rgba(124,92,255,0.85)]" />
            </span>
            <span className="outage-orbit-rev absolute inset-3">
              <span className="absolute bottom-0 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#8c70d2]" />
            </span>
          </div>

          <div className="text-center">
            <h1
              id="backend-unavailable-title"
              className="outage-title-shimmer text-2xl font-semibold tracking-tight sm:text-[1.75rem]"
            >
              {copy.title}
            </h1>
            <p
              id="backend-unavailable-desc"
              className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#c1b3dd] sm:text-[0.95rem]"
              style={{ animation: 'outage-fade-up 0.6s 0.12s both' }}
            >
              {copy.description}
            </p>
          </div>

          {/* Live repair steps */}
          <div className="outage-overlay-panel mx-auto mt-8 max-w-md rounded-2xl border p-4 sm:p-5">
            <div className="flex items-center justify-between gap-4 px-1 text-xs">
              <div className="flex min-w-0 items-center gap-3 text-[#c1b3dd]">
                <span className="flex shrink-0 gap-1">
                  <span className="outage-dot h-1.5 w-1.5 rounded-full bg-[#7c5bc8]" style={{ animationDelay: '0ms' }} />
                  <span className="outage-dot h-1.5 w-1.5 rounded-full bg-[#7c5bc8]" style={{ animationDelay: '160ms' }} />
                  <span className="outage-dot h-1.5 w-1.5 rounded-full bg-[#7c5bc8]" style={{ animationDelay: '320ms' }} />
                </span>
                <span className="truncate font-medium text-[#f4efff]">{REPAIR_STEPS[stepIndex]}</span>
              </div>
              <span className="shrink-0 rounded-full border border-[#3a2b63] bg-[#35275f] px-2.5 py-1 tabular-nums text-[#c1b3dd]">
                {formatElapsed(secondsVisible)}
              </span>
            </div>

            <div className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-[#2a1f4b]">
              <div className="outage-progress-bar absolute inset-y-0 w-1/3 rounded-full bg-linear-to-r from-transparent via-[#7c5bc8] to-transparent" />
            </div>

            <div className="mt-4 flex justify-between gap-2">
              {REPAIR_STEPS.map((step, index) => {
                const isActive = index === stepIndex
                return (
                  <button
                    key={step}
                    type="button"
                    className={cn(
                      'outage-step flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-[11px] leading-tight transition-all',
                      isActive
                        ? 'scale-[1.02] border-[#7c5bc8]/50 bg-[#6f4ab1]/25 text-[#f4efff]'
                        : 'border-[#3a2b63] bg-[#221a3d]/50 text-[#c1b3dd]/80 hover:border-[#7c5bc8]/35 hover:bg-[#6f4ab1]/10 hover:text-[#f4efff]',
                    )}
                    onClick={() => setStepIndex(index)}
                  >
                    {isActive ? (
                      <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[#a78bfa]" />
                    ) : null}
                    <span className="truncate">{step}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-8 flex justify-center">
            <Button
              size="lg"
              className="outage-retry-btn group gap-2 rounded-2xl border border-primary/25 bg-primary px-9 text-primary-foreground shadow-[0_18px_40px_-24px_hsl(var(--primary))] hover:bg-primary/90"
              disabled={retrying}
              onClick={handleTryAgain}
            >
              {retrying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 transition-transform duration-500 group-hover:rotate-180" />
              )}
              Reload page
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
