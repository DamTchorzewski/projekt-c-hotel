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
  
  const API_URL = import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV
    ? 'http://localhost:3000/api/v1'
    : import.meta.env.BASE_URL === '/'
      ? '/api/v1'
      : '')
  
  export async function searchAvailability(
    checkIn: string,
    checkOut: string,
    guests: number,
    signal?: AbortSignal
  ): Promise<AvailabilityResponse> {
  
    if (!API_URL) {
      throw new Error('Nie skonfigurowano adresu API.')
    }
  
    const params = new URLSearchParams({
      checkIn,
      checkOut,
      guests: String(guests),
    })
  
    const response = await fetch(
      `${API_URL}/availability?${params}`,
      { signal }
    )
  
    if (!response.ok) {
      if (response.status >= 500) {
        throw new Error(
          'Nie można teraz sprawdzić dostępności pokoi. Spróbuj ponownie później.'
        )
      }
    
      throw new Error(
        `Nie udało się wyszukać pokoi (HTTP ${response.status}).`
      )
    }
  
    return response.json()
  }