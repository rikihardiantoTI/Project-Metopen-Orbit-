import { motion, useReducedMotion } from 'framer-motion'

export default function SpotlightPanel({ className = '', children, delay = 0, ...props }) {
  const reduced = useReducedMotion()
  const onMouseMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`)
    event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`)
  }
  return (
    <motion.article
      className={`panel spotlight ${className}`}
      onMouseMove={reduced ? undefined : onMouseMove}
      initial={reduced ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, delay, ease: [0.22, 1, 0.36, 1] }}
      {...props}
    >
      {children}
    </motion.article>
  )
}
