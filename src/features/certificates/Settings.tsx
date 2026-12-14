import type { ReactNode } from 'react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { BORDERS, type Border } from '../../lib/borders'
import { CASES, FONTS, LINE, POINT, type Words } from '../../lib/certificate'
import type { CertificateItem, CertificateLayout, TextItem } from '../../lib/types'
import { Stage } from './Stage'

const NO_LINKS = {}
const GOLD = '#c9a227'
const fontNames = Object.fromEntries(Object.entries(FONTS).map(([key, f]) => [key, f.name])) as Record<TextItem['font'], string>
const fontStyles = Object.fromEntries(Object.entries(FONTS).map(([key, f]) => [key, f.css]))
const FILL_INS = { student: 'Student', course: 'Course', date: 'Date', number: 'Number', academy: 'Academy' }

function Row({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      {children(id)}
    </div>
  )
}

/** Only a complete, sensible number reaches the page, so it can be typed freely. */
function NumberRow({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <Row label={label}>
      {(id) => (
        <input
          id={id}
          type="number"
          className="input"
          min={min}
          max={max}
          step="any"
          value={typed ?? Math.round(value * 10) / 10}
          onChange={(e) => {
            setTyped(e.target.value)
            const n = e.target.valueAsNumber
            if (n >= min && n <= max) onChange(n)
          }}
          onBlur={() => setTyped(null)}
        />
      )}
    </Row>
  )
}

function Choice<T extends string>({ label, value, options, fonts, onChange }: { label: string; value: T; options: Record<T, string>; fonts?: Record<string, string>; onChange: (v: T) => void }) {
  return (
    <Row label={label}>
      {(id) => (
        <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value as T)}>
          {Object.entries<string>(options).map(([key, name]) => (
            <option key={key} value={key} style={fonts && { fontFamily: fonts[key] }}>
              {name}
            </option>
          ))}
        </select>
      )}
    </Row>
  )
}

function ColourRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <Row label={label}>{(id) => <input id={id} type="color" className="h-10 w-20 rounded-lg border border-line" value={value} onChange={(e) => onChange(e.target.value)} />}</Row>
}

type PageProps = { words: Words; layout: CertificateLayout; onChange: (more: Partial<CertificateLayout>) => void; onTurn: (page: CertificateLayout['page']) => void }

export function PageSettings({ layout, words, onChange, onTurn }: PageProps) {
  return (
    <div className="space-y-4">
      <h2 className="text-base">Page</h2>
      <Choice label="Shape" value={layout.page} options={{ landscape: 'Wide', portrait: 'Tall' }} onChange={onTurn} />
      <ColourRow label="Page colour" value={layout.background} onChange={(background) => onChange({ background })} />
      <Borders layout={layout} words={words} onChange={onChange} />
      {layout.border !== 'none' && <ColourRow label="Border colour" value={layout.border_color} onChange={(border_color) => onChange({ border_color })} />}
      {BORDERS[layout.border].two && <ColourRow label="Second border colour" value={layout.border_accent ?? layout.border_color} onChange={(border_accent) => onChange({ border_accent })} />}
      <p className="text-ink-2">Select anything on the certificate to change it.</p>
    </div>
  )
}

