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

import ReservationsList from './ReservationsList'
import {
  getReceptionReservations,
  type ReservationsResponse,
} from '../../api/receptionReservations'
import { ApiError } from '../../api/client'

vi.mock('../../api/receptionReservations', () => ({
  getReceptionReservations: vi.fn(),
}))

const listMock = vi.mocked(getReceptionReservations)

const data: ReservationsResponse = {
  items: [{
    id: 'reservation-1',
    number: 'R-000001',
    guestName: 'Anna Kowalska',
    roomNumber: '102',
    roomTypeCode: 'DBL',
    checkIn: '2027-01-01',
    checkOut: '2027-01-03',
    status: 'CONFIRMED',
    source: 'PORTAL',
    voucherStatus: 'NONE',
  }],
  total: 1,
  page: 1,
  pageSize: 20,
}

beforeEach(() => {
  listMock.mockReset()
  listMock.mockResolvedValue(data)
})

afterEach(cleanup)

function submitSearch() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Szukaj rezerwacji',
    }),
  )
}

describe('US-11 - Lista rezerwacji', () => {
  it('wyświetla rezerwację w domyślnym widoku', async () => {
    render(<ReservationsList onSessionExpired={vi.fn()} />)

    expect(
      await screen.findByText('R-000001'),
    ).toBeTruthy()

    expect(screen.getByText('Anna Kowalska')).toBeTruthy()
    expect(screen.getByText('Portal gościa', {
      selector: 'td',
    })).toBeTruthy()

    expect(listMock.mock.calls[0][0]).toEqual({
      page: 1,
      pageSize: 20,
    })
  })

  it('wysyła wyszukiwanie i filtry do backendu', async () => {
    render(<ReservationsList onSessionExpired={vi.fn()} />)

    await screen.findByText('R-000001')

    fireEvent.change(
      screen.getByLabelText('Numer rezerwacji lub nazwisko'),
      { target: { value: 'Kowalska' } },
    )

    fireEvent.change(
      screen.getByLabelText('Status rezerwacji'),
      { target: { value: 'CONFIRMED' } },
    )

    fireEvent.change(
      screen.getByLabelText('Źródło rezerwacji'),
      { target: { value: 'PORTAL' } },
    )

    submitSearch()

    await waitFor(() => {
      expect(listMock.mock.calls[1][0]).toMatchObject({
        q: 'Kowalska',
        status: 'CONFIRMED',
        source: 'PORTAL',
        page: 1,
      })
    })
  })

  it('waliduje odwrócony zakres dat', async () => {
    render(<ReservationsList onSessionExpired={vi.fn()} />)

    await screen.findByText('R-000001')

    fireEvent.change(
      screen.getByLabelText('Data od'),
      { target: { value: '2027-02-01' } },
    )

    fireEvent.change(
      screen.getByLabelText('Data do'),
      { target: { value: '2027-01-01' } },
    )

    submitSearch()

    expect(screen.getByRole('alert')).toBeTruthy()
    expect(listMock).toHaveBeenCalledTimes(1)
  })

  it('przechodzi do następnej strony', async () => {
    listMock.mockResolvedValueOnce({
      ...data,
      total: 42,
    })

    listMock.mockResolvedValueOnce({
      ...data,
      total: 42,
      page: 2,
    })

    render(<ReservationsList onSessionExpired={vi.fn()} />)

    await screen.findByText('Strona 1 z 3')

    fireEvent.click(
      screen.getByRole('button', { name: 'Następna' }),
    )

    expect(
      await screen.findByText('Strona 2 z 3'),
    ).toBeTruthy()

    expect(listMock.mock.calls[1][0]?.page).toBe(2)
  })

  it('przywraca domyślny widok po resecie', async () => {
    render(<ReservationsList onSessionExpired={vi.fn()} />)

    await screen.findByText('R-000001')

    fireEvent.change(
      screen.getByLabelText('Numer rezerwacji lub nazwisko'),
      { target: { value: 'R-000001' } },
    )

    submitSearch()

    await screen.findByText('Wyniki wyszukiwania')

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Dzisiejsze przyjazdy i wyjazdy',
      }),
    )

    await waitFor(() => {
      expect(listMock.mock.calls[2][0]).toEqual({
        page: 1,
        pageSize: 20,
      })
    })
  })

  it('wyświetla pustą listę', async () => {
    listMock.mockResolvedValueOnce({
      ...data,
      items: [],
      total: 0,
    })

    render(<ReservationsList onSessionExpired={vi.fn()} />)

    expect(
      await screen.findByText(
        'Brak rezerwacji spełniających kryteria.',
      ),
    ).toBeTruthy()
  })

  it('pozwala ponowić zapytanie po awarii', async () => {
    listMock.mockRejectedValueOnce(new ApiError(500))

    render(<ReservationsList onSessionExpired={vi.fn()} />)

    await screen.findByRole('alert')

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Spróbuj ponownie',
      }),
    )

    expect(await screen.findByText('R-000001')).toBeTruthy()
  })

  it('zgłasza wygaśnięcie sesji', async () => {
    const expired = vi.fn()

    listMock.mockRejectedValueOnce(new ApiError(401))

    render(<ReservationsList onSessionExpired={expired} />)

    await waitFor(() => {
      expect(expired).toHaveBeenCalledTimes(1)
    })
  })
})
