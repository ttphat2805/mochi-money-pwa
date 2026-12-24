import { Loader2, ShieldAlert, ShieldCheck } from 'lucide-react'
import { CloseButton } from '@/components/CloseButton'
import type { useBackupNudge } from '@/hooks/useBackupNudge'
import { triggerHaptic } from '@/lib/haptic'

/** Home card for useBackupNudge. */
export function BackupNudge({ nudge }: { nudge: ReturnType<typeof useBackupNudge> }) {
  const { stopped, busy, run, snooze } = nudge
  const Icon = stopped ? ShieldAlert : ShieldCheck
  return (
    <div className="px-4">
      <div className="glass flex items-center gap-3 rounded-[24px] p-3">
        <div className="flex size-11 shrink-0 max-[359px]:hidden items-center justify-center rounded-[14px] bg-accent/15 text-accent-dark">
          <Icon size={20} aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] leading-tight font-bold text-text">
            {stopped ? 'Sao lưu đang tạm dừng' : 'Giữ dữ liệu an toàn'}
          </p>
          <p className="mt-0.5 text-[12px] leading-snug font-medium text-text-muted">
            {stopped ? 'Xác thực lại để tiếp tục' : 'Mất máy vẫn lấy lại được'}
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            triggerHaptic('light')
            run()
          }}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-[13px] font-bold text-on-accent transition-transform active:scale-95 disabled:opacity-60"
        >
          {busy && <Loader2 size={14} className="animate-spin" aria-hidden />}
          {stopped ? 'Xác thực' : 'Sao lưu'}
        </button>
        <CloseButton label="Để sau, ẩn gợi ý sao lưu" onClick={snooze} />
      </div>
    </div>
  )
}
