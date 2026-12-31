# Продолжение и безопасный откат

Рабочие каталоги /workspace/premium и /workspace/lab11. Ветки feature/cinematic-edition-1.1-premium и feature/cinematic-premium-1.1. Студия основана на 944b4ec. Прежняя рабочая копия /workspace/ks сохранена на feature/cinematic-edition-4.0, коммит 35adde1. Проект 1.0 на 6ee8e4b. Журнал заданий студии локальный. Перезапуск по таймеру не настроен.

```sh
cd /workspace
git -C premium status -sb
git -C lab11 status -sb
(cd lab11 && python3 studio.py recovery show kspremium11)
sha256sum -c backup11/SHA256SUMS
cd premium
sha256sum -c reports/graphics11.sha256
python3 build.py
python3 -m http.server 3811 --bind 127.0.0.1 -d dist
```

При переносе на другой компьютер достаточно каталога ks из ZIP. Контрольные суммы всего ZIP-проекта проверяются из корня распакованного архива через `sha256sum -c SHA256SUMS --quiet`. Для продолжения без локальной БД используйте PROJECT_STATE.md, HANDOFF.md и Git. Не запускайте прошлые задания на новом диске без проверки.

## Откат

Чтобы проверить исходную 1.0 без изменения активной ветки, из клона KS выполните

```sh
git worktree add --detach ../check-film-10 6ee8e4b
(cd ../check-film-10 && python3 build.py && python3 -m http.server 3810 --bind 127.0.0.1 -d dist)
```

Резервная копия Git сохранена на рабочем диске в backup11/ks.bundle. Восстановление в новый каталог выполняется через `git clone -b feature/cinematic-edition-1.0 backup11/ks.bundle restored-ks` из /workspace. Для отката публичного эксперимента меняйте только публикацию ks-custom-works-premium-11 в Sites. Старая демонстрация и действующий сайт независимы от неё.

## Графика и QA

Существующие WebP не нужно рендерить заново. При утрате одного кадра сначала извлеките его из Git или ZIP. Авторский генератор art/heart.py работает в Blender 4.3.2. Команда `OIDN_PATH=/tmp/oidn-test bash art/render.sh /tmp/heart11` пропускает готовые файлы. Нужны ImageMagick, Python с NumPy и oidn 0.2.1. Для проверки прототипа — `blender -b -t 2 -P art/heart.py -- /tmp/ctrl11 480 4 0 12 24` и затем из qa — `node iris11.mjs`.

Тесты в qa требуют Node.js, npm ci, Playwright и браузеров. Запускайте при работающем локальном сервере. Скрипты review11.mjs и review11-perf.mjs пишут в reports. Используйте TAG=-repeat для сохранения исходных измерений. Для библиотеки WebKit в подготовленной среде можно задать WEBKIT_LIBS по инструкции qa/setup-debian.sh. Скрипт record11.mjs сохраняет уже готовые кадры и пропускает их при повторном запуске. Для изменённой версии создайте новый каталог записи. После записи выполните `bash export11.sh /путь/к/видео /путь/к/1.0/desktop.mp4`. Сравнение приводит обе записи к общей длительности.
Модуль студии и тест повторного применения закреплены в 2d9ed1e. Проверить совпадение через cmp cinematic/engine.mjs ../lab11/engine/creative/cinematic/engine.mjs.
