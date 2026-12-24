import { motion } from 'framer-motion'
import { MochiMascot } from './MochiMascot'

/** Shown while a screen's code loads. Appears late so quick loads don't flash. */
export function ScreenLoading() {
  return (
    <motion.div
      role="status"
      aria-label="Đang tải"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.3, duration: 0.25 }}
      className="flex h-full items-center justify-center"
    >
      <motion.div animate={{ y: [0, -14, 0] }} transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}>
        <MochiMascot size={84} />
      </motion.div>
    </motion.div>
  )
}
