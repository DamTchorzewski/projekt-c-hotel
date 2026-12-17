import { apiRequest } from './client'
import type { ReservationConfirmation } from './booking'

export type PartnerType = 'MASSAGE_A' | 'TRAINING_B'

export type ServiceStatus =
  | 'TO_ORDER'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'CANCEL_RETRY'

export type StayService = {
  id: string
  partnerType: PartnerType
  source: 'PACKAGE' | 'EXTRA'
  partnerServiceId: string
  serviceName: string
  price: number | null
  scheduledAt: string | null
  durationMinutes: number | null
  status: ServiceStatus
  rejectionReason:
    | 'SLOT_TAKEN'
    | 'PARTNER_UNAVAILABLE'
    | 'PARTNER_ERROR'
    | null
}

export type PortalReservation = ReservationConfirmation & {
  services: StayService[]
}

export function getPortalReservation(
  number: string,
  email: string,
  signal?: AbortSignal,
): Promise<PortalReservation> {
  const params = new URLSearchParams({ email })

  return apiRequest<PortalReservation>(
    `/portal/reservations/${encodeURIComponent(number)}?${params}`,
    {
      signal,
      cache: 'no-store',
    },
  )
}
