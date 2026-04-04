/**
 * Represents a standard error object with an optional code property.
 */
export interface AppError {
  message: string
  code?: string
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
  // If it's already an Error instance
  if (error instanceof Error) {
    return {
      message: error.message,
      code: (error as any).code, // Safe access in this helper to avoid repetition elsewhere
      stack: error.stack,
    }
  }

  // If it's a string
  if (typeof error === 'string') {
    return { message: error }
  }

  // If it's an object with a message property
  if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof (error as any).message === 'string'
  ) {
    return {
      message: (error as any).message,
      code: typeof (error as any).code === 'string' ? (error as any).code : undefined,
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
    typeof (error as any).code === 'string'
  )
}
