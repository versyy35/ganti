import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import type { Shift } from '../lib/legality/rules'

export interface RotaShift extends Shift {
  station: string | null
}

interface DbShift {
  id: string
  date: string
  start_time: string
  end_time: string
  station: string | null
  min_skill_id: string | null
  base_hours: number | string
  is_public_holiday: boolean
}

export function useRota(userId: string | null) {
  const [shifts, setShifts] = useState<RotaShift[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    if (!userId) return
    setLoading(true)

    // shifts assigned to me that are NOT part of an active swap post (open/locked)
    supabase
      .from('shifts')
      .select(
        `id, date, start_time, end_time, station, min_skill_id, base_hours, is_public_holiday,
         swap_posts!swap_posts_shift_id_fkey(id, status)`,
      )
      .eq('assigned_user_id', userId)
      .gte('date', new Date().toISOString().slice(0, 10))
      .order('date')
      .then(({ data, error }) => {
        if (error) {
          console.error('rota fetch:', error.message)
          setShifts([])
        } else {
          setShifts(
            ((data ?? []) as unknown as (DbShift & { swap_posts: { id: string; status: string }[] | null })[])
              .filter((r) => {
                const active = (r.swap_posts ?? []).some((p) => p.status === 'open' || p.status === 'locked')
                const approved = (r.swap_posts ?? []).some((p) => p.status === 'approved')
                // hide if an active or approved post exists for it (approved = it moved to someone else)
                return !active && !approved
              })
              .map((r) => ({
                id: r.id,
                date: r.date,
                startTime: r.start_time.slice(0, 5),
                endTime: r.end_time.slice(0, 5),
                station: r.station,
                minSkillId: r.min_skill_id,
                baseHours: Number(r.base_hours),
                isPublicHoliday: r.is_public_holiday,
              })),
          )
        }
        setLoading(false)
      })
  }, [userId])

  useEffect(() => {
    load()
  }, [load])

  return { shifts, loading, refetch: load }
}