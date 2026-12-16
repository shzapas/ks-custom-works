# KS Custom Works на Netlify

Целевой хост — kscustomworks.netlify.app. Ветка feature/netlify-release
содержит исходники сайта 7c184fc и отложенную загрузку двух фото.
Сборка в чистом каталоге выполняется по netlify.toml. Публикуется dist,
обработчик netlify/functions/booking.mjs доступен по /api/booking.

Для нового проекта Free требуются две переменные окружения production
в Netlify, доступные серверной функции. TELEGRAM_BOT_TOKEN берётся из
одноимённого секрета GitHub, TELEGRAM_CHAT_ID должен содержать идентификатор
текущей группы после миграции. Не копируйте секреты в dist, git или логи.
Проверка из Actions не записывает секреты в Netlify. Привязка функции
к точному Origin запрещает отправку с посторонних сайтов и preview.

Проверки из чистой копии с Node 22, Python 3 и Playwright:
```
python3 scripts/static_site.py
node --test scripts/booking.test.mjs scripts/netlify.test.mjs
python3 scripts/test.py
python3 -m http.server 8765 --directory dist --bind 127.0.0.1
```

В другом терминале запустите `python3 scripts/test_booking.py`.
Браузерные тесты перехватывают запросы до отправки. Отдельная проверка
verify-netlify.mjs вызывает Bot API и разрешена только для синтетической
заявки. При новом деплое проверьте HTTPS, DNS, размер ресурсов, доступность
из абонентских сетей и лимит кредитов команды. Не настраивайте автопополнение.
