import { addDays } from './streaks'

const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']

/**
 * Title + date line for a calendar day: "Hôm nay" / "Hôm qua" / "Ngày mai",
 * otherwise the weekday. Pure string math on 'YYYY-MM-DD' (no local-TZ Date
 * parsing, which can shift the day).
 */
export function getDayLabel(dateStr: string, today: string): { title: string; sub: string } {
  const [year, month, day] = dateStr.split('-').map(Number)
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay()

  const title =
    dateStr === today
      ? 'Hôm nay'
      : dateStr === addDays(today, -1)
        ? 'Hôm qua'
        : dateStr === addDays(today, 1)
          ? 'Ngày mai'
          : WEEKDAYS[dow]

  return {
    title,
    sub: `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`,
  }
}
