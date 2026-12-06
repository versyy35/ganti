import { LEGALITY_CONFIG, type LegalityConfig } from './config'

export type Severity = 'block' | 'warn' | 'info'

export interface Finding {
  code: string
  severity: Severity
  message: string
  costRM?: number
}

export interface Worker {
  id: string
  name: string
  monthlyWage: number
  isShiftWorker: boolean
  restDay: number | null // 0=Sun..6=Sat, null = none set
  skills: string[]
}

export interface Shift {
  id: string
  date: string // YYYY-MM-DD
  startTime: string // HH:MM
  endTime: string // HH:MM
  station: string | null
  minSkillId: string | null
  baseHours: number
  isPublicHoliday: boolean
}

export interface CheckSwapInput {
  worker: Worker
  shiftToAdd: Shift
  shiftsInWindow: Shift[] // worker's existing shifts (recent weeks); must include same-day shifts
  config?: LegalityConfig
}

export function hoursPerWeek(shifts: Shift[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const s of shifts) {
    totals.set(s.date, (totals.get(s.date) ?? 0) + s.baseHours)
  }
  return totals
}

function isoWeekStart(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z')
  const day = d.getUTCDay() || 7 // 1=Mon..7=Sun
  d.setUTCDate(d.getUTCDate() - (day - 1))
  return d.toISOString().slice(0, 10)
}

function endOfDay(dateStr: string): number {
  return new Date(dateStr + 'T23:59:59Z').getTime()
}

export function checkSwap(input: CheckSwapInput): Finding[] {
  const cfg = input.config ?? LEGALITY_CONFIG
  const { worker, shiftToAdd } = input
  const findings: Finding[] = []
  const all = [...input.shiftsInWindow, shiftToAdd]

  // R13: skill match (block)
  if (shiftToAdd.minSkillId && !worker.skills.includes(shiftToAdd.minSkillId)) {
    findings.push({
      code: 'SKILL_MISSING',
      severity: 'block',
      message: `Worker lacks the required skill for this ${shiftToAdd.station ?? ''} shift`.trim(),
    })
  }

  // R6: coverage note (info)
  findings.push({
    code: 'COVERAGE',
    severity: 'info',
    message: 'Guidance based on the Employment Act 1955 (Peninsular Malaysia). Not legal advice.',
  })

  // R5: OT provisions don't apply above RM4,000/month
  const otApplies = worker.monthlyWage <= cfg.otWageThresholdRM

  // weekly hours
  const weekStart = isoWeekStart(shiftToAdd.date)
  const sameWeek = all.filter((s) => isoWeekStart(s.date) === weekStart)
  const weekTotal = sameWeek.reduce((a, s) => a + s.baseHours, 0)

  if (worker.isShiftWorker) {
    // R4: 3-week rolling average
    const weeks = new Map<string, number>()
    for (const s of all) {
      const ws = isoWeekStart(s.date)
      weeks.set(ws, (weeks.get(ws) ?? 0) + s.baseHours)
    }
    weeks.set(weekStart, weekTotal)
    const recent = [...weeks.entries()]
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .slice(0, cfg.shiftAvgWeeks)
    if (recent.length === cfg.shiftAvgWeeks) {
      const avg = recent.reduce((a, [, h]) => a + h, 0) / recent.length
      if (avg > cfg.weeklyNormalHours) {
        const otHours = Math.ceil(avg - cfg.weeklyNormalHours)
        findings.push({
          code: 'SHIFT_AVG_LIMIT',
          severity: 'warn',
          message: `3-week average is ${avg.toFixed(1)}h (limit ${cfg.weeklyNormalHours}h/wk for shift workers)`,
          ...(otApplies
            ? { costRM: round2(otHours * hourlyRate(worker.monthlyWage, cfg) * cfg.otMultiplierNormalDay) }
            : {}),
        })
      }
    }
  } else if (weekTotal > cfg.weeklyNormalHours) {
    // R1: 45h weekly cap (non-shift)
    const otHours = weekTotal - cfg.weeklyNormalHours
    const f: Finding = {
      code: 'WEEKLY_LIMIT',
      severity: 'warn',
      message: `Week total becomes ${weekTotal}h (limit ${cfg.weeklyNormalHours}h) — ${otHours}h overtime`,
    }
    if (otApplies) {
      f.costRM = round2(otHours * hourlyRate(worker.monthlyWage, cfg) * cfg.otMultiplierNormalDay)
    } else {
      findings.push({
        code: 'OT_NOT_APPLICABLE',
        severity: 'info',
        message: `Wage above RM${cfg.otWageThresholdRM}/month — OT provisions do not apply`,
      })
    }
    findings.push(f)
  }

  // R3: 12h max per day including OT (non-shift) — block
  if (!worker.isShiftWorker) {
    const sameDay = all.filter((s) => s.date === shiftToAdd.date)
    const dayTotal = sameDay.reduce((a, s) => a + s.baseHours, 0)
    if (dayTotal > cfg.dailyMaxInclOT) {
      findings.push({
        code: 'DAILY_MAX',
        severity: 'block',
        message: `${dayTotal}h on ${shiftToAdd.date} exceeds the ${cfg.dailyMaxInclOT}h daily maximum (incl. OT)`,
      })
    }
  }

  // R12: minimum gap between shifts (house rule)
  const toMin = (t: string) => {
    const [h, m] = t.split(':').map(Number)
    return h * 60 + m
  }
  for (const s of input.shiftsInWindow) {
    const dayDiff =
      (new Date(shiftToAdd.date).getTime() - new Date(s.date).getTime()) / 86400000
    if (Math.abs(dayDiff) !== 0) continue
    const gap =
      dayDiff === 0
        ? toMin(shiftToAdd.startTime) - toMin(s.endTime)
        : 0
    if (gap >= 0 && gap < cfg.minGapBetweenShiftsHours * 60) {
      findings.push({
        code: 'MIN_GAP',
        severity: 'warn',
        message: `Only ${gap / 60}h between this shift and an existing one (house rule: ≥${cfg.minGapBetweenShiftsHours}h)`,
      })
      break
    }
  }

  // R9: rest day
  const addDow = new Date(shiftToAdd.date + 'T00:00:00Z').getUTCDay()
  if (worker.restDay !== null && addDow === worker.restDay) {
    findings.push({
      code: 'REST_DAY',
      severity: 'warn',
      message: 'Shift falls on the worker\'s rest day',
    })
  }

  // R10: public holiday
  if (shiftToAdd.isPublicHoliday) {
    findings.push({
      code: 'PUBLIC_HOLIDAY',
      severity: 'warn',
      message: 'Shift is on a public holiday (pay multiplier to be confirmed)',
    })
  }

  // R11: monthly OT cap (warn only)
  if (otApplies && weekTotal > cfg.weeklyNormalHours) {
    // rough monthly projection from this week's OT
    const monthlyOT = (weekTotal - cfg.weeklyNormalHours) * 4
    if (monthlyOT > cfg.monthlyOTCapHours) {
      findings.push({
        code: 'MONTHLY_OT_CAP',
        severity: 'warn',
        message: `Projected monthly OT ~${monthlyOT}h exceeds the ${cfg.monthlyOTCapHours}h cap (to be verified)`,
      })
    }
  }

  return findings
}

function hourlyRate(monthlyWage: number, cfg: LegalityConfig): number {
  const orp = monthlyWage / cfg.workingDaysPerMonthForORP
  return orp / cfg.dailyNormalHours
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}