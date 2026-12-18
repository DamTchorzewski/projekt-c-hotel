import { useRef, useState } from 'react'
import {
  cancelReceptionReservation,
  type ReceptionReservation,
} from '../../api/receptionReservations'
import { ApiError } from '../../api/client'

type Props = {
  reservation: ReceptionReservation
  onCancelled: (reservation: ReceptionReservation) => void
  onBack: () => void
  onRefresh: () => void
  onSessionExpired: () => void
  onBusyChange: (busy: boolean) => void
}

export default function ReservationCancel({
  reservation,
  onCancelled,
  onBack,
  onRefresh,
  onSessionExpired,
  onBusyChange,
}: Props) {
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [message, setMessage] = useState('')
  const submitting = useRef(false)

  async function cancelReservation() {
    if (
      submitting.current ||
      blocked ||
      reservation.status !== 'CONFIRMED'
    ) return

    submitting.current = true
    setBusy(true)
    setMessage('')
    onBusyChange(true)

    try {
      const updated = await cancelReceptionReservation(
        reservation.id,
      )

      if (updated.status !== 'CANCELLED') {
        setBlocked(true)
        setMessage(
          'Serwer nie potwierdził anulowania. Odśwież rezerwację.',
        )
        return
      }

      onCancelled(updated)
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 401
      ) {
        onSessionExpired()
        return
      }

      setBlocked(true)

      if (
        error instanceof ApiError &&
        error.code === 'INVALID_STATE'
      ) {
        setMessage(
          'Rezerwacja zmieniła status i nie może zostać anulowana.',
        )
      } else {
        setMessage(
          'Nie udało się potwierdzić anulowania. ' +
          'Sprawdź aktualny stan rezerwacji.',
        )
      }
    } finally {
      submitting.current = false
      setBusy(false)
      onBusyChange(false)
    }
  }

  if (reservation.status !== 'CONFIRMED') {
    return null
  }

  return (
    <section
      className="reservation-cancel"
      aria-label="Potwierdzenie anulowania rezerwacji"
    >
      <h4>Anulować rezerwację {reservation.number}?</h4>

      <p>
        Pokój zostanie zwolniony, a system podejmie próbę
        anulowania usług partnerów.
      </p>

      {message && (
        <p role="alert" className="error-message">
          {message}
        </p>
      )}

      <div className="booking-actions">
        <button
          type="button"
          className="danger-button"
          disabled={busy || blocked}
          onClick={() => void cancelReservation()}
        >
          {busy ? 'Anulowanie...' : 'Potwierdź anulowanie'}
        </button>

        {blocked ? (
          <button
            type="button"
            onClick={onRefresh}
          >
            Sprawdź aktualny stan
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            className="secondary-button"
            onClick={onBack}
          >
            Zachowaj rezerwację
          </button>
        )}
      </div>
    </section>
  )
}
