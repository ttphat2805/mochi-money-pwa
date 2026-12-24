import { formatShort } from '@/lib/utils'

export type MochiMood = 'happy' | 'proud' | 'worried' | 'sleepy'

export interface MonthFacts {
  isCurrentMonth: boolean
  total: number
  /** Comparison period; 0 = nothing to compare with */
  prevTotal: number
  /** 0 = no budget set */
  budget: number
  /** Today's day of month and the month's length — only used for the running month */
  day: number
  daysInMonth: number
}

/** Spending this many points ahead of the calendar counts as "too fast". */
const PACE_MARGIN_PCT = 15

/** What Mochi has to say about a month, with the face to match. */
export function getMochiSays(f: MonthFacts): { mood: MochiMood; text: string } {
  if (f.total <= 0) {
    return {
      mood: 'sleepy',
      text: f.isCurrentMonth ? 'Chưa có khoản chi nào, Mochi chợp mắt xíu nha.' : 'Tháng này không ghi khoản nào nè.',
    }
  }

  if (f.budget > 0) {
    const left = f.budget - f.total
    if (left < 0) {
      const over = formatShort(-left)
      return {
        mood: 'worried',
        text: f.isCurrentMonth ? `Ôi, lố ngân sách ${over} rồi. Mình hãm lại chút nha!` : `Tháng này lố ngân sách ${over} đó.`,
      }
    }
    if (!f.isCurrentMonth) return { mood: 'proud', text: `Tháng này còn dư ${formatShort(left)}, giỏi ghê!` }
    const daysLeft = f.daysInMonth - f.day + 1
    const usedPct = (f.total / f.budget) * 100
    const elapsedPct = (f.day / f.daysInMonth) * 100
    if (usedPct > elapsedPct + PACE_MARGIN_PCT) {
      return { mood: 'worried', text: `Tiêu hơi nhanh đó, còn ${formatShort(left)} cho ${daysLeft} ngày thôi.` }
    }
    return { mood: 'proud', text: `Giỏi ghê! Còn ${formatShort(left)} cho ${daysLeft} ngày nữa.` }
  }

  if (f.prevTotal > 0 && f.total !== f.prevTotal) {
    const diff = formatShort(Math.abs(f.total - f.prevTotal))
    const than = f.isCurrentMonth ? 'cùng kỳ tháng trước' : 'tháng trước đó'
    return f.total < f.prevTotal
      ? { mood: 'proud', text: `Chi ít hơn ${than} ${diff}, giỏi ghê!` }
      : { mood: 'happy', text: `Chi nhiều hơn ${than} ${diff}, để ý chút nha.` }
  }
  return { mood: 'happy', text: 'Mochi đang theo dõi chi tiêu cùng bạn nè!' }
}
