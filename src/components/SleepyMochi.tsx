import { CuteDecor } from './CuteDecor'
import { MochiBuddy } from './MochiBuddy'

/** Empty state: Mochi asleep among clouds and stars. */
export function SleepyMochi({ size = 132 }: { size?: number }) {
  return (
    <div className="relative isolate">
      <CuteDecor scene="sky" />
      <MochiBuddy size={size} mood="sleepy" withCoin={false} />
      <span className="pointer-events-none absolute -top-5 -right-5 font-heading font-bold text-accent-dark" aria-hidden>
        <span className="absolute top-7 -left-3 text-[14px] opacity-60">z</span>
        <span className="absolute top-2 left-0 text-[19px] opacity-75">z</span>
        <span className="absolute -top-5 left-4 text-[25px]">z</span>
      </span>
    </div>
  )
}
