import { Canvas, useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { MutableRefObject, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

export interface RingItem { id: string; thumb: string; image: string; label: string }
export interface RingCtrl { angle: number; vel: number; dragging: boolean; lastInteract: number; paused: boolean; speed: number; step: number; moved: number; hover: string | null; reduced: boolean; lastX: number; lastT: number }

export const BASE_RING_SPEED = (Math.PI * 2) / 80 // one full 360° turn per 80 s at speed 1
const TILE_W = 2.0, TILE_H = 1.45, TILE_AR = TILE_W / TILE_H

function useTexture(url: string, fallback: string) {
  const [tex, setTex] = useState<THREE.Texture | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setTex(null)
    setFailed(false)
    let dead = false, loaded: THREE.Texture | null = null
    const l = new THREE.TextureLoader()
    // These same-origin URLs use the signed-in session cookie.
    const load = (src: string) => l.load(src, (t) => {
      if (dead) { t.dispose(); return }
      t.colorSpace = THREE.SRGBColorSpace
      const ia = (t.image as HTMLImageElement).width / (t.image as HTMLImageElement).height
      if (ia > TILE_AR) { t.repeat.x = TILE_AR / ia; t.offset.x = (1 - t.repeat.x) / 2 } else { t.repeat.y = ia / TILE_AR; t.offset.y = (1 - t.repeat.y) / 2 }
      loaded = t; setTex(t)
    }, undefined, () => {
      if (dead) return
      if (src === url && fallback !== url) load(fallback)
      else setFailed(true)
    })
    load(url)
    return () => { dead = true; loaded?.dispose() }
  }, [url, fallback])
  return { tex, failed }
}

function Tile({ item, reg, ctrl, onOpen, onHover }: { item: RingItem; reg: (g: THREE.Group | null) => void; ctrl: MutableRefObject<RingCtrl>; onOpen: (id: string) => void; onHover: (id: string | null) => void }) {
  const { tex, failed } = useTexture(item.thumb, item.image)
  return (
    <group ref={reg} userData={{ id: item.id }}>
      <mesh
        name="face"
        onPointerOver={(e) => { e.stopPropagation(); ctrl.current.hover = item.id; onHover(item.id); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { if (ctrl.current.hover === item.id) { ctrl.current.hover = null; onHover(null) } document.body.style.cursor = '' }}
        onClick={(e) => { e.stopPropagation(); if (ctrl.current.moved < 6) onOpen(item.id) }}
      >
        <planeGeometry args={[TILE_W, TILE_H]} />
        <meshBasicMaterial key={tex ? 'photo' : 'placeholder'} name="mat" map={tex ?? undefined} color={tex ? '#ffffff' : '#43252a'} transparent toneMapped={false} />
      </mesh>
      {!tex && <Html center className="pointer-events-none whitespace-nowrap rounded bg-black/75 px-2 py-1 text-xs text-white">{failed ? 'Photo unavailable' : 'Loading photo…'}</Html>}
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[TILE_W + 0.1, TILE_H + 0.1]} />
        <meshBasicMaterial name="border" color="#d76e76" transparent opacity={0.55} />
      </mesh>
    </group>
  )
}

/** One shared clock (a single useFrame) places every tile from one angle: equal spacing, constant velocity, no per-tile timers. */
function Ring({ items, ctrl, onOpen, onHover }: { items: RingItem[]; ctrl: MutableRefObject<RingCtrl>; onOpen: (id: string) => void; onHover: (id: string | null) => void }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  const hoverAmt = useRef<number[]>([])
  useFrame((state, delta) => {
    const c = ctrl.current
    const dt = Math.min(delta, 0.05)
    if (!c.dragging) {
      if (performance.now() - c.lastInteract < 1200) c.vel *= Math.pow(0.05, dt)
      else {
        const target = c.paused || c.reduced ? 0 : BASE_RING_SPEED * c.speed * (c.hover ? 0.15 : 1)
        c.vel += (target - c.vel) * Math.min(1, dt * 2)
      }
      c.angle += c.vel * dt
    }
    if (Math.abs(c.step) > 1e-4) { const m = c.step * Math.min(1, dt * 5); c.angle += m; c.step -= m }
    const n = items.length
    for (let i = 0; i < n; i++) {
      const g = refs.current[i]
      if (!g) continue
      const th = c.angle + (i * Math.PI * 2) / n
      const depth = (Math.cos(th) + 1) / 2 // 1 = front, 0 = back
      const h = (hoverAmt.current[i] = THREE.MathUtils.lerp(hoverAmt.current[i] ?? 0, c.hover === items[i].id ? 1 : 0, Math.min(1, dt * 8)))
      g.position.set(4.4 * Math.sin(th), -2.25 * Math.cos(th), 2.6 * Math.cos(th) + 0.9 * h)
      g.scale.setScalar(1 + 0.18 * h)
      g.quaternion.copy(state.camera.quaternion) // constant orientation: always faces the viewer
      g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (m && 'opacity' in m) m.opacity = (m.name === 'border' ? 0.55 : 1) * (0.5 + 0.5 * depth) })
    }
  })
  return (
    <group>
      {items.map((it, i) => <Tile key={it.id} item={it} ctrl={ctrl} onOpen={onOpen} onHover={onHover} reg={(g) => { refs.current[i] = g }} />)}
    </group>
  )
}

export function ImageRing(props: { items: RingItem[]; ctrl: MutableRefObject<RingCtrl>; onOpen: (id: string) => void; onHover: (id: string | null) => void }) {
  const { ctrl } = props
  const down = (e: React.PointerEvent) => { const c = ctrl.current; c.dragging = true; c.moved = 0; c.lastX = e.clientX; c.lastT = performance.now(); c.lastInteract = c.lastT; c.vel = 0; (e.target as Element).setPointerCapture(e.pointerId) }
  const move = (e: React.PointerEvent) => {
    const c = ctrl.current
    if (!c.dragging) return
    const now = performance.now(), dx = e.clientX - c.lastX, dt = Math.max(1, now - c.lastT) / 1000
    c.angle += dx * 0.005 // manual drag keeps the current angle; no jump on release
    c.moved += Math.abs(dx)
    c.vel = Math.max(-3, Math.min(3, (dx * 0.005) / dt))
    c.lastX = e.clientX; c.lastT = now; c.lastInteract = now
  }
  const up = () => { ctrl.current.dragging = false; ctrl.current.lastInteract = performance.now() }
  return (
    <div className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="group" aria-label="Rotating ring of your saved photographs. Drag to rotate.">
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 10.5], fov: 40 }} gl={{ antialias: true, alpha: true }}>
        <Ring {...props} />
      </Canvas>
    </div>
  )
}
