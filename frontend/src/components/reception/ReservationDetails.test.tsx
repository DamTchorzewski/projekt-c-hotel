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

import ReservationDetails from './ReservationDetails'
import ReservationsList from './ReservationsList'
import {
  getReceptionReservation,
  getReceptionReservations,
  type ReceptionReservation,
} from '../../api/receptionReservations'
import type { StayService } from '../../api/portalReservation'
import { ApiError } from '../../api/client'

vi.mock('../../api/receptionReservations', () => ({
  getReceptionReservation: vi.fn(),
  getReceptionReservations: vi.fn(),
}))

const detailsMock = vi.mocked(getReceptionReservation)
const listMock = vi.mocked(getReceptionReservations)

const service: StayService = {
  id: 'service-1',
  partnerType: 'MASSAGE_A',
  source: 'EXTRA',
  partnerServiceId: 'A-1',
  serviceName: 'Masaż poranny',
  price: 180,
  scheduledAt: '2027-01-02T09:00:00Z',
  durationMinutes: 60,
  status: 'CONFIRMED',
  rejectionReason: null,
}

const reservation: ReceptionReservation = {
  id: 'reservation-1',
  number: 'R-000001',
  status: 'CONFIRMED',
  source: 'PORTAL',
  roomTypeCode: 'DBL',
  roomTypeName: 'Pokój dwuosobowy',
  roomNumber: '102',
  checkIn: '2027-01-01',
  checkOut: '2027-01-03',
  nights: 2,
  guestsCount: 2,
  totalPrice: 500,
  currency: 'PLN',
  voucherStatus: 'NONE',
  voucherCode: null,
  notes: 'Późny przyjazd',
  guest: {
    firstName: 'Anna',
    lastName: 'Kowalska',
    email: 'anna@example.com',
    phone: '+48123456789',
  },
  services: [
    {
      ...service,
      id: 'service-3',
      serviceName: 'Usługa bez terminu',
      scheduledAt: null,
      status: 'TO_ORDER',
    },
    {
      ...service,
      id: 'service-2',
      serviceName: 'Masaż wieczorny',
      scheduledAt: '2027-01-02T17:00:00Z',
      status: 'REJECTED',
      rejectionReason: 'SLOT_TAKEN',
    },
    service,
  ],
}

beforeEach(() => {
  detailsMock.mockReset()
  listMock.mockReset()

  detailsMock.mockResolvedValue(reservation)

  listMock.mockResolvedValue({
    items: [{
      id: reservation.id,
      number: reservation.number,
      guestName: 'Anna Kowalska',
      roomNumber: reservation.roomNumber,
      roomTypeCode: reservation.roomTypeCode,
      checkIn: reservation.checkIn,
      checkOut: reservation.checkOut,
      status: reservation.status,
      source: reservation.source,
      voucherStatus: reservation.voucherStatus,
    }],
    total: 1,
    page: 1,
    pageSize: 20,
  })
})

afterEach(cleanup)

function showDetails() {
  render(
    <ReservationDetails
      reservationId={reservation.id}
      onBack={vi.fn()}
      onSessionExpired={vi.fn()}
    />,
  )
}

describe('US-12 - Szczegóły rezerwacji', () => {
  it('pokazuje dane gościa, pokoju i koszt', async () => {
    showDetails()

    expect(
      await screen.findByText('Rezerwacja R-000001'),
    ).toBeTruthy()

    expect(screen.getByText('Anna Kowalska')).toBeTruthy()
    expect(screen.getByText('anna@example.com')).toBeTruthy()
    expect(screen.getByText('500 PLN')).toBeTruthy()
    expect(screen.getByText('Późny przyjazd')).toBeTruthy()
  })

  it('sortuje usługi i przenosi niescheduled na koniec', async () => {
    showDetails()

    await screen.findByText('Masaż poranny')

    const names = screen.getAllByRole('heading', {
      level: 5,
    }).map(element => element.textContent)

    expect(names).toEqual([
      'Masaż poranny',
      'Masaż wieczorny',
      'Usługa bez terminu',
    ])
  })

  it('pokazuje powód odrzucenia usługi', async () => {
    showDetails()

    expect(
      await screen.findByText(
        'Powód odrzucenia: Termin jest już zajęty',
      ),
    ).toBeTruthy()
  })

  it('obsługuje brak gościa i usług', async () => {
    detailsMock.mockResolvedValueOnce({
      ...reservation,
      guest: null,
      services: [],
    })

    showDetails()

    expect(
      await screen.findByText('Brak danych gościa.'),
    ).toBeTruthy()

    expect(
      screen.getByText('Brak usług w planie pobytu.'),
    ).toBeTruthy()
  })

  it('obsługuje nieistniejącą rezerwację', async () => {
    detailsMock.mockRejectedValueOnce(new ApiError(404))

    showDetails()

    expect(
      await screen.findByText('Nie znaleziono rezerwacji.'),
    ).toBeTruthy()
  })

  it('pozwala ponowić pobieranie po awarii', async () => {
    detailsMock.mockRejectedValueOnce(new ApiError(500))

    showDetails()

    await screen.findByRole('alert')

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Spróbuj ponownie',
      }),
    )

    expect(
      await screen.findByText('Rezerwacja R-000001'),
    ).toBeTruthy()
  })

  it('zgłasza wygaśnięcie sesji', async () => {
    const expired = vi.fn()

    detailsMock.mockRejectedValueOnce(new ApiError(401))

    render(
      <ReservationDetails
        reservationId={reservation.id}
        onBack={vi.fn()}
        onSessionExpired={expired}
      />,
    )

    await waitFor(() => {
      expect(expired).toHaveBeenCalledTimes(1)
    })
  })

  it('otwiera szczegóły z listy i pozwala wrócić', async () => {
    render(
      <ReservationsList onSessionExpired={vi.fn()} />,
    )

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'R-000001',
      }),
    )

    expect(
      await screen.findByText('Rezerwacja R-000001'),
    ).toBeTruthy()

    expect(detailsMock).toHaveBeenCalledWith(
      reservation.id,
      expect.any(AbortSignal),
    )

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Wróć do listy rezerwacji',
      }),
    )

    expect(
      screen.getByRole('button', { name: 'R-000001' }),
    ).toBeTruthy()
  })
})
