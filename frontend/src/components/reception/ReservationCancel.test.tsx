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

import ReservationCancel from './ReservationCancel'
import ReservationDetails from './ReservationDetails'
import {
  cancelReceptionReservation,
  getReceptionReservation,
  type ReceptionReservation,
} from '../../api/receptionReservations'
import { ApiError } from '../../api/client'

vi.mock('../../api/receptionReservations', () => ({
  cancelReceptionReservation: vi.fn(),
  getReceptionReservation: vi.fn(),
}))

const cancelMock = vi.mocked(cancelReceptionReservation)
const detailsMock = vi.mocked(getReceptionReservation)

const reservation: ReceptionReservation = {
  id: 'reservation-1',
  number: 'R-000001',
  status: 'CONFIRMED',
  source: 'PORTAL',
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
  cancelMock.mockReset()
  detailsMock.mockReset()

  detailsMock.mockResolvedValue(reservation)

  cancelMock.mockResolvedValue({
    ...reservation,
    status: 'CANCELLED',
  })
})

afterEach(cleanup)

async function openDetails(
  item: ReceptionReservation = reservation,
) {
  detailsMock.mockResolvedValueOnce(item)

  render(
    <ReservationDetails
      reservationId={item.id}
      onBack={vi.fn()}
      onSessionExpired={vi.fn()}
    />,
  )

  await screen.findByText('Rezerwacja R-000001')
}

function openConfirmation() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Anuluj rezerwację',
    }),
  )
}

function confirm() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Potwierdź anulowanie',
    }),
  )
}

describe('US-10 - Anulowanie rezerwacji', () => {
  it('wymaga świadomego potwierdzenia anulowania', async () => {
    await openDetails()

    openConfirmation()

    expect(
      screen.getByText('Anulować rezerwację R-000001?'),
    ).toBeTruthy()

    expect(cancelMock).not.toHaveBeenCalled()
  })

  it('pozwala zachować rezerwację bez zapytania API', async () => {
    await openDetails()

    openConfirmation()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Zachowaj rezerwację',
      }),
    )

    expect(cancelMock).not.toHaveBeenCalled()
  })

  it('pokazuje anulowany status po odpowiedzi serwera', async () => {
    await openDetails()

    openConfirmation()
    confirm()

    expect(
      await screen.findByText('Rezerwacja została anulowana.'),
    ).toBeTruthy()

    expect(cancelMock).toHaveBeenCalledWith(reservation.id)

    expect(
      screen.queryByRole('button', {
        name: 'Anuluj rezerwację',
      }),
    ).toBeNull()
  })

  it('pokazuje oczekujące anulowanie usługi partnera', async () => {
    cancelMock.mockResolvedValueOnce({
      ...reservation,
      status: 'CANCELLED',
      services: [{
        id: 'service-1',
        partnerType: 'MASSAGE_A',
        source: 'EXTRA',
        partnerServiceId: 'A-1',
        serviceName: 'Masaż',
        price: 180,
        scheduledAt: null,
        durationMinutes: 60,
        status: 'CANCEL_RETRY',
        rejectionReason: null,
      }],
    })

    await openDetails()

    openConfirmation()
    confirm()

    expect(
      await screen.findByText(
        'Rezerwacja anulowana. Niektóre usługi partnerów nadal oczekują na anulowanie.',
      ),
    ).toBeTruthy()
  })

  it.each([
    'CHECKED_IN',
    'COMPLETED',
    'CANCELLED',
  ] as const)(
    'nie pokazuje anulowania w statusie %s',
    async status => {
      await openDetails({ ...reservation, status })

      expect(
        screen.queryByRole('button', {
          name: 'Anuluj rezerwację',
        }),
      ).toBeNull()
    },
  )

  it('blokuje ponowną próbę przy niepewnym wyniku', async () => {
    cancelMock.mockRejectedValueOnce(
      new TypeError('Network'),
    )

    await openDetails()

    openConfirmation()
    confirm()

    expect(
      await screen.findByRole('button', {
        name: 'Sprawdź aktualny stan',
      }),
    ).toBeTruthy()

    expect(
      (screen.getByRole('button', {
        name: 'Potwierdź anulowanie',
      }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })

  it('obsługuje konflikt aktualnego statusu', async () => {
    cancelMock.mockRejectedValueOnce(
      new ApiError(409, 'INVALID_STATE'),
    )

    await openDetails()

    openConfirmation()
    confirm()

    expect(
      await screen.findByText(
        'Rezerwacja zmieniła status i nie może zostać anulowana.',
      ),
    ).toBeTruthy()
  })

  it('nie wykonuje anulowania poza stanem CONFIRMED', () => {
    render(
      <ReservationCancel
        reservation={{
          ...reservation,
          status: 'CHECKED_IN',
        }}
        onCancelled={vi.fn()}
        onBack={vi.fn()}
        onRefresh={vi.fn()}
        onSessionExpired={vi.fn()}
        onBusyChange={vi.fn()}
      />,
    )

    expect(
      screen.queryByRole('button', {
        name: 'Potwierdź anulowanie',
      }),
    ).toBeNull()

    expect(cancelMock).not.toHaveBeenCalled()
  })
})
