import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { createPortalReservation } from './booking'

afterEach(() => {
  vi.unstubAllGlobals()
})

const request = {
  roomTypeCode: 'DBL',
  checkIn: '2026-12-20',
  checkOut: '2026-12-23',
  guestsCount: 2,
  guest: {
    firstName: 'Anna',
    lastName: 'Testowa',
    email: 'anna@example.com',
    phone: '+48123456789',
  },
}

describe('US-05 - Booking API', () => {
  it('wysyła właściwe dane metodą POST', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          number: 'R-000123',
          status: 'CONFIRMED',
        }),
        { status: 201 },
      ),
    )

    vi.stubGlobal('fetch', fetchMock)

    const result = await createPortalReservation(request)

    expect(result.number).toBe('R-000123')

    const [address, options] = fetchMock.mock.calls[0]

    const url = new URL(address, 'http://localhost:5173')

    expect(url.pathname).toBe('/api/v1/portal/reservations')
    expect(options.method).toBe('POST')

    expect(JSON.parse(options.body)).toEqual(request)
  })

  it('przekazuje konflikt dostępności pokoju', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ code: 'ROOM_NOT_AVAILABLE' }),
          { status: 409 },
        ),
      ),
    )

    await expect(
      createPortalReservation(request),
    ).rejects.toMatchObject({
      status: 409,
      code: 'ROOM_NOT_AVAILABLE',
    })
  })
})
