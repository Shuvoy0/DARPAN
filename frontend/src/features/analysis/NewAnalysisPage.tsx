import { useQueryClient } from '@tanstack/react-query'
import { Camera, ImagePlus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { DButton } from '../../components/buttons/DButton'
import { Disclaimer } from '../../components/feedback/States'
import { Field } from '../../components/ui/Field'
import { useCases } from '../../hooks/useData'
import { api, ApiError } from '../../services/api'
import type { Observation, QuestionnaireAnswers } from '../../types'
import { todayISO } from '../../utils/format'
import { ImageCropper } from './ImageCropper'

import { Questionnaire, questions } from './Questionnaire'

const OK = ['image/jpeg', 'image/png', 'image/webp']
const MAX_MB = 10

export default function NewAnalysisPage() {
  const nav = useNavigate(), qc = useQueryClient()
  const [params] = useSearchParams()
  const { data: cases } = useCases()
  const pick = useRef<HTMLInputElement>(null), cam = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [crop, setCrop] = useState<Blob | null>(null)
  const [selection, setSelection] = useState(0)
  const [fileErr, setFileErr] = useState('')
  const [caseId, setCaseId] = useState(params.get('case') ?? '')
  const [newTitle, setNewTitle] = useState('')
  const [date, setDate] = useState(todayISO())
  const [answers, setAnswers] = useState<QuestionnaireAnswers>({})
  const [step, setStep] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<Observation | null>(null)

  const choose = (f?: File | null) => {
    if (!f) return
    if (!OK.includes(f.type)) return setFileErr('Please choose a JPEG, PNG or WEBP photograph.')
    if (f.size > MAX_MB * 1024 * 1024) return setFileErr(`That file is larger than ${MAX_MB} MB.`)
    setFileErr(''); setSelection((value) => value + 1); setFile(f); setCrop(null); setPending(null)
  }

  const startAnalysis = async (obsId: string) => {
    const a = await api.analysis.start(obsId)
    await qc.invalidateQueries({ queryKey: ['observations'] })
    nav(`/analysis/${a.id}`)
  }

  const submit = async () => {
    setError('')
    if (!file) return setError('Add a photograph first.')
    if (!caseId && !newTitle.trim()) return setError('Choose a case or name a new one.')
    if (step < questions.length) return setError('Review the questionnaire before submitting.')
    if (!confirm) return setError('Please confirm before submitting.')
    setBusy(true)
    try {
      let id = caseId
      if (!id || id === 'new') {
        const c = await api.cases.create({ title: newTitle.trim(), body_location: answers.location })
        id = c.id
        setCaseId(id)
      }
      const blob = crop ?? file
      const obs = await api.observations.upload(id, { image: blob, filename: file.name, date, questionnaire: answers })
      await Promise.all([qc.invalidateQueries({ queryKey: ['cases'] }), qc.invalidateQueries({ queryKey: ['observations'] })])
      setPending(obs)
      if (obs.quality_status === 'warning') { setBusy(false); return }
      await startAnalysis(obs.id)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Upload failed.')
      setBusy(false)
    }
  }

  const replace = async () => {
    if (!pending) return
    setError('')
    setBusy(true)
    try {
      await api.observations.remove(pending.id)
      await Promise.all([qc.invalidateQueries({ queryKey: ['cases'] }), qc.invalidateQueries({ queryKey: ['observations'] })])
      setCaseId(pending.case_id)
      setPending(null)
      setFile(null)
      setCrop(null)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not remove the saved photograph.')
    } finally {
      setBusy(false)
    }
  }

  if (pending) {
    return (
      <div className="mx-auto max-w-xl">
        <p className="eyebrow">Quality check</p>
        <h1 className="mt-2 text-4xl">{pending.quality_status === 'warning' ? 'This photo may be hard to read.' : 'Photograph saved'}</h1>
        {pending.quality_status === 'warning' && <><ul className="panel my-6 list-disc space-y-2 pl-10">{pending.quality_warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        <p className="mb-6 text-muted">You can analyse it anyway — the result will say if the image was insufficient — or replace it with a clearer photo.</p></>}
        <div className="flex flex-wrap gap-3">
          <DButton loading={busy} onClick={async () => { setBusy(true); try { await startAnalysis(pending.id) } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not start analysis'); setBusy(false) } }}>{pending.quality_status === 'warning' ? 'Analyse Image anyway' : 'Continue to analysis'}</DButton>
          <DButton variant="ghost" disabled={busy} onClick={replace}>Replace photo</DButton>
        </div>
        {error && <p className="err" role="alert">{error}</p>}
      </div>
    )
  }

  const active = cases?.filter((c) => c.status === 'active') ?? []
  return (
    <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr]">
      <section aria-labelledby="img-h">
        <p className="eyebrow">New analysis</p>
        <h1 id="img-h" className="mb-6 mt-2 text-4xl">Add a photograph</h1>
        <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
        <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
        {!file ? (
          <div className="flex min-h-[320px] flex-col items-start justify-center gap-4 rounded-3xl border border-line bg-surface2/50 p-8">
            <div className="flex flex-wrap items-center gap-4">
              <DButton onClick={() => pick.current?.click()}><ImagePlus className="h-4 w-4" aria-hidden />Add Image</DButton>
              <button type="button" onClick={() => cam.current?.click()} className="inline-flex items-center gap-2 text-sm text-accent underline"><Camera className="h-4 w-4" aria-hidden />Use camera</button>
            </div>
            <p className="max-w-sm text-sm text-muted">JPEG, PNG or WEBP, up to {MAX_MB} MB. Even lighting and a steady, in-focus shot work best. Video analysis isn’t available yet.</p>
            {fileErr && <p className="err" role="alert">{fileErr}</p>}
          </div>
        ) : (
          <>
            <ImageCropper key={selection} file={file} onCrop={setCrop} />
            <div className="mt-4 flex gap-3">
              <DButton variant="ghost" small onClick={() => pick.current?.click()}>Replace</DButton>
              <DButton variant="ghost" small onClick={() => { setFile(null); setCrop(null) }}><Trash2 className="h-4 w-4" aria-hidden />Remove</DButton>
            </div>
            {fileErr && <p className="err" role="alert">{fileErr}</p>}
          </>
        )}
      </section>

      <section aria-labelledby="det-h" className="space-y-5 lg:pt-[4.5rem]">
        <h2 id="det-h" className="text-2xl">Observation details</h2>
        <Field label="Case" htmlFor="case">
          <select id="case" className="input" value={caseId} onChange={(e) => setCaseId(e.target.value)}>
            <option value="">Start a new case…</option>
            {active.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </Field>
        {!caseId && <Field label="New case name" htmlFor="title" hint="For example “Forearm observation”."><input id="title" className="input" value={newTitle} maxLength={120} onChange={(e) => setNewTitle(e.target.value)} /></Field>}
        <div>
          <Field label="Observation date" htmlFor="date"><input id="date" type="date" className="input" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <Questionnaire answers={answers} step={step} go={setStep} onChange={setAnswers} />
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-brand" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
          <span>I confirm this photo and these details are correct, and I agree to send this image to an external service for a preliminary, AI-assisted DARPAN assessment.</span></label>
        {error && <p className="err" role="alert">{error}</p>}
        <DButton loading={busy} disabled={!file || step < questions.length} onClick={submit} className="w-full sm:w-auto">Analyse Image</DButton>
        <Disclaimer />
      </section>
    </div>
  )
}
