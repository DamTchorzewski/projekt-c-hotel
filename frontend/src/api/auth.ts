import { apiRequest } from './client'

export type ReceptionSession = {
  login: string
}

export type ReceptionCredentials = {
  login: string
  password: string
}

export function loginReception(
  credentials: ReceptionCredentials,
): Promise<ReceptionSession> {
  return apiRequest<ReceptionSession>('/auth/login', {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(credentials),
  })
}

export function getReceptionSession(
  signal?: AbortSignal,
): Promise<ReceptionSession> {
  return apiRequest<ReceptionSession>('/auth/me', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    signal,
  })
}

export function logoutReception(): Promise<void> {
  return apiRequest<void>('/auth/logout', {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
  })
}
