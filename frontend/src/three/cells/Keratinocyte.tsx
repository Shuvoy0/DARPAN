import { Canvas, useFrame } from '@react-three/fiber'
import { MutableRefObject, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useReducedMotion } from '../../hooks/useReducedMotion'

/**
 * Procedurally modelled, anatomically INSPIRED epidermal keratinocyte (stratum spinosum style):
 * irregular membrane with desmosome "spines", nucleus + nucleolus, cytoplasm, mitochondria, Golgi,
 * ER and keratin filaments. It is an illustration, not a precise biological reconstruction.
 */
interface Ctrl { rotY: number; rotX: number; vel: number; dragging: boolean; lastInteract: number; lastX: number; lastY: number; lastT: number; targetZ: number }

const BASE_SPEED = (Math.PI * 2) / 60 // one full 360° turn per minute
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

function surface(d: THREE.Vector3, radius = 1.5): THREE.Vector3 {
  const k = 1 + 0.07 * Math.sin(d.x * 3.1 + 1.2) + 0.06 * Math.sin(d.y * 2.3 + 0.5) + 0.06 * Math.sin(d.z * 2.7 + 2.1) + 0.035 * Math.sin((d.x + d.y * 1.3 + d.z) * 5)
  const v = d.clone().normalize().multiplyScalar(radius * k)
  v.y *= 0.82
  return v
}

function Cell({ ctrl, reduced }: { ctrl: MutableRefObject<Ctrl>; reduced: boolean }) {
  const group = useRef<THREE.Group>(null)

  const membrane = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 96, 64)
    const p = g.attributes.position as THREE.BufferAttribute
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const s = surface(v); p.setXYZ(i, s.x, s.y, s.z) }
    g.computeVertexNormals()
    return g
  }, [])

  const spines = useRef<THREE.InstancedMesh>(null)
  const mito = useRef<THREE.InstancedMesh>(null)
  const N_SPINES = 120, N_MITO = 46

  const filaments = useMemo(() => {
    const r = rng(7)
    return Array.from({ length: 30 }, () => {
      const dir = new THREE.Vector3(r() * 2 - 1, (r() * 2 - 1) * 0.7, r() * 2 - 1).normalize()
      const pts = [0.55, 0.8, 1.05, 1.25, 1.42].map((m) => dir.clone().multiplyScalar(m).add(new THREE.Vector3((r() - 0.5) * 0.18, (r() - 0.5) * 0.14, (r() - 0.5) * 0.18)))
      pts[0].add(new THREE.Vector3(0.1, 0, 0))
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.011, 5)
    })
  }, [])

  const er = useMemo(() => {
    const r = rng(21)
    return Array.from({ length: 7 }, () => {
      const a0 = r() * 6.28, y0 = (r() - 0.5) * 0.7
      const pts = Array.from({ length: 12 }, (_, i) => { const a = a0 + i * 0.35; const rad = 0.82 + Math.sin(i * 1.7 + a0) * 0.07; return new THREE.Vector3(Math.cos(a) * rad + 0.1, y0 + Math.sin(i * 0.9 + a0) * 0.12, Math.sin(a) * rad) })
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.022, 6)
    })
  }, [])

  useEffect(() => {
    const o = new THREE.Object3D()
    if (spines.current) {
      for (let i = 0; i < N_SPINES; i++) {
        const y = 1 - (i / (N_SPINES - 1)) * 2, rr = Math.sqrt(1 - y * y), th = i * 2.399963
        const d = new THREE.Vector3(Math.cos(th) * rr, y, Math.sin(th) * rr)
        const s = surface(d)
        const n = new THREE.Vector3(d.x, d.y / 0.82, d.z).normalize()
        o.position.copy(s).addScaledVector(n, 0.05)
        o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)
        o.scale.setScalar(0.7 + ((i * 37) % 10) / 20)
        o.updateMatrix()
        spines.current.setMatrixAt(i, o.matrix)
      }
      spines.current.instanceMatrix.needsUpdate = true
    }
    if (mito.current) {
      const r = rng(99)
      let placed = 0
      while (placed < N_MITO) {
        const p = new THREE.Vector3(r() * 2 - 1, (r() * 2 - 1) * 0.7, r() * 2 - 1).multiplyScalar(1.05)
        if (p.length() > 1.05 || p.distanceTo(new THREE.Vector3(0.1, 0, 0)) < 0.78) continue
        o.position.copy(p)
        o.rotation.set(r() * 3, r() * 3, r() * 3)
        o.scale.setScalar(0.8 + r() * 0.6)
        o.updateMatrix()
        mito.current.setMatrixAt(placed++, o.matrix)
      }
      mito.current.instanceMatrix.needsUpdate = true
    }
  }, [])

  useFrame((state, delta) => {
    const c = ctrl.current
    const dt = Math.min(delta, 0.05)
    const now = performance.now()
    if (!c.dragging) {
      const idle = now - c.lastInteract
      if (idle < 1500) c.vel *= Math.pow(0.04, dt) // momentum after a drag
      else {
        const target = reduced ? 0 : BASE_SPEED
        c.vel += (target - c.vel) * Math.min(1, dt * 1.5) // ease back to idle rotation
        c.rotX += (0.15 - c.rotX) * Math.min(1, dt * 0.8)
      }
      c.rotY += c.vel * dt
    }
    if (group.current) { group.current.rotation.y = c.rotY; group.current.rotation.x = c.rotX }
    const cam = state.camera
    cam.position.z += (c.targetZ - cam.position.z) * Math.min(1, dt * 6)
  })

  return (
    <group ref={group}>
      <mesh geometry={membrane} renderOrder={3}>
        <meshPhysicalMaterial color="#f3c3b4" transparent opacity={0.3} roughness={0.2} clearcoat={1} clearcoatRoughness={0.25} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <instancedMesh ref={spines} args={[undefined, undefined, N_SPINES]} renderOrder={3}>
        <coneGeometry args={[0.028, 0.17, 8]} />
        <meshStandardMaterial color="#f9ded3" emissive="#d76e76" emissiveIntensity={0.18} roughness={0.4} />
      </instancedMesh>
      <mesh scale={[1, 0.8, 1]} renderOrder={2}>
        <sphereGeometry args={[1.34, 48, 32]} />
        <meshStandardMaterial color="#d08276" transparent opacity={0.14} depthWrite={false} />
      </mesh>
      {/* nucleus, envelope and nucleolus */}
      <mesh position={[0.1, 0, 0]} scale={[1, 0.86, 0.95]}>
        <sphereGeometry args={[0.62, 48, 32]} />
        <meshPhysicalMaterial color="#a3454d" emissive="#651e2b" roughness={0.45} clearcoat={0.4} />
      </mesh>
      <mesh position={[0.1, 0, 0]} scale={[1, 0.86, 0.95]} renderOrder={2}>
        <sphereGeometry args={[0.66, 40, 28]} />
        <meshStandardMaterial color="#d76e76" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <mesh position={[0.22, 0.05, 0.3]}><sphereGeometry args={[0.16, 24, 16]} /><meshStandardMaterial color="#d76e76" emissive="#d76e76" emissiveIntensity={0.45} /></mesh>
      {/* mitochondria */}
      <instancedMesh ref={mito} args={[undefined, undefined, N_MITO]}>
        <capsuleGeometry args={[0.045, 0.15, 4, 10]} />
        <meshStandardMaterial color="#efad9a" emissive="#B01A00" emissiveIntensity={0.25} roughness={0.5} />
      </instancedMesh>
      {/* Golgi stack */}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[-0.75 + i * 0.05, -0.55 + i * 0.07, 0.35]} rotation={[1.2, 0.2, 0.4]}>
          <torusGeometry args={[0.2 - i * 0.02, 0.025, 8, 28]} />
          <meshStandardMaterial color="#da948a" roughness={0.45} />
        </mesh>
      ))}
      {er.map((g, i) => <mesh key={i} geometry={g}><meshStandardMaterial color="#f4bcb0" emissive="#d76e76" emissiveIntensity={0.15} roughness={0.5} /></mesh>)}
      {filaments.map((g, i) => <mesh key={i} geometry={g}><meshStandardMaterial color="#ffe8e1" emissive="#d76e76" emissiveIntensity={0.3} /></mesh>)}
    </group>
  )
}

