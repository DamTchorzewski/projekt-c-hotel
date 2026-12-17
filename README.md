# Hotel C – system obsługi hotelu

Aplikacja webowa hotelu z projektu zespołowego C. Gość sam rezerwuje pobyt w portalu, recepcja obsługuje rezerwacje
i plan pobytu, a hotel współpracuje przez REST API z systemami masaży (A), fitnessu (B) i voucherów (D).

> **Status (24.11.2026):** gotowy jest prototyp wyszukiwarki pokoi (frontend, publikowany jako
> [wersja demo](https://damtchorzewski.github.io/projekt-c-hotel/)) oraz backend z pełnym API z dokumentacji.
> Frontend nie korzysta jeszcze z API. Co jest w toku, pokazuje tablica projektu.

## Najważniejsze linki

| Co                        | Gdzie                                                                                         |
| ------------------------- | --------------------------------------------------------------------------------------------- |
| Dokumentacja (wersja 0.3) | [wspólny plik Word na SharePoint][docs] (logowanie kontem uczelnianym)                        |
| Zadania i sprinty         | [tablica projektu](https://github.com/users/DamTchorzewski/projects/2) (dostęp dla zespołu)   |
| Wersja demo               | [damtchorzewski.github.io/projekt-c-hotel](https://damtchorzewski.github.io/projekt-c-hotel/) |
| Kontrakt API              | [docs/openapi.yaml](docs/openapi.yaml), po uruchomieniu także Swagger                         |

Zakres, reguły biznesowe i kontrakt API opisuje dokumentacja. Zmianę zakresu wprowadzamy najpierw w dokumencie,
potem na tablicy, a na końcu w kodzie.

## Nad czym pracujemy

Cel MVP:

- **Portal gościa (bez konta):** katalog typów pokoi, wyszukiwarka z ceną pobytu, rezerwacja z numerem `R-000123`,
  podgląd rezerwacji i oferty partnerów.
- **Panel recepcji:** rezerwacje, plan pobytu z usługami A i B, zameldowanie i wymeldowanie z obsługą vouchera.
- **API dla partnerów:** System D sprawdza dostępność i rezerwuje pobyty z kodem vouchera.
- **Bez overbookingu:** jeden pokój nie może mieć dwóch nakładających się rezerwacji, niezależnie od kanału.

| Epika                         | Historyjki    | Co obejmuje                                                    |
| ----------------------------- | ------------- | -------------------------------------------------------------- |
| E1 Oferta i dostępność        | US-01 – US-03 | ewidencja pokoi, wyszukiwanie wolnych pokoi, wycena, katalog   |
| E2 Portal gościa              | US-04 – US-07 | wyszukiwarka i rezerwacja w portalu, podgląd, oferty partnerów |
| E3 Rezerwacje                 | US-08 – US-12 | rezerwacje recepcji: tworzenie, zmiana, anulowanie, lista      |
| E4 Plan pobytu i partnerzy    | US-13 – US-17 | usługi A/B z pakietu i dodatkowe, odmowy partnerów             |
| E5 Vouchery i obsługa pobytu  | US-18 – US-20 | zameldowanie, wymeldowanie, rozliczenie vouchera               |
| E6 API dla partnerów (D)      | US-21 – US-23 | oferta, dostępność i rezerwacje przez API z kluczem            |
| E7 Fundament techniczny       | US-24 – US-28 | środowisko, CI, adaptery partnerów, logowanie, Swagger         |
| Poza zakresem (Won't)         | US-29 – US-33 | edycja pokoi i cen, pakiety, role i konta, płatności online    |

Razem 33 historyjki: 22 Must, 5 Should, 1 Could i 5 Won't.

## Technologie

| Obszar       | Technologia                                              |
| ------------ | -------------------------------------------------------- |
| Frontend     | React 19, TypeScript, Vite                               |
| Backend      | NestJS, Prisma, PostgreSQL 16, Swagger (OpenAPI)         |
| Testy        | Vitest, React Testing Library, Supertest                 |
| CI i hosting | GitHub Actions, GitHub Pages (wersja demo frontendu)     |

## Uruchomienie

| Co uruchamiasz     | Co musisz mieć                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| Sam frontend       | Git, [Node.js 24](https://nodejs.org), wolny port 5173                                              |
| Frontend + backend | to samo, uruchomiony [Docker Desktop](https://www.docker.com/products/docker-desktop/), wolne porty 3000, 4000 i 5432 |

W Dockerze działa tylko baza PostgreSQL. Backend, frontend i atrapy partnerów działają w Node.js.

### Frontend + backend

```bash
git clone https://github.com/DamTchorzewski/projekt-c-hotel.git
cd projekt-c-hotel
git switch develop
npm run setup
npm start
```

`npm run setup` uruchamiasz raz oraz po zmianach zależności lub migracji bazy. Tworzy pliki `.env`, uruchamia bazę,
instaluje zależności i wczytuje dane startowe. Na co dzień wystarcza `npm start`. `Ctrl+C` zatrzymuje wszystko poza bazą,
a bazę zatrzymuje `npm run db:stop`.

| Co sprawdzić     | Adres                                 | Oczekiwany wynik           |
| ---------------- | ------------------------------------- | -------------------------- |
| Frontend         | <http://localhost:5173>               | strona aplikacji           |
| Stan API i bazy  | <http://localhost:3000/api/v1/health> | `status: "ok"`             |
| Dokumentacja API | <http://localhost:3000/api/docs>      | Swagger z listą endpointów |

Klucze są losowe i inne na każdym komputerze: `npm run setup` zapisuje je w plikach `.env`, których nie ma w repozytorium.
Login recepcji to `recepcja`, a hasło `npm run setup` pokazuje jeden raz.

| Polecenie (w katalogu głównym) | Co robi                                             |
| ------------------------------ | --------------------------------------------------- |
| `npm run setup`                | pierwsza konfiguracja                               |
| `npm start`                    | baza, backend, frontend i atrapy partnerów          |
| `npm run reception:password`   | nowe hasło recepcji                                 |
| `npm run env:new`              | nowe wszystkie klucze lokalne                       |
| `npm test`                     | testy jednostkowe backendu i testy frontendu        |
| `npm run test:integration`     | testy backendu na prawdziwej bazie `hotel_c_test`   |
| `npm run lint`                 | sprawdzenie kodu                                    |
| `npm run build`                | kompilacja backendu i frontendu                     |

### Wszystko w Dockerze

Po jednorazowym `npm run setup`, przy zatrzymanym `npm start`:

```bash
docker compose up --build
```

Adresy są takie same. Zatrzymanie: `Ctrl+C`, potem `docker compose stop`.

### Atrapy partnerów A, B i D

`npm start` uruchamia je pod `http://localhost:4000`. Prawdziwych partnerów włącza `USE_PARTNER_MOCKS=false` i adresy
`PARTNER_*_URL` w `backend/.env`. Tryb atrapy (`ok`, `refuse`, `error`, `delay`) zmienisz tak:

```bash
curl -X POST http://localhost:4000/control -H "Content-Type: application/json" -d '{"partner":"b","mode":"delay"}'
```

### Sam frontend

Bez Dockera i API. Wystarczy do pracy nad wyglądem; dane z backendu nie będą dostępne.

```bash
cd frontend
npm ci
npm run dev
```

### Hosting

Baza na [Neon](https://neon.com), aplikacja na [Render](https://render.com) (jeden adres dla strony i API).

1. Neon: utwórz projekt PostgreSQL 16 w regionie Frankfurt i skopiuj adres połączenia **bez** „pooler”.
2. Render: **New → Blueprint**, wskaż to repozytorium (plik `render.yaml`, gałąź `main`).
3. `npm run env:production` wypisze klucze. Wpisz je w panelu Render razem z `DATABASE_URL` (adres z Neon)
   i `FRONTEND_URL` (adres aplikacji na Render).

Migracje i dane startowe wczytują się same przy pierwszym starcie. Partnerów zastępują atrapy. Darmowa aplikacja
usypia bez ruchu, pierwsze wejście trwa wtedy do minuty.

### Problemy

| Objaw                                                    | Rozwiązanie                                                             |
| -------------------------------------------------------- | ----------------------------------------------------------------------- |
| `Docker is not running or does not respond`              | uruchom Docker Desktop i poczekaj, aż pokaże „running”                  |
| Docker Desktop nie startuje po nagłym zamknięciu (Windows), w błędzie `The file cannot be accessed by the system` | zamknij Docker Desktop, zmień nazwy katalogów `%LOCALAPPDATA%\Docker\run` i `%LOCALAPPDATA%\docker-secrets-engine`, uruchom ponownie |
| Zajęty port 3000, 4000 lub 5173                          | zamknij poprzednie `npm start`                                          |
| `401` przy logowaniu na konto `recepcja`                 | `npm run reception:password` i ponowne `npm start`                      |

### Jak frontend korzysta z API

- W trybie deweloperskim frontend wysyła żądania do `/api/v1`,
  a proxy Vite przekazuje je do backendu na `http://127.0.0.1:3000`.
  Dotyczy to zarówno pracy lokalnej, jak i GitHub Codespaces.
- W Codespaces otwórz przekierowany port 5173. Porty API i bazy mogą pozostać prywatne.
- Na docelowym hostingu same-origin frontend korzysta z `/api/v1`.
- GitHub Pages udostępnia wyłącznie statyczny frontend. Integracja wymaga
  ustawienia `VITE_API_BASE_URL` podczas budowania oraz dostępnego API
  z odpowiednią konfiguracją CORS. Bez niego aplikacja wyświetla komunikat
  o braku konfiguracji. Nie publikuj kluczy ani haseł w zmiennych `VITE_*`.
- Wyszukiwarka stosuje strefę `Europe/Warsaw`, limit 30 noclegów
  i timeout zapytania wynoszący 10 sekund.
- Pola, przykłady i kody błędów są w [docs/openapi.yaml](docs/openapi.yaml). Każdy błąd ma pola `code`, `message`
  i `details`.
- Żądania panelu recepcji wysyłaj z `credentials: 'include'`, bo sesja jest w ciasteczku.

| Endpointy                                                                    | Historyjki               | Dostęp    |
| ---------------------------------------------------------------------------- | ------------------------ | --------- |
| `GET /offers`, `GET /availability`                                           | US-02, US-03, US-04      | publiczny |
| `POST /portal/reservations`, `GET /portal/reservations/{number}`             | US-05, US-06             | publiczny |
| `GET /partner-offers`                                                        | US-07                    | publiczny |
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`                      | US-27                    | recepcja  |
| `GET /rooms`                                                                 | US-01                    | recepcja  |
| `/reservations`: lista, szczegóły, utworzenie, zmiana, anulowanie            | US-08 – US-12            | recepcja  |
| `/reservations/{id}/services`: dodanie, termin, przeniesienie, anulowanie    | US-13 – US-17            | recepcja  |
| `GET /partners/{A,B}/services`, `GET /partners/{A,B}/slots`                  | US-13, US-14             | recepcja  |
| `POST /reservations/{id}/check-in`, `POST /reservations/{id}/check-out`      | US-18, US-19             | recepcja  |
| `GET /retry-tasks`, `POST /retry-tasks/{id}/retry`                           | US-20                    | recepcja  |
| `/external/offers`, `/external/availability`, `/external/reservations`       | US-21 – US-23            | klucz API |

## Struktura repozytorium

```text
.gitignore           pliki, które nie trafiają do repozytorium (np. .env)
.github/workflows/   CI frontendu i publikacja wersji demo na GitHub Pages
backend/             REST API (NestJS, Prisma)
docker/              obrazy dla Docker Compose i hostingu
docs/openapi.yaml    kontrakt API
frontend/            aplikacja React
scripts/             skrypty npm run setup i npm start
docker-compose.yml   całe środowisko lokalne
render.yaml          konfiguracja hostingu
README.md            ten plik
```

## Jak pracujemy

1. Weź kartę ze swojego sprintu na tablicy, przypisz się i ustaw status **In Progress**.
2. Załóż gałąź od aktualnego `develop`, np. `feat/us-05-portal-booking`.
3. Rób małe commity w formacie [Conventional Commits](https://www.conventionalcommits.org) po angielsku,
   np. `feat(portal): add booking form`.
4. Przed wysłaniem uruchom `npm run lint`, `npm test` i `npm run build`.
5. Otwórz Pull Request do `develop` i ustaw status **Code Review**. Scalamy po zielonej CI i przeglądzie innej osoby.
6. Tester sprawdza kryteria akceptacji (**QA / Tests**), a Product Owner akceptuje wynik (**AkceptPO**).
7. Na koniec sprintu `develop` trafia Pull Requestem do `main`, a Product Owner zamyka karty (**Done**).

| Gałąź                   | Do czego                                            | Jak trafiają zmiany              |
| ----------------------- | --------------------------------------------------- | -------------------------------- |
| `main`                  | wersja oddawana, publikowana jako demo              | Pull Request z `develop`         |
| `develop`               | wspólna wersja robocza                              | Pull Requesty z gałęzi roboczych |
| `feat/…`, `fix/…`       | jedna historyjka lub poprawka                       | commity autora                   |

Zasady:

- Do `main` i `develop` nie wypychamy zmian bezpośrednio, a kod, commity i nazwy gałęzi piszemy po angielsku.
- Haseł, kluczy i plików `.env` nie dodajemy do repozytorium. Dane testowe są zawsze fikcyjne.
- Kontrakt API zmieniamy tylko po uzgodnieniu z zespołami A, B i D.

## Zespół

| Osoba              | Rola                     |
| ------------------ | ------------------------ |
| Michał Nowak       | Analityk / Product Owner |
| Monika Grzegorczyk | Koordynator              |
| Damian Tchorzewski | Backend                  |
| Paweł Dowgiert     | Frontend                 |
| Karol Pietraszek   | Tester automatyzujący    |
| Daniel Klara       | Tester manualny          |

[docs]: https://vistulaedu-my.sharepoint.com/:w:/g/personal/dtchorz2_stu_vistula_edu_pl/IQACUA_yiw7GQp0b4R-p9sEfAeVJhzooCF4c7BvTB6N4dbk?e=UtV3fD
