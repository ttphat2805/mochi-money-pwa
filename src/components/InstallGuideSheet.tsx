import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { InstallGuide } from '@/components/InstallGuide'
import { MochiMascot } from '@/components/MochiMascot'
import { useAppStore } from '@/stores/appStore'

/** Bottom sheet with the install guide — opened from the banner or Settings. */
export function InstallGuideSheet() {
  const open = useAppStore((s) => s.installGuideOpen)
  const setOpen = useAppStore((s) => s.setInstallGuideOpen)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="bg-card p-0" style={{ maxHeight: '88dvh' }}>
        <div className="safe-bottom flex flex-col gap-4 overflow-y-auto px-5 pt-4">
          <div className="flex flex-col items-center gap-1 text-center">
            <MochiMascot size={72} />
            <SheetTitle className="mt-1">Cài Mochi lên màn hình chính</SheetTitle>
            <SheetDescription className="text-[12px] text-text-muted">
              Miễn phí, không cần App Store — chỉ mất 10 giây
            </SheetDescription>
          </div>
          <InstallGuide source="sheet" onInstalled={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
