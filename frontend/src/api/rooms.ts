import { apiRequest } from './client'
import type { ReservationConfirmation } from './booking'

export type RoomStatus = 'FREE' | 'OCCUPIED' | 'DISABLED'

export type RoomReservation = {
  number: string
  checkIn: string
  checkOut: string
  status: ReservationConfirmation['status']
}

export type HotelRoom = {
  id: string
  roomNumber: string
  typeCode: string
  typeName: string
  maxCapacity: number
  pricePerNight: number
  currency: string
  amenities: string[]
  status: RoomStatus
  currentReservationNumber: string | null
  upcomingReservations: RoomReservation[]
}

export type RoomsResponse = {
  items: HotelRoom[]
}

export function getRooms(
  signal?: AbortSignal,
): Promise<RoomsResponse> {
  return apiRequest<RoomsResponse>('/rooms', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    signal,
  })
}
