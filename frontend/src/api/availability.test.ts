import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
  } from 'vitest'
  
  import { searchAvailability } from './availability'
  
  const fetchMock = vi.fn()
  
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })
  
  afterEach(() => {
    vi.unstubAllGlobals()
  })
  
  const apiResponse = {
    checkIn: '2026-12-10',
    checkOut: '2026-12-13',
    guests: 2,
    nights: 3,
    items: [],
  }
  
  describe('US-04 - Warstwa HTTP', () => {
  
    it('buduje poprawny adres zapytania', async () => {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify(apiResponse), {
          status: 200,
        })
      )
  
      await searchAvailability(
        '2026-12-10',
        '2026-12-13',
        2
      )
  
      const url = new URL(fetchMock.mock.calls[0][0])
  
      expect(url.pathname).toBe('/api/v1/availability')
      expect(url.searchParams.get('checkIn')).toBe('2026-12-10')
      expect(url.searchParams.get('checkOut')).toBe('2026-12-13')
      expect(url.searchParams.get('guests')).toBe('2')
  
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
  
    it('zwraca poprawnie odczytaną odpowiedź JSON', async () => {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify(apiResponse), {
          status: 200,
        })
      )
  
      const result = await searchAvailability(
        '2026-12-10',
        '2026-12-13',
        2
      )
  
      expect(result).toEqual(apiResponse)
    })
  
    it('obsługuje błąd HTTP 400', async () => {
      fetchMock.mockResolvedValueOnce(
        new Response(null, { status: 400 })
      )
  
      await expect(
        searchAvailability('2026-12-10', '2026-12-13', 2)
      ).rejects.toThrow(
        'Nie udało się wyszukać pokoi (HTTP 400).'
      )
    })
  
    it('obsługuje awarię serwera HTTP 500', async () => {
      fetchMock.mockResolvedValueOnce(
        new Response(null, { status: 500 })
      )
  
      await expect(
        searchAvailability('2026-12-10', '2026-12-13', 2)
      ).rejects.toThrow(
        'Nie można teraz sprawdzić dostępności pokoi. Spróbuj ponownie później.'
      )
    })
  
    it('obsługuje błąd połączenia sieciowego', async () => {
      fetchMock.mockRejectedValueOnce(
        new TypeError('Failed to fetch')
      )
  
      await expect(
        searchAvailability('2026-12-10', '2026-12-13', 2)
      ).rejects.toThrow('Failed to fetch')
    })
  
    it('przekazuje sygnał anulowania zapytania', async () => {
      const controller = new AbortController()
  
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify(apiResponse), {
          status: 200,
        })
      )
  
      await searchAvailability(
        '2026-12-10',
        '2026-12-13',
        2,
        controller.signal
      )
  
      expect(fetchMock.mock.calls[0][1]).toEqual({
        signal: controller.signal,
      })
    })
  })