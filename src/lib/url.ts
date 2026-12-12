type Params = Record<string, string | string[] | undefined>

/** Збирає рядок запиту з поточних параметрів, застосовуючи зміни (undefined — прибрати параметр). */
export function withParams(current: Params, changes: Record<string, string | string[] | undefined>): string {
  const merged: Params = { ...current, ...changes }
  const usp = new URLSearchParams()
  for (const [key, value] of Object.entries(merged)) {
    if (value == null || value === '') continue
    for (const v of Array.isArray(value) ? value : [value]) usp.append(key, v)
  }
  const qs = usp.toString()
  return qs ? `?${qs}` : ''
}
