type MappedHttpError = {
  status: number
  payload: { message: string }
}
type ErrorShape = {
  code?: unknown
  status?: unknown
  message?: unknown
}

function getErrorShape(error: unknown): ErrorShape {
  if (!error || typeof error !== 'object') {
    return {}
  }

  return error as ErrorShape
}

export function mapMessagingHttpError(error: unknown, fallbackMessage: string): MappedHttpError {
  const shape = getErrorShape(error)
  const code = typeof shape.code === 'string' ? shape.code : null
  const status = typeof shape.status === 'number' ? shape.status : null
  const message = typeof shape.message === 'string' ? shape.message : null

  if (message === 'CONVERSATION_BLOCKED') {
    return {
      status: 403,
      payload: { message: 'This conversation is blocked' },
    }
  }

  if (code === 'E_AUTHORIZATION_FAILURE' || status === 403) {
    return {
      status: 403,
      payload: { message: 'Forbidden' },
    }
  }

  if (code === 'E_ROW_NOT_FOUND' || status === 404) {
    return {
      status: 404,
      payload: { message: 'Resource not found' },
    }
  }

  return {
    status: 500,
    payload: { message: fallbackMessage },
  }
}
