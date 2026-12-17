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

import App from './App'
import { getHotelToday } from './utils/hotelDate'

import {
  searchAvailability,
  type AvailabilityResponse,
} from './api/availability'

vi.mock('./api/availability', () => ({
  searchAvailability: vi.fn(),
}))

vi.mock('./components/RoomCatalog', () => ({
  default: () => null,
}))

const mockedSearch = vi.mocked(searchAvailability)

function dateIn(days: number): string {
  const date = new Date(`${getHotelToday()}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const arrival = dateIn(10)
const departure = dateIn(13)

const apiResponse: AvailabilityResponse = {
  checkIn: arrival,
  checkOut: departure,
  guests: 2,
  nights: 3,
  items: [
    {
      code: 'DBL',
      name: 'Pokój dwuosobowy',
      description: 'Pokój z balkonem.',
      maxCapacity: 2,
      amenities: ['TV', 'Wi-Fi', 'balkon'],
      pricePerNight: 250,
      currency: 'PLN',
      imageUrl: 'https://example.com/room.jpg',
      totalPrice: 750,
      availableRooms: 2,
    },
  ],
}

beforeEach(() => {
  mockedSearch.mockReset()
  mockedSearch.mockResolvedValue(apiResponse)
})

afterEach(() => {
  cleanup()
})

function fillSearchForm(
  checkIn = arrival,
  checkOut = departure,
  guests = '2'
) {
  fireEvent.change(
    screen.getByLabelText('Data przyjazdu'),
    { target: { value: checkIn } }
  )

  fireEvent.change(
    screen.getByLabelText('Data wyjazdu'),
    { target: { value: checkOut } }
  )

  fireEvent.change(
    screen.getByLabelText('Liczba gości'),
    { target: { value: guests } }
  )
}

function searchRooms() {
  fireEvent.click(
    screen.getByRole('button', { name: 'Szukaj pokoi' })
  )
}

vi.mock('./components/PartnerOffers', () => ({
  default: () => null,
}))

describe('US-04 - Wyszukiwarka pokoi', () => {

  it('odrzuca pobyt dłuższy niż 30 noclegów', () => {
    render(<App />)
    fillSearchForm(dateIn(10), dateIn(41))
    searchRooms()

    expect(
      screen.getByText('Maksymalny pobyt to 30 noclegów.')
    ).toBeTruthy()

    expect(mockedSearch).not.toHaveBeenCalled()
  })

  it('obsługuje natywne wysłanie formularza', async () => {
    render(<App />)
    fillSearchForm()

    const button = screen.getByRole('button', {
      name: 'Szukaj pokoi',
    }) as HTMLButtonElement

    expect(button.type).toBe('submit')

    fireEvent.submit(
      screen.getByRole('form', {
        name: 'Wyszukiwanie pokoi',
      })
    )

    expect(
      await screen.findByText('Łącznie: 750 PLN')
    ).toBeTruthy()

    expect(mockedSearch).toHaveBeenCalledTimes(1)
  })


  it('odrzuca brak dat', () => {
    render(<App />)
    searchRooms()

    expect(
      screen.getByText('Wybierz datę przyjazdu i wyjazdu.')
    ).toBeTruthy()

    expect(mockedSearch).not.toHaveBeenCalled()
  })

  it('odrzuca nieprawidłową kolejność dat', () => {
    render(<App />)
    fillSearchForm(departure, arrival)
    searchRooms()

    expect(
      screen.getByText(
        'Data wyjazdu musi być późniejsza niż data przyjazdu.'
      )
    ).toBeTruthy()

    expect(mockedSearch).not.toHaveBeenCalled()
  })

  it('odrzuca datę przyjazdu z przeszłości', () => {
    render(<App />)
    fillSearchForm(dateIn(-1), departure)
    searchRooms()

    expect(
      screen.getByText(
        'Data przyjazdu nie może być w przeszłości.'
      )
    ).toBeTruthy()

    expect(mockedSearch).not.toHaveBeenCalled()
  })

  it('odrzuca nieprawidłową liczbę gości', () => {
    render(<App />)
    fillSearchForm(arrival, departure, '0')
    searchRooms()

    expect(
      screen.getByText('Podaj poprawną liczbę gości.')
    ).toBeTruthy()

    expect(mockedSearch).not.toHaveBeenCalled()
  })

  it('pobiera i wyświetla pokoje z API', async () => {
    render(<App />)
    fillSearchForm()
    searchRooms()

    expect(
      await screen.findByText('Łącznie: 750 PLN')
    ).toBeTruthy()

    expect(
      screen.getByText('Dostępne pokoje: 2')
    ).toBeTruthy()

    expect(mockedSearch).toHaveBeenCalledWith(
      arrival,
      departure,
      2
    )
  })

  it('wyświetla informację o braku pokoi', async () => {
    mockedSearch.mockResolvedValueOnce({
      ...apiResponse,
      guests: 5,
      items: [],
    })

    render(<App />)
    fillSearchForm(arrival, departure, '5')
    searchRooms()

    expect(
      await screen.findByText(
        'Brak dostępnych pokoi dla wybranego terminu i liczby gości.'
      )
    ).toBeTruthy()
  })

  it('ukrywa stare wyniki po zmianie daty', async () => {
    render(<App />)
    fillSearchForm()
    searchRooms()

    await screen.findByText('Łącznie: 750 PLN')

    fireEvent.change(
      screen.getByLabelText('Data przyjazdu'),
      { target: { value: dateIn(11) } }
    )

    expect(
      screen.queryByText('Łącznie: 750 PLN')
    ).toBeNull()
  })

  it('pokazuje stan ładowania i blokuje przycisk', async () => {
    let finish!: (value: AvailabilityResponse) => void

    mockedSearch.mockImplementationOnce(
      () => new Promise((resolve) => {
        finish = resolve
      })
    )

    render(<App />)
    fillSearchForm()
    searchRooms()

    expect(
      screen.getByText('Sprawdzanie dostępności pokoi...')
    ).toBeTruthy()

    const button = screen.getByRole(
      'button',
      { name: 'Wyszukiwanie...' }
    ) as HTMLButtonElement

    expect(button.disabled).toBe(true)

    await act(async () => {
      finish(apiResponse)
    })

    expect(
      screen.getByText('Łącznie: 750 PLN')
    ).toBeTruthy()

    expect(
      screen.queryByText('Sprawdzanie dostępności pokoi...')
    ).toBeNull()
  })

  it('pokazuje przyjazny komunikat przy błędzie serwera', async () => {
    mockedSearch.mockRejectedValueOnce(
      new Error(
        'Nie można teraz sprawdzić dostępności pokoi. Spróbuj ponownie później.'
      )
    )

    render(<App />)
    fillSearchForm()
    searchRooms()

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy()

    expect(
      screen.getByText(
        'Nie można teraz sprawdzić dostępności pokoi. Spróbuj ponownie później.'
      )
    ).toBeTruthy()
  })

  it('obsługuje niedostępność backendu', async () => {
    mockedSearch.mockRejectedValueOnce(
      new TypeError('Failed to fetch')
    )

    render(<App />)
    fillSearchForm()
    searchRooms()

    expect(
      await screen.findByText(
        'Nie udało się połączyć z serwerem.'
      )
    ).toBeTruthy()
  })

  it('pozwala ponowić wyszukiwanie po awarii', async () => {
    mockedSearch.mockRejectedValueOnce(
      new Error(
        'Nie można teraz sprawdzić dostępności pokoi. Spróbuj ponownie później.'
      )
    )

    render(<App />)
    fillSearchForm()
    searchRooms()

    await screen.findByRole('alert')

    searchRooms()

    expect(
      await screen.findByText('Łącznie: 750 PLN')
    ).toBeTruthy()

    expect(
      screen.queryByRole('alert')
    ).toBeNull()

    expect(mockedSearch).toHaveBeenCalledTimes(2)
  })
})