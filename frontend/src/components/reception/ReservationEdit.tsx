import { useEffect, useRef, useState } from 'react'
import { getRooms, type HotelRoom } from '../../api/rooms'
import {
  updateReceptionReservation,
  type ReceptionReservation,
  type UpdateReceptionReservationRequest,
} from '../../api/receptionReservations'
import { ApiError } from '../../api/client'
import { getHotelToday } from '../../utils/hotelDate'

type Props = {
  reservation: ReceptionReservation
  onSaved: (reservation: ReceptionReservation) => void
  onCancel: () => void
  onRefresh: () => void
  onSessionExpired: () => void
  onBusyChange: (busy: boolean) => void
}

export default function ReservationEdit({
  reservation,
  onSaved,
  onCancel,
  onRefresh,
  onSessionExpired,
  onBusyChange,
}: Props) {
  const fullEdit = reservation.status === 'CONFIRMED'

  const allowed =
    fullEdit ||
    reservation.status === 'CHECKED_IN' ||
    reservation.status === 'COMPLETED'

  const [rooms, setRooms] = useState<HotelRoom[]>([])
  const [roomsState, setRoomsState] = useState<
    'loading' | 'ready' | 'error'
  >(fullEdit ? 'loading' : 'ready')

  const [retry, setRetry] = useState(0)

  const [checkIn, setCheckIn] = useState(reservation.checkIn)
  const [checkOut, setCheckOut] = useState(reservation.checkOut)
  const [guestsCount, setGuestsCount] = useState(reservation.guestsCount)
  const [typeCode, setTypeCode] = useState(reservation.roomTypeCode)
  const [roomId, setRoomId] = useState('')
  const [notes, setNotes] = useState(reservation.notes ?? '')

  const [message, setMessage] = useState('')
  const [details, setDetails] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState(false)

  const submitting = useRef(false)

  useEffect(() => {
    if (!fullEdit) return

    const controller = new AbortController()

    getRooms(controller.signal)
      .then(data => {
        if (controller.signal.aborted) return

        setRooms(data.items)
        setRoomsState('ready')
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

        setRoomsState('error')
      })

    return () => controller.abort()
  }, [fullEdit, retry, onSessionExpired])

  const types = Array.from(
    new Map(
      rooms
        .filter(room => room.status !== 'DISABLED')
        .map(room => [room.typeCode, room]),
    ).values(),
  )

  const matchingRooms = rooms.filter(
    room =>
      room.typeCode === typeCode &&
      room.status !== 'DISABLED',
  )

  const selectedType = types.find(
    room => room.typeCode === typeCode,
  )

  async function save() {
    if (submitting.current || blocked || !allowed) return

    setMessage('')
    setDetails([])

    const request: UpdateReceptionReservationRequest = {}

    if (notes.trim().length > 1000) {
      setMessage('Uwagi mogą mieć do 1000 znaków.')
      return
    }

    if (notes.trim() !== (reservation.notes ?? '')) {
      request.notes = notes.trim()
    }

    if (fullEdit) {
      if (roomsState !== 'ready') return

      if (checkIn !== reservation.checkIn) {
        request.checkIn = checkIn
      }

      if (checkOut !== reservation.checkOut) {
        request.checkOut = checkOut
      }

      if (guestsCount !== reservation.guestsCount) {
        request.guestsCount = guestsCount
      }

      if (typeCode !== reservation.roomTypeCode) {
        request.roomTypeCode = typeCode
      }

      if (roomId) {
        request.roomId = roomId
      }

      if (
        request.checkIn !== undefined ||
        request.checkOut !== undefined
      ) {
        const nights = (
          Date.parse(`${checkOut}T00:00:00Z`) -
          Date.parse(`${checkIn}T00:00:00Z`)
        ) / 86_400_000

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
      }

      if (
        request.guestsCount !== undefined ||
        request.roomTypeCode !== undefined ||
        request.roomId !== undefined
      ) {
        if (
          !Number.isInteger(guestsCount) ||
          guestsCount < 1 ||
          !selectedType ||
          guestsCount > selectedType.maxCapacity
        ) {
          setMessage('Nieprawidłowa liczba gości lub pojemność pokoju.')
          return
        }
      }
    }

    if (Object.keys(request).length === 0) {
      setMessage('Nie wprowadzono żadnych zmian.')
      return
    }

    submitting.current = true
    setBusy(true)
    onBusyChange(true)

    try {
      const updated = await updateReceptionReservation(
        reservation.id,
        request,
      )

      onSaved(updated)
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          onSessionExpired()
          return
        }

        if (error.code === 'SERVICES_OUTSIDE_STAY') {
          setMessage(
            'Potwierdzone usługi wykraczają poza nowy termin pobytu.',
          )

          setDetails(error.details.map(item => item.message))
          return
        }

        if (error.code === 'ROOM_NOT_AVAILABLE') {
          setMessage('Brak dostępnego pokoju w wybranym terminie.')
          return
        }

        if (error.code === 'CAPACITY_EXCEEDED') {
          setMessage('Pokój nie pomieści tylu gości.')
          return
        }

        if (error.code === 'INVALID_STATE' || error.status === 404) {
          setMessage(
            'Rezerwacja zmieniła stan lub nie istnieje. Odśwież dane.',
          )

          setBlocked(true)
          return
        }

        if (error.status === 400) {
          setMessage('Sprawdź poprawność danych rezerwacji.')
          return
        }
      }

      setBlocked(true)
      setMessage(
        'Nie udało się potwierdzić zapisu zmian. ' +
        'Odśwież rezerwację przed ponowną edycją.',
      )
    } finally {
      submitting.current = false
      setBusy(false)
      onBusyChange(false)
    }
  }

  if (!allowed) {
    return <p>Tej rezerwacji nie można edytować.</p>
  }

  return (
    <section className="reservation-edit">
      <h4>
        {fullEdit ? 'Zmiana rezerwacji' : 'Edycja uwag'}
      </h4>

      {roomsState === 'loading' && (
        <p role="status">Pobieranie pokoi...</p>
      )}

      {roomsState === 'error' && (
        <>
          <p role="alert">Nie udało się pobrać pokoi.</p>

          <button
            type="button"
            onClick={() => {
              setRoomsState('loading')
              setRetry(previous => previous + 1)
            }}
          >
            Spróbuj ponownie
          </button>
        </>
      )}

      <form
        aria-label="Edycja rezerwacji"
        aria-busy={busy}
        noValidate
        onSubmit={event => {
          event.preventDefault()
          void save()
        }}
      >
        <fieldset
          className="booking-fields"
          disabled={busy || blocked || roomsState !== 'ready'}
        >
          {fullEdit && (
            <div className="registry-filters">
              <label>
                Data przyjazdu
                <input
                  type="date"
                  value={checkIn}
                  onChange={event => setCheckIn(event.target.value)}
                />
              </label>

              <label>
                Data wyjazdu
                <input
                  type="date"
                  value={checkOut}
                  onChange={event => setCheckOut(event.target.value)}
                />
              </label>

              <label>
                Liczba gości
                <input
                  type="number"
                  min={1}
                  max={selectedType?.maxCapacity}
                  value={guestsCount}
                  onChange={event => {
                    setGuestsCount(Number(event.target.value))
                  }}
                />
              </label>

              <label>
                Typ pokoju
                <select
                  value={typeCode}
                  onChange={event => {
                    setTypeCode(event.target.value)
                    setRoomId('')
                  }}
                >
                  {!types.some(
                    type => type.typeCode === reservation.roomTypeCode,
                  ) && (
                    <option value={reservation.roomTypeCode}>
                      {reservation.roomTypeName}
                    </option>
                  )}

                  {types.map(type => (
                    <option key={type.typeCode} value={type.typeCode}>
                      {type.typeName}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Numer pokoju
                <select
                  value={roomId}
                  onChange={event => setRoomId(event.target.value)}
                >
                  <option value="">
                    Automatyczny przydział
                  </option>

                  {matchingRooms.map(room => (
                    <option key={room.id} value={room.id}>
                      Pokój {room.roomNumber}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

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

        {details.length > 0 && (
          <ul>
            {details.map((detail, index) => (
              <li key={`${index}-${detail}`}>{detail}</li>
            ))}
          </ul>
        )}

        <div className="booking-actions">
          <button
            type="submit"
            disabled={busy || blocked || roomsState !== 'ready'}
          >
            {busy ? 'Zapisywanie...' : 'Zapisz zmiany'}
          </button>

          {blocked ? (
            <button type="button" onClick={onRefresh}>
              Odśwież dane rezerwacji
            </button>
          ) : (
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={onCancel}
            >
              Anuluj edycję
            </button>
          )}
        </div>
      </form>
    </section>
  )
}
