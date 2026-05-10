"use client"

import { useEffect, useRef, useState, useMemo } from "react"
import { COUNTRIES } from "@/lib/organization-data"

const REGION_META: Record<string, { name: string; latLng: [number, number] }> = {
  north_america: { name: "North America", latLng: [40, -100] },
  south_america: { name: "South America", latLng: [-15, -55] },
  europe: { name: "Europe", latLng: [50, 10] },
  africa: { name: "Africa", latLng: [5, 20] },
  middle_east: { name: "Middle East", latLng: [30, 45] },
  asia: { name: "Asia", latLng: [35, 100] },
  oceania: { name: "Oceania", latLng: [-25, 135] },
}

declare global {
  interface Window {
    jQuery?: (selector: string | Element) => unknown
    mouseX?: number
    mouseY?: number
  }
}

const REGION_NAME_TO_KEY: Record<string, string> = {
  "North America": "north_america",
  "Europe": "europe",
  "Latin America & Caribbean": "south_america",
  "Sub-Saharan Africa": "africa",
  "Middle East & North Africa (MENA)": "middle_east",
  "Gulf Cooperation Council (GCC)": "middle_east",
  "Asia-Pacific (APAC)": "asia",
  "Central Asia": "asia",
}

const nameToCode = (() => {
  const m = new Map<string, string>()
  COUNTRIES.forEach((c) => {
    m.set(c.name.toLowerCase(), c.code)
    m.set(c.code.toUpperCase(), c.code)
  })
  return (value: string): string | null => {
    const v = value?.trim()
    if (!v) return null
    const byName = m.get(v.toLowerCase())
    if (byName) return byName
    if (v.length === 2) return v.toUpperCase()
    return null
  }
})()

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve()
      return
    }
    const script = document.createElement("script")
    script.src = src
    script.onload = () => resolve()
    script.onerror = reject
    document.head.appendChild(script)
  })
}

const POLL_MS = 50
const POLL_TIMEOUT_MS = 10000

/** Resolve only when jQuery.fn.vectorMap is actually available (script has run). */
function waitForPlugin(): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now()
    const go = () => {
      const jq = (window as unknown as { jQuery?: { fn?: { vectorMap?: unknown } } }).jQuery
      if (typeof jq?.fn?.vectorMap === "function") {
        resolve()
        return
      }
      if (Date.now() - start >= POLL_TIMEOUT_MS) {
        reject(new Error("jVectorMap plugin did not become available"))
        return
      }
      setTimeout(go, POLL_MS)
    }
    go()
  })
}

/** Resolve only when the named map is registered (world script has run and called addMap). jVectorMap 2.x stores maps on jvm.Map.maps. */
function waitForMap(mapName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now()
    const go = () => {
      const jvm = (window as unknown as { jvm?: { Map?: { maps?: Record<string, unknown> } } }).jvm
      const maps = jvm?.Map?.maps
      if (maps && typeof maps[mapName] !== "undefined") {
        resolve()
        return
      }
      if (Date.now() - start >= POLL_TIMEOUT_MS) {
        reject(new Error(`jVectorMap map "${mapName}" did not become available`))
        return
      }
      setTimeout(go, POLL_MS)
    }
    go()
  })
}

function loadCss(href: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`link[href="${href}"]`)) {
      resolve()
      return
    }
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = href
    link.onload = () => resolve()
    link.onerror = reject
    document.head.appendChild(link)
  })
}

function formatNumber(num: number): string {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M"
  if (num >= 1000) return (num / 1000).toFixed(0) + "K"
  return num.toString()
}

const tooltipCountryDataRef = { current: {} as Record<string, { name: string; attacks: number }> }

function showCountryTooltip(code: string, event: { pageX: number; pageY: number }) {
  const country = tooltipCountryDataRef.current[code]
  const tooltip = document.getElementById("threat-landscape-map-tooltip")
  if (!country || !tooltip) {
    hideTooltip()
    return
  }
  tooltip.innerHTML = `
    <div class="map-tooltip-content">
      <div class="tooltip-country">${country.name}</div>
      <div class="tooltip-count">${country.attacks.toLocaleString()}</div>
      <div class="tooltip-label">threat incidents</div>
    </div>
  `
  tooltip.classList.add("visible")
  positionTooltip(event.pageX, event.pageY, tooltip)
}

