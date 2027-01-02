import { useEffect, useId, useState } from 'react'

const TYPES = ['image/png', 'image/jpeg', 'image/webp']
const MOST = 5 * 1024 * 1024
const HINT = 'Landscape only, wider than it is tall. 16:9 fits best, such as 1280 × 720. PNG, JPG or WebP, up to 5 MB.'

/** What is wrong with a picture, or nothing. The server checks the same again. */
async function problemWith(file: File): Promise<string> {
  if (!TYPES.includes(file.type)) return 'Choose a PNG, JPG or WebP picture.'
  if (file.size > MOST) return 'The picture must be smaller than 5 MB.'
  const url = URL.createObjectURL(file)
  try {
    const picture = new Image()
    picture.src = url
    await picture.decode()
    // The browser has already turned a phone photo the right way up.
    return picture.naturalWidth > picture.naturalHeight ? '' : 'Choose a landscape picture: wider than it is tall.'
  } catch {
    return 'This picture is damaged and cannot be read.'
  } finally {
    URL.revokeObjectURL(url)
  }
}

type Props = {
  label: string
  /** The address of the picture now, a file just chosen, or empty for none. */
  value: string | File
  onChange: (value: string | File) => void
}

/** Choose, see, change or remove one landscape picture. Nothing is sent until the form is saved. */
export function PictureInput({ label, value, onChange }: Props) {
  const id = useId()
  const [problem, setProblem] = useState('')
  const [chosen, setChosen] = useState('')
  useEffect(() => {
    if (!(value instanceof File)) return setChosen('')
    const url = URL.createObjectURL(value)
    setChosen(url)
    return () => URL.revokeObjectURL(url)
  }, [value])
  const shown = value instanceof File ? chosen : value

  const choose = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    if (!file) return
    const wrong = await problemWith(file)
    input.value = '' // so the same file can be chosen again
    setProblem(wrong)
    if (!wrong) onChange(file)
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label} <span className="font-normal text-ink-2">(optional)</span>
      </label>
      {shown && (
        <div className="mb-3 flex flex-wrap items-center gap-4">
          <img src={shown} alt={`${label} preview`} className="aspect-video w-48 rounded-xl border border-line object-cover" />
          <button
            type="button"
            className="min-h-11 font-medium text-bad hover:underline"
            onClick={() => {
              setProblem('')
              onChange('')
            }}
          >
            Remove picture
          </button>
        </div>
      )}
      <input
        id={id}
        type="file"
        accept=".png,.jpg,.jpeg,.webp"
        aria-invalid={!!problem}
        aria-describedby={`${id}-note`}
        className="input file:mr-3 file:rounded-md file:border-0 file:bg-lilac file:px-3 file:py-1 file:font-medium file:text-link"
        onChange={(e) => void choose(e.currentTarget)}
      />
      <p id={`${id}-note`} role={problem ? 'alert' : undefined} className={`mt-1 text-xs ${problem ? 'text-bad' : 'text-ink-2'}`}>
        {problem || HINT}
      </p>
    </div>
  )
}
