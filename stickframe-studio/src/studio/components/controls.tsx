import type { ReactNode } from 'react'

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value))
}

interface SliderFieldProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  display?: string
  disabled?: boolean
}

export function SliderField({ label, value, min, max, step, onChange, display, disabled }: SliderFieldProps) {
  const percent = max > min ? clampPercent(((value - min) / (max - min)) * 100) : 0
  return (
    <label className={`field field--slider ${disabled ? 'is-disabled' : ''}`}>
      <span className="field__row">
        <span className="field__label">{label}</span>
        <span className="field__value">{display ?? value}</span>
      </span>
      <input
        className="range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ ['--range' as string]: `${percent}%` }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

interface NumberFieldProps {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  suffix?: string
  onChange: (value: number) => void
}

export function NumberField({ label, value, min, max, step = 0.1, suffix, onChange }: NumberFieldProps) {
  return (
    <label className="field field--number">
      <span className="field__label">{label}</span>
      <span className="number-wrap">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? Math.round(value * 100) / 100 : 0}
          onChange={(event) => {
            const next = Number(event.target.value)
            if (event.target.value === '' || Number.isNaN(next)) return
            onChange(next)
          }}
        />
        {suffix && <span className="number-wrap__suffix">{suffix}</span>}
      </span>
    </label>
  )
}

interface SegmentedProps<T extends string> {
  value: T
  options: Array<{ value: T; label: string; icon?: ReactNode; title?: string }>
  onChange: (value: T) => void
  ariaLabel?: string
}

export function Segmented<T extends string>({ value, options, onChange, ariaLabel }: SegmentedProps<T>) {
  return (
    <div className="segmented" role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`segmented__btn ${value === option.value ? 'is-active' : ''}`}
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          title={option.title}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  )
}

interface PanelSectionProps {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}

/** A titled block inside the properties panel. */
export function PanelSection({ title, subtitle, action, children, className = '' }: PanelSectionProps) {
  return (
    <section className={`section ${className}`}>
      <header className="section__head">
        <div className="section__titles">
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action && <div className="section__action">{action}</div>}
      </header>
      <div className="section__body">{children}</div>
    </section>
  )
}

interface SwatchRowProps {
  colors: Array<{ name: string; value: string }>
  value: string
  onChange: (value: string) => void
  label: string
}

export function SwatchRow({ colors, value, onChange, label }: SwatchRowProps) {
  return (
    <div className="swatches" role="group" aria-label={label}>
      {colors.map((color) => {
        const active = value.toLowerCase() === color.value.toLowerCase()
        return (
          <button
            key={color.value}
            type="button"
            className={`swatch ${active ? 'is-active' : ''}`}
            style={{ backgroundColor: color.value }}
            title={color.name}
            aria-label={`${label}: ${color.name}`}
            aria-pressed={active}
            onClick={() => onChange(color.value)}
          />
        )
      })}
    </div>
  )
}
