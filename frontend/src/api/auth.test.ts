import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  getReceptionSession,
  loginReception,
  logoutReception,
} from './auth'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('US-27 - Auth API', () => {
  it('wysyła login i hasło z obsługą ciasteczka', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ login: 'recepcja' }),
        { status: 200 },
      ),
    )

    const credentials = {
      login: 'recepcja',
      password: 'test-password',
    }

    expect(
      await loginReception(credentials),
    ).toEqual({ login: 'recepcja' })

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/login$/),
      expect.objectContaining({
        credentials: 'include',
        method: 'POST',
        body: JSON.stringify(credentials),
      }),
    )
  })

  it('sprawdza sesję bez korzystania z cache', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ login: 'recepcja' }),
        { status: 200 },
      ),
    )

    await getReceptionSession()

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/me$/),
      expect.objectContaining({
        credentials: 'include',
        cache: 'no-store',
        method: 'GET',
      }),
    )
  })

  it('zachowuje status błędu 401', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, { status: 401 }),
    )

    await expect(
      getReceptionSession(),
    ).rejects.toMatchObject({ status: 401 })
  })

  it('zachowuje status limitu logowania', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ code: 'TOO_MANY_REQUESTS' }),
        { status: 429 },
      ),
    )

    await expect(
      loginReception({
        login: 'recepcja',
        password: 'test',
      }),
    ).rejects.toMatchObject({
      status: 429,
      code: 'TOO_MANY_REQUESTS',
    })
  })

  it('obsługuje wylogowanie HTTP 204 bez JSON', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, { status: 204 }),
    )

    await expect(logoutReception())
      .resolves.toBeUndefined()

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/logout$/),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
      }),
    )
  })
})
