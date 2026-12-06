import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { checkSwap, type Finding, type Shift, type Worker } from '../lib/legality/rules'
import type { BoardPost } from '../hooks/useCoverBoard'

export function ApprovalCard({ post, managerId, onDone }: { post: BoardPost; managerId: string; onDone: () => void }) {
  const [claimerName, setClaimerName] = useState('?')
  const [beforeHours, setBeforeHours] = useState<number | null>(null)
  const [findings, setFindings] = useState<Finding[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (!post.locked_by) return

    async function analyse() {
      // claimer profile
      const { data: w } = await supabase
        .from('users')
        .select('id, name, monthly_wage, is_shift_worker, rest_day')
        .eq('id', post.locked_by)
        .single()
      if (!w) return
      setClaimerName(w.name)

      // claimer's skills
      const { data: sk } = await supabase
        .from('user_skills')
        .select('skill_id')
        .eq('user_id', post.locked_by)
      const skills = (sk ?? []).map((r: { skill_id: string }) => r.skill_id)

      // claimer's shifts in the 2 weeks up to the posted shift
      const d = new Date(post.date + 'T00:00:00Z')
      d.setUTCDate(d.getUTCDate() - 14)
      const { data: rows } = await supabase
        .from('shifts')
        .select('id, date, start_time, end_time, station, min_skill_id, base_hours, is_public_holiday')
        .eq('assigned_user_id', post.locked_by)
        .gte('date', d.toISOString().slice(0, 10))
        .lte('date', post.date)
      const existing: Shift[] = (rows ?? []).map((r: Record<string, unknown>) => ({
        id: r.id as string,
        date: r.date as string,
        startTime: String(r.start_time).slice(0, 5),
        endTime: String(r.end_time).slice(0, 5),
        station: (r.station as string | null) ?? null,
        minSkillId: (r.min_skill_id as string | null) ?? null,
        baseHours: Number(r.base_hours),
        isPublicHoliday: Boolean(r.is_public_holiday),
      }))

      const weekStart = getWeekStart(post.date)
      const before = existing
        .filter((s) => s.date !== post.date && getWeekStart(s.date) === weekStart)
        .reduce((a, s) => a + s.baseHours, 0)
      setBeforeHours(before)

      const worker: Worker = {
        id: w.id,
        name: w.name,
        monthlyWage: Number(w.monthly_wage),
        isShiftWorker: w.is_shift_worker,
        restDay: w.rest_day,
        skills,
      }
      const proposed: Shift = {
        id: post.shift_id,
        date: post.date,
        startTime: post.start_time,
        endTime: post.end_time,
        station: post.station,
        minSkillId: post.min_skill_id,
        baseHours: post.base_hours,
        isPublicHoliday: false,
      }
      setFindings(checkSwap({ worker, shiftToAdd: proposed, shiftsInWindow: existing.filter((s) => s.id !== post.shift_id) }))
    }
    analyse()
  }, [post])

  async function act(action: 'approve' | 'reject') {
    setBusy(true)
    setError(null)
    const { error } =
      action === 'approve'
        ? await supabase.rpc('approve_swap', { p_post_id: post.id, p_manager: managerId })
        : await supabase.rpc('reject_swap', { p_post_id: post.id, p_manager: managerId, p_reason: reason || 'No reason given' })
    setBusy(false)
    if (error) {
      setError(error.message)
      return
    }
    onDone()
  }

  const blocks = findings.filter((f) => f.severity === 'block')
  const warns = findings.filter((f) => f.severity === 'warn')
  const otCost = findings.find((f) => f.code === 'WEEKLY_LIMIT' || f.code === 'SHIFT_AVG_LIMIT')?.costRM
  const afterHours = beforeHours !== null ? beforeHours + post.base_hours : null

  return (
    <div className="rounded-xl bg-slate-900 border border-slate-800 p-4">
      <div className="flex justify-between items-start">
        <div>
          <div className="font-semibold">
            {new Date(post.date + 'T00:00:00').toLocaleDateString('en-MY', { weekday: 'short', day: 'numeric', month: 'short' })}
            {' · '}{post.start_time}–{post.end_time} · {post.station ?? 'General'}
          </div>
          <div className="text-sm text-slate-400">
            {post.posted_by_name} ({post.type}) → claimed by {claimerName}
          </div>
        </div>
        <span className="text-xs text-amber-400 border border-amber-700 rounded-lg px-2 py-1">locked</span>
      </div>

      {afterHours !== null && (
        <div className="mt-3 text-sm">
          Claimer&apos;s week: <span className="font-semibold">{beforeHours}h → {afterHours}h</span>
          {otCost !== undefined && (
            <span className="ml-2 text-amber-300">· OT cost ≈ RM{otCost.toFixed(2)}</span>
          )}
        </div>
      )}

      {blocks.map((f) => (
        <div key={f.code} className="mt-2 rounded-lg bg-red-900/40 border border-red-700 p-2 text-sm text-red-300">
          ⛔ {f.message}
        </div>
      ))}
      {warns.map((f) => (
        <div key={f.code} className="mt-2 rounded-lg bg-amber-900/30 border border-amber-700 p-2 text-sm text-amber-300">
          ⚠️ {f.message}
        </div>
      ))}

      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (for reject)"
        className="mt-3 w-full rounded-lg bg-slate-950 border border-slate-800 p-2 text-sm"
      />
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button
          onClick={() => act('reject')}
          disabled={busy}
          className="flex-1 rounded-lg border border-red-700 p-2 text-sm font-semibold text-red-300 hover:bg-red-900/30 disabled:opacity-50"
        >
          Reject
        </button>
        <button
          onClick={() => act('approve')}
          disabled={busy || blocks.length > 0}
          className="flex-1 rounded-lg bg-emerald-600 p-2 text-sm font-semibold hover:bg-emerald-500 disabled:opacity-50"
        >
          Approve
        </button>
      </div>
      <p className="mt-2 text-[10px] text-slate-500">
        Guidance based on the Employment Act 1955 (Peninsular Malaysia). Not legal advice.
      </p>
    </div>
  )
}

function getWeekStart(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z')
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() - (day - 1))
  return d.toISOString().slice(0, 10)
}