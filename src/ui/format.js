export function human(number) {
  if (number == null) return '--'
  let n = Number(number)
  const units = ['', 'k', 'M']
  for (const unit of units) {
    if (Math.abs(n) < 1000) {
      const body = unit === '' || n >= 100 ? String(Math.round(n)) : n.toFixed(1)
      return body + unit
    }
    n /= 1000
  }
  return `${n.toFixed(1)}G`
}

export function grouped(number) {
  const digits = String(Math.trunc(Number(number)))
  const rev = digits.split('').reverse().join('')
  const parts = rev.match(/\d{1,3}/g) || []
  return parts.join(',').split('').reverse().join('')
}

export function clock(seconds) {
  const whole = Math.trunc(Number(seconds))
  const m = Math.floor(whole / 60)
  const s = whole % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function duration(seconds) {
  if (seconds === 0) return 'never'
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m`
}

export function fit(text, font, maxWidth) {
  let value = String(text)
  if (font.textWidth(value) <= maxWidth) return value
  while (font.textWidth(`${value}..`) > maxWidth && value.length > 1) value = value.slice(0, -1)
  return `${value}..`
}
