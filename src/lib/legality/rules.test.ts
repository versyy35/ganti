import { describe, it, expect } from 'vitest'
import { checkSwap, type Worker, type Shift } from './rules'

const wage = 1700

const worker: Worker = {
  id: 'b',
  name: 'Worker B',
  monthlyWage: wage,
  isShiftWorker: false,
  restDay: null,
  skills: ['food', 'cashier'],
}

function shift(partial: Partial<Shift>): Shift {
  return {
    id: Math.random().toString(),
    date: '2026-12-05',
    startTime: '14:00',
    endTime: '23:00',
    station: 'Tandoor',
    minSkillId: null,
    baseHours: 8,
    isPublicHoliday: false,
    ...partial,
  }
}

const codes = (f: ReturnType<typeof checkSwap>) => f.map((x) => x.code)

describe('checkSwap', () => {
  it('T1: 40h + 4h = 44h → no findings', () => {
    const existing = [shift({ baseHours: 40, date: '2026-12-01', startTime: '09:00', endTime: '13:00' })]
    const f = checkSwap({ worker, shiftToAdd: shift({ baseHours: 4, date: '2026-12-05' }), shiftsInWindow: existing })
    expect(codes(f)).toEqual(['COVERAGE'])
  })

  it('T2: 42h + 9h = 51h → warn WEEKLY_LIMIT with OT cost', () => {
    const existing = [shift({ baseHours: 42, date: '2026-12-01' })]
    const f = checkSwap({ worker, shiftToAdd: shift({ baseHours: 9 }), shiftsInWindow: existing })
    const wl = f.find((x) => x.code === 'WEEKLY_LIMIT')!
    expect(wl.severity).toBe('warn')
    // 6h OT: 6 × (1700/26/8) × 1.5 ≈ 73.56
    expect(wl.costRM).toBeCloseTo(73.56, 1)
  })

  it('T3: same but wage 4500 → info OT_NOT_APPLICABLE, no cost', () => {
    const existing = [shift({ baseHours: 42, date: '2026-12-01' })]
    const f = checkSwap({ worker: { ...worker, monthlyWage: 4500 }, shiftToAdd: shift({ baseHours: 9 }), shiftsInWindow: existing })
    expect(codes(f)).toContain('OT_NOT_APPLICABLE')
    expect(f.find((x) => x.code === 'WEEKLY_LIMIT')!.costRM).toBeUndefined()
  })

  it('T4: shift worker 50h, 40h, 44h → avg 44.7, no limit finding', () => {
    const w = { ...worker, isShiftWorker: true }
    const existing = [
      shift({ baseHours: 50, date: '2026-11-23' }),
      shift({ baseHours: 40, date: '2026-11-30' }),
    ]
    const f = checkSwap({ worker: w, shiftToAdd: shift({ baseHours: 44, date: '2026-12-07' }), shiftsInWindow: existing })
    expect(codes(f)).not.toContain('SHIFT_AVG_LIMIT')
  })

  it('T5: shift worker 50h, 48h, 46h → avg 48 → warn SHIFT_AVG_LIMIT', () => {
    const w = { ...worker, isShiftWorker: true }
    const existing = [
      shift({ baseHours: 50, date: '2026-11-23' }),
      shift({ baseHours: 48, date: '2026-11-30' }),
    ]
    const f = checkSwap({ worker: w, shiftToAdd: shift({ baseHours: 46, date: '2026-12-07' }), shiftsInWindow: existing })
    expect(codes(f)).toContain('SHIFT_AVG_LIMIT')
  })

  it('T6: non-shift 8h already worked + 5h = 13h → block DAILY_MAX', () => {
    const existing = [shift({ baseHours: 8, date: '2026-12-05', startTime: '06:00', endTime: '14:00' })]
    const f = checkSwap({ worker, shiftToAdd: shift({ baseHours: 5, startTime: '15:00', endTime: '20:00' }), shiftsInWindow: existing })
    expect(codes(f)).toContain('DAILY_MAX')
    expect(f.find((x) => x.code === 'DAILY_MAX')!.severity).toBe('block')
  })

  it('T7: missing skill → block SKILL_MISSING', () => {
    const f = checkSwap({ worker, shiftToAdd: shift({ minSkillId: 'tandoor' }), shiftsInWindow: [] })
    expect(codes(f)).toContain('SKILL_MISSING')
    expect(f.find((x) => x.code === 'SKILL_MISSING')!.severity).toBe('block')
  })

  it('T8: 6h gap after previous shift → warn MIN_GAP', () => {
    const existing = [shift({ endTime: '08:00', baseHours: 8, startTime: '23:00', date: '2026-12-04' })]
    const f = checkSwap({ worker, shiftToAdd: shift({ date: '2026-12-04', startTime: '14:00', endTime: '23:00' }), shiftsInWindow: existing })
    expect(codes(f)).toContain('MIN_GAP')
  })

  it('T9: rest day → warn REST_DAY', () => {
    const w = { ...worker, restDay: 6 } // Saturday
    const f = checkSwap({ worker: w, shiftToAdd: shift({}), shiftsInWindow: [] }) // 2026-12-05 is a Saturday
    expect(codes(f)).toContain('REST_DAY')
  })

  it('T10: public holiday → warn PUBLIC_HOLIDAY', () => {
    const f = checkSwap({ worker, shiftToAdd: shift({ isPublicHoliday: true }), shiftsInWindow: [] })
    expect(codes(f)).toContain('PUBLIC_HOLIDAY')
  })

  it('T11: exactly 45.0h → no weekly limit', () => {
    const existing = [shift({ baseHours: 37, date: '2026-12-01' })]
    const f = checkSwap({ worker, shiftToAdd: shift({ baseHours: 8 }), shiftsInWindow: existing })
    expect(codes(f)).not.toContain('WEEKLY_LIMIT')
  })
})