import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { getOffers } from './offers'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('US-03 - Offers API', () => {
  it('pobiera katalog z poprawnego endpointu', async () => {
    const data = { items: [] }

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(data), {
        status: 200,
      }),
    )

    vi.stubGlobal('fetch', fetchMock)

    expect(await getOffers()).toEqual(data)

    const url = new URL(
      fetchMock.mock.calls[0][0],
      'http://localhost:5173',
    )

    expect(url.pathname).toBe('/api/v1/offers')
  })

  it('przekazuje informację o błędzie API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, { status: 503 }),
      ),
    )

    await expect(getOffers()).rejects.toMatchObject({
      name: 'ApiError',
      status: 503,
    })
  })
})
