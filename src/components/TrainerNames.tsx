/** Who teaches the course of a row. */
export function TrainerNames({ names }: { names?: string[] }) {
  return names?.length ? <>{names.join(', ')}</> : <span className="text-warn">No trainer</span>
}
