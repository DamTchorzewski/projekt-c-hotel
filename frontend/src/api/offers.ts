import { apiRequest } from './client'

export type RoomType = {
  code: string
  name: string
  description: string
  maxCapacity: number
  amenities: string[]
  pricePerNight: number
  currency: string
  imageUrl: string
}

export type OffersResponse = {
  items: RoomType[]
}

export function getOffers(
  signal?: AbortSignal,
): Promise<OffersResponse> {
  return apiRequest<OffersResponse>(
    '/offers',
    { signal },
  )
}
