import { useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'

export interface BoardPost {
  id: string
  shift_id: string
  posted_by: string
  posted_by_name: string
  type: 'swap' | 'give' | 'drop'
  status: 'open' | 'locked' | 'approved' | 'rejected' | 'cancelled'
  locked_by: string | null
  date: string
  start_time: string
  end_time: string
  station: string | null
  base_hours: number
  min_skill_id: string | null
}

interface RawShift {
  date: string
  start_time: string
  end_time: string
  station: string | null
  base_hours: number | string
  min_skill_id: string | null
}

interface RawRow {
  id: string
  shift_id: string
  posted_by: string
  type: 'swap' | 'give' | 'drop'
  status: BoardPost['status']
  locked_by: string | null
  shifts: RawShift
  poster: { name: string } | null
}

export function useCoverBoard(orgId: string | null) {
  const [posts, setPosts] = useState<BoardPost[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const firstLoad = useRef(true)

  const load = useCallback(() => {
    if (!orgId) return
    if (firstLoad.current) setLoading(true)
    supabase
      .from('swap_posts')
      .select(
        `id, shift_id, posted_by, type, status, locked_by,
         shifts!swap_posts_shift_id_fkey!inner(date, start_time, end_time, station, base_hours, min_skill_id),
         poster:users!swap_posts_posted_by_fkey(name)`,
      )
      .eq('org_id', orgId)
      .in('status', ['open', 'locked'])
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          setErrorMsg(error.message)
          setPosts([])
        } else {
          setErrorMsg(null)
          setPosts(
            ((data ?? []) as unknown as RawRow[]).map((r) => ({
              id: r.id,
              shift_id: r.shift_id,
              posted_by: r.posted_by,
              posted_by_name: r.poster?.name ?? '?',
              type: r.type,
              status: r.status,
              locked_by: r.locked_by ?? null,
              date: r.shifts.date,
              start_time: r.shifts.start_time.slice(0, 5),
              end_time: r.shifts.end_time.slice(0, 5),
              station: r.shifts.station,
              base_hours: Number(r.shifts.base_hours),
              min_skill_id: r.shifts.min_skill_id ?? null,
            })),
          )
        }
        setLoading(false)
        firstLoad.current = false
      })
  }, [orgId])

  useEffect(() => {
    load()
    if (!orgId) return
    const channel = supabase
      .channel('board-' + orgId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'swap_posts' }, () => load())
      .subscribe()
    const poll = setInterval(load, 10000)
    return () => {
      supabase.removeChannel(channel)
      clearInterval(poll)
    }
  }, [load, orgId])

  return { posts, loading, errorMsg, refetch: load }
}