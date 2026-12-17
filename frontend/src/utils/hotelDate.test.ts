import { describe, expect, it } from 'vitest'
import { getHotelToday } from './hotelDate'

describe('Hotel date - Europe/Warsaw', () => {
  it('zwraca datę hotelu w okresie zimowym', () => {
    expect(
      getHotelToday(new Date('2026-12-17T23:30:00Z')),
    ).toBe('2026-12-18')
  })

  it('uwzględnia czas letni', () => {
    expect(
      getHotelToday(new Date('2026-07-17T22:30:00Z')),
    ).toBe('2026-07-18')
  })

  it('zachowuje prawidłową datę przed północą', () => {
    expect(
      getHotelToday(new Date('2026-12-17T22:30:00Z')),
    ).toBe('2026-12-17')
  })
})
