# KS Custom Works — Final Lite

Основа — GitHub Pages на 3cc7bde, формы и проверка квитанции из 2b04976.
Тестовый адрес https://kscustomworks-stability.netlify.app/ использует реального бота.

## Локальная проверка

```sh
python3 scripts/build.py
node --test scripts/netlify.test.mjs
python3 -m http.server 8769 --bind 127.0.0.1 --directory dist
```

В другом терминале с установленными Playwright, Chromium и WebKit
выполнить `python3 scripts/test_booking.py` и `python3 scripts/test_lite.py`.
Тесты перехватывают отправку, SITE_URL задаёт адрес с завершающим слешем.

## Ограничения

Публикуются только dist и функция Netlify. TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID
задаются на сервере. Передаются только коды услуги, типа машины и времени.
В VK пользователь самостоятельно вставляет текст и добавляет фотографии.
Хостинг обрабатывает сетевые данные посетителя. До коммерческого запуска
владелец должен проверить требования к обработке и размещению данных.

Для теста используется один источник. ALLOW_KS_PAGES отключён.
Его включение разрешит запросы со всего https://shzapas.github.io, включая
другие репозитории. CORS не защищает от прямых запросов вне браузера.
Лимит функции составляет два обращения в минуту с IP на домен с учётом OPTIONS.
Перед сменой хостинга согласовать условия размещения и допустимый origin,
проверить CSP, ограничения частоты и обработку OPTIONS на реальном домене.
Не публиковать коммерческий сайт на Pages без подтверждения допустимости
https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
