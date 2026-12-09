import { useState } from 'react'
import { AlertCircle, CloudOff, CloudUpload, Fingerprint, Loader2, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CloudRestoreDialog } from '@/components/CloudRestoreDialog'
import { useCloudBackup } from '@/hooks/useCloudBackup'
import { formatBackupTime } from '@/lib/backupTime'
import { isPasskeySupported } from '@/lib/cloudBackup'
import { triggerHaptic } from '@/lib/haptic'
import { cn } from '@/lib/utils'
import { SettingsRow } from './SettingsRow'
import { Divider } from './SettingsHelpers'

/** Settings → "Sao lưu tự động": passkey-based cloud backup. */
export function CloudBackupCard() {
  const cloud = useCloudBackup()
  const { state, busy } = cloud
  const [confirm, setConfirm] = useState<'disable' | 'delete' | null>(null)
  const tap = (fn: () => void) => () => {
    triggerHaptic('light')
    fn()
  }

  if (!isPasskeySupported()) {
    return (
      <div className="mx-4 flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5">
        <CloudOff size={18} className="text-text-hint" aria-hidden />
        <p className="text-[13px] text-text-muted">Thiết bị này không hỗ trợ passkey nên chưa sao lưu tự động được.</p>
      </div>
    )
  }

  // ── Off: pitch + enable / restore ──
  if (!state.enabled) {
    return (
      <>
        <div className="mx-4 overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex gap-3 px-4 pt-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-accent/15 text-accent-dark">
              <ShieldCheck size={20} aria-hidden />
            </span>
            <div>
              <p className="text-[14px] font-bold text-text">Sao lưu tự động</p>
              <p className="mt-0.5 text-[12px] leading-snug text-text-muted">
                Tự sao lưu lên cloud mỗi khi có thay đổi. Xoá app hay đổi máy, chỉ cần Face ID là lấy lại dữ liệu.
                Không cần tài khoản hay mật khẩu.
              </p>
            </div>
          </div>
          <div className="flex gap-2 p-4">
            <button
              type="button"
              onClick={tap(() => void cloud.enable())}
              disabled={busy !== null}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-accent text-[14px] font-bold text-on-accent active:scale-[0.97] transition-transform disabled:opacity-60"
            >
              {busy === 'enable' ? <Loader2 size={16} className="animate-spin" /> : <Fingerprint size={16} aria-hidden />}
              Bật sao lưu
            </button>
            <button
              type="button"
              onClick={tap(() => void cloud.startRestore())}
              disabled={busy !== null}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-fill text-[14px] font-bold text-text ring-1 ring-border active:scale-[0.97] transition-transform disabled:opacity-60"
            >
              {busy === 'fetch' ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} aria-hidden />}
              Khôi phục
            </button>
          </div>
          <p className="border-t border-border px-4 py-2.5 text-[11px] text-text-hint">
            Đã từng bật sao lưu trên máy khác hoặc trước khi xoá app? Chọn <b className="text-text-muted">Khôi phục</b>.
          </p>
        </div>
        <CloudRestoreDialog
          snapshot={cloud.pending}
          loading={busy === 'restore'}
          onCancel={cloud.cancelRestore}
          onConfirm={() => void cloud.confirmRestore()}
        />
      </>
    )
  }

  // ── On: status + actions ──
  const status = state.uploading
    ? { text: 'Đang sao lưu…', tone: 'text-text-muted' }
    : state.needsReauth
      ? { text: 'Cần xác thực lại để tiếp tục sao lưu', tone: 'text-warning' }
      : state.lastError
        ? { text: `Chưa sao lưu được: ${state.lastError}`, tone: 'text-danger-text' }
        : state.dirty
          ? { text: 'Có thay đổi chờ sao lưu', tone: 'text-text-muted' }
          : state.lastBackupAt
            ? { text: `Đã sao lưu ${formatBackupTime(state.lastBackupAt)}`, tone: 'text-success' }
            : { text: 'Chưa có bản sao lưu', tone: 'text-text-muted' }

  return (
    <>
      <div className="mx-4 overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center gap-3 px-4 py-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-success/15 text-success">
            {state.needsReauth || state.lastError ? <AlertCircle size={20} aria-hidden /> : <ShieldCheck size={20} aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold text-text">Sao lưu tự động đang bật</p>
            <p className={cn('mt-0.5 text-[12px] font-medium', status.tone)} role="status">{status.text}</p>
          </div>
        </div>
        <Divider />
        {state.needsReauth ? (
          <SettingsRow
            icon={<Fingerprint size={18} className="text-accent-dark" />}
            label="Xác thực bằng Face ID"
            sublabel="Tiếp tục sao lưu trên máy này"
            onTap={() => void cloud.reauth()}
            loading={busy === 'reauth'}
          />
        ) : (
          <SettingsRow
            icon={<CloudUpload size={18} className="text-text-muted" />}
            label="Sao lưu ngay"
            onTap={() => void cloud.backupNow()}
            loading={busy === 'upload' || !!state.uploading}
          />
        )}
        <Divider />
        <SettingsRow
          icon={<RotateCcw size={18} className="text-text-muted" />}
          label="Khôi phục từ cloud"
          sublabel="Thay dữ liệu trên máy bằng bản sao lưu mới nhất"
          onTap={() => void cloud.startRestore()}
          loading={busy === 'fetch'}
        />
        <Divider />
        <SettingsRow
          icon={<CloudOff size={18} className="text-text-muted" />}
          label="Tắt sao lưu trên máy này"
          sublabel="Bản sao lưu trên cloud vẫn được giữ"
          onTap={() => setConfirm('disable')}
        />
        <Divider />
        <SettingsRow
          icon={<Trash2 size={18} className="text-danger" />}
          label="Xoá dữ liệu trên cloud"
          onTap={() => setConfirm('delete')}
          loading={busy === 'delete'}
          danger
        />
      </div>

      <CloudRestoreDialog
        snapshot={cloud.pending}
        loading={busy === 'restore'}
        onCancel={cloud.cancelRestore}
        onConfirm={() => void cloud.confirmRestore()}
      />
      <ConfirmDialog
        open={confirm === 'disable'}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null)
          cloud.disable()
        }}
        variant="warning"
        title="Tắt sao lưu tự động?"
        description="Thay đổi mới trên máy này sẽ không được sao lưu nữa. Các bản đã sao lưu vẫn còn trên cloud."
        confirmLabel="Tắt"
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null)
          void cloud.deleteCloud()
        }}
        variant="delete"
        title="Xoá dữ liệu trên cloud?"
        description="Mọi bản sao lưu sẽ bị xoá vĩnh viễn. Dữ liệu trên máy này không bị ảnh hưởng. Passkey trong iCloud Keychain có thể xoá thủ công trong app Mật khẩu."
        confirmLabel="Xoá vĩnh viễn"
      />
    </>
  )
}
