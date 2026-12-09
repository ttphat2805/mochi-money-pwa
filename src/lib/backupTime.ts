/**
 * "lúc 14:32 hôm nay" · "lúc 14:32 hôm qua" · "lúc 14:32 · 03/12" · "vừa xong"
 * (local time) — reads naturally after "Đã sao lưu" / "Sao lưu".
 */
export function formatBackupTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  if (now.getTime() - d.getTime() < 60_000 && now.getTime() >= d.getTime()) return 'vừa xong'
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diffDays = Math.round((day(now) - day(d)) / 86_400_000)
  if (diffDays === 0) return `lúc ${hm} hôm nay`
  if (diffDays === 1) return `lúc ${hm} hôm qua`
  const dm = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
  return d.getFullYear() === now.getFullYear() ? `lúc ${hm} · ${dm}` : `lúc ${hm} · ${dm}/${d.getFullYear()}`
}
