"use client"

import dynamic from "next/dynamic"
import { Suspense } from "react"

// Shared loading component for better UX
const ChartLoading = () => (
  <div className="flex h-[300px] items-center justify-center text-muted-foreground">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
)

// Dynamically import recharts components to reduce initial bundle size
// Grouped by chart type for better code splitting
export const AreaChart = dynamic(() => import("recharts").then((mod) => mod.AreaChart), {
  ssr: false,
  loading: () => <ChartLoading />,
})

export const Area = dynamic(() => import("recharts").then((mod) => mod.Area), {
  ssr: false,
})

export const PieChart = dynamic(() => import("recharts").then((mod) => mod.PieChart), {
  ssr: false,
  loading: () => <ChartLoading />,
})

export const Pie = dynamic(() => import("recharts").then((mod) => mod.Pie), {
  ssr: false,
})

export const Cell = dynamic(() => import("recharts").then((mod) => mod.Cell), {
  ssr: false,
})

export const XAxis = dynamic(() => import("recharts").then((mod) => mod.XAxis), {
  ssr: false,
})

export const YAxis = dynamic(() => import("recharts").then((mod) => mod.YAxis), {
  ssr: false,
})

export const CartesianGrid = dynamic(() => import("recharts").then((mod) => mod.CartesianGrid), {
  ssr: false,
})

export const Tooltip = dynamic(() => import("recharts").then((mod) => mod.Tooltip), {
  ssr: false,
})

export const ResponsiveContainer = dynamic(() => import("recharts").then((mod) => mod.ResponsiveContainer), {
  ssr: false,
})

export const Legend = dynamic(() => import("recharts").then((mod) => mod.Legend), {
  ssr: false,
})

export const BarChart = dynamic(() => import("recharts").then((mod) => mod.BarChart), {
  ssr: false,
  loading: () => <ChartLoading />,
})

export const Bar = dynamic(() => import("recharts").then((mod) => mod.Bar), {
  ssr: false,
})

export const LineChart = dynamic(() => import("recharts").then((mod) => mod.LineChart), {
  ssr: false,
  loading: () => <ChartLoading />,
})

export const Line = dynamic(() => import("recharts").then((mod) => mod.Line), {
  ssr: false,
})

export const LabelList = dynamic(() => import("recharts").then((mod) => mod.LabelList), {
  ssr: false,
})

export const RadialBarChart = dynamic(() => import("recharts").then((mod) => mod.RadialBarChart), {
  ssr: false,
  loading: () => <ChartLoading />,
})

export const RadialBar = dynamic(() => import("recharts").then((mod) => mod.RadialBar), {
  ssr: false,
})

export const PolarAngleAxis = dynamic(() => import("recharts").then((mod) => mod.PolarAngleAxis), {
  ssr: false,
})

// Wrapper component for Suspense boundaries
export function ChartWrapper({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<ChartLoading />}>{children}</Suspense>
}