function showRegionTooltip(
  marker: { name: string; attacks: number },
  event: { pageX: number; pageY: number }
) {
  const tooltip = document.getElementById("threat-landscape-map-tooltip")
  if (!tooltip) return
  tooltip.innerHTML = `
    <div class="map-tooltip-content">
      <div class="tooltip-country">${marker.name}</div>
      <div class="tooltip-count">${marker.attacks.toLocaleString()}</div>
      <div class="tooltip-label">total attacks in region</div>
    </div>
  `
  tooltip.classList.add("visible")
  positionTooltip(event.pageX, event.pageY, tooltip)
}

function positionTooltip(x: number, y: number, tooltip: HTMLElement) {
  const offset = 15
  const tooltipRect = tooltip.getBoundingClientRect()
  const windowWidth = window.innerWidth
  const windowHeight = window.innerHeight
  let left = x + offset
  let top = y + offset
  if (left + tooltipRect.width > windowWidth - 20) left = x - tooltipRect.width - offset
  if (top + tooltipRect.height > windowHeight - 20) top = y - tooltipRect.height - offset
  tooltip.style.left = `${left}px`
  tooltip.style.top = `${top}px`
}

function hideTooltip() {
  const tooltip = document.getElementById("threat-landscape-map-tooltip")
  if (tooltip) tooltip.classList.remove("visible")
}

type MarkerItem = { name: string; latLng: [number, number]; attacks: number; key: string }

function createCustomMarkers(
  mapObject: { latLngToPoint: (lat: number, lng: number) => { x: number; y: number } },
  markers: MarkerItem[]
) {
  const container = document.getElementById("threat-landscape-region-markers")
  if (!container) return
  container.innerHTML = ""

  markers.forEach((marker, index) => {
    const point = mapObject.latLngToPoint(marker.latLng[0], marker.latLng[1])
    const markerEl = document.createElement("div")
    markerEl.className = "region-marker"
    markerEl.dataset.index = String(index)
    markerEl.style.left = `${point.x}px`
    markerEl.style.top = `${point.y}px`
    markerEl.innerHTML = `
      <div class="marker-glow"></div>
      <div class="marker-badge">
        <span class="marker-count">${formatNumber(marker.attacks)}</span>
      </div>
      <div class="marker-label">${marker.name}</div>
    `
    markerEl.addEventListener("mouseenter", () => {
      const rect = container.getBoundingClientRect()
      showRegionTooltip(marker, {
        pageX: rect.left + point.x,
        pageY: rect.top + point.y,
      })
    })
    markerEl.addEventListener("mouseleave", () => {
      hideTooltip()
    })
    container.appendChild(markerEl)
    markerEl.style.opacity = "0"
    markerEl.style.transform = "translate(-50%, -50%) scale(0.5)"
    setTimeout(() => {
      markerEl.style.transition = "opacity 0.5s ease, transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)"
      markerEl.style.opacity = "1"
      markerEl.style.transform = "translate(-50%, -50%) scale(1)"
    }, 300 + index * 150)
  })
}

function updateMarkerPositions(
  mapObject: { latLngToPoint: (lat: number, lng: number) => { x: number; y: number } },
  markers: MarkerItem[]
) {
  const container = document.getElementById("threat-landscape-region-markers")
  if (!container) return
  container.querySelectorAll(".region-marker").forEach((el, index) => {
    const marker = markers[index]
    if (!marker) return
    const point = mapObject.latLngToPoint(marker.latLng[0], marker.latLng[1])
    ;(el as HTMLElement).style.left = `${point.x}px`
    ;(el as HTMLElement).style.top = `${point.y}px`
  })
}

