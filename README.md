# Stack Integrated — SWAPI code challenge

Express API that implements the [Stack Integrated code challenge](https://github.com/Stack-Integrated/code-challenge) (`/people`, `/planets`), plus a **demo React client** to visualize responses and validate behavior end-to-end. The graded HTTP contract is the API; the UI is optional reviewer context.

## How to run

From the repository root:

```bash
npm install
npm run dev
```

- API: [http://localhost:5173](http://localhost:5173) — `GET /people`, `GET /planets`, `GET /health`
- Web demo: [http://localhost:3000](http://localhost:3000)

To run packages separately:

```bash
npm run dev -w @stack/api
npm run dev -w @stack/web
```

Build everything:

```bash
npm run build
```

API tests:

```bash
npm test
```

## Layout

| Path | Role |
|------|------|
| [`packages/api`](packages/api) | Express + TypeScript: SWAPI client, services, validation, logging |
| [`packages/web`](packages/web) | Vite + React + TypeScript: TanStack Query UI (not required by the challenge brief) |

This split mirrors how a small product team would separate deployable services: clear boundary, CORS for local dev, shared types implied by the SWAPI JSON shape.

## UML / Diagrams

### 1) High-level architecture (component diagram)

```mermaid
flowchart LR
  U[User / Browser] --> W[Web UI<br/>Vite + React + TanStack Query]
  W -->|HTTP JSON / SSE| A[API Server<br/>Express + TypeScript]
  A --> R[Routes<br/>/people, /planets, /health]
  R --> S[Services<br/>people.ts, planets.ts]
  S --> C[SWAPI Client<br/>pagination + retries + timeout]
  C --> X[(SWAPI upstream<br/>swapi.py4e.com)]
  A --> E[Error middleware<br/>standard error body]
  A --> L[Logging<br/>pino + pino-http]
```

### 2) `GET /people` flow (sequence diagram)

```mermaid
sequenceDiagram
  autonumber
  participant Client as Client
  participant API as Express /people route
  participant Service as getAllPeopleSorted()
  participant SW as SWAPI Client
  participant Upstream as SWAPI

  Client->>API: GET /people?sortBy=name|height|mass
  API->>API: Validate query (Zod)
  API->>Service: getAllPeopleSorted(sortBy)
  Service->>SW: fetchAllPages("/people/")
  loop Paginated fetch
    SW->>Upstream: GET /people page N
    Upstream-->>SW: { results, next }
  end
  alt Stub rows (e.g. swapi.tech)
    loop each person (bounded concurrency)
      Service->>SW: fetchJson(person.url)
      SW->>Upstream: GET /people/{id}
      Upstream-->>SW: person payload
    end
  end
  Service->>Service: Sort by name/height/mass
  Service-->>API: SwapiPerson[]
  API-->>Client: 200 JSON array (not paginated)
```

### 3) `GET /planets` flow (sequence diagram)

```mermaid
sequenceDiagram
  autonumber
  participant Client as Client
  participant API as Express /planets route
  participant Service as getAllPlanetsWithResidentNames()
  participant SW as SWAPI Client
  participant Upstream as SWAPI

  Client->>API: GET /planets
  API->>Service: getAllPlanetsWithResidentNames()
  Service->>SW: fetchAllPages("/planets/")
  loop Paginated fetch
    SW->>Upstream: GET /planets page N
    Upstream-->>SW: { results, next }
  end
  Service->>Service: Build unique resident URL set
  loop each unique resident URL (bounded concurrency)
    Service->>SW: fetchJson(residentUrl)
    SW->>Upstream: GET /people/{id}
    Upstream-->>SW: person payload
  end
  Service->>Service: Replace planet.residents URLs with names
  Service-->>API: PlanetWithResidentNames[]
  API-->>Client: 200 JSON array
```

### 4) Backend structure (class diagram)

```mermaid
classDiagram
  class createApp {
    +createApp(config)
  }

  class PeopleRouter {
    +createPeopleRouter(client, config)
  }

  class PlanetsRouter {
    +createPlanetsRouter(client, config)
  }

  class PeopleService {
    +getAllPeopleSorted(client, config, sortBy, onProgress)
    +comparePeople(a, b, sortBy)
    +parseSortableNumber(value)
  }

  class PlanetsService {
    +getAllPlanetsWithResidentNames(client, config, onProgress)
  }

  class SwapiClient {
    <<interface>>
    +fetchAllPages(initialPath, onListProgress)
    +fetchJson(pathOrUrl)
  }

  class SwapiClientFactory {
    +createSwapiClient(config)
  }

  class PersonPayload {
    +fetchSwapiPerson(client, url, fallback)
    +normalizeSwapiPersonJson(json, fallback)
    +looksLikeSwapiTechListPerson(row)
  }

  class SSE {
    +initSse(res)
    +writeSse(res, event, data)
    +runSseCatalog(res, work)
  }

  class ErrorHandler {
    +createErrorHandler(logger)
  }

  createApp --> PeopleRouter : mounts
  createApp --> PlanetsRouter : mounts
  createApp --> ErrorHandler : uses
  PeopleRouter --> PeopleService : calls
  PlanetsRouter --> PlanetsService : calls
  PeopleRouter --> SSE : optional stream=1
  PlanetsRouter --> SSE : optional stream=1
  PeopleService --> SwapiClient : depends on
  PlanetsService --> SwapiClient : depends on
  PeopleService --> PersonPayload : uses
  PlanetsService --> PersonPayload : uses
  SwapiClientFactory ..|> SwapiClient : returns implementation
```

### 5) Core data model (class diagram)

```mermaid
classDiagram
  class SwapiListResponse~T~ {
    +count: number?
    +total_records: number?
    +total_pages: number?
    +next: string|null
    +previous: string|null
    +results: T[]
  }

  class SwapiPerson {
    +name: string
    +height: string
    +mass: string
    +hair_color: string
    +skin_color: string
    +eye_color: string
    +birth_year: string
    +gender: string
    +homeworld: string
    +films: string[]
    +species: string[]
    +vehicles: string[]
    +starships: string[]
    +created: string
    +edited: string
    +url: string
  }

  class SwapiPlanet {
    +name: string
    +rotation_period: string
    +orbital_period: string
    +diameter: string
    +climate: string
    +gravity: string
    +terrain: string
    +surface_water: string
    +population: string
    +residents: string[]
    +films: string[]
    +created: string
    +edited: string
    +url: string
  }

  class PlanetWithResidentNames {
    +residents: string[]
  }

  class ApiErrorBody {
    +error.code: string
    +error.message: string
    +error.details: unknown?
  }

  SwapiListResponse --> SwapiPerson : results[]
  SwapiListResponse --> SwapiPlanet : results[]
  PlanetWithResidentNames --|> SwapiPlanet : same shape, residents replaced
```

### 6) Detailed backend domain classes (class diagram)

```mermaid
classDiagram
  class Config {
    +NODE_ENV: development|test|production
    +PORT: number
    +SWAPI_BASE_URL: string
    +SWAPI_TIMEOUT_MS: number
    +SWAPI_PAGE_DELAY_MS: number
    +SWAPI_RATE_LIMIT_MAX_ATTEMPTS: number
    +SWAPI_RATE_LIMIT_BASE_MS: number
    +SWAPI_CONCURRENCY: number
    +CORS_ORIGIN: string
  }

  class HttpError {
    +status: number
    +code: string
    +details?: unknown
  }

  class SwapiListPageProgress {
    +page: number
    +totalPages: number|null
  }

  class CatalogListProgress {
    +phase: "list"
    +page: number
    +totalPages: number|null
  }

  class PeopleLoadProgress {
    +phase: "list"|"hydrate"
    +page?: number
    +totalPages?: number|null
    +done?: number
    +total?: number
  }

  class PlanetsLoadProgress {
    +phase: "list"|"residents"
    +page?: number
    +totalPages?: number|null
    +done?: number
    +total?: number
  }

  class SwapiClient {
    <<interface>>
    +fetchAllPages~T~(initialPath, onListProgress): Promise~T[]~
    +fetchJson~T~(pathOrUrl): Promise~T~
  }

  class createSwapiClient {
    +createSwapiClient(config): SwapiClient
    -parseRetryAfterMs(header): number|null
    -sleep(ms): Promise~void~
  }

  class PeopleService {
    +getAllPeopleSorted(client, config, sortBy, onProgress): Promise~SwapiPerson[]~
    +comparePeople(a, b, sortBy): number
    +parseSortableNumber(value): number|null
  }

  class PlanetsService {
    +getAllPlanetsWithResidentNames(client, config, onProgress): Promise~PlanetWithResidentNames[]~
  }

  class PersonPayload {
    +fetchSwapiPerson(client, url, fallback): Promise~SwapiPerson~
    +normalizeSwapiPersonJson(json, fallback): SwapiPerson
    +looksLikeSwapiTechListPerson(row): boolean
  }

  class SSE {
    +initSse(res): void
    +writeSse(res, event, data): void
    +runSseCatalog~T~(res, work): Promise~void~
  }

  Config --> createSwapiClient : configures
  createSwapiClient ..|> SwapiClient : implementation
  PeopleService --> SwapiClient : list + detail requests
  PlanetsService --> SwapiClient : list + resident requests
  PeopleService --> PersonPayload : normalize people payloads
  PlanetsService --> PersonPayload : fetch resident person
  PeopleService --> PeopleLoadProgress : emits
  PlanetsService --> PlanetsLoadProgress : emits
  SwapiClient --> SwapiListPageProgress : reports list progress
  CatalogListProgress <|-- PeopleLoadProgress : union member
  CatalogListProgress <|-- PlanetsLoadProgress : union member
  HttpError --> SSE : serialized as error event
```

### 7) Detailed frontend domain classes (class diagram)

```mermaid
classDiagram
  class App {
    +render()
    +getApiOrigin()
  }

  class PeopleExplorer {
    -sortBy: PeopleSortKey
    -loadProgress: StreamLoadProgress|null
    +useQuery(["people"])
    +renderPeopleTable()
    +renderRawJson()
  }

  class PlanetsExplorer {
    -loadProgress: StreamLoadProgress|null
    +useQuery(["planets"])
    +renderPlanetRows()
    +renderRawJson()
  }

  class BackendLoadProgress {
    +resource: "people"|"planets"
    +progress: StreamLoadProgress|null
    +active: boolean
    -fraction(resource, progress)
    -label(resource, progress, active)
    +renderProgressbar()
  }

  class StreamClient {
    +apiGetSseJson~T~(path, signal, onProgress)
    +apiGetPeopleStream(path, signal, onProgress)
    +apiGetPlanetsStream(path, signal, onProgress)
    -readSseJson~T~(res, onProgress)
    -appendAndDrainSse(buffer, onProgress)
    -parseSseBlock(block)
    -safeJsonParse(raw)
    -withStreamQuery(path)
  }

  class ApiClient {
    +getApiBase()
    +getApiOrigin()
    +apiGetJson~T~(path, signal)
  }

  class ApiRequestError {
    +status: number
    +body: ApiErrorBody|null
  }

  class StreamLoadProgress {
    <<union>>
    +phase: "list"|"hydrate"|"residents"
    +page?: number
    +totalPages?: number|null
    +done?: number
    +total?: number
  }

  class PeopleSort {
    +parseSortableNumber(value)
    +comparePeople(a, b, sortBy)
  }

  class RawJsonBlock {
    +value: unknown
    +render()
  }

  class QueryFeedback {
    +ExplorerFatalError()
    +QueryRefreshErrorBar()
  }

  class Types {
    +SwapiPerson
    +SwapiPlanet
    +ApiErrorBody
  }

  App --> PeopleExplorer : renders tab
  App --> PlanetsExplorer : renders tab
  App --> ApiClient : displays API base
  PeopleExplorer --> StreamClient : people SSE request
  PlanetsExplorer --> StreamClient : planets SSE request
  PeopleExplorer --> PeopleSort : client-side sort
  PeopleExplorer --> BackendLoadProgress : render loading status
  PlanetsExplorer --> BackendLoadProgress : render loading status
  PeopleExplorer --> RawJsonBlock : render payload
  PlanetsExplorer --> RawJsonBlock : render payload
  PeopleExplorer --> QueryFeedback : error/retry UI
  PlanetsExplorer --> QueryFeedback : error/retry UI
  StreamClient --> ApiClient : base URL helpers
  StreamClient --> ApiRequestError : throws
  StreamClient --> StreamLoadProgress : parses progress events
  PeopleExplorer --> Types : uses SwapiPerson
  PlanetsExplorer --> Types : uses SwapiPlanet
  ApiRequestError --> Types : uses ApiErrorBody
```

## Configuration

Copy [`.env.example`](.env.example) to `.env` and adjust as needed.

If you see **`SWAPI_UNAVAILABLE`** or TLS errors in logs, check upstream availability. The default `SWAPI_BASE_URL` is **[swapi.py4e.com](https://swapi.py4e.com/)** (the challenge’s Star Wars API): classic pagination, full `people` / `planets` list rows, and planet **`residents`** as person URLs so `/planets` can resolve names. **swapi.tech** does not expose `residents` on planets, so it does not meet the `/planets` requirement unless you use another source.

### Deployment-safe env notes

- For same-origin deploys (frontend and API served from one host), leave `VITE_API_BASE_URL` unset so the web app uses `window.location.origin`.
- Set `VITE_API_BASE_URL` only when web and API are on different origins.
- Set `CORS_ORIGIN` to your deployed frontend origin (or `*` if your security model allows it).

| Variable | Package | Purpose |
|----------|---------|---------|
| `PORT` | API | Listen port (default `5173`) |
| `SWAPI_BASE_URL` | API | SWAPI root (default **`https://swapi.py4e.com/api`**. If set to `swapi.dev`, it is rewritten to **py4e** for TLS.) |
| `SWAPI_TIMEOUT_MS` | API | Per-request timeout |
| `SWAPI_PAGE_DELAY_MS` | API | Pause between paginated list requests (default **350**; reduces **429** bursts) |
| `SWAPI_RATE_LIMIT_MAX_ATTEMPTS` | API | Retries for SWAPI **429** / **503** with backoff |
| `SWAPI_RATE_LIMIT_BASE_MS` | API | Initial backoff before exponential delay + jitter |
| `SWAPI_CONCURRENCY` | API | Max parallel person fetches for `/people` detail hydration and planet residents (default **3** to limit 429s) |
| `CORS_ORIGIN` | API | Allowed browser origin for the frontend (`http://localhost:3000` local default) |
| `VITE_API_BASE_URL` | Web | Optional API base override (leave unset for same-origin deployments) |

### Deployment troubleshooting (quick reference)

- **UI loads but API calls fail with `Failed to fetch`**
  - Check the rendered **API base** in the UI.
  - If it shows `localhost` on a deployed site, your frontend env is wrong.
  - For same-origin deploys, leave `VITE_API_BASE_URL` unset.
  - For split-origin deploys, set `VITE_API_BASE_URL` to your deployed API URL.

- **`/people` or `/planets` returns `502` with `SWAPI_ERROR ... 403`**
  - Your host cannot access the configured SWAPI upstream.
  - Verify `SWAPI_BASE_URL` from the running environment and test connectivity from that host.
  - Default is `https://swapi.py4e.com/api` (challenge-compatible for planet residents).

- **CORS error in browser**
  - Set `CORS_ORIGIN` to your frontend origin (or `*` if acceptable for your deployment).

### Post-deploy verification checklist

Run these checks after each deploy:

```bash
# health
curl -i http://<your-host>/health

# challenge endpoints
curl -i "http://<your-host>/people?sortBy=name"
curl -i "http://<your-host>/planets"
```

Expected:
- `/health` returns `200` and `{"ok":true}`
- `/people` returns `200` and a non-paginated JSON array
- `/planets` returns `200` and `residents` as names (not URLs)

## API behavior

### `GET /people`

- Fetches **all** people from SWAPI (follows `next` until exhausted).
- With **classic** SWAPI (default py4e), list pages already return full person objects. **swapi.tech** list rows are stubs (`uid`, `name`, `url`); in that case each person’s **detail** is fetched (bounded concurrency), `result.properties` is normalized to a flat person, then results are sorted.
- Optional query: `sortBy=name|height|mass` (default **`name`**).
- Response: JSON **array** of person objects in the **same shape** SWAPI returns for a single person resource (not wrapped in `count` / `results`).

**Sorting:** `height` and `mass` are compared numerically when possible; comma-separated numbers are parsed. Values that are not finite numbers (e.g. `"unknown"`) sort **after** all numeric values; ties break by **name** (case-insensitive).

Invalid `sortBy` → `400` with `{ error: { code, message, details } }`.

### `GET /planets`

- Fetches all planets from SWAPI (paginated merge).
- Each planet’s `residents` array contains **resident full names** (strings), not SWAPI person URLs — this requires upstream planet records to include `residents` as URLs (true for the default **py4e** API).
- Implementation collects **unique** resident URLs, fetches each person record once (bounded concurrency via `p-limit`), then maps names back onto each planet.

### Errors

Upstream SWAPI failures map to `502` / `504` with a consistent JSON error body where applicable.

## Tech choices

- **Zod** for config and query validation.
- **pino** / **pino-http** for structured request logging.
- **Vitest** with mocked `fetch` for pagination, sorting edge cases, and resident URL deduplication.
- **TanStack Query** on the web app for loading/error UX and cache hygiene.

## License

MIT (challenge submission — adjust as needed for your employer’s OSS policy).
