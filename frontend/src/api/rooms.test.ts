import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { getRooms } from './rooms'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('US-01 - Rooms API', () => {
  it('pobiera chronioną ewidencję bez cache', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ items: [] }),
        { status: 200 },
      ),
    )

    vi.stubGlobal('fetch', fetchMock)

    expect(await getRooms()).toEqual({ items: [] })

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/rooms$/),
      expect.objectContaining({
        credentials: 'include',
        cache: 'no-store',
        method: 'GET',
      }),
    )
  })

  it('przekazuje 401 po wygaśnięciu sesji', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, { status: 401 }),
      ),
    )

    await expect(getRooms()).rejects.toMatchObject({
      status: 401,
    })
  })
})
