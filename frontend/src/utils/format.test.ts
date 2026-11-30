import { fmtDate, todayISO } from './format'

describe('format', () => {
  it('returns a dash for missing dates', () => expect(fmtDate(null)).toBe('—'))
  it('formats ISO dates', () => expect(fmtDate('2026-11-28')).toContain('2026'))
  it('todayISO is YYYY-MM-DD', () => expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/))
})
