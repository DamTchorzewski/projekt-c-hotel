import { useEffect, useState } from 'react'
import { getOffers, type RoomType } from '../api/offers'

type CatalogState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; items: RoomType[] }

function CatalogRoomCard({ room }: { room: RoomType }) {
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <article className="room-card catalog-card">
      {room.imageUrl && !imageFailed ? (
        <img
          className="catalog-image"
          src={room.imageUrl}
          alt={room.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div className="catalog-image catalog-image-fallback">
          Zdjęcie niedostępne
        </div>
      )}

      <h3>{room.name}</h3>
      <p>{room.description}</p>

      <p>Maksymalnie {room.maxCapacity} osób</p>

      {room.amenities.length > 0 && (
        <ul className="amenities">
          {room.amenities.map(amenity => (
            <li key={amenity}>{amenity}</li>
          ))}
        </ul>
      )}

      <strong className="total-price">
        {room.pricePerNight} {room.currency} / noc
      </strong>
    </article>
  )
}

export default function RoomCatalog() {
  const [state, setState] = useState<CatalogState>({
    kind: 'loading',
  })

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    void getOffers(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setState({
            kind: 'ready',
            items: data.items,
          })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ kind: 'error' })
        }
      })

    return () => controller.abort()
  }, [attempt])

  function retry() {
    setState({ kind: 'loading' })
    setAttempt(value => value + 1)
  }

  return (
    <section
      className="room-catalog"
      aria-labelledby="catalog-heading"
      aria-busy={state.kind === 'loading'}
    >
      <h2 id="catalog-heading">Oferta pokoi</h2>

      {state.kind === 'loading' && (
        <p role="status">Pobieranie oferty pokoi...</p>
      )}

      {state.kind === 'error' && (
        <>
          <p role="alert" className="error-message">
            Nie udało się pobrać oferty pokoi.
          </p>
          <button type="button" onClick={retry}>
            Ponów pobieranie oferty
          </button>
        </>
      )}

      {state.kind === 'ready' && (
        state.items.length === 0 ? (
          <p role="status">
            Obecnie nie ma pokoi w ofercie.
          </p>
        ) : (
          <div className="catalog-grid">
            {state.items.map(room => (
              <CatalogRoomCard
                key={room.code}
                room={room}
              />
            ))}
          </div>
        )
      )}
    </section>
  )
}