export default function Keratinocyte() {
  const reduced = useReducedMotion()
  const ctrl = useRef<Ctrl>({ rotY: 0.4, rotX: 0.15, vel: 0, dragging: false, lastInteract: -9999, lastX: 0, lastY: 0, lastT: 0, targetZ: 5.4 })
  const wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return // plain scroll keeps scrolling the page; pinch / ctrl+wheel zooms
      e.preventDefault()
      ctrl.current.targetZ = clamp(ctrl.current.targetZ + e.deltaY * 0.01, 3.4, 8)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const c = ctrl.current
  const down = (e: React.PointerEvent) => { c.dragging = true; c.lastX = e.clientX; c.lastY = e.clientY; c.lastT = performance.now(); c.lastInteract = c.lastT; c.vel = 0; e.currentTarget.setPointerCapture(e.pointerId) }
  const move = (e: React.PointerEvent) => {
    if (!c.dragging) return
    const now = performance.now()
    const dx = e.clientX - c.lastX, dy = e.clientY - c.lastY
    const dt = Math.max(1, now - c.lastT) / 1000
    c.rotY += dx * 0.008
    c.rotX = clamp(c.rotX + dy * 0.006, -0.9, 0.9)
    c.vel = clamp((dx * 0.008) / dt, -6, 6)
    c.lastX = e.clientX; c.lastY = e.clientY; c.lastT = now; c.lastInteract = now
  }
  const up = (e: React.PointerEvent) => { c.dragging = false; c.lastInteract = performance.now(); e.currentTarget.releasePointerCapture?.(e.pointerId) }
  return (
    <div className="relative h-full w-full">
      <div ref={wrap} role="img" aria-label="Interactive 3D model of an epidermal keratinocyte. Drag to rotate. Use Control or Command with the scroll wheel to zoom."
        className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0, 5.4], fov: 38 }} gl={{ antialias: true, alpha: true }}>
          <ambientLight intensity={0.8} />
          <hemisphereLight args={['#fff2eb', '#522b31', 0.7]} />
          <directionalLight position={[3, 4, 5]} intensity={2.2} color="#fff7f2" />
          <pointLight position={[-4, -2, 3]} intensity={45} color="#d76e76" />
          <pointLight position={[3, -3, -3]} intensity={25} color="#B01A00" />
          <Cell ctrl={ctrl} reduced={reduced} />
        </Canvas>
      </div>
    </div>
  )
}
