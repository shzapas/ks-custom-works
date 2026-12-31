# KS Custom Works • Through the Machine

[Открыть демо](https://ks-custom-works-film-30.candidcity129.chatgpt.site/) · [Проект](https://github.com/shzapas/ks-custom-works/tree/feature/cinematic-edition-3.0) · [Студия](https://github.com/shzapas/ai-studio-os/tree/feature/cinematic-web-engine-3.0)

## Сравнение

| Версия | Приём | Движение внутри машины | Визуализация |
|---|---|---|---|
| [1.0](https://ks-custom-works-film-10.candidcity129.chatgpt.site/) | Совмещение фары и гильзы | Оптическое совпадение | Canvas 2D |
| [2.0](https://ks-custom-works-film-20.candidcity129.chatgpt.site/) | Макросъёмка узлов | Поршень, турбина, тормоза | Three.js и атлас кадров |
| [3.0](https://ks-custom-works-film-30.candidcity129.chatgpt.site/) | Проход через оптику и выпуск | Продольный разрез, задний двигатель, механизм, коллектор, левый борт и выезд | Гибрид, Blender Cycles, три интерактивных узла и постановочные изображения |

В ролике versions.mp4 версии идут сверху вниз. Их связывает одинаковая кривая прокрутки, поэтому разные главы могут попадать на одну секунду. В transitions.mp4 собраны одиннадцать замедленных фрагментов из desktop.mp4. Сравнение баллов между версиями некорректно из-за изменения весов рубрики.

## Контроль поставки

- Рабочая публикация из [d275fe4](https://github.com/shzapas/ks-custom-works/commit/d275fe4) на отдельном адресе Sites. Файлы публичной сборки ограничены списком в build.py. Хранилище Sites имеет собственную историю. Студия [3f7d8c4](https://github.com/shzapas/ai-studio-os/commit/3f7d8c43a15eaed26fc0869eace40b0a4a843a26) включает пять самостоятельных демонстраций и обновлённые подсказки для четырёх ролей.
- Проверены исходные вершины main на GitHub. KS 8a401daa35cfdb61e10e200cde998fdcc4ecd852, студия 61f5d7b8dd9fbad21b058c7460744282cbfbb693. Сравнение index.html, .github, assets и scripts с основной веткой KS не показало различий. SHA-256 действующей главной страницы shzapas.github.io/ks-custom-works/ совпал с исходным 4abae71b3dcfc8f9dc6cb9f6e512e795126d56cd94b339bd2f71b93a1557a971.
- В резерве локальные ветки backup/cinematic-2.0, Git bundles обоих репозиториев и контрольные суммы в backup2.sha256. Архив поставки содержит отдельные исходники и рабочие сборки обеих ранних версий. Закрытая история репозиториев в публичную сборку не включена.
- Проверены неизменность блока услуг по сравнению с 2.0, контакты и цены. Реальные заявки не отправлялись. Обновление клиентского сайта и слияние в main не выполнялись.
- Дополнительные расходы **0 ₽**. Использованы доступные средства среды, локальные Blender, Playwright, FFmpeg и ImageMagick. Новых подписок, платных API и покупок ассетов нет.

Подробные материалы в [раскадровке](story3.md), [проверках](qa3.md), [замерах](performance3.md), [независимой оценке](review3.md) и [описании модели](../models/README.md).
