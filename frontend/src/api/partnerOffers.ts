import { apiRequest } from './client'

export type PartnerCode = 'A' | 'B'

export type PartnerService = {
  id: string
  name: string
  description: string
  durationMinutes: number
  price: number
  currency: string
  imageUrl: string | null
}

export type PartnerOffer = {
  partner: PartnerCode
  available: boolean
  items: PartnerService[]
}

export type PartnerOffersResponse = {
  partners: PartnerOffer[]
}

export function getPartnerOffers(
  signal?: AbortSignal,
): Promise<PartnerOffersResponse> {
  return apiRequest<PartnerOffersResponse>(
    '/partner-offers',
    { signal },
  )
}