function buildMapData(claimsByCountry: Array<{ country: string; count: number }>) {
  type CountryInfo = { name: string; attacks: number; region: string }
  type RegionInfo = { name: string; attacks: number; latLng: [number, number] }

  const codeToCountry = new Map<string, CountryInfo>()
  const regionKeyToSum = new Map<string, number>()

  if (claimsByCountry.length === 0) {
    tooltipCountryDataRef.current = {}
    return { countryData: {}, regionData: {} }
  }

  const codeToRegion = new Map<string, string>()
  COUNTRIES.forEach((c) => {
    const key = REGION_NAME_TO_KEY[c.region] ?? c.region.toLowerCase().replace(/\s+/g, "_")
    codeToRegion.set(c.code, key)
  })

  claimsByCountry.forEach(({ country: raw, count }) => {
    const code = nameToCode(raw)
    if (!code) return
    const regionKey = codeToRegion.get(code) ?? "other"
    const name = COUNTRIES.find((c) => c.code === code)?.name ?? raw
    codeToCountry.set(code, { name, attacks: count, region: regionKey })
    regionKeyToSum.set(regionKey, (regionKeyToSum.get(regionKey) ?? 0) + count)
  })

  const countryData: Record<string, { name: string; attacks: number; region: string }> = {}
  codeToCountry.forEach((v, k) => {
    countryData[k] = v
  })
  // Ensure every known country has an entry so tooltips show "0" when they have no claims
  COUNTRIES.forEach((c) => {
    if (!countryData[c.code]) {
      const regionKey = codeToRegion.get(c.code) ?? "other"
      countryData[c.code] = { name: c.name, attacks: 0, region: regionKey }
    }
  })
  tooltipCountryDataRef.current = Object.fromEntries(
    Object.entries(countryData).map(([code, d]) => [code, { name: d.name, attacks: d.attacks }])
  )

  const regionData: Record<string, RegionInfo> = {}
  const latLngByKey: Record<string, [number, number]> = {
    north_america: [40, -100],
    south_america: [-15, -55],
    europe: [50, 10],
    africa: [5, 20],
    middle_east: [30, 45],
    asia: [35, 100],
    oceania: [-25, 135],
  }
  const OTHER_KEY = "other"
  regionKeyToSum.forEach((attacks, key) => {
    if (key === OTHER_KEY) return
    const latLng = latLngByKey[key] ?? REGION_META[key]?.latLng ?? [0, 0]
    const name = key.split("_").map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(" ")
    regionData[key] = { name, attacks, latLng }
  })
  Object.entries(REGION_META).forEach(([k, v]) => {
    if (k === OTHER_KEY || regionData[k]) return
    regionData[k] = { name: v.name, attacks: 0, latLng: v.latLng }
  })

  return { countryData, regionData }
}

/** Ref type for jVectorMap map instance (used for programmatic control: highlight region, zoom, etc.) */
type MapInstance = {
  container: { on: (e: string, fn: () => void) => void }
  latLngToPoint: (lat: number, lng: number) => { x: number; y: number }
}

