export function toRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {}
  }

  return value as Record<string, unknown>
}

export function toDecimalString(value: number): string
export function toDecimalString(value: null): null
export function toDecimalString(value: undefined): undefined
export function toDecimalString(value: number | undefined): string | undefined
export function toDecimalString(value: number | null): string | null
export function toDecimalString(
  value: number | null | undefined,
): string | null | undefined
export function toDecimalString(
  value?: number | null,
): string | null | undefined {
  if (value === null) {
    return null
  }

  if (typeof value !== 'number' || Number.isNaN(value)) {
    return undefined
  }

  return value.toFixed(2)
}

export function toNumber(value: unknown): number {
  const normalized = Number(value ?? 0)

  if (Number.isNaN(normalized)) {
    return 0
  }

  return normalized
}
