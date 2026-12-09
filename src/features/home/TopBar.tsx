import { Settings } from 'lucide-react'
import { usePersonalization } from '@/hooks/usePersonalization'
import { triggerHaptic } from '@/lib/haptic'
import { MochiBuddy } from '@/components/MochiBuddy'
import { SyncIndicator } from './SyncIndicator'

interface TopBarProps {
  onSettingsTap: () => void
}

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return 'Chào buổi sáng'
  if (hour >= 12 && hour < 18) return 'Chào buổi chiều'
  if (hour >= 18 && hour < 22) return 'Chào buổi tối'
  return 'Chào đêm khuya'
}

/** Home header — sits on the accent band, so it is white in both themes. */
export function TopBar({ onSettingsTap }: TopBarProps) {
  const { settings } = usePersonalization()
  const greeting = getGreeting()

  // z-20: above the hero, so the mascot's speech bubble can overlap it
  return (
    <header className="relative z-20 flex items-center justify-between px-5 pt-3 pb-5">
      <div className="flex min-w-0 items-center gap-3">
        {/* Mascot in a frosted bubble */}
        <span className="glass-on-accent relative flex size-12 shrink-0 items-center justify-center rounded-[18px] pt-1">
          <MochiBuddy size={38} bubble="bottom" align="start" />
        </span>
        <div className="min-w-0">
          <p className="text-white/80 text-[12px] font-semibold mb-0.5">
            {greeting}
          </p>
          <h1 className="text-[26px] font-black text-white tracking-tight leading-tight truncate">
            {settings.appName}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {/* Cloud backup status — opens Settings, where the backup card is */}
        <SyncIndicator onOpen={onSettingsTap} />
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light')
            onSettingsTap()
          }}
          className="glass-on-accent !min-h-11 flex size-11 shrink-0 items-center justify-center rounded-[16px] active:scale-95 transition-transform"
          aria-label="Cài đặt"
        >
          <Settings className="size-[18px]" />
        </button>
      </div>
    </header>
  )
}
