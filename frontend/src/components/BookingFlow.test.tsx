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
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react'

import App from '../App'
import { searchAvailability } from '../api/availability'
import {
  createPortalReservation,
  type ReservationConfirmation,
} from '../api/booking'
import { ApiError } from '../api/client'
import { getHotelToday } from '../utils/hotelDate'

vi.mock('../api/availability', () => ({
  searchAvailability: vi.fn(),
}))

vi.mock('../api/booking', () => ({
  createPortalReservation: vi.fn(),
}))

vi.mock('./RoomCatalog', () => ({
  default: () => null,
}))

const mockedSearch = vi.mocked(searchAvailability)
const mockedBooking = vi.mocked(createPortalReservation)

function dateIn(days: number) {
  const date = new Date(`${getHotelToday()}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const checkIn = dateIn(10)
const checkOut = dateIn(13)

const available = {
  checkIn,
  checkOut,
  guests: 2,
  nights: 3,
  items: [{
    code: 'DBL',
    name: 'Pokój dwuosobowy',
    description: 'Pokój z balkonem.',
    maxCapacity: 2,
    amenities: ['Wi-Fi'],
    pricePerNight: 250,
    currency: 'PLN',
    totalPrice: 750,
    imageUrl: 'https://example.com/room.jpg',
    availableRooms: 1,
  }],
}

const confirmation: ReservationConfirmation = {
  number: 'R-000123',
  status: 'CONFIRMED',
  roomTypeCode: 'DBL',
  roomTypeName: 'Pokój dwuosobowy',
  roomNumber: '103',
  checkIn,
  checkOut,
  nights: 3,
  guestsCount: 2,
  totalPrice: 750,
  currency: 'PLN',
}

beforeEach(() => {
  mockedSearch.mockReset()
  mockedSearch.mockResolvedValue(available)

  mockedBooking.mockReset()
  mockedBooking.mockResolvedValue(confirmation)
})

afterEach(cleanup)

async function openBooking() {
  render(<App />)

  fireEvent.change(
    screen.getByLabelText('Data przyjazdu'),
    { target: { value: checkIn } },
  )

  fireEvent.change(
    screen.getByLabelText('Data wyjazdu'),
    { target: { value: checkOut } },
  )

  fireEvent.click(
    screen.getByRole('button', { name: 'Szukaj pokoi' }),
  )

  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Zarezerwuj pokój',
    }),
  )
}

function fillGuest(
  email = 'anna@example.com',
  phone = '+48123456789',
) {
  const fields = {
    Imię: 'Anna',
    Nazwisko: 'Testowa',
    'E-mail': email,
    Telefon: phone,
  }

  for (const [label, value] of Object.entries(fields)) {
    fireEvent.change(screen.getByLabelText(label), {
      target: { value },
    })
  }
}

function submit() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Potwierdź rezerwację',
    }),
  )
}

vi.mock('./PartnerOffers', () => ({
  default: () => null,
}))

describe('US-05 - Rezerwacja pobytu', () => {
  it('pokazuje podsumowanie przed rezerwacją', async () => {
    await openBooking()

    expect(
      screen.getByText('750 PLN'),
    ).toBeTruthy()

    expect(
      screen.getByText('Płatność na miejscu w hotelu.'),
    ).toBeTruthy()

    expect(mockedBooking).not.toHaveBeenCalled()
  })

  it('nie wysyła pustego formularza', async () => {
    await openBooking()
    submit()

    expect(screen.getByRole('alert')).toBeTruthy()
    expect(mockedBooking).not.toHaveBeenCalled()
  })

  it('odrzuca nieprawidłowy e-mail', async () => {
    await openBooking()
    fillGuest('invalid-email')
    submit()

    expect(
      screen.getByText('Podaj poprawny adres e-mail.'),
    ).toBeTruthy()

    expect(mockedBooking).not.toHaveBeenCalled()
  })

  it('odrzuca nieprawidłowy telefon', async () => {
    await openBooking()
    fillGuest('anna@example.com', 'abc')
    submit()

    expect(
      screen.getByText('Podaj poprawny numer telefonu.'),
    ).toBeTruthy()

    expect(mockedBooking).not.toHaveBeenCalled()
  })

  it('wysyła rezerwację i wyświetla jej numer', async () => {
    await openBooking()
    fillGuest()
    submit()

    expect(
      await screen.findByText('R-000123'),
    ).toBeTruthy()

    expect(mockedBooking).toHaveBeenCalledWith({
      checkIn,
      checkOut,
      roomTypeCode: 'DBL',
      guestsCount: 2,
      guest: {
        firstName: 'Anna',
        lastName: 'Testowa',
        email: 'anna@example.com',
        phone: '+48123456789',
      },
    })
  })

  it('blokuje podwójne wysłanie formularza', async () => {
    let finish!: (value: ReservationConfirmation) => void

    mockedBooking.mockImplementationOnce(
      () => new Promise(resolve => { finish = resolve }),
    )

    await openBooking()
    fillGuest()
    submit()

    fireEvent.submit(
      screen.getByRole('form', {
        name: 'Dane rezerwacji',
      }),
    )

    expect(mockedBooking).toHaveBeenCalledTimes(1)

    await act(async () => finish(confirmation))
  })

  it('odświeża wyniki po utracie dostępności', async () => {
    mockedBooking.mockRejectedValueOnce(
      new ApiError(409, 'ROOM_NOT_AVAILABLE'),
    )

    await openBooking()

    mockedSearch.mockResolvedValueOnce({
      ...available,
      items: [],
    })

    fillGuest()
    submit()

    expect(
      await screen.findByText(
        'Wybrany pokój został zajęty. Wybierz inny pokój lub termin.',
      ),
    ).toBeTruthy()

    expect(mockedSearch).toHaveBeenCalledTimes(2)
    expect(screen.queryByText('R-000123')).toBeNull()
  })

  it('nie ponawia automatycznie niepewnej rezerwacji', async () => {
    mockedBooking.mockRejectedValueOnce(
      new TypeError('Network failure'),
    )

    await openBooking()
    fillGuest()
    submit()

    expect(
      await screen.findByRole('alert'),
    ).toBeTruthy()

    fireEvent.submit(
      screen.getByRole('form', {
        name: 'Dane rezerwacji',
      }),
    )

    expect(mockedBooking).toHaveBeenCalledTimes(1)

    const button = screen.getByRole('button', {
      name: 'Potwierdź rezerwację',
    }) as HTMLButtonElement

    expect(button.disabled).toBe(true)
  })

  it('pozwala wrócić bez składania rezerwacji', async () => {
    await openBooking()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Wróć do wyników',
      }),
    )

    expect(
      screen.getByRole('button', {
        name: 'Zarezerwuj pokój',
      }),
    ).toBeTruthy()

    expect(mockedBooking).not.toHaveBeenCalled()
  })
})
