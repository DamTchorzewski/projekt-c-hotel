import { useState } from 'react'
import { ApiError } from '../api/client'
import {
  getPortalReservation,
  type PortalReservation,
} from '../api/portalReservation'
import {
  reservationStatusLabels,
  serviceStatusLabels,
  partnerLabels,
  rejectionLabels,
  formatHotelDateTime,
} from '../utils/reservationLabels'

export default function GuestReservationLookup({
  initialNumber = '',
  onBack,
}: {
  initialNumber?: string
  onBack: () => void
}) {
  const [number, setNumber] = useState(initialNumber)
  const [email, setEmail] = useState('')
  const [result, setResult] = useState<PortalReservation | null>(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  function clearResult() {
    setResult(null)
    setMessage('')
  }

  async function lookup() {
    if (loading) return

    clearResult()

    const reservationNumber = number.trim().toUpperCase()
    const reservationEmail = email.trim()

    if (!/^R-\d{6,}$/.test(reservationNumber)) {
      setMessage('Podaj numer rezerwacji w formacie R-000123.')
      return
    }

    if (
      reservationEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reservationEmail)
    ) {
      setMessage('Podaj poprawny adres e-mail.')
      return
    }

    setLoading(true)

    try {
      const reservation = await getPortalReservation(
        reservationNumber,
        reservationEmail,
      )

      setResult(reservation)
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 404) {
          setMessage('Nie znaleziono rezerwacji.')
          return
        }

        if (error.status === 429) {
          setMessage(
            'Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.',
          )
          return
        }

        if (error.status === 400) {
          setMessage('Sprawdź poprawność danych formularza.')
          return
        }
      }

      setMessage(
        'Nie udało się pobrać rezerwacji. Spróbuj ponownie później.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="reservation-lookup">
      <h2>Sprawdź swoją rezerwację</h2>

      <form
        aria-label="Podgląd rezerwacji"
        aria-busy={loading}
        noValidate
        onSubmit={event => {
          event.preventDefault()
          void lookup()
        }}
      >
        <label>
          Numer rezerwacji
          <input
            placeholder="R-000123"
            value={number}
            disabled={loading}
            onChange={event => {
              setNumber(event.target.value)
              clearResult()
            }}
          />
        </label>

        <label>
          E-mail z rezerwacji
          <input
            type="email"
            autoComplete="email"
            value={email}
            disabled={loading}
            maxLength={254}
            onChange={event => {
              setEmail(event.target.value)
              clearResult()
            }}
          />
        </label>

        <div className="booking-actions">
          <button type="submit" disabled={loading}>
            {loading ? 'Sprawdzanie...' : 'Sprawdź rezerwację'}
          </button>

          <button
            type="button"
            className="secondary-button"
            disabled={loading}
            onClick={onBack}
          >
            Wróć do portalu
          </button>
        </div>
      </form>

      {loading && (
        <p role="status">Pobieranie rezerwacji...</p>
      )}

      {message && (
        <p role="alert" className="error-message">
          {message}
        </p>
      )}

      {result && (
        <section className="booking-summary">
          <h3>Rezerwacja {result.number}</h3>

          <dl>
            <dt>Status</dt>
            <dd>{reservationStatusLabels[result.status]}</dd>
            <dt>Typ pokoju</dt>
            <dd>{result.roomTypeName}</dd>
            <dt>Numer pokoju</dt>
            <dd>{result.roomNumber}</dd>
            <dt>Przyjazd</dt>
            <dd>{result.checkIn}</dd>
            <dt>Wyjazd</dt>
            <dd>{result.checkOut}</dd>
            <dt>Liczba gości</dt>
            <dd>{result.guestsCount}</dd>
            <dt>Liczba noclegów</dt>
            <dd>{result.nights}</dd>
            <dt>Koszt pobytu</dt>
            <dd>{result.totalPrice} {result.currency}</dd>
          </dl>

          <h3>Plan pobytu</h3>

          {result.services.length === 0 ? (
            <p>Brak usług w planie pobytu.</p>
          ) : (
            <div className="rooms-list">
              {result.services.map(service => (
                <article className="room-card" key={service.id}>
                  <h4>{service.serviceName}</h4>
                  <p>{partnerLabels[service.partnerType]}</p>
                  <p>
                    Status: {serviceStatusLabels[service.status]}
                  </p>
                  <p>
                    {service.scheduledAt
                      ? formatHotelDateTime(service.scheduledAt)
                      : 'Termin nieustalony'}
                  </p>

                  {service.durationMinutes !== null && (
                    <p>Czas trwania: {service.durationMinutes} min</p>
                  )}

                  {service.rejectionReason && (
                    <p>{rejectionLabels[service.rejectionReason]}</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </section>
  )
}
