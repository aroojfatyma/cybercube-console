 "use client"

import { useEffect, useRef } from "react"
import * as THREE from "three"

type NetworkSphereProps = {
  className?: string
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

const POINT_COUNT = 340
const RADIUS = 1
const CONNECTION_THRESHOLD = 0.33
const MAX_CONNECTIONS = 6

const LINE_COLOR = new THREE.Color(0xa78bfa)
const SECONDARY_COLOR = new THREE.Color(0x8b5cf6)

function createSpherePoints(count: number, radius: number) {
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / (count - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const theta = GOLDEN_ANGLE * i
    const x = Math.cos(theta) * r
    const z = Math.sin(theta) * r

    const index = i * 3
    positions[index] = x * radius
    positions[index + 1] = y * radius
    positions[index + 2] = z * radius
  }
  return positions
}

function createConnections(positions: Float32Array, threshold: number, maxConnections: number) {
  const lines: number[] = []
  const colors: number[] = []
  const count = positions.length / 3
  const thresholdSq = threshold * threshold
  const connections = new Array<number>(count).fill(0)

  for (let i = 0; i < count; i += 1) {
    const ix = positions[i * 3]
    const iy = positions[i * 3 + 1]
    const iz = positions[i * 3 + 2]

    for (let j = i + 1; j < count; j += 1) {
      if (connections[i] >= maxConnections || connections[j] >= maxConnections) {
        continue
      }

      const jx = positions[j * 3]
      const jy = positions[j * 3 + 1]
      const jz = positions[j * 3 + 2]

      const dx = ix - jx
      const dy = iy - jy
      const dz = iz - jz
      const distSq = dx * dx + dy * dy + dz * dz

      if (distSq <= thresholdSq) {
        const midZ = (iz + jz) * 0.5
        const depth = Math.max(0, Math.min(1, (midZ / RADIUS + 1) * 0.5))
        const color = LINE_COLOR.clone().lerp(SECONDARY_COLOR, 1 - depth)
        const backFade = midZ < 0 ? 0.45 : 1
        const intensity = (0.3 + depth * 0.7) * backFade
        color.multiplyScalar(intensity)
        lines.push(ix, iy, iz, jx, jy, jz)
        colors.push(color.r, color.g, color.b, color.r, color.g, color.b)
        connections[i] += 1
        connections[j] += 1
      }
    }
  }

  return {
    positions: new Float32Array(lines),
    colors: new Float32Array(colors),
    connections,
  }
}

export function NetworkSphere({ className }: NetworkSphereProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const frameRef = useRef<number | null>(null)

  useEffect(() => {
    if (!containerRef.current) {
      return
    }

    const scene = new THREE.Scene()
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setClearColor(0x000000, 0)
    renderer.setClearAlpha(0)
    renderer.autoClear = true
    renderer.domElement.style.background = "transparent"
    renderer.domElement.style.backgroundColor = "transparent"
    renderer.domElement.style.display = "block"
    renderer.domElement.style.pointerEvents = "none"
    containerRef.current.appendChild(renderer.domElement)

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
    camera.position.set(0.25, 0, 3.2)

    const group = new THREE.Group()
    scene.add(group)

    const positions = createSpherePoints(POINT_COUNT, RADIUS)

    const pointGeometry = new THREE.BufferGeometry()
    pointGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))

    const pointColors = new Float32Array(POINT_COUNT * 3)
    for (let i = 0; i < POINT_COUNT; i += 1) {
      const z = positions[i * 3 + 2]
      const depth = Math.max(0, Math.min(1, (z / RADIUS + 1) * 0.5))
      const backFade = z < 0 ? 0.5 : 1
      const intensity = (0.45 + depth * 0.55) * backFade
      const color = LINE_COLOR.clone().multiplyScalar(intensity)
      pointColors[i * 3] = color.r
      pointColors[i * 3 + 1] = color.g
      pointColors[i * 3 + 2] = color.b
    }
    pointGeometry.setAttribute("color", new THREE.BufferAttribute(pointColors, 3))

    const pointsMaterial = new THREE.PointsMaterial({
      color: 0x8b5cf6,
      size: 2.4,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      vertexColors: true,
    })

    const points = new THREE.Points(pointGeometry, pointsMaterial)
    group.add(points)

    const { positions: linePositions, colors: lineColors, connections } = createConnections(
      positions,
      CONNECTION_THRESHOLD,
      MAX_CONNECTIONS
    )
    const lineGeometry = new THREE.BufferGeometry()
    lineGeometry.setAttribute("position", new THREE.BufferAttribute(linePositions, 3))
    lineGeometry.setAttribute("color", new THREE.BufferAttribute(lineColors, 3))

    const lineMaterial = new THREE.LineBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      vertexColors: true,
    })

    const lines = new THREE.LineSegments(lineGeometry, lineMaterial)
    group.add(lines)

    const highlightPositions: number[] = []
    for (let i = 0; i < POINT_COUNT; i += 1) {
      if (connections[i] >= 3) {
        highlightPositions.push(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2])
      }
    }

    let highlightGeometry: THREE.BufferGeometry | null = null
    let highlightMaterial: THREE.PointsMaterial | null = null
    let highlights: THREE.Points | null = null

    if (highlightPositions.length) {
      highlightGeometry = new THREE.BufferGeometry()
      highlightGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(highlightPositions), 3))
      highlightMaterial = new THREE.PointsMaterial({
        color: 0x9f7aea,
        size: 3.2,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      })
      highlights = new THREE.Points(highlightGeometry, highlightMaterial)
      group.add(highlights)
    }

    const light = new THREE.DirectionalLight(0xffffff, 0.6)
    light.position.set(1, 1, 1)
    scene.add(light)
    scene.add(new THREE.AmbientLight(0xffffff, 0.2))

    const resize = () => {
      if (!containerRef.current) {
        return
      }
      const { width, height } = containerRef.current.getBoundingClientRect()
      const nextWidth = Math.max(width, 1)
      const nextHeight = Math.max(height, 1)
      renderer.setSize(nextWidth, nextHeight)
      camera.aspect = nextWidth / nextHeight
      camera.updateProjectionMatrix()
    }

    resize()
    let resizeTimeout: ReturnType<typeof setTimeout> | null = null
    const debouncedResize = () => {
      if (resizeTimeout) clearTimeout(resizeTimeout)
      resizeTimeout = setTimeout(resize, 150)
    }
    window.addEventListener("resize", debouncedResize)

    let visible = !document.hidden
    const onVisibilityChange = () => {
      visible = !document.hidden
    }
    document.addEventListener("visibilitychange", onVisibilityChange)

    // Throttle to ~20fps when visible so main thread stays responsive (dashboard has many other updates)
    let frameCount = 0
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate)
      if (!visible) return
      frameCount += 1
      if (frameCount % 3 !== 0) return
      group.rotation.y += 0.0008 * 3
      renderer.render(scene, camera)
    }

    animate()

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current)
      }
      if (resizeTimeout) clearTimeout(resizeTimeout)
      window.removeEventListener("resize", debouncedResize)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      pointGeometry.dispose()
      lineGeometry.dispose()
      pointsMaterial.dispose()
      lineMaterial.dispose()
      highlightGeometry?.dispose()
      highlightMaterial?.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement)
      }
    }
  }, [])

  return <div ref={containerRef} className={`h-full w-full bg-transparent pointer-events-none ${className ?? ""}`} />
}

