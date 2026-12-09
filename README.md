# Формуларіум (EduMaster)

Ігрова освітня платформа та тренажер усіх формул шкільного курсу математики й фізики (7–11 класи / НМТ):
6 інтерактивних режимів дій (Сапер, Термінал, Скарбничка, Вежа, Бюро, Алхімік), інтервальне повторення,
командна онлайн-гра та два глобальні рейтинги. Працює як PWA.

## Архітектура

```
frontend/   React 19 + Vite + Tailwind 4 (PWA). Шрифти, KaTeX і всі ресурси — локальні, без зовнішніх CDN.
  src/engine/       чиста ігрова логіка: генератори завдань, оцінювання, SRS, режими (з тестами)
  src/hooks/        стан застосунку: профіль, SRS, командна кімната (WebSocket)
  src/components/   екрани й UI; session/ і modes/ — частини ігрової сесії
  src/services/     API-клієнт, localStorage/IndexedDB, звук
api/        Python 3.14 + FastAPI + SQLAlchemy + Alembic
  src/auth, users, ratings, leaderboards   акаунти (логін/пароль, сесії в cookie) і два рейтинги
  src/team/         живі командні кімнати: HTTP /api/rooms та WebSocket /ws/team (стан у пам’яті)
  src/database/     моделі та міграції
config/     шаблон змінних оточення
```

Дані гравця зберігаються локально (localStorage + IndexedDB), тож гра працює офлайн; для зареєстрованих
гравців результати синхронізуються з сервером. Результати рейтингових командних матчів записує сам сервер.

## Запуск (Docker Compose)

Потрібні Docker з Compose v2 і (за бажання) [just](https://just.systems).

```bash
cp config/.env.example config/.env
just up        # або: docker compose --env-file config/.env up -d --build
```

- застосунок: http://localhost:3000 (Vite проксіює `/api` та `/ws` на API)
- API: http://localhost:4100/api/docs
- Postgres: `127.0.0.1:5433` (користувач, пароль і база: `edumaster`)

Код `api/` і `frontend/` змонтовано в контейнери, зміни підхоплюються без перезапуску.
`just` без аргументів показує всі команди (логи, міграції, перевірки, консоль бази тощо).

### Продакшн

```bash
# у config/.env: SITE_ADDRESS=example.com, POSTGRES_PASSWORD, ALLOWED_ORIGINS=https://example.com
just deploy    # docker-compose.prod.yml: db + migrate + api + frontend (nginx) + Caddy з HTTPS
```

## Перевірки

```bash
just front-check   # tsc, oxlint, тести рушія
just api-check     # ruff, mypy
just api-test      # pytest (потрібен Postgres, див. api/tests)
```

## Ліцензія

MIT
