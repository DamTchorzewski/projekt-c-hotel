import { useEffect, useRef, useState } from 'react'
import { getRooms, type HotelRoom } from '../../api/rooms'
import {
  createReceptionReservation,
  type ReceptionReservation,
} from '../../api/receptionReservations'
import type { GuestDetails } from '../../api/booking'
import { ApiError } from '../../api/client'
import { getHotelToday } from '../../utils/hotelDate'

type Props = {
  onSessionExpired: () => void
  onBusyChange: (busy: boolean) => void
  onViewReservations: () => void
}

type RoomsState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; rooms: HotelRoom[] }

const emptyGuest: GuestDetails = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
}

export default function ReceptionBooking({
  onSessionExpired,
  onBusyChange,
  onViewReservations,
}: Props) {
  const [roomsState, setRoomsState] = useState<RoomsState>({
    kind: 'loading',
  })

  const [retry, setRetry] = useState(0)
  const [typeCode, setTypeCode] = useState('')
  const [roomId, setRoomId] = useState('')
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [guestsCount, setGuestsCount] = useState(1)

  const [guest, setGuest] = useState(emptyGuest)
  const [notes, setNotes] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [uncertain, setUncertain] = useState(false)

  const [result, setResult] =
    useState<ReceptionReservation | null>(null)

  const submittingRef = useRef(false)

  useEffect(() => {
    const controller = new AbortController()

    getRooms(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setRoomsState({
            kind: 'ready',
            rooms: data.items.filter(
              room => room.status !== 'DISABLED',
            ),
          })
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

        setRoomsState({ kind: 'error' })
      })

    return () => controller.abort()
  }, [retry, onSessionExpired])

  const rooms = roomsState.kind === 'ready'
    ? roomsState.rooms
    : []

  const types = Array.from(
    new Map(
      rooms.map(room => [room.typeCode, room]),
    ).values(),
  )

  const roomType = types.find(room => room.typeCode === typeCode)

  const matchingRooms = rooms.filter(
    room => room.typeCode === typeCode,
  )

  const nights = (
    Date.parse(`${checkOut}T00:00:00Z`) -
    Date.parse(`${checkIn}T00:00:00Z`)
  ) / 86_400_000

  function updateGuest(field: keyof GuestDetails, value: string) {
    setGuest(previous => ({
      ...previous,
      [field]: value,
    }))

    setMessage('')
  }

  function reload() {
    setRoomsState({ kind: 'loading' })
    setRetry(previous => previous + 1)
  }

  function reset() {
    setResult(null)
    setTypeCode('')
    setRoomId('')
    setCheckIn('')
    setCheckOut('')
    setGuestsCount(1)
    setGuest(emptyGuest)
    setNotes('')
    setMessage('')
    setUncertain(false)
    reload()
  }

  async function submit() {
    if (submittingRef.current || uncertain) return

    setMessage('')

    if (!roomType) {
      setMessage('Wybierz typ pokoju.')
      return
    }

    if (
      !checkIn ||
      !checkOut ||
      checkIn < getHotelToday() ||
      !Number.isInteger(nights) ||
      nights < 1 ||
      nights > 30
    ) {
      setMessage('Wybierz poprawny termin od 1 do 30 noclegów.')
      return
    }

    if (
      !Number.isInteger(guestsCount) ||
      guestsCount < 1 ||
      guestsCount > roomType.maxCapacity
    ) {
      setMessage('Liczba gości przekracza pojemność pokoju lub jest nieprawidłowa.')
      return
    }

    if (
      roomId &&
      !matchingRooms.some(room => room.id === roomId)
    ) {
      setMessage('Wybierz poprawny numer pokoju.')
      return
    }

    const normalizedGuest = {
      firstName: guest.firstName.trim(),
      lastName: guest.lastName.trim(),
      email: guest.email.trim(),
      phone: guest.phone.trim(),
    }

    if (
      !normalizedGuest.firstName ||
      !normalizedGuest.lastName ||
      !normalizedGuest.email ||
      !normalizedGuest.phone
    ) {
      setMessage('Uzupełnij wszystkie wymagane dane gościa.')
      return
    }

    if (
      normalizedGuest.firstName.length > 100 ||
      normalizedGuest.lastName.length > 100 ||
      normalizedGuest.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedGuest.email) ||
      !/^\+?[\d -]+$/.test(normalizedGuest.phone) ||
      normalizedGuest.phone.replace(/\D/g, '').length < 7 ||
      normalizedGuest.phone.length > 20 ||
      notes.trim().length > 1000
    ) {
      setMessage('Sprawdź poprawność danych gościa i uwag.')
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    onBusyChange(true)

    try {
      const reservation = await createReceptionReservation({
        roomTypeCode: typeCode,
        checkIn,
        checkOut,
        guestsCount,
        guest: normalizedGuest,
        ...(roomId ? { roomId } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      })

      setResult(reservation)
      setGuest(emptyGuest)
      setNotes('')
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          onSessionExpired()
          return
        }

        if (error.code === 'ROOM_NOT_AVAILABLE') {
          setMessage('Pokój nie jest dostępny w wybranym terminie.')
          return
        }

        if (error.code === 'CAPACITY_EXCEEDED') {
          setMessage('Pokój nie pomieści tylu gości.')
          return
        }

        if (error.status === 400) {
          setMessage('Sprawdź poprawność danych rezerwacji.')
          return
        }
      }

      setUncertain(true)
      setMessage(
        'Nie udało się potwierdzić wyniku zapisu. ' +
        'Rezerwacja mogła zostać utworzona. ' +
        'Sprawdź listę rezerwacji przed ponowieniem.',
      )
    } finally {
      submittingRef.current = false
      setSubmitting(false)
      onBusyChange(false)
    }
  }

  if (result) {
    return (
      <section className="reception-booking">
        <h3>Rezerwacja utworzona</h3>

        <strong className="reservation-number">
          {result.number}
        </strong>

        <div className="booking-summary">
          <dl>
            <dt>Pokój</dt>
            <dd>{result.roomNumber}</dd>

            <dt>Przyjazd</dt>
            <dd>{result.checkIn}</dd>

            <dt>Wyjazd</dt>
            <dd>{result.checkOut}</dd>

            <dt>Koszt pobytu</dt>
            <dd>{result.totalPrice} {result.currency}</dd>
          </dl>
        </div>

        <div className="booking-actions">
          <button type="button" onClick={reset}>
            Utwórz kolejną rezerwację
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={onViewReservations}
          >
            Przejdź do listy rezerwacji
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="reception-booking">
      <h3>Nowa rezerwacja</h3>

      {roomsState.kind === 'loading' && (
        <p role="status">Pobieranie pokoi...</p>
      )}

      {roomsState.kind === 'error' && (
        <>
          <p role="alert" className="error-message">
            Nie udało się pobrać pokoi.
          </p>

          <button type="button" onClick={reload}>
            Spróbuj ponownie
          </button>
        </>
      )}

      {roomsState.kind === 'ready' && (
        <form
          aria-label="Nowa rezerwacja recepcji"
          aria-busy={submitting}
          noValidate
          onSubmit={event => {
            event.preventDefault()
            void submit()
          }}
        >
          <fieldset
            className="booking-fields"
            disabled={submitting || uncertain}
          >
            <legend>Parametry pobytu</legend>

            <div className="registry-filters">
              <label>
                Typ pokoju
                <select
                  value={typeCode}
                  onChange={event => {
                    setTypeCode(event.target.value)
                    setRoomId('')
                    setMessage('')
                  }}
                >
                  <option value="">Wybierz typ</option>

                  {types.map(room => (
                    <option key={room.typeCode} value={room.typeCode}>
                      {room.typeName}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Numer pokoju
                <select
                  value={roomId}
                  disabled={!typeCode}
                  onChange={event => setRoomId(event.target.value)}
                >
                  <option value="">Automatyczny przydział</option>

                  {matchingRooms.map(room => (
                    <option key={room.id} value={room.id}>
                      Pokój {room.roomNumber}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Data przyjazdu
                <input
                  type="date"
                  min={getHotelToday()}
                  value={checkIn}
                  onChange={event => setCheckIn(event.target.value)}
                />
              </label>

              <label>
                Data wyjazdu
                <input
                  type="date"
                  min={checkIn || getHotelToday()}
                  value={checkOut}
                  onChange={event => setCheckOut(event.target.value)}
                />
              </label>

              <label>
                Liczba gości
                <input
                  type="number"
                  min={1}
                  max={roomType?.maxCapacity || undefined}
                  value={guestsCount}
                  onChange={event => {
                    setGuestsCount(Number(event.target.value))
                  }}
                />
              </label>
            </div>

            {roomType && nights > 0 && nights <= 30 && (
              <p>
                Szacowany koszt:{' '}
                <strong>
                  {nights * roomType.pricePerNight} {roomType.currency}
                </strong>
              </p>
            )}

            <p>
              Dostępność w wybranym terminie zostanie potwierdzona
              przez serwer podczas zapisu.
            </p>

            <h4>Dane gościa</h4>

            <label>
              Imię
              <input
                maxLength={100}
                value={guest.firstName}
                onChange={event => updateGuest(
                  'firstName', event.target.value,
                )}
              />
            </label>

            <label>
              Nazwisko
              <input
                maxLength={100}
                value={guest.lastName}
                onChange={event => updateGuest(
                  'lastName', event.target.value,
                )}
              />
            </label>

            <label>
              E-mail
              <input
                type="email"
                maxLength={254}
                value={guest.email}
                onChange={event => updateGuest(
                  'email', event.target.value,
                )}
              />
            </label>

            <label>
              Telefon
              <input
                type="tel"
                maxLength={20}
                value={guest.phone}
                onChange={event => updateGuest(
                  'phone', event.target.value,
                )}
              />
            </label>

            <label>
              Uwagi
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

          <button
            type="submit"
            disabled={submitting || uncertain}
          >
            {submitting ? 'Zapisywanie...' : 'Utwórz rezerwację'}
          </button>

          {uncertain && (
            <button
              type="button"
              className="secondary-button"
              onClick={onViewReservations}
            >
              Sprawdź listę rezerwacji
            </button>
          )}
        </form>
      )}
    </section>
  )
}
