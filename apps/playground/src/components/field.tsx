import type { ReactNode } from 'react'
import { cn } from '../utils/cn'

export const inputClass =
  'rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm text-zinc-900 focus:outline-2 focus:outline-offset-1 focus:outline-sky-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
export const labelClass = 'flex flex-col gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400'

interface SelectFieldProps<TValue extends string> {
  readonly label: string
  readonly value: TValue
  readonly options: readonly { readonly value: TValue; readonly label: string }[]
  readonly onChange: (value: TValue) => void
}

export function SelectField<TValue extends string>(props: SelectFieldProps<TValue>): ReactNode {
  return (
    <label className={labelClass}>
      {props.label}
      <select
        className={inputClass}
        value={props.value}
        onChange={(event) => {
          const option = props.options.find((candidate) => candidate.value === event.target.value)
          if (option !== undefined) props.onChange(option.value)
        }}
      >
        {props.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function NumberField(props: {
  readonly label: string
  readonly value: number
  readonly min?: number
  readonly onChange: (value: number) => void
}): ReactNode {
  return (
    <label className={labelClass}>
      {props.label}
      <input
        type="number"
        className={inputClass}
        value={props.value}
        min={props.min ?? 0}
        onChange={(event) => {
          const value = Number(event.target.value)
          if (Number.isInteger(value) && value >= (props.min ?? 0)) props.onChange(value)
        }}
      />
    </label>
  )
}

export function TextField(props: {
  readonly label: string
  readonly value: string
  readonly type: 'date' | 'time'
  readonly onChange: (value: string) => void
}): ReactNode {
  return (
    <label className={labelClass}>
      {props.label}
      <input
        type={props.type}
        className={inputClass}
        value={props.value}
        onChange={(event) => {
          props.onChange(event.target.value)
        }}
      />
    </label>
  )
}

export function ToggleField(props: {
  readonly label: string
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
}): ReactNode {
  return (
    <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
      <input
        type="checkbox"
        className="size-4 accent-sky-600"
        checked={props.checked}
        onChange={(event) => {
          props.onChange(event.target.checked)
        }}
      />
      {props.label}
    </label>
  )
}

export function Section(props: {
  readonly title: string
  readonly children: ReactNode
  readonly className?: string
}): ReactNode {
  return (
    <fieldset
      className={cn(
        'flex flex-col gap-3 border-t border-zinc-200 pt-4 first:border-t-0 first:pt-0 dark:border-zinc-800',
        props.className,
      )}
    >
      <legend className="mb-1 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
        {props.title}
      </legend>
      {props.children}
    </fieldset>
  )
}

export const buttonClass =
  'rounded-md border border-zinc-200 px-2.5 py-1.5 text-sm font-medium hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-800'
