import { apiRequest } from './client'

export type GuestDetails = {
  firstName: string
  lastName: string
  email: string
  phone: string
}

export type CreateBookingRequest = {
  roomTypeCode: string
  checkIn: string
  checkOut: string
  guestsCount: number
  guest: GuestDetails
  notes?: string
}

export type ReservationConfirmation = {
  number: string
  status: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED'
  roomTypeCode: string
  roomTypeName: string
  roomNumber: string
  checkIn: string
  checkOut: string
  nights: number
  guestsCount: number
  totalPrice: number
  currency: string
}

export function createPortalReservation(
  request: CreateBookingRequest,
): Promise<ReservationConfirmation> {
  return apiRequest<ReservationConfirmation>(
    '/portal/reservations',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    },
  )
}
