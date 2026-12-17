/**
 * @vitest-environment jsdom
 */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react'

import { getOffers } from '../api/offers'
import RoomCatalog from './RoomCatalog'
import App from '../App'

vi.mock('../api/offers', () => ({
  getOffers: vi.fn(),
}))

const mockedOffers = vi.mocked(getOffers)

const offer = {
  items: [
    {
      code: 'DBL',
      name: 'Pokój dwuosobowy',
      description: 'Pokój z balkonem.',
      maxCapacity: 2,
      amenities: ['Wi-Fi', 'TV'],
      pricePerNight: 250,
      currency: 'PLN',
      imageUrl: 'https://example.com/room.jpg',
    },
  ],
}

beforeEach(() => {
  mockedOffers.mockReset()
  mockedOffers.mockResolvedValue(offer)
})

afterEach(() => {
  cleanup()
})

vi.mock('./PartnerOffers', () => ({
  default: () => null,
}))

describe('US-03 - Katalog pokoi', () => {
  it('wyświetla kompletną ofertę w portalu gościa', async () => {
    render(<App />)

    expect(
      await screen.findByRole('heading', {
        name: 'Pokój dwuosobowy',
      }),
    ).toBeTruthy()

    expect(
      screen.getByText('Pokój z balkonem.'),
    ).toBeTruthy()

    expect(
      screen.getByText('Maksymalnie 2 osób'),
    ).toBeTruthy()

    expect(screen.getByText('Wi-Fi')).toBeTruthy()
    expect(screen.getByText('TV')).toBeTruthy()

    expect(
      screen.getByText('250 PLN / noc'),
    ).toBeTruthy()

    const image = screen.getByRole('img', {
      name: 'Pokój dwuosobowy',
    }) as HTMLImageElement

    expect(image.src).toBe(offer.items[0].imageUrl)
  })

  it('pokazuje stan ładowania', () => {
    mockedOffers.mockImplementationOnce(
      () => new Promise(() => undefined),
    )

    render(<RoomCatalog />)

    expect(
      screen.getByText('Pobieranie oferty pokoi...'),
    ).toBeTruthy()
  })

  it('obsługuje pusty katalog', async () => {
    mockedOffers.mockResolvedValueOnce({ items: [] })

    render(<RoomCatalog />)

    expect(
      await screen.findByText(
        'Obecnie nie ma pokoi w ofercie.',
      ),
    ).toBeTruthy()
  })

  it('pozwala ponowić pobieranie po błędzie', async () => {
    mockedOffers.mockRejectedValueOnce(
      new Error('API unavailable'),
    )

    render(<RoomCatalog />)

    expect(await screen.findByRole('alert')).toBeTruthy()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ponów pobieranie oferty',
      }),
    )

    expect(
      await screen.findByText('250 PLN / noc'),
    ).toBeTruthy()

    expect(screen.queryByRole('alert')).toBeNull()
    expect(mockedOffers).toHaveBeenCalledTimes(2)
  })

  it('obsługuje niedostępne zdjęcie pokoju', async () => {
    render(<RoomCatalog />)

    const image = await screen.findByRole('img', {
      name: 'Pokój dwuosobowy',
    })

    fireEvent.error(image)

    expect(
      screen.getByText('Zdjęcie niedostępne'),
    ).toBeTruthy()
  })

  it('anuluje zapytanie po odmontowaniu komponentu', () => {
    mockedOffers.mockImplementationOnce(
      () => new Promise(() => undefined),
    )

    const { unmount } = render(<RoomCatalog />)

    const signal = mockedOffers.mock.calls[0][0]

    expect(signal?.aborted).toBe(false)

    unmount()

    expect(signal?.aborted).toBe(true)
  })
})
