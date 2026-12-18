import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { updateReceptionReservation } from './receptionReservations'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('US-09 - Update API', () => {
  it('wysyła tylko zmienione pola przez PATCH', async () => {
    const mock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ notes: 'Nowe uwagi' })),
    )

    vi.stubGlobal('fetch', mock)

    await updateReceptionReservation('id-1', {
      notes: 'Nowe uwagi',
    })

    expect(mock).toHaveBeenCalledWith(
      expect.stringContaining('/reservations/id-1'),
      expect.objectContaining({
        credentials: 'include',
        method: 'PATCH',
        body: JSON.stringify({ notes: 'Nowe uwagi' }),
      }),
    )
  })

  it('zachowuje listę usług poza pobytem', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({
          code: 'SERVICES_OUTSIDE_STAY',
          details: [{
            field: 'services.id-1',
            message: 'Masaż relaksacyjny',
          }],
        }), { status: 409 }),
      ),
    )

    await expect(
      updateReceptionReservation('id-1', {
        checkOut: '2099-01-02',
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'SERVICES_OUTSIDE_STAY',
      details: [{
        field: 'services.id-1',
        message: 'Masaż relaksacyjny',
      }],
    })
  })
})
