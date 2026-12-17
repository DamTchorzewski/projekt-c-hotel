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

import App from '../App'
import PartnerOffers from './PartnerOffers'
import {
  getPartnerOffers,
  type PartnerOffersResponse,
} from '../api/partnerOffers'

vi.mock('../api/partnerOffers', () => ({
  getPartnerOffers: vi.fn(),
}))

vi.mock('./RoomCatalog', () => ({
  default: () => null,
}))

const mockedOffers = vi.mocked(getPartnerOffers)

const offers: PartnerOffersResponse = {
  partners: [
    {
      partner: 'A',
      available: true,
      items: [{
        id: 'A-1',
        name: 'Masaż relaksacyjny',
        description: 'Masaż całego ciała.',
        durationMinutes: 60,
        price: 180,
        currency: 'PLN',
        imageUrl: null,
      }],
    },
    {
      partner: 'B',
      available: true,
      items: [{
        id: 'B-1',
        name: 'Trening personalny',
        description: 'Zajęcia z instruktorem.',
        durationMinutes: 45,
        price: 120,
        currency: 'PLN',
        imageUrl: null,
      }],
    },
  ],
}

beforeEach(() => {
  mockedOffers.mockReset()
  mockedOffers.mockResolvedValue(offers)
})

afterEach(cleanup)

describe('US-07 - Oferty partnerów', () => {
  it('wyświetla oferty obu partnerów', async () => {
    render(<PartnerOffers />)

    expect(
      await screen.findByText('Masaż relaksacyjny'),
    ).toBeTruthy()

    expect(
      screen.getByText('Trening personalny'),
    ).toBeTruthy()

    expect(screen.getByText('180 PLN')).toBeTruthy()
    expect(screen.getByText('120 PLN')).toBeTruthy()

    expect(
      screen.getByText('Czas trwania: 60 min'),
    ).toBeTruthy()

    expect(
      screen.getByText(
        'Rezerwacji usług partnerów dokonuje recepcja hotelu.',
      ),
    ).toBeTruthy()
  })

  it('wyświetla ostatnią znaną ofertę przy awarii', async () => {
    mockedOffers.mockResolvedValueOnce({
      partners: [
        { ...offers.partners[0], available: false },
        offers.partners[1],
      ],
    })

    render(<PartnerOffers />)

    expect(
      await screen.findByText(
        'Partner chwilowo niedostępny. Wyświetlamy ostatnią znaną ofertę.',
      ),
    ).toBeTruthy()

    expect(
      screen.getByText('Masaż relaksacyjny'),
    ).toBeTruthy()

    expect(
      screen.getByText('Trening personalny'),
    ).toBeTruthy()
  })

  it('obsługuje awarię bez zapisanej oferty', async () => {
    mockedOffers.mockResolvedValueOnce({
      partners: [{
        partner: 'A',
        available: false,
        items: [],
      }],
    })

    render(<PartnerOffers />)

    expect(
      await screen.findByText(
        'Partner chwilowo niedostępny. Brak zapisanej oferty.',
      ),
    ).toBeTruthy()
  })

  it('obsługuje pustą ofertę dostępnego partnera', async () => {
    mockedOffers.mockResolvedValueOnce({
      partners: [{
        partner: 'B',
        available: true,
        items: [],
      }],
    })

    render(<PartnerOffers />)

    expect(
      await screen.findByText('Brak usług w ofercie.'),
    ).toBeTruthy()
  })

  it('umożliwia ponowienie zapytania po błędzie', async () => {
    mockedOffers.mockRejectedValueOnce(
      new Error('Backend unavailable'),
    )

    render(<PartnerOffers />)

    expect(await screen.findByRole('alert')).toBeTruthy()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Sprawdź oferty ponownie',
      }),
    )

    expect(
      await screen.findByText('Masaż relaksacyjny'),
    ).toBeTruthy()

    expect(mockedOffers).toHaveBeenCalledTimes(2)
  })

  it('pokazuje ładowanie i anuluje zapytanie po odmontowaniu', () => {
    mockedOffers.mockImplementationOnce(
      () => new Promise(() => undefined),
    )

    const { unmount } = render(<PartnerOffers />)

    expect(
      screen.getByText('Pobieranie ofert partnerów...'),
    ).toBeTruthy()

    const signal = mockedOffers.mock.calls[0][0]

    unmount()

    expect(signal?.aborted).toBe(true)
  })

  it('awaria ofert nie blokuje wyszukiwarki hotelu', async () => {
    mockedOffers.mockRejectedValueOnce(
      new Error('Backend unavailable'),
    )

    render(<App />)

    await screen.findByText(
      'Nie udało się pobrać ofert partnerów.',
    )

    const search = screen.getByRole('button', {
      name: 'Szukaj pokoi',
    }) as HTMLButtonElement

    expect(search.disabled).toBe(false)

    fireEvent.click(search)

    expect(
      screen.getByText('Wybierz datę przyjazdu i wyjazdu.'),
    ).toBeTruthy()
  })
})
