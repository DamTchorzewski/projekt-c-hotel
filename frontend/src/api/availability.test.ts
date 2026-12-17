import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { searchAvailability } from './availability'
import { REQUEST_TIMEOUT_MS } from './client'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const apiResponse = {
  checkIn: '2026-12-10',
  checkOut: '2026-12-13',
  guests: 2,
  nights: 3,
  items: [],
}

function search(signal?: AbortSignal) {
  return searchAvailability(
    '2026-12-10',
    '2026-12-13',
    2,
    signal,
  )
}

function mockPendingRequest() {
  fetchMock.mockImplementationOnce(
    (_url: string, options: RequestInit) =>
      new Promise<Response>((_, reject) => {
        options.signal?.addEventListener(
          'abort',
          () => reject(options.signal?.reason),
          { once: true },
        )
      }),
  )
}

describe('US-04 - Warstwa HTTP', () => {

  it('buduje poprawny adres zapytania', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(apiResponse), {
        status: 200,
      }),
    )

    await search()

    const url = new URL(
      fetchMock.mock.calls[0][0],
      'http://localhost:5173',
    )

    expect(url.pathname).toBe('/api/v1/availability')
    expect(url.searchParams.get('checkIn')).toBe('2026-12-10')
    expect(url.searchParams.get('checkOut')).toBe('2026-12-13')
    expect(url.searchParams.get('guests')).toBe('2')

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('zwraca poprawnie odczytaną odpowiedź JSON', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(apiResponse), {
        status: 200,
      }),
    )

    expect(await search()).toEqual(apiResponse)
  })

  it('obsługuje błąd HTTP 400 bez szczegółów', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, { status: 400 }),
    )

    await expect(search()).rejects.toThrow(
      'Nie udało się wyszukać pokoi (HTTP 400).',
    )
  })

  it('obsługuje awarię serwera HTTP 500', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, { status: 500 }),
    )

    await expect(search()).rejects.toThrow(
      'Nie można teraz sprawdzić dostępności pokoi. Spróbuj ponownie później.',
    )
  })

  it('obsługuje błąd połączenia sieciowego', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Failed to fetch'),
    )

    await expect(search()).rejects.toThrow('Failed to fetch')
  })

  it('przekazuje sygnał anulowania do fetch', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(apiResponse), {
        status: 200,
      }),
    )

    await search()

    expect(
      fetchMock.mock.calls[0][1].signal,
    ).toBeInstanceOf(AbortSignal)
  })

  it('obsługuje kod INVALID_DATES', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ code: 'INVALID_DATES' }),
        { status: 400 },
      ),
    )

    await expect(search()).rejects.toThrow(
      'Nieprawidłowe daty pobytu.',
    )
  })

  it('obsługuje kod VALIDATION_ERROR', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ code: 'VALIDATION_ERROR' }),
        { status: 400 },
      ),
    )

    await expect(search()).rejects.toThrow(
      'Sprawdź poprawność dat i liczby gości.',
    )
  })

  it('obsługuje limit zapytań HTTP 429', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, { status: 429 }),
    )

    await expect(search()).rejects.toThrow(
      'Zbyt wiele zapytań.',
    )
  })

  it('przerywa zapytanie po przekroczeniu timeoutu', async () => {
    vi.useFakeTimers()
    mockPendingRequest()

    const assertion = expect(search()).rejects.toThrow(
      'Serwer nie odpowiedział na czas.',
    )

    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS)

    await assertion

    expect(
      fetchMock.mock.calls[0][1].signal.aborted,
    ).toBe(true)
  })

  it('obsługuje anulowanie przez użytkownika', async () => {
    const controller = new AbortController()

    mockPendingRequest()

    const assertion = expect(
      search(controller.signal),
    ).rejects.toMatchObject({
      name: 'AbortError',
    })

    controller.abort()

    await assertion
  })
})
