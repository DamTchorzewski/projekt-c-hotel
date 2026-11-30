import { useState } from 'react'
import {
  searchAvailability,
  type AvailabilityResponse,
} from './api/availability'
import './App.css'

function getToday(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function App() {
  const [arrival, setArrival] = useState('')
  const [departure, setDeparture] = useState('')
  const [guests, setGuests] = useState(2)

  const [results, setResults] =
    useState<AvailabilityResponse | null>(null)

  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const today = getToday()

  function resetResults() {
    setResults(null)
    setMessage('')
  }

  async function searchRooms() {
    resetResults()

    if (!arrival || !departure) {
      setMessage('Wybierz datę przyjazdu i wyjazdu.')
      return
    }

    if (arrival < today) {
      setMessage('Data przyjazdu nie może być w przeszłości.')
      return
    }

    if (departure <= arrival) {
      setMessage(
        'Data wyjazdu musi być późniejsza niż data przyjazdu.'
      )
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

  return (
    <main>
      <h1>Hotel C</h1>
      <h2>Znajdź pokój na swój pobyt</h2>

      <div className="search-form" aria-busy={loading}>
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
          type="button"
          onClick={searchRooms}
          disabled={loading}
        >
          {loading ? 'Wyszukiwanie...' : 'Szukaj pokoi'}
        </button>
      </div>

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
              Brak pokoi dla wybranej liczby gości.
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
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  )
}

export default App