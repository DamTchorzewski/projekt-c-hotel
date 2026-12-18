const API_URL = import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV || import.meta.env.BASE_URL === '/'
    ? '/api/v1'
    : '')

export const REQUEST_TIMEOUT_MS = 10_000

export class ApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(status: number, code?: string) {
    super(`HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  if (!API_URL) {
    throw new Error('Nie skonfigurowano adresu API.')
  }

  const controller = new AbortController()
  const externalSignal = options.signal

  let timedOut = false

  const abort = () => controller.abort(externalSignal?.reason)

  if (externalSignal?.aborted) {
    abort()
  } else {
    externalSignal?.addEventListener('abort', abort, {
      once: true,
    })
  }

  const timeout = setTimeout(() => {
    if (!controller.signal.aborted) {
      timedOut = true
      controller.abort()
    }
  }, REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(
      `${API_URL.replace(/\/+$/, '')}${path}`,
      {
        ...options,
        signal: controller.signal,
      },
    )

    if (!response.ok) {
      let code: string | undefined

      try {
        const body: unknown = await response.json()

        if (
          typeof body === 'object' &&
          body !== null &&
          'code' in body &&
          typeof body.code === 'string'
        ) {
          code = body.code
        }
      } catch {
        if (controller.signal.aborted) {
          throw controller.signal.reason
        }
      }

      throw new ApiError(response.status, code)
    }

    if (response.status === 204) {
      return undefined as T
    }

    return await response.json() as T
  } catch (error) {
    if (timedOut) {
      throw new Error(
        'Serwer nie odpowiedział na czas. Spróbuj ponownie.',
        { cause: error },
      )
    }

    throw error
  } finally {
    clearTimeout(timeout)
    externalSignal?.removeEventListener('abort', abort)
  }
}
