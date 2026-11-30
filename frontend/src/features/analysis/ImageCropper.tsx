import { useEffect, useRef, useState } from 'react'
import { DButton } from '../../components/buttons/DButton'

type Aspect = 'orig' | '1:1' | '4:3'

/** Preview + optional crop / reposition. The original file is untouched unless the user applies a crop. */
export function ImageCropper({ file, onCrop }: { file: File; onCrop: (blob: Blob | null) => void }) {
  const [source, setSource] = useState<{ file: File; url: string } | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSource({ file, url })
    setFailed(false)
    setNat({ w: 0, h: 0 })
    return () => URL.revokeObjectURL(url)
  }, [file])
  const url = source?.file === file ? source.url : undefined
  const frame = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const [nat, setNat] = useState({ w: 0, h: 0 })
  const [fw, setFw] = useState(0)
  const [aspect, setAspect] = useState<Aspect>('orig')
  const [zoom, setZoom] = useState(1)
  const [c, setC] = useState({ x: 0.5, y: 0.5 })
  const [applied, setApplied] = useState(false)
  const cropRequest = useRef(0)
  useEffect(() => () => { cropRequest.current += 1 }, [])
  const drag = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const el = frame.current
    if (!el) return
    const ro = new ResizeObserver(() => setFw(el.clientWidth))
    ro.observe(el); setFw(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  useEffect(() => { setAspect('orig'); setZoom(1); setC({ x: 0.5, y: 0.5 }); setApplied(false); onCrop(null) }, [file]) // eslint-disable-line

  const ar = aspect === 'orig' ? (nat.w && nat.h ? nat.w / nat.h : 4 / 3) : aspect === '1:1' ? 1 : 4 / 3
  const fh = fw / ar
  const base = nat.w ? Math.max(fw / nat.w, fh / nat.h) : 1
  const scale = base * zoom
  const dw = nat.w * scale, dh = nat.h * scale
  const clampC = (x: number, y: number) => ({
    x: dw ? Math.min(1 - fw / 2 / dw, Math.max(fw / 2 / dw, x)) : 0.5,
    y: dh ? Math.min(1 - fh / 2 / dh, Math.max(fh / 2 / dh, y)) : 0.5,
  })
  const cc = clampC(c.x, c.y)
  const ox = fw / 2 - cc.x * dw, oy = fh / 2 - cc.y * dh

  const touch = () => { cropRequest.current += 1; if (applied) { setApplied(false); onCrop(null) } }
  const apply = () => {
    const sw = fw / scale, sh = fh / scale
    const sx = -ox / scale, sy = -oy / scale
    const out = Math.min(1600, sw)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(out); canvas.height = Math.round((out * sh) / sw)
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img.current!, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
    const request = ++cropRequest.current
    canvas.toBlob((b) => { if (b && cropRequest.current === request) { onCrop(b); setApplied(true) } }, type, 0.92)
  }
  const reset = () => { cropRequest.current += 1; setAspect('orig'); setZoom(1); setC({ x: 0.5, y: 0.5 }); setApplied(false); onCrop(null) }

  return (
    <div>
      <div ref={frame} className="relative w-full cursor-grab touch-none overflow-hidden rounded-3xl bg-navy active:cursor-grabbing" style={{ aspectRatio: ar, maxWidth: `calc(60vh * ${ar})` }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={(e) => { if (!drag.current || !dw) return; const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y; drag.current = { x: e.clientX, y: e.clientY }; setC(clampC(cc.x - dx / dw, cc.y - dy / dh)); touch() }}
        onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
        {url && <img key={url} ref={img} src={url} alt="Selected photograph preview" draggable={false} onError={() => setFailed(true)} onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="pointer-events-none absolute left-0 top-0 max-w-none" style={{ width: dw || undefined, height: dh || undefined, transform: `translate(${ox}px, ${oy}px)` }} />}
        {!nat.w && <p className="absolute inset-0 grid place-items-center px-4 text-center text-sm text-white" role="status">{failed ? 'Preview unavailable. Choose a different photograph.' : 'Loading preview…'}</p>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div role="group" aria-label="Crop shape" className="flex rounded-xl bg-surface2 p-1 text-sm">
          {([['orig', 'Original'], ['1:1', 'Square'], ['4:3', '4:3']] as const).map(([v, l]) => (
            <button key={v} type="button" aria-pressed={aspect === v} onClick={() => { setAspect(v); setC({ x: 0.5, y: 0.5 }); touch() }} className={`rounded-lg px-3 py-1.5 ${aspect === v ? 'bg-surface font-medium shadow' : 'text-muted'}`}>{l}</button>
          ))}
        </div>
        <label className="flex items-center gap-3 text-sm">Zoom
          <input type="range" min={1} max={3} step={0.05} value={zoom} onChange={(e) => { setZoom(+e.target.value); touch() }} aria-label="Zoom" className="w-32 accent-brand" />
        </label>
        <DButton variant="ghost" small onClick={apply} disabled={applied || !nat.w || !fw}>{applied ? 'Crop applied' : 'Apply crop'}</DButton>
        <button type="button" onClick={reset} className="text-sm text-accent underline">Reset</button>
      </div>
      <p className="mt-2 text-xs text-muted">Drag the photo to reposition it. Without “Apply crop”, your original file is uploaded unchanged.</p>
    </div>
  )
}