export default function WorldMap({
  claimsByCountry = [],
  loading,
}: {
  claimsByCountry?: Array<{ country: string; count: number }>
  loading?: boolean
}) {
  const mapRef = useRef<HTMLDivElement>(null)
  /** Kept for future use: e.g. highlight/zoom to a country when filter changes from outside */
  const mapInstanceRef = useRef<MapInstance | null>(null)
  const [ready, setReady] = useState(false)
  const [mapUnavailable, setMapUnavailable] = useState(false)

  const { countryData, regionData } = useMemo(
    () => buildMapData(claimsByCountry),
    [claimsByCountry]
  )

  useEffect(() => {
    let cancelled = false
    const worldMapScript =
      "https://cdn.jsdelivr.net/npm/jvectormap@2.0.4/tests/assets/jquery-jvectormap-world-mill-en.js"
    loadScript("https://code.jquery.com/jquery-3.6.0.min.js")
      .then(() =>
        Promise.all([
          loadCss("https://cdn.jsdelivr.net/npm/jvectormap@2.0.4/jquery-jvectormap.min.css"),
          loadScript("https://cdn.jsdelivr.net/npm/jvectormap@2.0.4/jquery-jvectormap.min.js"),
        ])
      )
      .then(() => waitForPlugin())
      .then(() => loadScript(worldMapScript))
      .then(() => waitForMap("world_mill_en"))
      .then(() => {
        if (!cancelled) {
          setMapUnavailable(false)
          setReady(true)
        }
      })
      .catch((err) => {
        if (!cancelled) setMapUnavailable(true)
        console.warn("Threat Landscape map scripts failed to load:", err)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!ready || !mapRef.current || !window.jQuery) return

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const container = (window.jQuery as any)(mapRef.current)

    const mapValues: Record<string, number> = {}
    Object.keys(countryData).forEach((code) => {
      mapValues[code] = (countryData[code]?.attacks ?? 0)
    })

    const markers: MarkerItem[] = Object.keys(regionData).map((regionKey) => {
      const region = regionData[regionKey]
      return {
        name: region.name,
        latLng: region.latLng,
        attacks: region.attacks,
        key: regionKey,
      }
    })

    const maxVal = Math.max(1, ...Object.values(mapValues))

    container.vectorMap({
      map: "world_mill_en",
      backgroundColor: "transparent",
      zoomOnScroll: false,
      zoomButtons: false,
      panOnDrag: false,
      zoomMin: 1,
      zoomMax: 1,
      focusOn: { x: 0.5, y: 0.5, scale: 1 },
      regionStyle: {
        initial: {
          fill: "#1a2744",
          "fill-opacity": 1,
          stroke: "rgba(99, 102, 241, 0.25)",
          "stroke-width": 0.5,
          "stroke-opacity": 1,
        },
        hover: {
          fill: "#3b5998",
          "fill-opacity": 1,
          cursor: "pointer",
        },
        selected: { fill: "#6366f1" },
      },
      series: {
        regions: [
          {
            values: mapValues,
            scale: ["#1a2744", "#4f5d95"],
            normalizeFunction: "polynomial",
            min: 0,
            max: maxVal,
          },
        ],
      },
      markers,
      markerStyle: {
        initial: { fill: "transparent", stroke: "transparent", r: 0 },
        hover: { fill: "transparent", stroke: "transparent" },
      },
      onRegionTipShow: function () {
        return false
      },
      onMarkerTipShow: function () {
        return false
      },
      onRegionOver: function (e: Event, code: string) {
        const ev = e as unknown as { pageX?: number; pageY?: number; originalEvent?: { pageX?: number; pageY?: number } }
        const pageX = ev?.originalEvent?.pageX ?? ev?.pageX ?? window.mouseX ?? 0
        const pageY = ev?.originalEvent?.pageY ?? ev?.pageY ?? window.mouseY ?? 0
        showCountryTooltip(code, { pageX, pageY })
      },
      onRegionOut: () => hideTooltip(),
      onRegionClick: function (_e: Event, _code: string) {
        // No toast; tooltip shows on hover
      },
    })

    const mapObject = container.vectorMap("get", "mapObject") as MapInstance
    mapInstanceRef.current = mapObject

    createCustomMarkers(mapObject, markers)

    const updateMarkers = () => updateMarkerPositions(mapObject, markers)
    mapObject.container.on("viewportChange", updateMarkers)

    const handleMouseMove = (e: MouseEvent) => {
      window.mouseX = e.pageX
      window.mouseY = e.pageY
      const tooltip = document.getElementById("threat-landscape-map-tooltip")
      if (tooltip?.classList.contains("visible")) positionTooltip(e.pageX, e.pageY, tooltip)
    }
    document.addEventListener("mousemove", handleMouseMove)

    return () => {
      mapInstanceRef.current = null
      document.removeEventListener("mousemove", handleMouseMove)
      try {
        container.empty()
      } catch {
        // ignore
      }
    }
  }, [ready, countryData, regionData])

  return (
    <div className="map-container">
      <div className="radar-ring" />
      <div className="radar-ring delay" />
      <div id="world-map" ref={mapRef} style={{ width: "100%", height: "100%" }} />
      {mapUnavailable ? (
        <div className="absolute inset-0 flex items-center justify-center text-center">
          <div className="rounded-2xl border border-white/10 bg-background/70 px-5 py-4 backdrop-blur">
            <p className="text-sm font-medium text-foreground">Map temporarily unavailable</p>
            <p className="mt-1 text-xs text-muted-foreground">Threat data is still available in the charts and tables.</p>
          </div>
        </div>
      ) : null}
      <div className="region-markers" id="threat-landscape-region-markers" />
      <div id="threat-landscape-map-tooltip" className="map-tooltip" />
    </div>
  )
}
