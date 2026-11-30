import type { QuestionnaireAnswers } from '../../types'

export const questions = [
  { key: 'location', title: 'Where is the skin concern?', options: ['Face or neck', 'Arms or hands', 'Chest or back', 'Legs or feet', 'Multiple areas', 'Other'] },
  { key: 'appearance', title: 'What does it look like?', options: ['Raised bumps', 'Flat patches', 'Dry or flaky patches', 'Fluid-filled bumps', 'Raised welts', 'Something else'] },
  { key: 'sensations', title: 'How does it feel?', options: ['Itchy', 'Painful or tender', 'Burning or stinging', 'No discomfort'] },
  { key: 'change', title: 'Has it changed since you noticed it?', options: ['Stayed about the same', 'Spread or grown', 'Improved', 'Comes and goes'] },
  { key: 'trigger', title: 'Did anything happen before it started?', options: ['Possible insect bite', 'New product or material', 'Sweating or exercise', 'Nothing I noticed', 'Something else'] },
] as const

export function Questionnaire({ answers, step, go, onChange }: {
  answers: QuestionnaireAnswers
  step: number
  go: (step: number) => void
  onChange: (answers: QuestionnaireAnswers) => void
}) {
  const q = questions[step]
  if (!q) return (
    <section className="panel space-y-3">
      <h3 className="text-xl">Review answers</h3>
      <dl className="space-y-2 text-sm">
        {questions.map(({ key, title }) => <div key={key}><dt className="font-medium">{title}</dt><dd>{[answers[key]].flat().filter(Boolean).join(', ') || 'Skipped'}</dd></div>)}
      </dl>
      <button type="button" className="text-sm text-accent underline" onClick={() => go(step - 1)}>Back</button>
    </section>
  )

  const multiple = q.key === 'sensations'
  const selected = [answers[q.key]].flat().filter(Boolean)
  const select = (option: string) => {
    if (!multiple) return onChange({ ...answers, [q.key]: option })
    const current = answers.sensations ?? []
    const sensations = current.includes(option)
      ? current.filter((v) => v !== option)
      : option === 'No discomfort' ? [option] : [...current.filter((v) => v !== 'No discomfort'), option]
    onChange({ ...answers, sensations })
  }

  return (
    <section className="panel space-y-4" aria-label="Skin questionnaire">
      <p className="eyebrow" aria-live="polite">Question {step + 1} of {questions.length}</p>
      <progress aria-label="Questionnaire progress" className="block h-2 w-full accent-brand" value={step + 1} max={questions.length} />
      <fieldset className="min-w-0">
        <legend className="text-xl font-semibold">{q.title}</legend>
        <p className="mb-3 mt-1 text-sm text-muted">{multiple ? 'Select any that apply.' : 'Choose the closest answer.'}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {q.options.map((option) => (
            <label key={option} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm has-[:checked]:border-sage dark:has-[:checked]:border-highlight has-[:checked]:bg-surface2">
              <input className="accent-brand" type={multiple ? 'checkbox' : 'radio'} name={q.key} checked={selected.includes(option)} onChange={() => select(option)} />
              {option}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" disabled={!step} className="dbtn dbtn-ghost dbtn-sm" onClick={() => go(step - 1)}>Back</button>
        <button type="button" disabled={!selected.length} className="dbtn dbtn-sm" onClick={() => go(step + 1)}>{step + 1 === questions.length ? 'Review answers' : 'Continue'}</button>
        <button type="button" className="text-accent underline" onClick={() => { onChange({ ...answers, [q.key]: undefined }); go(step + 1) }}>Skip</button>
      </div>
    </section>
  )
}
