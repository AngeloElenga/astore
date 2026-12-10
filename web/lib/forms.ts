import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '@/lib/api'

export function applyFieldErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>): boolean {
  if (!(error instanceof ApiError) || error.status !== 422) return false

  const entries = Object.entries(error.errors)

  for (const [field, messages] of entries) {
    setError(field as Path<T>, { message: messages[0] })
  }

  return entries.length > 0
}