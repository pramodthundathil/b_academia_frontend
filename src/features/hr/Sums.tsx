import { money } from '../../lib/format'

/** Amounts under one another, and what they make. */
export function Sums({ rows, total }: { rows: [string, number | string][]; total: [string, number | string] }) {
  return (
    <dl className="space-y-2 p-5">
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-4">
          <dt className="text-ink-2">{name}</dt>
          <dd className="tabular-nums">{money(value)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t border-line pt-2 font-medium">
        <dt>{total[0]}</dt>
        <dd className="tabular-nums">{money(total[1])}</dd>
      </div>
    </dl>
  )
}
