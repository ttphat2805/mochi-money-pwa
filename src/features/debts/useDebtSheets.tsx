import { useCallback, useMemo, useState } from 'react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { normalizePersonName } from '@/lib/debt'
import { removeDebt, settleDebt, type DebtView } from '@/hooks/useDebts'
import type { Debt, DebtDirection } from '@/types'
import { DebtFormSheet } from './DebtFormSheet'
import { DebtDetailSheet } from './DebtDetailSheet'

interface Options {
  views: DebtView[]
  personNames: string[]
  /** Navigate to a person's page; omit on the person page itself */
  onOpenPerson?: (personKey: string) => void
}

/**
 * Owns the add/edit form, the detail sheet and the delete confirm, so the
 * list page and the person page behave identically.
 */
export function useDebtSheets({ views, personNames, onOpenPerson }: Options) {
  const [formOpen, setFormOpen] = useState(false)
  const [editDebt, setEditDebt] = useState<Debt | undefined>()
  const [formDefaults, setFormDefaults] = useState<{ direction: DebtDirection; personName?: string }>({
    direction: 'lend',
  })
  const [detailId, setDetailId] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Debt | null>(null)

  // Always read the live row so the sheet reflects payments instantly
  const detailView = useMemo(
    () => (detailId == null ? null : views.find((v) => v.debt.id === detailId) ?? null),
    [detailId, views],
  )
  const editHasPayments = useMemo(
    () => !!editDebt && (views.find((v) => v.debt.id === editDebt.id)?.payments.length ?? 0) > 0,
    [editDebt, views],
  )

  const openAdd = useCallback((direction: DebtDirection, personName?: string) => {
    setEditDebt(undefined)
    setFormDefaults({ direction, personName })
    setFormOpen(true)
  }, [])

  const openDetail = useCallback((v: DebtView) => setDetailId(v.debt.id ?? null), [])
  const settle = useCallback((v: DebtView) => void settleDebt(v.debt, v.remaining), [])
  /** Swipe delete: no dialog — the toast offers undo. */
  const quickDelete = useCallback((v: DebtView) => void removeDebt(v.debt), [])

  const sheets = (
    <>
      <DebtFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editDebt={editDebt}
        defaultDirection={formDefaults.direction}
        defaultPersonName={formDefaults.personName}
        personNames={personNames}
        lockKind={editHasPayments}
      />

      <DebtDetailSheet
        view={detailView}
        onClose={() => setDetailId(null)}
        onOpenPerson={
          onOpenPerson && detailView
            ? () => {
                const key = normalizePersonName(detailView.debt.personName)
                setDetailId(null)
                onOpenPerson(key)
              }
            : undefined
        }
        onEdit={() => {
          if (!detailView) return
          setEditDebt(detailView.debt)
          setDetailId(null)
          setFormOpen(true)
        }}
        onDelete={() => {
          if (detailView) setDeleteTarget(detailView.debt)
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return
          const target = deleteTarget
          setDeleteTarget(null)
          setDetailId(null)
          await removeDebt(target)
        }}
        title="Xoá khoản nợ này?"
        description="Lịch sử trả của khoản này cũng sẽ bị xoá. Bạn có 5 giây để hoàn tác."
        confirmLabel="Xoá"
      />
    </>
  )

  return { sheets, openAdd, openDetail, settle, quickDelete }
}