function Borders({ layout, words, onChange }: { layout: CertificateLayout; words: Words; onChange: (more: Partial<CertificateLayout>) => void }) {
  const { page, background, border_color, border_accent } = layout
  const samples = useMemo(
    () => (Object.keys(BORDERS) as Border[]).map((border): CertificateLayout => ({ page, background, border, border_color, border_accent, items: [] })),
    [page, background, border_color, border_accent],
  )
  return (
    <fieldset>
      <legend className="mb-1 font-medium">Border</legend>
      <div className="grid grid-cols-3 gap-2">
        {samples.map((s) => (
          <button
            key={s.border}
            type="button"
            aria-pressed={layout.border === s.border}
            // Ornaments look best in two colours, so the first one chosen brings gold with it.
            onClick={() => onChange({ border: s.border, ...(BORDERS[s.border].two && s.border !== 'double' && !border_accent && { border_accent: GOLD }) })}
            className="rounded-lg border border-line p-1 text-xs hover:bg-canvas aria-pressed:border-violet aria-pressed:bg-lilac"
          >
            {/* One corner, close up, as thin lines are lost on a whole page this small. */}
            <span className="block aspect-[4/3] overflow-hidden">
              <span className="block w-[260%]">
                <Stage layout={s} links={NO_LINKS} words={words} />
              </span>
            </span>
            <span className="mt-1 block">{BORDERS[s.border].name}</span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

type ItemProps = {
  item: CertificateItem
  onChange: (more: Partial<CertificateItem>) => void
  onRemove: () => void
  onFront?: () => void
  onBack?: () => void
  onDone: () => void
}

export function ItemSettings({ item, onChange, onRemove, onFront, onBack, onDone }: ItemProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base">{{ text: 'Text', image: 'Picture', shape: 'Line or block' }[item.type]}</h2>
        <button type="button" className="link" onClick={onDone}>
          Page settings
        </button>
      </div>
      {item.type === 'text' && <TextSettings item={item} onChange={onChange} />}
      {item.type === 'shape' && <ColourRow label="Colour" value={item.color} onChange={(color) => onChange({ color })} />}
      <details>
        <summary className="cursor-pointer font-medium">Position and size (mm)</summary>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberRow label="From left" value={item.x} min={-300} max={300} onChange={(x) => onChange({ x })} />
          <NumberRow label="From top" value={item.y} min={-300} max={300} onChange={(y) => onChange({ y })} />
          <NumberRow label="Width" value={item.w} min={0.2} max={400} onChange={(w) => onChange({ w })} />
          <NumberRow label="Height" value={item.h} min={0.2} max={400} onChange={(h) => onChange({ h })} />
        </div>
      </details>
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <button type="button" className="btn-plain" disabled={!onFront} onClick={onFront}>
          To front
        </button>
        <button type="button" className="btn-plain" disabled={!onBack} onClick={onBack}>
          To back
        </button>
        <button type="button" className="btn-plain text-bad" onClick={onRemove}>
          Remove
        </button>
      </div>
    </div>
  )
}

function TextSettings({ item, onChange }: { item: TextItem; onChange: (more: Partial<TextItem>) => void }) {
  const box = useRef<HTMLTextAreaElement>(null)
  // Where to put the cursor after a fill-in has been typed for the person.
  const cursor = useRef<number | null>(null)
  useEffect(() => {
    if (cursor.current === null) return
    box.current?.focus()
    box.current?.setSelectionRange(cursor.current, cursor.current)
    cursor.current = null
  })
  const insert = (key: string) => {
    const { selectionStart: a, selectionEnd: b } = box.current!
    const word = `{${key}}`
    cursor.current = a + word.length
    onChange({ text: item.text.slice(0, a) + word + item.text.slice(b) })
  }
  return (
    <>
      <Row label="Words">{(id) => <textarea id={id} ref={box} rows={3} maxLength={1000} className="input" value={item.text} onChange={(e) => onChange({ text: e.target.value })} />}</Row>
      <div>
        <p className="mb-1 text-xs text-ink-2">Add something filled in for each student:</p>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(FILL_INS).map(([key, name]) => (
            <button key={key} type="button" className="rounded-full bg-lilac px-3 py-1.5 text-xs font-medium text-link" onClick={() => insert(key)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <Choice label="Font" value={item.font} options={fontNames} fonts={fontStyles} onChange={(font) => onChange({ font })} />
      <Choice label="Capital letters" value={item.case ?? 'none'} options={CASES} onChange={(how) => onChange({ case: how })} />
      <div className="grid grid-cols-2 gap-3">
        <NumberRow
          label="Size"
          value={item.size}
          min={4}
          max={200}
          // A box that is too low would shrink the letters back again.
          onChange={(size) => onChange({ size, h: Math.max(item.h, Math.ceil(size * POINT * LINE * item.text.split('\n').length)) })}
        />
        <Choice label="Place" value={item.align} options={{ left: 'Left', center: 'Middle', right: 'Right' }} onChange={(align) => onChange({ align })} />
        <ColourRow label="Colour" value={item.color} onChange={(color) => onChange({ color })} />
      </div>
      <div className="flex gap-5">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="size-4 accent-violet" checked={item.bold} onChange={(e) => onChange({ bold: e.target.checked })} />
          Bold
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="size-4 accent-violet" checked={item.italic} onChange={(e) => onChange({ italic: e.target.checked })} />
          Italic
        </label>
      </div>
    </>
  )
}
