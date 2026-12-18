import type { ReservationConfirmation } from '../api/booking'
import type {
  StayService,
  ServiceStatus,
  PartnerType,
} from '../api/portalReservation'

export const reservationStatusLabels: Record<
  ReservationConfirmation['status'],
  string
> = {
  CONFIRMED: 'Potwierdzona',
  CHECKED_IN: 'Gość zameldowany',
  COMPLETED: 'Pobyt zakończony',
  CANCELLED: 'Anulowana',
}

export const serviceStatusLabels: Record<ServiceStatus, string> = {
  TO_ORDER: 'Do zamówienia',
  CONFIRMED: 'Potwierdzona',
  REJECTED: 'Niepotwierdzona',
  CANCELLED: 'Anulowana',
  CANCEL_RETRY: 'Oczekuje na anulowanie',
}

export const partnerLabels: Record<PartnerType, string> = {
  MASSAGE_A: 'Masaże',
  TRAINING_B: 'Fitness',
}

export const rejectionLabels: Record<
  NonNullable<StayService['rejectionReason']>,
  string
> = {
  SLOT_TAKEN: 'Termin jest już zajęty',
  PARTNER_UNAVAILABLE: 'Partner chwilowo niedostępny',
  PARTNER_ERROR: 'Nie udało się potwierdzić usługi',
}

export function formatHotelDateTime(value: string): string {
  return new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export const reservationSourceLabels: Record<
  import('../api/receptionReservations').ReservationSource,
  string
> = {
  PORTAL: 'Portal gościa',
  RECEPTION: 'Recepcja',
  PARTNER_D: 'Partner D',
}

export const voucherStatusLabels: Record<
  import('../api/receptionReservations').VoucherStatus,
  string
> = {
  NONE: 'Brak',
  PENDING_VERIFICATION: 'Oczekuje na weryfikację',
  VERIFIED: 'Zweryfikowany',
  INVALID: 'Nieprawidłowy',
  SETTLED: 'Rozliczony',
  SETTLEMENT_RETRY: 'Oczekuje na rozliczenie',
}
