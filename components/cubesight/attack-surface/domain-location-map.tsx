"use client"

import { useState } from "react"
import { ComposableMap, Geographies, Geography, Marker } from "react-simple-maps"
import { motion } from "framer-motion"
import * as d3geo from "d3-geo"
import countries110m from "world-atlas/countries-110m.json"
import { cn } from "@/lib/utils"

type CountryLocation = {
  country_code?: string
  country_name?: string
  longitude?: string | number
  latitude?: string | number
  count?: number
}

type ServerLocation = {
  name: string
  coordinates: [number, number]
  status: "secure" | "warning" | "critical"
  count: number
}

const DEFAULT_SERVER_LOCATIONS: ServerLocation[] = [
  { name: "NA", coordinates: [-100, 40], status: "secure", count: 0 },
  { name: "EU", coordinates: [15, 54], status: "warning", count: 0 },
  { name: "AS", coordinates: [100, 34], status: "critical", count: 0 },
  { name: "SA", coordinates: [-60, -15], status: "secure", count: 0 },
  { name: "AF", coordinates: [20, 0], status: "warning", count: 0 },
  { name: "OC", coordinates: [135, -25], status: "secure", count: 0 },
]

function processCountriesToServers(countries: CountryLocation[]): ServerLocation[] {
  if (!countries || countries.length === 0) return DEFAULT_SERVER_LOCATIONS

  return countries.map((country) => {
    const count = country.count || 0
    let status: ServerLocation["status"] = "secure"
    if (count > 20) status = "critical"
    else if (count > 10) status = "warning"

    return {
      name: country.country_code || country.country_name || "Unknown",
      coordinates: [parseFloat(String(country.longitude)), parseFloat(String(country.latitude))],
      status,
      count,
    }
  })
}

function getStatusColor(status: ServerLocation["status"]) {
  switch (status) {
    case "secure":
      return "var(--chart-3)"
    case "warning":
      return "var(--chart-4)"
    case "critical":
      return "var(--destructive)"
    default:
      return "var(--muted-foreground)"
  }
}

export function DomainLocationMap({
  countries = [],
  className,
  heightClassName = "h-[26rem]",
  title = "Global Server Security",
}: {
  countries?: CountryLocation[]
  className?: string
  heightClassName?: string
  title?: string
}) {
  const [hoveredServer, setHoveredServer] = useState<ServerLocation | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 })
  const serverLocations = processCountriesToServers(countries)

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.3 }}
      className={cn(heightClassName, className)}
    >
      <div
        className={cn(
          "relative h-full overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm transition hover:border-border hover:shadow-md",
        )}
      >
        <div className="absolute -right-5 -top-5 h-20 w-20 rounded-full bg-primary/10" />

        <div className="relative z-10 p-4">
          <h6 className="text-sm font-semibold text-foreground sm:text-base">{title}</h6>
        </div>

        <div
          className="relative z-10 h-[calc(100%-3rem)] px-4 pb-4"
          onMouseMove={(event) => setTooltipPosition({ x: event.clientX, y: event.clientY })}
        >
          <ComposableMap
            projection="geoEqualEarth"
            projectionConfig={{ scale: 200 }}
            style={{ width: "100%", height: "100%", marginLeft: "-25px" }}
          >
            <Geographies geography={countries110m}>
              {({ geographies }) =>
                geographies.map((geo) => {
                  const isHighlighted = serverLocations.some((server) => d3geo.geoContains(geo, server.coordinates))
                  return (
                    <Geography
                      key={geo.rsmKey}
                      geography={geo}
                      fill={isHighlighted ? "var(--primary)" : "color-mix(in oklch, var(--primary) 35%, var(--muted))"}
                      style={{
                        default: { outline: "none" },
                        hover: { fill: "var(--primary)", outline: "none" },
                        pressed: { fill: "var(--primary)", outline: "none" },
                      }}
                    />
                  )
                })
              }
            </Geographies>

            {serverLocations.map((server, idx) => (
              <Marker
                key={`${server.name}-${idx}`}
                coordinates={server.coordinates}
                onMouseEnter={() => setHoveredServer(server)}
                onMouseLeave={() => setHoveredServer(null)}
              >
                <circle
                  r={4}
                  fill={getStatusColor(server.status)}
                  stroke="var(--background)"
                  strokeWidth={1.5}
                />
              </Marker>
            ))}
          </ComposableMap>

          {hoveredServer && (
            <div
              className="pointer-events-none fixed z-50 rounded-lg border border-border/70 bg-card px-3 py-2 text-xs text-foreground shadow-lg"
              style={{
                top: tooltipPosition.y + 10,
                left: tooltipPosition.x + 10,
              }}
            >
              <div>
                <strong>{hoveredServer.name}</strong>
              </div>
              <div>Servers: {hoveredServer.count}</div>
              <div>
                Status:{" "}
                <span style={{ color: getStatusColor(hoveredServer.status) }}>{hoveredServer.status}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
