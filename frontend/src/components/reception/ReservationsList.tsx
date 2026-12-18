import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  getReceptionReservations,
  type ReservationFilters,
  type ReservationsResponse,
  type ReservationStatus,
  type ReservationSource,
} from '../../api/receptionReservations'
import { ApiError } from '../../api/client'
import ReservationDetails from './ReservationDetails'
import {
  reservationStatusLabels,
  reservationSourceLabels,
  voucherStatusLabels,
} from '../../utils/reservationLabels'

type Props = {
  onSessionExpired: () => void
  onBusyChange?: (busy: boolean) => void
}

type ListState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; data: ReservationsResponse }

const initialFilters = {
  q: '',
  from: '',
  to: '',
  status: '' as ReservationStatus | '',
  source: '' as ReservationSource | '',
}

const pageSize = 20

export default function ReservationsList({
  onSessionExpired,
  onBusyChange,
}: Props) {
  const [draft, setDraft] = useState(initialFilters)

  const [filters, setFilters] =
    useState<ReservationFilters>({
      page: 1,
      pageSize,
    })

  const [state, setState] = useState<ListState>({
    kind: 'loading',
  })

  const [message, setMessage] = useState('')

  const [isToday, setIsToday] = useState(true)

  const [selectedId, setSelectedId] =
    useState<string | null>(null)

  const [detailsChanged, setDetailsChanged] = useState(false)


  useEffect(() => {
    const controller = new AbortController()

    getReceptionReservations(filters, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setState({ kind: 'ready', data })
        }
      })
      .catch(error => {
        if (controller.signal.aborted) return

        if (
          error instanceof ApiError &&
          error.status === 401
        ) {
          onSessionExpired()
          return
        }

        setState({ kind: 'error' })
      })

    return () => controller.abort()
  }, [filters, onSessionExpired])

  function load(next: ReservationFilters) {
    setState({ kind: 'loading' })
    setFilters({ ...next })
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setMessage('')

    if (draft.from && draft.to && draft.from > draft.to) {
      setMessage('Data końcowa nie może być wcześniejsza od początkowej.')
      return
    }

    const q = draft.q.trim()

    setIsToday(
      !q &&
      !draft.from &&
      !draft.to &&
      !draft.status &&
      !draft.source,
    )

    load({
      ...draft,
      q,
      page: 1,
      pageSize,
    })
  }

  function reset() {
    setDraft(initialFilters)
    setMessage('')
    setIsToday(true)
    load({ page: 1, pageSize })
  }

  if (selectedId !== null) {
    return (
      <ReservationDetails
        key={selectedId}
        reservationId={selectedId}
        onBack={() => {
          setSelectedId(null)

          if (detailsChanged) {
            setDetailsChanged(false)
            load(filters)
          }
        }}
        onUpdated={() => setDetailsChanged(true)}
        onBusyChange={onBusyChange}
        onSessionExpired={onSessionExpired}
      />
    )
  }

  return (
    <section
      className="reservations-list"
      aria-label="Lista rezerwacji"
    >
      <h3>Lista rezerwacji</h3>

      <form
        aria-label="Filtry rezerwacji"
        noValidate
        onSubmit={search}
      >
        <label>
          Numer rezerwacji lub nazwisko
          <input
            value={draft.q}
            maxLength={100}
            placeholder="R-000001 lub Kowalski"
            onChange={event => {
              setDraft({
                ...draft,
                q: event.target.value,
              })
            }}
          />
        </label>

        <div className="registry-filters">
          <label>
            Data od
            <input
              type="date"
              value={draft.from}
              onChange={event => {
                setDraft({
                  ...draft,
                  from: event.target.value,
                })
              }}
            />
          </label>

          <label>
            Data do
            <input
              type="date"
              value={draft.to}
              min={draft.from || undefined}
              onChange={event => {
                setDraft({
                  ...draft,
                  to: event.target.value,
                })
              }}
            />
          </label>

          <label>
            Status rezerwacji
            <select
              value={draft.status}
              onChange={event => {
                setDraft({
                  ...draft,
                  status: event.target.value as ReservationStatus | '',
                })
              }}
            >
              <option value="">Wszystkie statusy</option>

              {Object.entries(reservationStatusLabels)
                .map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
            </select>
          </label>

          <label>
            Źródło rezerwacji
            <select
              value={draft.source}
              onChange={event => {
                setDraft({
                  ...draft,
                  source: event.target.value as ReservationSource | '',
                })
              }}
            >
              <option value="">Wszystkie źródła</option>

              {Object.entries(reservationSourceLabels)
                .map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
            </select>
          </label>
        </div>

        <div className="booking-actions">
          <button type="submit">
            Szukaj rezerwacji
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={reset}
          >
            Dzisiejsze przyjazdy i wyjazdy
          </button>
        </div>
      </form>

      {message && (
        <p role="alert" className="error-message">
          {message}
        </p>
      )}

      <h4>
        {isToday
          ? 'Dzisiejsze przyjazdy i wyjazdy'
          : 'Wyniki wyszukiwania'}
      </h4>

      {state.kind === 'loading' && (
        <p role="status">Pobieranie rezerwacji...</p>
      )}

      {state.kind === 'error' && (
        <>
          <p role="alert" className="error-message">
            Nie udało się pobrać rezerwacji.
          </p>

          <button
            type="button"
            onClick={() => load(filters)}
          >
            Spróbuj ponownie
          </button>
        </>
      )}

      {state.kind === 'ready' && (
        <>
          <p role="status">
            Znaleziono rezerwacji: {state.data.total}
          </p>

          {state.data.items.length === 0 ? (
            <p>Brak rezerwacji spełniających kryteria.</p>
          ) : (
            <div className="reservation-table-wrap">
              <table className="reservation-table">
                <thead>
                  <tr>
                    <th scope="col">Numer</th>
                    <th scope="col">Gość</th>
                    <th scope="col">Pokój</th>
                    <th scope="col">Przyjazd</th>
                    <th scope="col">Wyjazd</th>
                    <th scope="col">Status</th>
                    <th scope="col">Źródło</th>
                    <th scope="col">Voucher</th>
                  </tr>
                </thead>

                <tbody>
                  {state.data.items.map(reservation => (
                    <tr key={reservation.id}>
                      <td>
                        <button
                          type="button"
                          className="reservation-detail-link"
                          onClick={() => setSelectedId(reservation.id)}
                        >
                          {reservation.number}
                        </button>
                      </td>
                      <td>{reservation.guestName}</td>
                      <td>
                        {reservation.roomNumber} ({reservation.roomTypeCode})
                      </td>
                      <td>{reservation.checkIn}</td>
                      <td>{reservation.checkOut}</td>
                      <td>
                        {reservationStatusLabels[reservation.status]}
                      </td>
                      <td>
                        {reservationSourceLabels[reservation.source]}
                      </td>
                      <td>
                        {voucherStatusLabels[reservation.voucherStatus]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <nav
            className="reservation-pagination"
            aria-label="Strony rezerwacji"
          >
            <button
              type="button"
              className="secondary-button"
              disabled={state.data.page <= 1}
              onClick={() => load({
                ...filters,
                page: state.data.page - 1,
              })}
            >
              Poprzednia
            </button>

            <span>
              Strona {state.data.page} z {Math.max(
                1,
                Math.ceil(state.data.total / state.data.pageSize),
              )}
            </span>

            <button
              type="button"
              className="secondary-button"
              disabled={
                state.data.page * state.data.pageSize >=
                  state.data.total ||
                state.data.page >= 10000
              }
              onClick={() => load({
                ...filters,
                page: state.data.page + 1,
              })}
            >
              Następna
            </button>
          </nav>
        </>
      )}
    </section>
  )
}
