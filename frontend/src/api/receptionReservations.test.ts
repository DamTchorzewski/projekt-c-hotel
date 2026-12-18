import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { getReceptionReservations } from './receptionReservations'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('US-11 - Reservations API', () => {
  it('pobiera domyślne rezerwacje bez filtrów', async () => {
    const mock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        items: [],
        total: 0,
        page: 1,
        pageSize: 20,
      })),
    )

    vi.stubGlobal('fetch', mock)

    await getReceptionReservations()

    expect(mock).toHaveBeenCalledWith(
      expect.stringMatching(/\/reservations$/),
      expect.objectContaining({
        credentials: 'include',
        cache: 'no-store',
      }),
    )
  })

  it('poprawnie koduje wyszukiwanie i filtry', async () => {
    const mock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [] })),
    )

    vi.stubGlobal('fetch', mock)

    await getReceptionReservations({
      q: 'Żółć & Kowalski',
      from: '2027-01-01',
      to: '2027-01-31',
      status: 'CONFIRMED',
      source: 'PORTAL',
      page: 2,
      pageSize: 20,
    })

    const url = new URL(
      mock.mock.calls[0][0],
      'http://localhost:5173',
    )

    expect(url.searchParams.get('q')).toBe('Żółć & Kowalski')
    expect(url.searchParams.get('from')).toBe('2027-01-01')
    expect(url.searchParams.get('status')).toBe('CONFIRMED')
    expect(url.searchParams.get('source')).toBe('PORTAL')
    expect(url.searchParams.get('page')).toBe('2')
  })

  it('nie wysyła pustych filtrów', async () => {
    const mock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [] })),
    )

    vi.stubGlobal('fetch', mock)

    await getReceptionReservations({
      q: '',
      from: '',
      status: '',
    })

    expect(mock.mock.calls[0][0]).toMatch(/\/reservations$/)
  })

  it('zachowuje status 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, { status: 401 }),
      ),
    )

    await expect(
      getReceptionReservations(),
    ).rejects.toMatchObject({ status: 401 })
  })
})
