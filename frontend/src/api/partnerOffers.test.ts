import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { getPartnerOffers } from './partnerOffers'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('US-07 - Partner offers API', () => {
  it('pobiera oferty z poprawnego endpointu', async () => {
    const data = { partners: [] }

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(data), {
        status: 200,
      }),
    )

    vi.stubGlobal('fetch', fetchMock)

    expect(await getPartnerOffers()).toEqual(data)

    const url = new URL(
      fetchMock.mock.calls[0][0],
      'http://localhost:5173',
    )

    expect(url.pathname).toBe('/api/v1/partner-offers')
  })

  it('przekazuje błąd HTTP', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, { status: 503 }),
      ),
    )

    await expect(
      getPartnerOffers(),
    ).rejects.toMatchObject({ status: 503 })
  })
})
