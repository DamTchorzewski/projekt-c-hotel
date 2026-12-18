import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { createReceptionReservation } from './receptionReservations'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('US-08 - Reception booking API', () => {
  it('wysyła rezerwację do chronionego endpointu', async () => {
    const mock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ number: 'R-000006' }),
        { status: 201 },
      ),
    )

    vi.stubGlobal('fetch', mock)

    const request = {
      roomTypeCode: 'DBL',
      roomId: 'room-1',
      checkIn: '2099-01-01',
      checkOut: '2099-01-03',
      guestsCount: 2,
      guest: {
        firstName: 'Anna',
        lastName: 'Test',
        email: 'test@example.com',
        phone: '+48123456789',
      },
    }

    await createReceptionReservation(request)

    expect(mock).toHaveBeenCalledWith(
      expect.stringMatching(/\/reservations$/),
      expect.objectContaining({
        credentials: 'include',
        method: 'POST',
        body: JSON.stringify(request),
      }),
    )
  })
})
