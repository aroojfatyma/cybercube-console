declare module "react-simple-maps" {
  import type { ReactNode, CSSProperties } from "react"

  export interface Geography {
    rsmKey: string
    [key: string]: unknown
  }

  export function ComposableMap(props: {
    projection?: string
    projectionConfig?: Record<string, unknown>
    style?: CSSProperties
    children?: ReactNode
  }): JSX.Element

  export function Geographies(props: {
    geography: object
    children: (args: { geographies: Geography[] }) => ReactNode
  }): JSX.Element

  export function Geography(props: {
    geography: Geography
    fill?: string
    style?: Record<string, CSSProperties>
  }): JSX.Element

  export function Marker(props: {
    coordinates: [number, number]
    children?: ReactNode
    onMouseEnter?: () => void
    onMouseLeave?: () => void
  }): JSX.Element
}

declare module "d3-geo" {
  export function geoContains(geo: object, coordinates: [number, number]): boolean
}
