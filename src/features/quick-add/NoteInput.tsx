import { useState, useRef } from 'react'
import { Pencil } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { usePersonalization } from '@/hooks/usePersonalization'

interface NoteInputProps {
  value: string
  onChange: (value: string) => void
  onFocusChange?: (isFocused: boolean) => void
}

export function NoteInput({ value, onChange, onFocusChange }: NoteInputProps) {
  const [isFocused, setIsFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const { settings } = usePersonalization()
  const accent = settings.accentColor

  const hasValue = value.length > 0

  return (
    <motion.div
      onClick={() => inputRef.current?.focus()}
      className={cn(
        "flex h-10 items-center gap-2 px-3.5 rounded-xl cursor-text border transition-colors duration-200",
        isFocused ? "bg-card border-accent" : hasValue ? "bg-card border-transparent" : "bg-fill-strong border-transparent"
      )}
    >
      <Pencil
        size={14}
        className="shrink-0 transition-colors duration-200"
        style={{ color: isFocused ? accent : 'var(--color-text-hint)' }}
      />

      <input
        ref={inputRef}
        type="text"
        autoComplete="off"
        inputMode="text"
        enterKeyHint="done"
        value={value}
        onFocus={() => {
          setIsFocused(true)
          onFocusChange?.(true)
        }}
        onBlur={() => {
          setIsFocused(false)
          onFocusChange?.(false)
        }}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Pressing "Done" / Enter on iOS blur the input → keyboard closes cleanly
          if (e.key === 'Enter') {
            e.preventDefault()
            inputRef.current?.blur()
          }
        }}
        placeholder="Ghi chú (tùy chọn)"
        className="w-full bg-transparent text-[12px] font-medium outline-none text-text leading-none"
        style={{
          '--placeholder-color': 'var(--color-text-hint)',
        } as React.CSSProperties}
        maxLength={100}
      />

      {/* Character counter - only when focused and has content */}
      <AnimatePresence>
        {isFocused && value.length > 60 && (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-[11px] text-text-hint/60 shrink-0 font-mono"
          >
            {100 - value.length}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
