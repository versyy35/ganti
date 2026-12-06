import { supabase } from './supabase'
import { LEGALITY_CONFIG } from './legality/config'

export interface PayrollRow {
  date: string
  shift_start: string
  shift_end: string
  station: string
  original_worker: string
  cover_worker: string
  hours_moved: number
  ot_hours_cover: number
  cost_delta_rm: string
  approved_by: string
  approved_at: string
  swap_type: string
}

function weekStart(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z')
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() - (day - 1))
  return d.toISOString().slice(0, 10)
}

function hourlyRate(monthlyWage: number): number {
  return monthlyWage / LEGALITY_CONFIG.workingDaysPerMonthForORP / LEGALITY_CONFIG.dailyNormalHours
}

export function toCsv(rows: PayrollRow[]): string {
  const header = [
    'date', 'shift_start', 'shift_end', 'station', 'original_worker', 'cover_worker',
    'hours_moved', 'ot_hours_cover', 'cost_delta_rm', 'approved_by', 'approved_at', 'swap_type',
  ].join(',')
  const lines = rows.map((r) =>
    [
      r.date, r.shift_start, r.shift_end, r.station,
      r.original_worker, r.cover_worker,
      r.hours_moved, r.ot_hours_cover, r.cost_delta_rm,
      r.approved_by, r.approved_at, r.swap_type,
    ].join(','),
  )
  return [header, ...lines].join('\n')
}

export async function buildPayrollRows(orgId: string, month: string): Promise<PayrollRow[]> {
  const from = `${month}-01`
  const toD = new Date(from + 'T00:00:00Z')
  toD.setUTCMonth(toD.getUTCMonth() + 1)
  toD.setUTCDate(0)
  const to = toD.toISOString().slice(0, 10)

  // 1. approved posts whose shift falls in the month
  const { data: posts, error } = await supabase
    .from('swap_posts')
    .select(
      `id, type,
       shifts!swap_posts_shift_id_fkey!inner(id, date, start_time, end_time, station, base_hours, assigned_user_id),
       poster:users!swap_posts_posted_by_fkey(id, name, monthly_wage, is_shift_worker)`,
    )
    .eq('org_id', orgId)
    .eq('status', 'approved')
    .gte('shifts.date', from)
    .lte('shifts.date', to)
  if (error) throw new Error(error.message)

  // 2. approve audit entries: post id -> approver id + timestamp
  const { data: audits } = await supabase
    .from('audit_log')
    .select('payload, created_at')
    .eq('org_id', orgId)
    .eq('action', 'approve')
  type AuditPayload = { post?: string; locked_by?: string }
  const approveInfo = new Map<string, { lockedBy?: string; at: string }>()
  for (const a of audits ?? []) {
    const p = (a.payload ?? {}) as AuditPayload
    if (p.post) approveInfo.set(p.post, { lockedBy: p.locked_by, at: (a.created_at ?? '').slice(0, 10) })
  }

  // 3. resolve names for cover workers + approvers
  const userIds = new Set<string>()
  for (const raw of posts ?? []) {
    const r = raw as unknown as { shifts: { assigned_user_id: string | null } }
    if (r.shifts.assigned_user_id) userIds.add(r.shifts.assigned_user_id)
  }
  for (const info of approveInfo.values()) if (info.lockedBy) userIds.add(info.lockedBy)
  const names = new Map<string, string>()
  if (userIds.size > 0) {
    const { data: users } = await supabase
      .from('users')
      .select('id, name')
      .in('id', [...userIds])
    for (const u of users ?? []) names.set(u.id, u.name)
  }

  // 4. build rows; OT for the cover worker in the shift's week
  const rows: PayrollRow[] = []
  for (const raw of posts ?? []) {
    const r = raw as unknown as {
      id: string
      type: 'swap' | 'give' | 'drop'
      shifts: { id: string; date: string; start_time: string; end_time: string; station: string | null; base_hours: number | string; assigned_user_id: string | null }
      poster: { id: string; name: string; monthly_wage: number | string; is_shift_worker: boolean }
    }

    let otHours = 0
    let cost = ''
    const coverId = r.shifts.assigned_user_id
    if (coverId) {
      // cover worker's wage + their other shifts that week
      const { data: coverUser } = await supabase
        .from('users')
        .select('name, monthly_wage, is_shift_worker')
        .eq('id', coverId)
        .single()
      const ws = weekStart(r.shifts.date)
      const weD = new Date(ws + 'T00:00:00Z')
      weD.setUTCDate(weD.getUTCDate() + 6)
      const { data: weekShifts } = await supabase
        .from('shifts')
        .select('date, base_hours')
        .eq('assigned_user_id', coverId)
        .gte('date', ws)
        .lte('date', weD.toISOString().slice(0, 10))
      const weekTotal = (weekShifts ?? []).reduce((a, s: { base_hours: number | string }) => a + Number(s.base_hours), 0)
      const wage = Number(coverUser?.monthly_wage ?? 0)
      if (weekTotal > LEGALITY_CONFIG.weeklyNormalHours && wage <= LEGALITY_CONFIG.otWageThresholdRM) {
        otHours = weekTotal - LEGALITY_CONFIG.weeklyNormalHours
        cost = (otHours * hourlyRate(wage) * LEGALITY_CONFIG.otMultiplierNormalDay).toFixed(2)
      }
      rows.push({
        date: r.shifts.date,
        shift_start: String(r.shifts.start_time).slice(0, 5),
        shift_end: String(r.shifts.end_time).slice(0, 5),
        station: r.shifts.station ?? 'General',
        original_worker: r.poster.name,
        cover_worker: names.get(coverId) ?? coverId,
        hours_moved: Number(r.shifts.base_hours),
        ot_hours_cover: otHours,
        cost_delta_rm: cost,
        approved_by: approveInfo.has(r.id) ? (names.get(approveInfo.get(r.id)!.lockedBy ?? '') ?? '?') : '?',
        approved_at: approveInfo.get(r.id)?.at ?? '',
        swap_type: r.type,
      })
    }
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date))
}

export function downloadCsv(csv: string, month: string) {
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `ganti-payroll-${month}.csv`
  a.click()
  URL.revokeObjectURL(url)
}