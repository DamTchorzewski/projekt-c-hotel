import { useRef, useState } from 'react'
import { ApiError } from '../api/client'
import {
  createPortalReservation,
  type GuestDetails,
  type ReservationConfirmation,
} from '../api/booking'
import type {
  AvailableRoom,
  AvailabilityResponse,
} from '../api/availability'

type Props = {
  room: AvailableRoom
  stay: AvailabilityResponse
  onBack: () => void
  onUnavailable: () => void
  onSuccess: (confirmation: ReservationConfirmation) => void
}

export default function BookingForm({
  room,
  stay,
  onBack,
  onUnavailable,
  onSuccess,
}: Props) {
  const [guest, setGuest] = useState<GuestDetails>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  })

  const [notes, setNotes] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const submittingRef = useRef(false)

  function updateGuest(field: keyof GuestDetails, value: string) {
    setGuest(current => ({ ...current, [field]: value }))
    setMessage('')
  }

  async function submitBooking() {
    if (submittingRef.current || uncertain) return

    setMessage('')

    const data = {
      firstName: guest.firstName.trim(),
      lastName: guest.lastName.trim(),
      email: guest.email.trim(),
      phone: guest.phone.trim(),
    }

    if (
      !data.firstName ||
      !data.lastName ||
      !data.email ||
      !data.phone
    ) {
      setMessage('Uzupełnij wszystkie wymagane dane gościa.')
      return
    }

    if (
      data.firstName.length > 100 ||
      data.lastName.length > 100
    ) {
      setMessage('Imię i nazwisko mogą mieć do 100 znaków.')
      return
    }

    if (
      data.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
    ) {
      setMessage('Podaj poprawny adres e-mail.')
      return
    }

    const phoneDigits = data.phone.replace(/\D/g, '')

    if (
      !/^\+?[\d -]+$/.test(data.phone) ||
      phoneDigits.length < 7 ||
      data.phone.length > 20
    ) {
      setMessage('Podaj poprawny numer telefonu.')
      return
    }

    if (notes.trim().length > 1000) {
      setMessage('Uwagi mogą mieć do 1000 znaków.')
      return
    }

    submittingRef.current = true
    setSubmitting(true)

    try {
      const confirmation = await createPortalReservation({
        roomTypeCode: room.code,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        guestsCount: stay.guests,
        guest: data,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      })

      onSuccess(confirmation)
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'ROOM_NOT_AVAILABLE') {
          onUnavailable()
          return
        }

        if (error.status === 400) {
          if (error.code === 'INVALID_DATES') {
            setMessage('Termin pobytu jest nieprawidłowy.')
          } else if (error.code === 'CAPACITY_EXCEEDED') {
            setMessage('Pokój nie pomieści tylu gości.')
          } else {
            setMessage('Sprawdź poprawność danych rezerwacji.')
          }
          return
        }

        if (error.status === 429) {
          setMessage('Zbyt wiele zapytań. Spróbuj później.')
          return
        }
      }

      setUncertain(true)
      setMessage(
        'Nie udało się potwierdzić wyniku rezerwacji. ' +
        'Rezerwacja mogła zostać zapisana. ' +
        'Skontaktuj się z recepcją przed ponowieniem.',
      )
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <section className="booking">
      <h2>Potwierdź rezerwację</h2>

      <div className="booking-summary">
        <h3>{room.name}</h3>
        <dl>
          <dt>Przyjazd</dt>
          <dd>{stay.checkIn}</dd>
          <dt>Wyjazd</dt>
          <dd>{stay.checkOut}</dd>
          <dt>Liczba noclegów</dt>
          <dd>{stay.nights}</dd>
          <dt>Liczba gości</dt>
          <dd>{stay.guests}</dd>
          <dt>Koszt pobytu</dt>
          <dd>{room.totalPrice} {room.currency}</dd>
        </dl>
        <p>Płatność na miejscu w hotelu.</p>
      </div>

      <form
        aria-label="Dane rezerwacji"
        aria-busy={submitting}
        noValidate
        onSubmit={event => {
          event.preventDefault()
          void submitBooking()
        }}
      >
        <fieldset
          className="booking-fields"
          disabled={submitting || uncertain}
        >
          <legend>Dane gościa</legend>

          <label>
            Imię
            <input
              required
              maxLength={100}
              autoComplete="given-name"
              value={guest.firstName}
              onChange={event =>
                updateGuest('firstName', event.target.value)
              }
            />
          </label>

          <label>
            Nazwisko
            <input
              required
              maxLength={100}
              autoComplete="family-name"
              value={guest.lastName}
              onChange={event =>
                updateGuest('lastName', event.target.value)
              }
            />
          </label>

          <label>
            E-mail
            <input
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              value={guest.email}
              onChange={event =>
                updateGuest('email', event.target.value)
              }
            />
          </label>

          <label>
            Telefon
            <input
              type="tel"
              required
              maxLength={20}
              autoComplete="tel"
              value={guest.phone}
              onChange={event =>
                updateGuest('phone', event.target.value)
              }
            />
          </label>

          <label>
            Uwagi (opcjonalnie)
            <textarea
              maxLength={1000}
              value={notes}
              onChange={event => setNotes(event.target.value)}
            />
          </label>
        </fieldset>

        {message && (
          <p role="alert" className="error-message">
            {message}
          </p>
        )}

        <div className="booking-actions">
          <button
            type="submit"
            disabled={submitting || uncertain}
          >
            {submitting
              ? 'Rezerwowanie...'
              : 'Potwierdź rezerwację'}
          </button>

          <button
            type="button"
            className="secondary-button"
            disabled={submitting}
            onClick={onBack}
          >
            Wróć do wyników
          </button>
        </div>
      </form>
    </section>
  )
}

export function BookingConfirmation({
  confirmation,
  onNewBooking,
}: {
  confirmation: ReservationConfirmation
  onNewBooking: () => void
}) {
  return (
    <section className="booking-confirmation">
      <h2>Rezerwacja potwierdzona</h2>

      <p>Zapisz numer swojej rezerwacji:</p>
      <strong className="reservation-number">
        {confirmation.number}
      </strong>

      <div className="booking-summary">
        <h3>{confirmation.roomTypeName}</h3>

        <dl>
          <dt>Numer pokoju</dt>
          <dd>{confirmation.roomNumber}</dd>

          <dt>Przyjazd</dt>
          <dd>{confirmation.checkIn}</dd>

          <dt>Wyjazd</dt>
          <dd>{confirmation.checkOut}</dd>

          <dt>Liczba noclegów</dt>
          <dd>{confirmation.nights}</dd>

          <dt>Liczba gości</dt>
          <dd>{confirmation.guestsCount}</dd>

          <dt>Koszt pobytu</dt>
          <dd>
            {confirmation.totalPrice} {confirmation.currency}
          </dd>
        </dl>

        <p>Płatność na miejscu w hotelu.</p>
      </div>

      <button type="button" onClick={onNewBooking}>
        Wróć do wyszukiwarki
      </button>
    </section>
  )
}
