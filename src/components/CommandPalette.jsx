import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bot, CornerDownLeft, Download, RefreshCw, Search } from 'lucide-react'

export default function CommandPalette({ open, onClose, onAction, navItems }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef(null)

  const commands = useMemo(() => [
    ...navItems.map(({ label, icon }) => ({ id: label, label, hint: 'Halaman', icon, action: label })),
    { id: 'sinkron', label: 'Sinkron Play Store', hint: 'Aksi', icon: RefreshCw, action: 'sinkron' },
    { id: 'export', label: 'Ekspor ulasan CSV', hint: 'Aksi', icon: Download, action: 'export' },
    { id: 'chat', label: 'Buka Orbit AI', hint: 'Aksi', icon: Bot, action: 'chat' },
  ], [navItems])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter(c => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q))
  }, [commands, query])

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  if (!open) return null

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive(a => Math.min(a + 1, filtered.length - 1)) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(a => Math.max(a - 1, 0)) }
    else if (event.key === 'Enter' && filtered[active]) { event.preventDefault(); onAction(filtered[active].action) }
    else if (event.key === 'Escape') onClose()
  }

  return (
    <motion.div className="palette-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onMouseDown={onClose}>
      <motion.div
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Palet perintah"
        initial={{ opacity: 0, y: -14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.99 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        onMouseDown={e => e.stopPropagation()}
      >
        <div className="palette-input">
          <Search size={18} />
          <input
            autoFocus
            value={query}
            onChange={e => { setQuery(e.target.value); setActive(0) }}
            onKeyDown={onKeyDown}
            placeholder="Cari halaman atau perintah…"
            aria-label="Cari halaman atau perintah"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-options"
            aria-activedescendant={filtered[active] ? `palette-${filtered[active].id}` : undefined}
          />
          <button onClick={onClose} aria-label="Tutup palet perintah">ESC</button>
        </div>
        <div className="palette-list" id="palette-options" role="listbox" ref={listRef}>
          {filtered.length === 0 && <p className="palette-empty">Tidak ada perintah untuk “{query}”.</p>}
          {filtered.map(({ id, label, hint, icon: Icon, action }, index) => (
            <button
              key={id}
              id={`palette-${id}`}
              role="option"
              aria-selected={index === active}
              data-active={index === active}
              className={index === active ? 'palette-active' : ''}
              onMouseEnter={() => setActive(index)}
              onClick={() => onAction(action)}
            >
              <Icon size={16} /> {label}
              <span className="palette-hint">{hint}</span>
              {index === active && <CornerDownLeft size={13} className="palette-enter" />}
            </button>
          ))}
        </div>
        <div className="palette-footer"><span><kbd>↑</kbd><kbd>↓</kbd> navigasi</span><span><kbd>Enter</kbd> pilih</span><span><kbd>Esc</kbd> tutup</span></div>
      </motion.div>
    </motion.div>
  )
}
