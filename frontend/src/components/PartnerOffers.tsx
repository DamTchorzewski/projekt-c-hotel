import { useEffect, useState } from 'react'
import {
  getPartnerOffers,
  type PartnerOffer,
  type PartnerCode,
} from '../api/partnerOffers'

type OffersState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; partners: PartnerOffer[] }

const titles: Record<PartnerCode, string> = {
  A: 'Masaże i relaks',
  B: 'Fitness i aktywność',
}

function PartnerGroup({ offer }: { offer: PartnerOffer }) {
  return (
    <section
      className="partner-group"
      aria-label={titles[offer.partner]}
    >
      <h3>{titles[offer.partner]}</h3>

      {!offer.available && (
        <p className="partner-warning" role="status">
          {offer.items.length > 0
            ? 'Partner chwilowo niedostępny. Wyświetlamy ostatnią znaną ofertę.'
            : 'Partner chwilowo niedostępny. Brak zapisanej oferty.'}
        </p>
      )}

      {offer.available && offer.items.length === 0 && (
        <p>Brak usług w ofercie.</p>
      )}

      {offer.items.length > 0 && (
        <div className="catalog-grid">
          {offer.items.map(service => (
            <article
              className="room-card catalog-card"
              key={service.id}
            >
              <h4>{service.name}</h4>
              <p>{service.description}</p>
              <p>Czas trwania: {service.durationMinutes} min</p>

              <strong className="total-price">
                {service.price} {service.currency}
              </strong>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default function PartnerOffers() {
  const [state, setState] = useState<OffersState>({
    kind: 'loading',
  })

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    void getPartnerOffers(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setState({
            kind: 'ready',
            partners: data.partners,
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

  function refresh() {
    setState({ kind: 'loading' })
    setAttempt(value => value + 1)
  }

  return (
    <section
      className="room-catalog partner-offers"
      aria-labelledby="partner-offers-heading"
      aria-busy={state.kind === 'loading'}
    >
      <h2 id="partner-offers-heading">Usługi dodatkowe</h2>

      <p>Rezerwacji usług partnerów dokonuje recepcja hotelu.</p>

      {state.kind === 'loading' && (
        <p role="status">Pobieranie ofert partnerów...</p>
      )}

      {state.kind === 'error' && (
        <p role="alert" className="error-message">
          Nie udało się pobrać ofert partnerów.
        </p>
      )}

      {state.kind === 'ready' && (
        state.partners.length === 0 ? (
          <p>Obecnie nie ma ofert partnerów.</p>
        ) : (
          state.partners.map(offer => (
            <PartnerGroup
              key={offer.partner}
              offer={offer}
            />
          ))
        )
      )}

      {state.kind !== 'loading' && (
        <button
          type="button"
          className="secondary-button"
          onClick={refresh}
        >
          Sprawdź oferty ponownie
        </button>
      )}
    </section>
  )
}
