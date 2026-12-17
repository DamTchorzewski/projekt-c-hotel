import { ApiError, apiRequest } from './client'

export type AvailableRoom = {
  code: string
  name: string
  description: string
  maxCapacity: number
  amenities: string[]
  pricePerNight: number
  currency: string
  imageUrl: string
  totalPrice: number
  availableRooms: number
}

export type AvailabilityResponse = {
  checkIn: string
  checkOut: string
  guests: number
  nights: number
  items: AvailableRoom[]
}

export async function searchAvailability(
  checkIn: string,
  checkOut: string,
  guests: number,
  signal?: AbortSignal,
): Promise<AvailabilityResponse> {

  const params = new URLSearchParams({
    checkIn,
    checkOut,
    guests: String(guests),
  })

  try {
    return await apiRequest<AvailabilityResponse>(
      `/availability?${params}`,
      { signal },
    )
  } catch (error) {
    if (!(error instanceof ApiError)) {
      throw error
    }

    if (error.status >= 500) {
      throw new Error(
        'Nie można teraz sprawdzić dostępności pokoi. Spróbuj ponownie później.',
        { cause: error },
      )
    }

    if (error.code === 'INVALID_DATES') {
      throw new Error(
        'Nieprawidłowe daty pobytu. Maksymalny pobyt to 30 noclegów.',
        { cause: error },
      )
    }

    if (error.code === 'VALIDATION_ERROR') {
      throw new Error(
        'Sprawdź poprawność dat i liczby gości.',
        { cause: error },
      )
    }

    if (error.status === 429) {
      throw new Error(
        'Zbyt wiele zapytań. Spróbuj ponownie za chwilę.',
        { cause: error },
      )
    }

    throw new Error(
      `Nie udało się wyszukać pokoi (HTTP ${error.status}).`,
      { cause: error },
    )
  }
}
