import { useState, useSyncExternalStore } from 'react'
import {
  searchAvailability,
  type AvailabilityResponse,
  type AvailableRoom,
} from './api/availability'
import { getHotelToday } from './utils/hotelDate'
import RoomCatalog from './components/RoomCatalog'
import BookingForm, {
  BookingConfirmation,
} from './components/BookingForm'
import type {
  ReservationConfirmation,
} from './api/booking'
import GuestReservationLookup from './components/GuestReservationLookup'
import PartnerOffers from './components/PartnerOffers'
import ReceptionPanel from './components/reception/ReceptionPanel'
import './App.css'

function subscribeToHash(callback: () => void) {
  window.addEventListener('hashchange', callback)

  return () => {
    window.removeEventListener('hashchange', callback)
  }
}

function isReceptionRoute() {
  return window.location.hash === '#recepcja'
}

function App() {
  const receptionOpen = useSyncExternalStore(
    subscribeToHash,
    isReceptionRoute,
  )

  const [arrival, setArrival] = useState('')
  const [departure, setDeparture] = useState('')
  const [guests, setGuests] = useState(2)

  const [results, setResults] =
    useState<AvailabilityResponse | null>(null)

  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const [selectedRoom, setSelectedRoom] =
    useState<AvailableRoom | null>(null)

  const [confirmation, setConfirmation] =
    useState<ReservationConfirmation | null>(null)

  const [lookupNumber, setLookupNumber] =
    useState<string | null>(null)

  const today = getHotelToday()

  function resetResults() {
    setResults(null)
    setMessage('')
  }

  async function searchRooms(notice?: string) {
    if (loading) return

    resetResults()

    if (!arrival || !departure) {
      setMessage('Wybierz datę przyjazdu i wyjazdu.')
      return
    }

    if (arrival < getHotelToday()) {
      setMessage('Data przyjazdu nie może być w przeszłości.')
      return
    }

    if (departure <= arrival) {
      setMessage(
        'Data wyjazdu musi być późniejsza niż data przyjazdu.'
      )
      return
    }

    const nights = (
      Date.parse(`${departure}T00:00:00Z`) -
      Date.parse(`${arrival}T00:00:00Z`)
    ) / 86_400_000

    if (nights > 30) {
      setMessage('Maksymalny pobyt to 30 noclegów.')
      return
    }

    if (!Number.isInteger(guests) || guests < 1) {
      setMessage('Podaj poprawną liczbę gości.')
      return
    }

    setLoading(true)

    try {
      const data = await searchAvailability(
        arrival,
        departure,
        guests
      )

      setResults(data)
      if (notice) setMessage(notice)
    } catch (error) {
      if (error instanceof TypeError) {
        setMessage('Nie udało się połączyć z serwerem.')
      } else {
        setMessage(
          error instanceof Error
            ? error.message
            : 'Wystąpił nieoczekiwany błąd.'
        )
      }
    } finally {
      setLoading(false)
    }
  }

  if (receptionOpen) {
    return (
      <ReceptionPanel
        onBack={() => {
          window.location.hash = ''
        }}
      />
    )
  }

  if (lookupNumber !== null) {
    return (
      <main>
        <h1>Hotel C</h1>
        <GuestReservationLookup
          initialNumber={lookupNumber}
          onBack={() => setLookupNumber(null)}
        />
      </main>
    )
  }

  if (confirmation) {
    return (
      <main>
        <h1>Hotel C</h1>
        <BookingConfirmation
          confirmation={confirmation}
          onNewBooking={() => {
            setConfirmation(null)
            resetResults()
          }}
        />
        <button
          type="button"
          className="lookup-link secondary-button"
          onClick={() => {
            setLookupNumber(confirmation.number)
            setConfirmation(null)
          }}
        >
          Sprawdź rezerwację
        </button>
      </main>
    )
  }

  if (selectedRoom && results) {
    return (
      <main>
        <h1>Hotel C</h1>
        <BookingForm
          room={selectedRoom}
          stay={results}
          onBack={() => setSelectedRoom(null)}
          onUnavailable={() => {
            setSelectedRoom(null)
            void searchRooms(
              'Wybrany pokój został zajęty. Wybierz inny pokój lub termin.',
            )
          }}
          onSuccess={booking => {
            setConfirmation(booking)
            setSelectedRoom(null)
            resetResults()
          }}
        />
      </main>
    )
  }

  return (
    <main>
      <h1>Hotel C</h1>
      <button
        type="button"
        className="lookup-link secondary-button"
        disabled={loading}
        onClick={() => setLookupNumber('')}
      >
        Sprawdź swoją rezerwację
      </button>

      <button
        type="button"
        className="lookup-link secondary-button reception-link"
        disabled={loading}
        onClick={() => {
          window.location.hash = 'recepcja'
        }}
      >
        Panel recepcji
      </button>

      <h2>Znajdź pokój na swój pobyt</h2>

      <form
        className="search-form"
        aria-label="Wyszukiwanie pokoi"
        aria-busy={loading}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void searchRooms()
        }}
      >
        <label>
          Data przyjazdu
          <input
            type="date"
            value={arrival}
            min={today}
            disabled={loading}
            onChange={(e) => {
              setArrival(e.target.value)
              resetResults()
            }}
          />
        </label>

        <label>
          Data wyjazdu
          <input
            type="date"
            value={departure}
            min={arrival || today}
            disabled={loading}
            onChange={(e) => {
              setDeparture(e.target.value)
              resetResults()
            }}
          />
        </label>

        <label>
          Liczba gości
          <input
            type="number"
            min="1"
            step="1"
            value={guests}
            disabled={loading}
            onChange={(e) => {
              setGuests(Number(e.target.value))
              resetResults()
            }}
          />
        </label>

        <button
          type="submit"
          disabled={loading}
        >
          {loading ? 'Wyszukiwanie...' : 'Szukaj pokoi'}
        </button>
      </form>

      {loading && (
        <p role="status">
          Sprawdzanie dostępności pokoi...
        </p>
      )}

      {message && (
        <p className="error-message" role="alert">
          {message}
        </p>
      )}

      {results && (
        <section className="results">
          <h3>Dostępne pokoje</h3>

          <p className="nights-info">
            Liczba noclegów: <strong>{results.nights}</strong>
          </p>

          <p>
            Liczba gości: <strong>{results.guests}</strong>
          </p>

          {results.items.length === 0 ? (
            <p role="status">
              Brak dostępnych pokoi dla wybranego terminu i liczby gości.
            </p>
          ) : (
            <div className="rooms-list">
              {results.items.map((room) => (
                <article
                  className="room-card"
                  key={room.code}
                >
                  <h4>{room.name}</h4>

                  <p>{room.description}</p>

                  <p>Maksymalnie {room.maxCapacity} osób</p>

                  <p>
                    Wyposażenie: {room.amenities.join(', ')}
                  </p>

                  <p>
                    Dostępne pokoje: {room.availableRooms}
                  </p>

                  <p className="night-price">
                    {room.pricePerNight} {room.currency} / noc
                  </p>

                  <strong className="total-price">
                    Łącznie: {room.totalPrice} {room.currency}
                  </strong>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setSelectedRoom(room)}
                  >
                    Zarezerwuj pokój
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
      <RoomCatalog />
      <PartnerOffers />
    </main>
  )
}

export default App
