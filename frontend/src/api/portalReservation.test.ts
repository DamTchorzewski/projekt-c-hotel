import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { getPortalReservation } from './portalReservation'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('US-06 - Portal reservation API', () => {
  it('wysyła numer i poprawnie koduje adres e-mail', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ number: 'R-000123', services: [] }),
        { status: 200 },
      ),
    )

    vi.stubGlobal('fetch', fetchMock)

    await getPortalReservation(
      'R-000123',
      'anna+hotel@example.com',
    )

    const url = new URL(
      fetchMock.mock.calls[0][0],
      'http://localhost:5173',
    )

    expect(url.pathname).toBe('/api/v1/portal/reservations/R-000123')
    expect(url.searchParams.get('email')).toBe('anna+hotel@example.com')
    expect(fetchMock.mock.calls[0][1].cache).toBe('no-store')
  })

  it('obsługuje odpowiedź 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, { status: 404 }),
      ),
    )

    await expect(
      getPortalReservation('R-000123', 'anna@example.com'),
    ).rejects.toMatchObject({ status: 404 })
  })
})
