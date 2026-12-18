import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { cancelReceptionReservation } from './receptionReservations'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('US-10 - Cancellation API', () => {
  it('wysyła POST na endpoint anulowania', async () => {
    const mock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        status: 'CANCELLED',
        services: [],
      })),
    )

    vi.stubGlobal('fetch', mock)

    await cancelReceptionReservation('id-1')

    expect(mock).toHaveBeenCalledWith(
      expect.stringContaining('/reservations/id-1/cancel'),
      expect.objectContaining({
        credentials: 'include',
        method: 'POST',
      }),
    )
  })

  it('zachowuje błąd niedozwolonego stanu', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({
          code: 'INVALID_STATE',
        }), { status: 409 }),
      ),
    )

    await expect(
      cancelReceptionReservation('id-1'),
    ).rejects.toMatchObject({
      status: 409,
      code: 'INVALID_STATE',
    })
  })
})
