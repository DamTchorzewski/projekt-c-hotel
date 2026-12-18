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

import ReceptionBooking from './ReceptionBooking'
import { getRooms, type HotelRoom } from '../../api/rooms'
import {
  createReceptionReservation,
  type ReceptionReservation,
} from '../../api/receptionReservations'
import { ApiError } from '../../api/client'

vi.mock('../../api/rooms', () => ({
  getRooms: vi.fn(),
}))

vi.mock('../../api/receptionReservations', () => ({
  createReceptionReservation: vi.fn(),
}))

const roomsMock = vi.mocked(getRooms)
const createMock = vi.mocked(createReceptionReservation)

const room: HotelRoom = {
  id: 'room-1',
  roomNumber: '102',
  typeCode: 'DBL',
  typeName: 'Dwuosobowy',
  maxCapacity: 2,
  pricePerNight: 250,
  currency: 'PLN',
  amenities: [],
  status: 'FREE',
  currentReservationNumber: null,
  upcomingReservations: [],
}

const result: ReceptionReservation = {
  id: 'reservation-1',
  number: 'R-000006',
  roomTypeCode: 'DBL',
  roomTypeName: 'Dwuosobowy',
  roomNumber: '102',
  checkIn: '2099-01-01',
  checkOut: '2099-01-03',
  guestsCount: 2,
  nights: 2,
  totalPrice: 500,
  currency: 'PLN',
  status: 'CONFIRMED',
  source: 'RECEPTION',
  voucherStatus: 'NONE',
  voucherCode: null,
  guest: null,
  notes: null,
  services: [],
}

beforeEach(() => {
  roomsMock.mockReset()
  createMock.mockReset()

  roomsMock.mockResolvedValue({
    items: [
      room,
      {
        ...room,
        id: 'disabled-room',
        roomNumber: '103',
        status: 'DISABLED',
      },
    ],
  })

  createMock.mockResolvedValue(result)
})

afterEach(cleanup)

async function openForm() {
  render(
    <ReceptionBooking
      onSessionExpired={vi.fn()}
      onBusyChange={vi.fn()}
      onViewReservations={vi.fn()}
    />,
  )

  await screen.findByLabelText('Typ pokoju')
}

function change(label: string, value: string) {
  fireEvent.change(
    screen.getByLabelText(label),
    { target: { value } },
  )
}

function fillForm() {
  change('Typ pokoju', 'DBL')
  change('Data przyjazdu', '2099-01-01')
  change('Data wyjazdu', '2099-01-03')
  change('Liczba gości', '2')
  change('Imię', 'Anna')
  change('Nazwisko', 'Test')
  change('E-mail', 'anna@example.com')
  change('Telefon', '+48123456789')
}

function submit() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Utwórz rezerwację',
    }),
  )
}

describe('US-08 - Rezerwacja przez recepcję', () => {
  it('tworzy rezerwację z automatycznym przydziałem', async () => {
    await openForm()

    fillForm()
    submit()

    expect(
      await screen.findByText('R-000006'),
    ).toBeTruthy()

    expect(createMock.mock.calls[0][0].roomId)
      .toBeUndefined()
  })

  it('pozwala wybrać konkretny pokój', async () => {
    await openForm()

    fillForm()

    change('Numer pokoju', 'room-1')

    expect(
      screen.queryByText('Pokój 103'),
    ).toBeNull()

    submit()

    await screen.findByText('R-000006')

    expect(createMock.mock.calls[0][0].roomId)
      .toBe('room-1')
  })

  it('blokuje rezerwację przekraczającą pojemność', async () => {
    await openForm()

    fillForm()
    change('Liczba gości', '3')
    submit()

    expect(screen.getByRole('alert')).toBeTruthy()
    expect(createMock).not.toHaveBeenCalled()
  })

  it('blokuje nieprawidłowy termin', async () => {
    await openForm()

    fillForm()
    change('Data wyjazdu', '2099-01-01')
    submit()

    expect(
      screen.getByText('Wybierz poprawny termin od 1 do 30 noclegów.'),
    ).toBeTruthy()

    expect(createMock).not.toHaveBeenCalled()
  })

  it('wymaga danych gościa', async () => {
    await openForm()

    fillForm()
    change('E-mail', '')
    submit()

    expect(
      screen.getByText('Uzupełnij wszystkie wymagane dane gościa.'),
    ).toBeTruthy()

    expect(createMock).not.toHaveBeenCalled()
  })

  it('obsługuje konflikt dostępności pokoju', async () => {
    createMock.mockRejectedValueOnce(
      new ApiError(409, 'ROOM_NOT_AVAILABLE'),
    )

    await openForm()

    fillForm()
    submit()

    expect(
      await screen.findByText(
        'Pokój nie jest dostępny w wybranym terminie.',
      ),
    ).toBeTruthy()
  })

  it('blokuje ponowny zapis przy niepewnym wyniku', async () => {
    createMock.mockRejectedValueOnce(
      new TypeError('Network'),
    )

    await openForm()

    fillForm()
    submit()

    await screen.findByRole('alert')

    const button = screen.getByRole('button', {
      name: 'Utwórz rezerwację',
    }) as HTMLButtonElement

    expect(button.disabled).toBe(true)
  })

  it('pokazuje koszt szacunkowy', async () => {
    await openForm()

    fillForm()

    expect(screen.getByText('500 PLN')).toBeTruthy()
  })
})
