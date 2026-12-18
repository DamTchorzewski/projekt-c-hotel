/**
 * @vitest-environment jsdom
 */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react'

import ReceptionPanel from './ReceptionPanel'
import App from '../../App'
import {
  getReceptionSession,
  loginReception,
  logoutReception,
} from '../../api/auth'
import { ApiError } from '../../api/client'

vi.mock('../../api/auth', () => ({
  getReceptionSession: vi.fn(),
  loginReception: vi.fn(),
  logoutReception: vi.fn(),
}))

vi.mock('../RoomCatalog', () => ({
  default: () => null,
}))

vi.mock('../PartnerOffers', () => ({
  default: () => null,
}))

const meMock = vi.mocked(getReceptionSession)
const loginMock = vi.mocked(loginReception)
const logoutMock = vi.mocked(logoutReception)

const session = { login: 'recepcja' }

beforeEach(() => {
  meMock.mockReset()
  loginMock.mockReset()
  logoutMock.mockReset()

  meMock.mockRejectedValue(new ApiError(401))
  loginMock.mockResolvedValue(session)
  logoutMock.mockResolvedValue(undefined)
})

afterEach(() => {
  cleanup()

  window.history.replaceState(
    null,
    '',
    window.location.pathname + window.location.search,
  )
})

function fillCredentials() {
  fireEvent.change(screen.getByLabelText('Login'), {
    target: { value: 'recepcja' },
  })

  fireEvent.change(screen.getByLabelText('Hasło'), {
    target: { value: 'test-password' },
  })
}

function submitLogin() {
  fireEvent.click(
    screen.getByRole('button', { name: 'Zaloguj się' }),
  )
}

describe('US-27 - Panel recepcji', () => {
  it('pokazuje logowanie przy braku sesji', async () => {
    render(<ReceptionPanel onBack={vi.fn()} />)

    expect(
      await screen.findByLabelText('Hasło'),
    ).toBeTruthy()

    expect(
      screen.queryByText('Panel pracownika hotelu'),
    ).toBeNull()
  })

  it('przywraca istniejącą sesję po wejściu do panelu', async () => {
    meMock.mockResolvedValueOnce(session)

    render(<ReceptionPanel onBack={vi.fn()} />)

    expect(
      await screen.findByText('Zalogowano jako: recepcja'),
    ).toBeTruthy()

    expect(screen.queryByLabelText('Hasło')).toBeNull()
  })

  it('odrzuca puste dane bez wysyłania zapytania', async () => {
    render(<ReceptionPanel onBack={vi.fn()} />)

    await screen.findByLabelText('Hasło')

    submitLogin()

    expect(
      screen.getByText('Podaj poprawny login i hasło.'),
    ).toBeTruthy()

    expect(loginMock).not.toHaveBeenCalled()
  })

  it('loguje i potwierdza sesję przez auth/me', async () => {
    render(<ReceptionPanel onBack={vi.fn()} />)

    await screen.findByLabelText('Hasło')

    meMock.mockResolvedValueOnce(session)

    fillCredentials()
    submitLogin()

    expect(
      await screen.findByText('Zalogowano jako: recepcja'),
    ).toBeTruthy()

    expect(loginMock).toHaveBeenCalledWith({
      login: 'recepcja',
      password: 'test-password',
    })

    expect(meMock).toHaveBeenCalledTimes(2)
  })

  it('nie otwiera panelu gdy ciasteczko nie działa', async () => {
    render(<ReceptionPanel onBack={vi.fn()} />)

    await screen.findByLabelText('Hasło')

    fillCredentials()
    submitLogin()

    expect(
      await screen.findByText(
        'Nie udało się utrzymać sesji. Sprawdź ustawienia ciasteczek.',
      ),
    ).toBeTruthy()

    expect(
      screen.queryByText('Panel pracownika hotelu'),
    ).toBeNull()
  })

  it('obsługuje błędne dane bez ujawniania szczegółów', async () => {
    loginMock.mockRejectedValueOnce(new ApiError(401))

    render(<ReceptionPanel onBack={vi.fn()} />)

    await screen.findByLabelText('Hasło')

    fillCredentials()
    submitLogin()

    expect(
      await screen.findByText('Nieprawidłowy login lub hasło.'),
    ).toBeTruthy()

    expect(
      (screen.getByLabelText('Hasło') as HTMLInputElement)
        .value,
    ).toBe('')
  })

  it('obsługuje limit prób logowania', async () => {
    loginMock.mockRejectedValueOnce(new ApiError(429))

    render(<ReceptionPanel onBack={vi.fn()} />)

    await screen.findByLabelText('Hasło')

    fillCredentials()
    submitLogin()

    expect(
      await screen.findByText(
        'Zbyt wiele prób logowania. Odczekaj minutę.',
      ),
    ).toBeTruthy()
  })

  it('pozwala ponowić weryfikację sesji po awarii', async () => {
    meMock.mockRejectedValueOnce(new TypeError('Network'))

    render(<ReceptionPanel onBack={vi.fn()} />)

    expect(
      await screen.findByText(
        'Nie udało się sprawdzić sesji recepcji.',
      ),
    ).toBeTruthy()

    meMock.mockResolvedValueOnce(session)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Sprawdź sesję ponownie',
      }),
    )

    expect(
      await screen.findByText('Zalogowano jako: recepcja'),
    ).toBeTruthy()
  })

  it('wylogowuje użytkownika i wraca do logowania', async () => {
    meMock.mockResolvedValueOnce(session)

    render(<ReceptionPanel onBack={vi.fn()} />)

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Wyloguj się',
      }),
    )

    expect(
      await screen.findByText('Wylogowano pomyślnie.'),
    ).toBeTruthy()

    expect(logoutMock).toHaveBeenCalledTimes(1)

    expect(screen.getByLabelText('Hasło')).toBeTruthy()
  })

  it('nie udaje wylogowania gdy API zwraca błąd', async () => {
    meMock.mockResolvedValueOnce(session)
    logoutMock.mockRejectedValueOnce(new TypeError('Network'))

    render(<ReceptionPanel onBack={vi.fn()} />)

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Wyloguj się',
      }),
    )

    expect(
      await screen.findByText(
        'Nie udało się potwierdzić wylogowania. Spróbuj ponownie.',
      ),
    ).toBeTruthy()

    expect(screen.getByRole('button', {
      name: 'Wyloguj się',
    })).toBeTruthy()
  })

  it('pozostawia portal publiczny bez logowania', () => {
    render(<App />)

    expect(
      screen.getByRole('button', { name: 'Szukaj pokoi' }),
    ).toBeTruthy()

    expect(meMock).not.toHaveBeenCalled()
  })

  it('umożliwia wejście do panelu z portalu', async () => {
    render(<App />)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Panel recepcji',
      }),
    )

    expect(
      await screen.findByLabelText('Hasło'),
    ).toBeTruthy()

    expect(window.location.hash).toBe('#recepcja')
  })

  it('otwiera panel bezpośrednio po odświeżeniu', async () => {
    window.history.replaceState(null, '', '#recepcja')
    meMock.mockResolvedValueOnce(session)

    render(<App />)

    expect(
      await screen.findByText('Zalogowano jako: recepcja'),
    ).toBeTruthy()
  })
})
