# Sheremetyevo METAR Weather API

Next.js сервис, который читает METAR аэропорта Шереметьево (`UUEE`) из `https://metartaf.ru/UUEE.json`, парсит температуру, ветер и общий статус погоды и отдает JSON через `GET /api/weather`.

## Что делает

- забирает источник `UUEE.json`;
- разбирает METAR строку;
- отдает:
  - температуру в Цельсиях;
  - скорость ветра в м/с;
  - направление ветра;
  - общий статус погоды;
- сохраняет обратную совместимость со старым API полями:
  - `temperature`
  - `wind`
  - `temp_status`
- поддерживает совместимые маршруты:
  - `/api/weather`
  - `/weather`
  - `/weather_api`
- использует кеш на 1 час:
  - `fetch(..., { next: { revalidate: 3600 } })` для Next.js/Vercel Data Cache;
  - in-memory fallback в рантайме процесса;
- содержит `vercel.json` с часовым cron-прогревом `/api/weather`.

## Пример ответа

```json
{
  "icao": "UUEE",
  "station_name": "Шереметьево. Москва",
  "temperature": "24 °C",
  "wind": "4 м/с, ВЮВ",
  "temp_status": "ясно",
  "temperature_celsius": 24,
  "wind_speed_mps": 4,
  "wind_direction_degrees": 110,
  "wind_direction_text": "ВЮВ",
  "weather_status": "ясно",
  "cached_at": "2026-06-12T00:00:00.000Z",
  "cache_expires_at": "2026-06-12T01:00:00.000Z",
  "cache_ttl_seconds": 3600
}
```

## Локальный запуск

```bash
npm install
npm run dev
```

После запуска:

- главная страница: `http://localhost:3000`
- API: `http://localhost:3000/api/weather`
- алиасы: `http://localhost:3000/weather`, `http://localhost:3000/weather_api`

## Деплой на Vercel

1. Залить проект в Git-репозиторий.
2. Импортировать проект в Vercel.
3. Vercel сам определит фреймворк как Next.js.
4. Выполнить деплой.

Если нужен CLI-вариант:

```bash
npm install -g vercel
vercel
vercel deploy --prod
```

## Как устроен кеш

- Пока не прошел 1 час, `/api/weather` не должен повторно тянуть `https://metartaf.ru/UUEE.json`.
- После истечения часа первый новый запрос обновляет данные.
- Дополнительно `vercel.json` может дергать `/api/weather` каждый час, чтобы кеш прогревался без пользовательского запроса.

## Ограничения

- METAR не всегда содержит полный набор погодных явлений, поэтому `weather_status` вычисляется по основным кодам METAR и облачности.
- Для серверлес-окружения главным слоем кеша является встроенный кеш Next.js/Vercel, а не только память процесса.
# metar-api-intk-2
