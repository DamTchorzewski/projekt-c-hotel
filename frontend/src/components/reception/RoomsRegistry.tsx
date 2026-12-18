import { useEffect, useState } from 'react'
import {
  getRooms,
  type HotelRoom,
  type RoomStatus,
} from '../../api/rooms'
import { ApiError } from '../../api/client'
import { reservationStatusLabels } from '../../utils/reservationLabels'

type Props = {
  onSessionExpired: () => void
}

type RegistryState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; rooms: HotelRoom[] }

const statusLabels: Record<RoomStatus, string> = {
  FREE: 'Wolny',
  OCCUPIED: 'Zajęty',
  DISABLED: 'Wyłączony',
}

function RoomCard({ room }: { room: HotelRoom }) {
  return (
    <article
      className="room-card registry-card"
      aria-label={`Pokój ${room.roomNumber}`}
    >
      <div className="registry-card-header">
        <h4>Pokój {room.roomNumber}</h4>

        <span
          className={`room-status room-status-${room.status.toLowerCase()}`}
        >
          {statusLabels[room.status]}
        </span>
      </div>

      <p>{room.typeName}</p>

      <p>Pojemność: {room.maxCapacity} osób</p>

      <p>
        Cena za noc: {room.pricePerNight} {room.currency}
      </p>

      <ul className="amenities">
        {room.amenities.map(amenity => (
          <li key={amenity}>{amenity}</li>
        ))}
      </ul>

      {room.status === 'OCCUPIED' && (
        <p>
          Aktualna rezerwacja:{' '}
          <strong>
            {room.currentReservationNumber ?? 'Brak numeru'}
          </strong>
        </p>
      )}

      <details>
        <summary>
          Przyszłe rezerwacje ({room.upcomingReservations.length})
        </summary>

        {room.upcomingReservations.length === 0 ? (
          <p>Brak przyszłych rezerwacji.</p>
        ) : (
          <ul className="registry-reservations">
            {room.upcomingReservations.map(reservation => (
              <li key={reservation.number}>
                <strong>{reservation.number}</strong>

                <div>
                  {reservation.checkIn} - {reservation.checkOut}
                </div>

                <div>
                  {reservationStatusLabels[reservation.status]}
                </div>
              </li>
            ))}
          </ul>
        )}
      </details>
    </article>
  )
}

export default function RoomsRegistry({
  onSessionExpired,
}: Props) {
  const [state, setState] = useState<RegistryState>({
    kind: 'loading',
  })

  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getRooms(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setState({
            kind: 'ready',
            rooms: data.items,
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

        setState({ kind: 'error' })
      })

    return () => controller.abort()
  }, [refresh, onSessionExpired])

  function reload() {
    setState({ kind: 'loading' })
    setRefresh(previous => previous + 1)
  }

  return (
    <section
      className="rooms-registry"
      aria-label="Ewidencja pokoi"
    >
      <h3>Ewidencja pokoi</h3>

      <button
        type="button"
        className="secondary-button"
        disabled={state.kind === 'loading'}
        onClick={reload}
      >
        Odśwież pokoje
      </button>

      {state.kind === 'loading' && (
        <p role="status">Pobieranie ewidencji pokoi...</p>
      )}

      {state.kind === 'error' && (
        <p role="alert" className="error-message">
          Nie udało się pobrać ewidencji pokoi.
          Spróbuj ponownie.
        </p>
      )}

      {state.kind === 'ready' && (() => {
        const types = Array.from(
          new Map(state.rooms.map(room => [
            room.typeCode,
            room.typeName,
          ])),
        )

        const rooms = state.rooms.filter(room =>
          (!type || room.typeCode === type) &&
          (!status || room.status === status),
        )

        return (
          <>
            <div className="registry-filters">
              <label>
                Typ pokoju
                <select
                  value={type}
                  onChange={event => setType(event.target.value)}
                >
                  <option value="">Wszystkie typy</option>

                  {types.map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Status pokoju
                <select
                  value={status}
                  onChange={event => setStatus(event.target.value)}
                >
                  <option value="">Wszystkie statusy</option>
                  <option value="FREE">Wolny</option>
                  <option value="OCCUPIED">Zajęty</option>
                  <option value="DISABLED">Wyłączony</option>
                </select>
              </label>
            </div>

            <p role="status">
              Wyświetlono {rooms.length} z {state.rooms.length} pokoi.
            </p>

            {rooms.length === 0 ? (
              <p>Brak pokoi spełniających kryteria.</p>
            ) : (
              <div className="registry-grid">
                {rooms.map(room => (
                  <RoomCard key={room.id} room={room} />
                ))}
              </div>
            )}
          </>
        )
      })()}
    </section>
  )
}
