# KS Custom Works • продолжение работы

Откройте ветку feature/cinematic-edition-1.0. Сверьте git status -sb и git log -5, затем PROJECT_STATE.md, DECISIONS.md, reports/qa.md и reports/review.md. Статический исходник версии VK остаётся в корне. Фильм и каталог находятся в cinematic/. Списание денег, изменение исходных форм и выкладка поверх Pages не разрешены.

## Безопасный запуск из корня KS

```sh
test "$(git branch --show-current)" = feature/cinematic-edition-1.0 &&
node cinematic/check.mjs && python3 build.py &&
python3 -m http.server 3808 --bind 127.0.0.1 -d dist
```

Перейдите на http://127.0.0.1:3808/. Нужны Python 3 и Node.js для тестов. Не отдавайте корень репозитория веб-сервером. Набор QA и команды для браузеров описаны в reports/qa.md. Два ролика создаются командой `cd qa && node record.mjs` после установки Playwright, Chromium и FFmpeg. Скрипт пишет покадровую запись браузера в qa/artifacts. Сначала выполните mkdir -p qa/artifacts. Частота видео задана кодировщиком. Замеры FPS проводятся отдельно. В той же папке node network.mjs имитирует общий бюджет сети, node verify.mjs проверяет соседний каталог ../../studio и публичную ссылку без заполнения формы.

## Исходные точки

- KS 8a401daa35cfdb61e10e200cde998fdcc4ecd852. Локальная ссылка backup/pre-cinematic-1.0.
- Студия на feature/cinematic-web-engine-1.0 от 963210d699de4af22b926d28429cc849e32045ce (backup/pre-engine). Включает историю Creative Web Lab, Persistent Memory и Recovery. main студии был 61f5d7b8dd9fbad21b058c7460744282cbfbb693. Не сливайте всю цепочку предыдущих веток автоматически.
- Для чтения исходного KS в отдельном каталоге выполните `git worktree add --detach ../ks-baseline 8a401daa35cfdb61e10e200cde998fdcc4ecd852`. Аналогично для студии с её исходным SHA. Оригинальный сайт не требует отката. Резервные ветки локальны, исходные SHA доступны через историю GitHub.
- Для отката только демо используйте предыдущую версию в Sites проекта ks-custom-works-film-10. Не запускайте Pages workflow и не изменяйте main. В Sites передавайте только новый чистый dist и его hosting.json. Git push в feature-ветку клиента сам по себе демо не обновляет.

## Память

На том же диске из /workspace/studio выполните `git status -sb && python3 studio.py recovery show ksfilm`. При расхождении matches_checkout проверьте изменения и HEAD. Локальная очередь не переезжает с Git. На другом диске читайте документы ветки и протоколы. Не восстанавливайте старые задания вслепую. Автоматический запуск не включён, интервал восстановления и остаток лимитов в текущей сессии недоступны. Проверена запись и чтение, автозапуск после лимита не проверялся.
- 1.1.1 — Утвердить композицию пробных планов
- 1.1.2 — Проверить цилиндр и привод на контрольных кадрах
- 1.1.3 — Шумоподавление и полная последовательность двигателя
- 1.1.4a — Дождаться art/render.sh. Если процесс остановился, проверить готовые файлы в cinematic/heart и /tmp/heart11, продолжить с OIDN_PATH=/tmp/oidn-test bash art/render.sh. Кадры со штатными именами пропускаются.
