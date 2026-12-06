export function shareShiftLink(shift: {
  date: string
  startTime: string
  endTime: string
  station: string | null
}): string {
  const appUrl = window.location.origin
  const when = new Date(shift.date + 'T00:00:00').toLocaleDateString('en-MY', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  })
  const text = encodeURIComponent(
    `🔁 Shift up for grabs: ${when}, ${shift.startTime}–${shift.endTime} (${shift.station ?? 'General'}). Take it on Ganti: ${appUrl}`,
  )
  return `https://wa.me/?text=${text}`
}