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
} from '@testing-library/react'

import ReservationEdit from './ReservationEdit'
import { getRooms } from '../../api/rooms'
import {
  updateReceptionReservation,
  type ReceptionReservation,
} from '../../api/receptionReservations'
import { ApiError } from '../../api/client'

vi.mock('../../api/rooms', () => ({
  getRooms: vi.fn(),
}))

vi.mock('../../api/receptionReservations', () => ({
  updateReceptionReservation: vi.fn(),
}))

const roomsMock = vi.mocked(getRooms)
const updateMock = vi.mocked(updateReceptionReservation)

const reservation: ReceptionReservation = {
  id: 'reservation-1',
  number: 'R-000001',
  status: 'CONFIRMED',
  source: 'RECEPTION',
  roomNumber: '102',
  roomTypeCode: 'DBL',
  roomTypeName: 'Dwuosobowy',
  checkIn: '2099-01-01',
  checkOut: '2099-01-03',
  guestsCount: 2,
  nights: 2,
  totalPrice: 500,
  currency: 'PLN',
  voucherStatus: 'NONE',
  voucherCode: null,
  guest: null,
  notes: null,
  services: [],
}

beforeEach(() => {
  roomsMock.mockReset()
  updateMock.mockReset()

  roomsMock.mockResolvedValue({
    items: [{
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
    }],
  })

  updateMock.mockResolvedValue({
    ...reservation,
    notes: 'Nowe uwagi',
  })
})

afterEach(cleanup)

async function openEdit(
  item: ReceptionReservation = reservation,
) {
  const onSaved = vi.fn()

  render(
    <ReservationEdit
      reservation={item}
      onSaved={onSaved}
      onCancel={vi.fn()}
      onRefresh={vi.fn()}
      onSessionExpired={vi.fn()}
      onBusyChange={vi.fn()}
    />,
  )

  if (item.status !== 'CANCELLED') {
    await waitFor(() => {
      expect(
        (screen.getByRole('button', {
          name: 'Zapisz zmiany',
        }) as HTMLButtonElement).disabled,
      ).toBe(false)
    })
  }

  return onSaved
}

function change(label: string, value: string) {
  fireEvent.change(
    screen.getByLabelText(label),
    { target: { value } },
  )
}

function save() {
  fireEvent.click(
    screen.getByRole('button', { name: 'Zapisz zmiany' }),
  )
}

describe('US-09 - Edycja rezerwacji', () => {
  it('wysyła tylko zmienioną datę', async () => {
    const saved = await openEdit()

    change('Data wyjazdu', '2099-01-04')
    save()

    await waitFor(() => {
      expect(saved).toHaveBeenCalledTimes(1)
    })

    expect(updateMock).toHaveBeenCalledWith(
      reservation.id,
      { checkOut: '2099-01-04' },
    )
  })

  it('pozwala zapisać same uwagi po zameldowaniu', async () => {
    await openEdit({
      ...reservation,
      status: 'CHECKED_IN',
    })

    expect(
      screen.queryByLabelText('Data przyjazdu'),
    ).toBeNull()

    expect(roomsMock).not.toHaveBeenCalled()

    change('Uwagi', 'Nowe uwagi')
    save()

    await waitFor(() => {
      expect(updateMock).toHaveBeenCalledWith(
        reservation.id,
        { notes: 'Nowe uwagi' },
      )
    })
  })

  it('pozwala edytować uwagi zakończonego pobytu', async () => {
    await openEdit({
      ...reservation,
      status: 'COMPLETED',
    })

    expect(screen.getByLabelText('Uwagi')).toBeTruthy()
    expect(screen.queryByLabelText('Liczba gości')).toBeNull()
  })

  it('nie pozwala edytować anulowanej rezerwacji', async () => {
    await openEdit({
      ...reservation,
      status: 'CANCELLED',
    })

    expect(
      screen.queryByRole('button', {
        name: 'Zapisz zmiany',
      }),
    ).toBeNull()
  })

  it('blokuje zapis bez zmian', async () => {
    await openEdit()

    save()

    expect(
      screen.getByText('Nie wprowadzono żadnych zmian.'),
    ).toBeTruthy()

    expect(updateMock).not.toHaveBeenCalled()
  })

  it('blokuje przekroczenie pojemności pokoju', async () => {
    await openEdit()

    change('Liczba gości', '3')
    save()

    expect(updateMock).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toBeTruthy()
  })

  it('pokazuje usługi wykraczające poza nowy termin', async () => {
    updateMock.mockRejectedValueOnce(
      new ApiError(409, 'SERVICES_OUTSIDE_STAY', [{
        field: 'services.id-1',
        message: 'Masaż relaksacyjny',
      }]),
    )

    await openEdit()

    change('Data wyjazdu', '2099-01-02')
    save()

    expect(
      await screen.findByText('Masaż relaksacyjny'),
    ).toBeTruthy()
  })

  it('blokuje ponowny zapis przy niepewnym wyniku', async () => {
    updateMock.mockRejectedValueOnce(
      new TypeError('Network'),
    )

    await openEdit()

    change('Uwagi', 'Nowe uwagi')
    save()

    expect(
      await screen.findByRole('button', {
        name: 'Odśwież dane rezerwacji',
      }),
    ).toBeTruthy()

    expect(
      (screen.getByRole('button', {
        name: 'Zapisz zmiany',
      }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })
})
