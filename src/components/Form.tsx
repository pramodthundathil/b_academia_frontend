import type { ComponentProps, ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
import type { DefaultValues, FieldValues, Path } from 'react-hook-form'
import { Controller, useForm } from 'react-hook-form'
import { ApiError, messageOf } from '../lib/api'
import type { Choice } from '../lib/choices'
import type { Option } from '../lib/types'
import { Icon } from './icons'
import { Picker } from './Picker'
import { RichTextEditor } from './RichText'
import { Modal } from './ui'

export type Field = {
  name: string
  label: string
  type?: 'text' | 'email' | 'tel' | 'password' | 'number' | 'color' | 'textarea' | 'select' | 'checkbox' | 'picker' | 'file' | 'rich' | 'datetime' | 'date' | 'time' | 'choices'
  required?: boolean
  help?: string
  options?: Option[]
  /** For choices: tick boxes under headings. */
  groups?: { label: string; options: Option[] }[]
  /** For pickers: the list to search, and how to show each row. */
  source?: string
  option?: (row: never) => Choice
  /** For pickers: the name of the value it starts with, when known. */
  shown?: string
  /** For pickers: what choosing nothing is called. */
  none?: string
  /** For pickers: other fields to empty when this one changes. */
  clears?: string[]
  /** For pickers: the whole row that was chosen. */
  onPick?: (row: never) => void
  autoComplete?: string
  min?: number
  step?: string
  /** For files: the types to choose from, a CSV when left out, and whether there can be several. */
  accept?: string
  multiple?: boolean
}

type Props<T extends FieldValues> = {
  fields: Field[] | ((values: T) => Field[])
  values?: DefaultValues<T>
  submit: string
  danger?: boolean
  /** Called with the current values whenever they change. */
  onValues?: (values: T) => void
  onSubmit: (data: T) => Promise<unknown>
  onCancel?: () => void
  children?: ReactNode
}

/** "2026-12-11T17:30", in this device's time zone, as date and time boxes need. */
function local(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

/** One form used everywhere. Errors from the server appear under the right field. */
export function Form<T extends FieldValues = FieldValues>(props: Props<T>) {
  const { register, control, handleSubmit, watch, setError, setValue, formState } = useForm<T>({
    defaultValues: props.values,
    shouldUnregister: true,
  })
  const formId = useId()
  const [problem, setProblem] = useState('')
  const values = watch() as T
  const fields = typeof props.fields === 'function' ? props.fields(values) : props.fields
  const { onValues } = props
  useEffect(() => onValues?.(values))

  const save = handleSubmit(async (data) => {
    setProblem('')
    try {
      await props.onSubmit(data as unknown as T)
    } catch (error) {
      const rest: string[] = []
      if (error instanceof ApiError && error.code === 'validation_error') {
        for (const [name, value] of Object.entries(error.details)) {
          const text = [value].flat().join(' ')
          if (fields.some((f) => f.name === name)) setError(name as Path<T>, { message: text })
          else rest.push(text)
        }
        setProblem(rest.join(' '))
      } else setProblem(messageOf(error))
    }
  })

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      {props.children}
      {fields.map((f) => {
        const name = f.name as Path<T>
        const rules = {
          required: f.required && `${f.label} is required.`,
          ...(f.type === 'email' && { pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address.' } }),
          ...(f.min !== undefined && { min: { value: f.min, message: `Enter ${f.min} or more.` } }),
        }
        const id = `${formId}-${f.name}`
        const error = formState.errors[f.name]?.message as string | undefined
        const common = { id, 'aria-invalid': !!error, 'aria-describedby': error || f.help ? `${id}-note` : undefined }
        return (
          <div key={f.name}>
            {f.type !== 'checkbox' && f.type !== 'choices' && (
              <label htmlFor={id} className="mb-1.5 block font-medium">
                {f.label}
                {!f.required && <span className="font-normal text-ink-2"> (optional)</span>}
              </label>
            )}
            {f.type === 'checkbox' ? (
              <label className="flex items-center gap-2">
                <input type="checkbox" className="size-4 accent-violet" {...common} {...register(name)} />
                {f.label}
              </label>
            ) : f.type === 'textarea' ? (
              <textarea rows={4} className="input" {...common} {...register(name, rules)} />
            ) : f.type === 'select' ? (
              <select className="input" {...common} {...register(name, rules)}>
                <option value="">Choose…</option>
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.type === 'rich' ? (
              <Controller name={name} control={control} rules={rules} render={({ field }) => <RichTextEditor id={id} label={f.label} value={field.value ?? ''} onChange={field.onChange} />} />
            ) : f.type === 'datetime' ? (
              <Controller
                name={name}
                control={control}
                rules={rules}
                render={({ field }) => (
                  <input type="datetime-local" className="input sm:w-auto" {...common} value={local(field.value)} onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value).toISOString() : null)} />
                )}
              />
            ) : f.type === 'choices' ? (
              <Controller
                name={name}
                control={control}
                rules={{ validate: (v) => !f.required || (v as string[] | undefined)?.length ? true : `${f.label} is required.` }}
                render={({ field }) => {
                  const chosen: string[] = field.value ?? []
                  return (
                    <fieldset {...common}>
                      <legend className="mb-1 font-medium">{f.label}</legend>
                      <div className="max-h-72 space-y-3 overflow-y-auto rounded-xl border border-line p-3">
                        {f.groups?.map((g) => (
                          <div key={g.label}>
                            <p className="text-xs text-ink-2">{g.label}</p>
                            {g.options.map((o) => (
                              <label key={o.value} className="flex items-center gap-2 py-1">
                                <input type="checkbox" className="size-4 shrink-0 accent-violet" checked={chosen.includes(o.value)} onChange={(e) => field.onChange(e.target.checked ? [...chosen, o.value] : chosen.filter((v) => v !== o.value))} />
                                {o.label}
                              </label>
                            ))}
                          </div>
                        ))}
                      </div>
                    </fieldset>
                  )
                }}
              />
            ) : f.type === 'picker' ? (
              <Controller
                name={name}
                control={control}
                rules={rules}
                render={({ field }) => (
                  <Picker
                    key={f.source}
                    {...common}
                    ref={field.ref}
                    source={f.source!}
                    option={f.option!}
                    shown={f.shown}
                    none={f.required ? undefined : (f.none ?? 'None')}
                    value={field.value ?? ''}
                    onChange={(value, row) => {
                      field.onChange(value)
                      if (row) f.onPick?.(row)
                      if (value !== field.value) for (const other of f.clears ?? []) setValue(other as Path<T>, '' as never)
                    }}
                  />
                )}
              />
            ) : f.type === 'password' ? (
              <Password autoComplete={f.autoComplete ?? 'off'} {...common} {...register(name, rules)} />
            ) : (
              <input
                type={f.type ?? 'text'}
                autoComplete={f.autoComplete ?? 'off'}
                min={f.min}
                step={f.step}
                accept={f.type === 'file' ? (f.accept ?? '.csv,text/csv') : undefined}
                multiple={f.multiple}
                className={f.type === 'color' ? 'h-11 w-24 rounded-xl border border-line bg-white p-1' : f.type === 'date' || f.type === 'time' ? 'input sm:w-auto' : 'input'}
                {...common}
                {...register(name, rules)}
              />
            )}
            {(error || f.help) && (
              <p id={`${id}-note`} className={`mt-1 text-xs ${error ? 'text-bad' : 'text-ink-2'}`}>
                {error || f.help}
              </p>
            )}
          </div>
        )
      })}
      {problem && (
        <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-bad">
          {problem}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-2 max-sm:*:flex-1">
        {props.onCancel && (
          <button type="button" className="btn-plain" onClick={props.onCancel}>
            Cancel
          </button>
        )}
        <button className={`${props.danger ? 'btn-bad' : 'btn-main'} ${props.onCancel ? '' : 'w-full'}`} disabled={formState.isSubmitting}>
          {formState.isSubmitting ? 'Please wait…' : props.submit}
        </button>
      </div>
    </form>
  )
}

/** A password box with a button to see what was typed. */
function Password(props: ComponentProps<'input'>) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <input {...props} type={shown ? 'text' : 'password'} className="input pr-12" />
      <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => setShown(!shown)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-xl text-ink-2 hover:text-link">
        <Icon name={shown ? 'hide' : 'eye'} />
      </button>
    </div>
  )
}

export function FormModal<T extends FieldValues = FieldValues>({
  title,
  onClose,
  ...form
}: Omit<Props<T>, 'onCancel'> & { title: string; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <Form<T> {...form} onCancel={onClose} />
    </Modal>
  )
}
