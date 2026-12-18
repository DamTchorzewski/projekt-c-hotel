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
  waitFor,
  within,
} from '@testing-library/react'

import RoomsRegistry from './RoomsRegistry'
import { getRooms, type HotelRoom } from '../../api/rooms'
import { ApiError } from '../../api/client'

vi.mock('../../api/rooms', () => ({
  getRooms: vi.fn(),
}))

const roomsMock = vi.mocked(getRooms)

const firstRoom: HotelRoom = {
  id: 'room-1',
  roomNumber: '101',
  typeCode: 'SGL',
  typeName: 'Jednoosobowy',
  maxCapacity: 1,
  pricePerNight: 180,
  currency: 'PLN',
  amenities: ['Wi-Fi', 'TV'],
  status: 'FREE',
  currentReservationNumber: null,
  upcomingReservations: [],
}

const rooms: HotelRoom[] = [
  firstRoom,
  {
    ...firstRoom,
    id: 'room-2',
    roomNumber: '102',
    typeCode: 'DBL',
    typeName: 'Dwuosobowy',
    maxCapacity: 2,
    pricePerNight: 250,
    status: 'OCCUPIED',
    currentReservationNumber: 'R-000001',
    upcomingReservations: [{
      number: 'R-000002',
      checkIn: '2027-01-02',
      checkOut: '2027-01-04',
      status: 'CONFIRMED',
    }],
  },
  {
    ...firstRoom,
    id: 'room-3',
    roomNumber: '103',
    status: 'DISABLED',
  },
]

beforeEach(() => {
  roomsMock.mockReset()
  roomsMock.mockResolvedValue({ items: rooms })
})

afterEach(cleanup)

describe('US-01 - Ewidencja pokoi', () => {
  it('pokazuje wszystkie pokoje i wyposażenie', async () => {
    render(<RoomsRegistry onSessionExpired={vi.fn()} />)

    expect(
      await screen.findByText('Wyświetlono 3 z 3 pokoi.'),
    ).toBeTruthy()

    const room = screen.getByRole('article', {
      name: 'Pokój 101',
    })

    expect(within(room).getByText('Wi-Fi')).toBeTruthy()
    expect(within(room).getByText('Cena za noc: 180 PLN'))
      .toBeTruthy()
    expect(within(room).getByText('Wolny')).toBeTruthy()
  })

  it('pokazuje aktualną i przyszłe rezerwacje', async () => {
    render(<RoomsRegistry onSessionExpired={vi.fn()} />)

    const room = await screen.findByRole('article', {
      name: 'Pokój 102',
    })

    expect(
      within(room).getByText('R-000001'),
    ).toBeTruthy()

    fireEvent.click(
      within(room).getByText('Przyszłe rezerwacje (1)'),
    )

    expect(
      within(room).getByText('R-000002'),
    ).toBeTruthy()

    expect(
      within(room).getByText('2027-01-02 - 2027-01-04'),
    ).toBeTruthy()
  })

  it('filtruje pokoje po typie', async () => {
    render(<RoomsRegistry onSessionExpired={vi.fn()} />)

    fireEvent.change(
      await screen.findByLabelText('Typ pokoju'),
      { target: { value: 'DBL' } },
    )

    expect(
      screen.getByText('Wyświetlono 1 z 3 pokoi.'),
    ).toBeTruthy()

    expect(screen.getByRole('article', {
      name: 'Pokój 102',
    })).toBeTruthy()
  })

  it('filtruje pokoje po statusie', async () => {
    render(<RoomsRegistry onSessionExpired={vi.fn()} />)

    fireEvent.change(
      await screen.findByLabelText('Status pokoju'),
      { target: { value: 'DISABLED' } },
    )

    expect(screen.getByRole('article', {
      name: 'Pokój 103',
    })).toBeTruthy()

    expect(screen.queryByRole('article', {
      name: 'Pokój 102',
    })).toBeNull()
  })

  it('łączy oba filtry i obsługuje brak wyników', async () => {
    render(<RoomsRegistry onSessionExpired={vi.fn()} />)

    fireEvent.change(
      await screen.findByLabelText('Typ pokoju'),
      { target: { value: 'DBL' } },
    )

    fireEvent.change(
      screen.getByLabelText('Status pokoju'),
      { target: { value: 'FREE' } },
    )

    expect(
      screen.getByText('Brak pokoi spełniających kryteria.'),
    ).toBeTruthy()
  })

  it('umożliwia ponowienie zapytania po błędzie', async () => {
    roomsMock.mockRejectedValueOnce(new ApiError(500))

    render(<RoomsRegistry onSessionExpired={vi.fn()} />)

    expect(await screen.findByRole('alert')).toBeTruthy()

    fireEvent.click(
      screen.getByRole('button', { name: 'Odśwież pokoje' }),
    )

    expect(
      await screen.findByText('Wyświetlono 3 z 3 pokoi.'),
    ).toBeTruthy()
  })

  it('zgłasza wygaśnięcie sesji przy HTTP 401', async () => {
    const expired = vi.fn()

    roomsMock.mockRejectedValueOnce(new ApiError(401))

    render(<RoomsRegistry onSessionExpired={expired} />)

    await waitFor(() => {
      expect(expired).toHaveBeenCalledTimes(1)
    })
  })

  it('anuluje zapytanie po zamknięciu widoku', () => {
    roomsMock.mockImplementationOnce(
      () => new Promise(() => undefined),
    )

    const { unmount } = render(
      <RoomsRegistry onSessionExpired={vi.fn()} />,
    )

    const signal = roomsMock.mock.calls[0][0]

    unmount()

    expect(signal?.aborted).toBe(true)
  })
})
