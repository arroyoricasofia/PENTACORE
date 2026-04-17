/**
 * Represents a standard error object with an optional code property.
 */
export interface AppError {
  message: string
  code?: string
  status?: number
  stack?: string
}

/**
 * Safely parses an unknown error object into a structured AppError.
 * This helper avoids the 'unknown' type errors (TS18046) by narrowing the type.
 *
 * @param error - The unknown error caught in a catch block.
 * @returns An AppError object with message and optional code.
 */
export function parseError(error: unknown): AppError {
  const getObjectProperty = (obj: object, key: string): unknown => {
    return (obj as Record<string, unknown>)[key]
  }

  // If it's already an Error instance
  if (error instanceof Error) {
    const code = getObjectProperty(error, 'code')
    const status = getObjectProperty(error, 'status')

    return {
      message: error.message,
      code: typeof code === 'string' ? code : undefined,
      status: typeof status === 'number' ? status : undefined,
      stack: error.stack,
    }
  }

  // If it's a string
  if (typeof error === 'string') {
    return { message: error }
  }

  // If it's an object with a message property
  if (error && typeof error === 'object' && 'message' in error) {
    const message = getObjectProperty(error, 'message')

    if (typeof message !== 'string') {
      return { message: String(error) }
    }

    const code = getObjectProperty(error, 'code')
    const status = getObjectProperty(error, 'status')

    return {
      message,
      code: typeof code === 'string' ? code : undefined,
      status: typeof status === 'number' ? status : undefined,
    }
  }

  // Fallback for everything else
  return { message: String(error) }
}

/**
 * Type guard to check if an error has a code property.
 */
export function hasErrorCode(error: unknown): error is { code: string } {
  return (
    error !== null &&
    typeof error === 'object' &&
    'code' in error &&
    typeof (error as Record<string, unknown>).code === 'string'
  )
}
