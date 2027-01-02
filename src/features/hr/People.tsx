import { useState } from 'react'
import { Icon } from '../../components/icons'
import { Picker } from '../../components/Picker'
import { employeeChoice } from './options'

type Chosen = { id: string; name: string }

/** Several employees, chosen one after another. */
export function usePeople() {
  const [chosen, setChosen] = useState<Chosen[]>([])
  return {
    chosen,
    add: (one: Chosen) => setChosen((old) => (old.some((c) => c.id === one.id) ? old : [...old, one])),
    drop: (id: string) => setChosen((old) => old.filter((c) => c.id !== id)),
    clear: () => setChosen([]),
    /** Their ids, or an error for the form when there are none. */
    need: () => {
      if (!chosen.length) throw new Error('Choose at least one person.')
      return chosen.map((c) => c.id)
    },
  }
}

export function People({ of: people, source = '/hr/employees/?show=working' }: { of: ReturnType<typeof usePeople>; source?: string }) {
  return (
    <div>
      <label htmlFor="add-person" className="mb-1.5 block font-medium">People</label>
      {/* Emptied after each choice, ready for the next one. */}
      <Picker key={people.chosen.length} id="add-person" source={source} option={employeeChoice} value="" onChange={(id, row) => row && people.add({ id, name: (row as Chosen).name })} />
      {people.chosen.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {people.chosen.map((c) => (
            <li key={c.id} className="flex items-center gap-1 rounded-full bg-lilac py-1 pr-1 pl-3">
              {c.name}
              <button type="button" aria-label={`Take out ${c.name}`} className="rounded-full p-1 hover:text-bad" onClick={() => people.drop(c.id)}>
                <Icon name="close" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
