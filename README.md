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

### Продакшн (один сервер)

Схема: Caddy з HTTPS — єдиний сервіс із портами назовні (80 і 443). Він віддає SPA з frontend (nginx), а `/api/*` і `/ws/*` передає API (FastAPI) без проміжних проксі. API працює з Postgres. Контейнер `backup` робить дампи бази за розкладом. Інші сервіси доступні лише всередині Compose-мережі.

**Передумови**

- Сервер з Docker Engine і Docker Compose v2 та [just](https://just.systems).
- DNS: запис домену, що стоїть у `SITE_ADDRESS`, вказує на сервер. Порти 80 і 443 відкриті назовні (80 потрібен для переадресації на HTTPS і видачі сертифіката).
- Файл змінних `config/.env` (він у `.gitignore`) або інший файл, вказаний через `EDU_ENV_FILE`. Файл не потрапляє в репозиторій.

У файлі мають бути такі значення (шаблон — `config/.env.example`):

- `SITE_ADDRESS` — домен у нижньому регістрі, без схеми, порту й шляху.
- `ALLOWED_ORIGINS` — через кому https-origin сайту; має включати origin, що збігається з `SITE_ADDRESS`. WebSocket відхиляє будь-який інший Origin.
- `POSTGRES_PASSWORD` — згенеруйте командою `openssl rand -hex 32`. Пароль використовують Postgres, міграції, API і резервні копії. Він записується в тому `pgdata` під час першого запуску, тому пізніша зміна значення в файлі не змінює пароль у самій базі.
- `BACKUP_INTERVAL_SECONDS` — необов’язково; за замовчуванням 86400 (раз на добу). Якщо задано, це додатне ціле число секунд; інше значення `just deploy` відхиляє до запуску.

**Запуск**

```bash
just deploy
```

Команда перевіряє значення (`scripts/deploy/preflight.sh`; вона не виводить їх у журнал), збирає образи, виконує міграції, запускає сервіси і чекає до 300 с, поки вони стануть healthy. Якщо щось не піднялося, код повернення ненульовий. Послідовність: `db` (healthy) → `migrate` (один раз, код 0) → `api`, `frontend` → `caddy`. Повторний `just deploy` безпечний: існуючі дані й томи не змінюються.

**Статус і збої (обмежені виводи)**

```bash
just prod-ps
docker compose --env-file config/.env -f docker-compose.prod.yml logs --tail 100 migrate api caddy backup
```

- `preflight: …` — значення в файлі невірні або відсутні; повідомлення називає змінну, але не її значення.
- `migrate` із кодом не 0 — API не стартує; дивіться `logs --tail 100 migrate`.
- `api` не healthy — дивіться `logs --tail 100 api`; перевірте, чи міграції пройшли.
- `backup` пише `FAILED` — останній дамп не створено, попередні збережено; дивіться `logs --tail 100 backup`.

Зупинка без видалення даних: `just prod-down`. Ніколи не додавайте `-v`: це видаляє базу і дампи.

**Перевірка на локальному хості (loopback)**

Для перевірки без домену задайте `SITE_ADDRESS=localhost`, `ALLOWED_ORIGINS=https://localhost:<порт HTTPS>`, `EDU_BIND_ADDRESS=127.0.0.1` і вільні `EDU_HTTP_PORT` та `EDU_HTTPS_PORT`. Сертифікат тоді видає локальний CA Caddy; його копіюють у приватний каталог поза репозиторієм, який створює `mktemp -d` (змінна `TMPDIR` на сервері зазвичай не задана):

```bash
CHECK_DIR=$(mktemp -d)   # приватний каталог (0700) поза репозиторієм
docker compose --env-file config/.env -f docker-compose.prod.yml cp caddy:/data/caddy/pki/authorities/local/root.crt "$CHECK_DIR/caddy-root.crt"
curl -fsS --cacert "$CHECK_DIR/caddy-root.crt" "https://localhost:<порт HTTPS>/api/health"   # очікуємо {"ok":true,…}
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' "http://localhost:<порт HTTP>/"  # очікуємо 308 на https
```

Прапорець `-k` не використовуйте. Для публічного домену `--cacert` не потрібен: Caddy отримує публічний сертифікат через ACME, і це залежить від DNS та мережі.

**Резервні копії**

- Перший дамп робиться, щойно Postgres готовий, далі — кожні `BACKUP_INTERVAL_SECONDS`. Зберігаються 7 останніх повних дампів у томі `backups` з іменами `edumaster-YYYYMMDDTHHMMSSZ.dump` (дата й час UTC). Файли мають права 0600. Новий дамп спочатку пишеться у тимчасовий файл, перевіряється і лише потім перейменовується. Якщо дамп не вдався, попередні дампи не видаляються.
- Список дампів (`<файл>` у командах нижче — повне ім’я з цього списку, з розширенням `.dump`):

```bash
docker compose --env-file config/.env -f docker-compose.prod.yml exec -T backup sh /opt/edumaster/backup.sh list
```

- Експорт одного дампа на сервер (приватний каталог поза репозиторієм; дамп містить хеші паролів і сесій, тож після перевірки видаліть його командою `rm -rf "$DUMP_DIR"`):

```bash
DUMP_DIR=$(mktemp -d)   # приватний каталог (0700) поза репозиторієм
docker compose --env-file config/.env -f docker-compose.prod.yml cp backup:/backups/<файл> "$DUMP_DIR/"
```

- Ізольоване відновлення в **нову** порожню базу. Команда не перезаписує живу базу і нічого не видаляє. Назву бази обирайте нову (наприклад, `restore_check`):

```bash
docker compose --env-file config/.env -f docker-compose.prod.yml exec -T backup sh /opt/edumaster/backup.sh restore <файл> restore_check
docker compose --env-file config/.env -f docker-compose.prod.yml exec -T db psql -U edumaster -d restore_check -v ON_ERROR_STOP=1 -Atc 'select version_num from alembic_version'
docker compose --env-file config/.env -f docker-compose.prod.yml exec -T db dropdb -U edumaster restore_check   # коли перевірку завершено
```

- Обмеження: дампи лежать на тому самому сервері, тож вони рятують від випадкового видалення або псування даних, але не від втрати диска чи сервера. Копію за межі сервера (інший хост або сховище) налаштуйте окремо; ця інструкція не визначає призначення. Дамп містить хеші паролів і сесій, тому його не можна публікувати або додавати в репозиторій. Кімнати та матчі командної гри живуть у пам’яті процесу API: дамп їх не містить, і після перезапуску API вони зникають.

## Перевірки

```bash
just front-check   # tsc, oxlint, тести рушія
just api-check     # ruff, mypy
just api-test      # pytest (потрібен Postgres, див. api/tests)
```

## Ліцензія

MIT
