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
import { ApiError } from '../api/client'
import {
  getPortalReservation,
  type PortalReservation,
} from '../api/portalReservation'
import GuestReservationLookup from './GuestReservationLookup'

vi.mock('../api/portalReservation', () => ({
  getPortalReservation: vi.fn(),
}))

vi.mock('./RoomCatalog', () => ({
  default: () => null,
}))

const mockedLookup = vi.mocked(getPortalReservation)

const reservation: PortalReservation = {
  number: 'R-000123',
  status: 'CONFIRMED',
  roomTypeCode: 'DBL',
  roomTypeName: 'Pokój dwuosobowy',
  roomNumber: '103',
  checkIn: '2027-01-10',
  checkOut: '2027-01-13',
  nights: 3,
  guestsCount: 2,
  totalPrice: 750,
  currency: 'PLN',
  services: [{
    id: 'service-1',
    partnerType: 'MASSAGE_A',
    partnerServiceId: 'A-MASSAGE',
    source: 'PACKAGE',
    serviceName: 'Masaż relaksacyjny',
    price: null,
    scheduledAt: '2027-01-11T09:00:00Z',
    durationMinutes: 60,
    status: 'CONFIRMED',
    rejectionReason: null,
  }],
}

beforeEach(() => {
  mockedLookup.mockReset()
  mockedLookup.mockResolvedValue(reservation)
})

afterEach(cleanup)

function openLookup() {
  render(
    <GuestReservationLookup onBack={vi.fn()} />,
  )
}

function fill(
  number = 'R-000123',
  email = 'anna@example.com',
) {
  fireEvent.change(
    screen.getByLabelText('Numer rezerwacji'),
    { target: { value: number } },
  )

  fireEvent.change(
    screen.getByLabelText('E-mail z rezerwacji'),
    { target: { value: email } },
  )
}

function submit() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Sprawdź rezerwację',
    }),
  )
}

vi.mock('./PartnerOffers', () => ({
  default: () => null,
}))

describe('US-06 - Podgląd rezerwacji', () => {
  it('umożliwia wejście z portalu', () => {
    render(<App />)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Sprawdź swoją rezerwację',
      }),
    )

    expect(
      screen.getByLabelText('Numer rezerwacji'),
    ).toBeTruthy()
  })

  it('blokuje formularz z nieprawidłowym numerem', () => {
    openLookup()
    fill('123')
    submit()

    expect(screen.getByRole('alert')).toBeTruthy()
    expect(mockedLookup).not.toHaveBeenCalled()
  })

  it('blokuje niepoprawny e-mail', () => {
    openLookup()
    fill('R-000123', 'invalid')
    submit()

    expect(
      screen.getByText('Podaj poprawny adres e-mail.'),
    ).toBeTruthy()

    expect(mockedLookup).not.toHaveBeenCalled()
  })

  it('pokazuje szczegóły i plan pobytu', async () => {
    openLookup()
    fill()
    submit()

    expect(
      await screen.findByText('Rezerwacja R-000123'),
    ).toBeTruthy()

    expect(screen.getByText('103')).toBeTruthy()
    expect(screen.getByText('750 PLN')).toBeTruthy()

    expect(
      screen.getByText('Masaż relaksacyjny'),
    ).toBeTruthy()
  })

  it('pokazuje pusty plan pobytu', async () => {
    mockedLookup.mockResolvedValueOnce({
      ...reservation,
      services: [],
    })

    openLookup()
    fill()
    submit()

    expect(
      await screen.findByText('Brak usług w planie pobytu.'),
    ).toBeTruthy()
  })

  it('stosuje ten sam komunikat dla błędnych danych', async () => {
    mockedLookup.mockRejectedValue(
      new ApiError(404, 'NOT_FOUND'),
    )

    openLookup()

    fill('R-999999', 'anna@example.com')
    submit()

    expect(
      await screen.findByText('Nie znaleziono rezerwacji.'),
    ).toBeTruthy()

    fill('R-000123', 'wrong@example.com')
    submit()

    expect(
      await screen.findByText('Nie znaleziono rezerwacji.'),
    ).toBeTruthy()

    expect(screen.queryByText('750 PLN')).toBeNull()
  })

  it('obsługuje limit zapytań', async () => {
    mockedLookup.mockRejectedValueOnce(
      new ApiError(429, 'TOO_MANY_REQUESTS'),
    )

    openLookup()
    fill()
    submit()

    expect(
      await screen.findByText(
        'Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.',
      ),
    ).toBeTruthy()
  })

  it('ukrywa poprzednie dane po zmianie e-maila', async () => {
    openLookup()
    fill()
    submit()

    await screen.findByText('750 PLN')

    fireEvent.change(
      screen.getByLabelText('E-mail z rezerwacji'),
      { target: { value: 'other@example.com' } },
    )

    expect(screen.queryByText('750 PLN')).toBeNull()
  })

  it('obsługuje błąd sieciowy', async () => {
    mockedLookup.mockRejectedValueOnce(
      new TypeError('Network failure'),
    )

    openLookup()
    fill()
    submit()

    expect(
      await screen.findByRole('alert'),
    ).toBeTruthy()
  })
})
