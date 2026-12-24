import { MochiBuddy } from '@/components/MochiBuddy'
import type { MochiMood } from '@/lib/mochiMood'

/** Mochi with a speech bubble about the month. */
export function MochiSays({ mood, text }: { mood: MochiMood; text: string }) {
  return (
    <div className="flex items-center gap-4">
      <MochiBuddy size={68} mood={mood} align="start" bubble="bottom" withCoin={mood !== 'sleepy'} className="shrink-0" />
      <p className="mochi-says relative min-w-0 rounded-[18px] border border-border bg-card px-4 py-3 text-[14px] leading-snug font-bold text-text">
        {text}
      </p>
    </div>
  )
}
