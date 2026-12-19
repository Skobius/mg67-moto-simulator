# MG67 · сравнение 1.0 и 2.0

[Игра](https://mg67.ru/moto-simulator/) · [Релиз 2.0.0](https://github.com/Skobius/mg67-moto-simulator/releases/tag/v2.0.0) · [Видео](https://github.com/Skobius/mg67-moto-simulator/releases/download/v2.0.0/mg67.mp4)

[Демонстрация · 65 секунд](../../screenshots/premium/release/mg67.mp4) · [Интерактивная галерея после npm run dev](http://127.0.0.1:5173/screenshots/premium/index.html#release-alpine) · [Проверки](../../TEST_REPORT.md)

Chrome 158.0.8127.109, 1440 × 810, Medium. Левая колонка снята с восстановленной публичной версии, правая — со сборки 2.0. Сравнение использует собственные экраны каждого выпуска. На маршрутах совпадают класс и стартовая позиция. В гараже изменились фон и ракурс. В повторе урока 001 использовано одно решение, снижение скорости. Момент выбирался ползунком времени.

| Сцена | Публичная 1.0 | Версия 2.0 |
| --- | --- | --- |
| Гараж | ![Гараж в 1.0](../../screenshots/premium/release/before/Adventure.jpg) | ![Гараж в 2.0](../../screenshots/premium/release/after/Adventure.jpg) |
| Спортивный | ![Спортивный в 1.0](../../screenshots/premium/release/before/Sport.jpg) | ![Спортивный в 2.0](../../screenshots/premium/release/after/Sport.jpg) |
| Эндуро | ![Эндуро в 1.0](../../screenshots/premium/release/before/Enduro.jpg) | ![Эндуро в 2.0](../../screenshots/premium/release/after/Enduro.jpg) |
| Пилот и летняя трасса | ![Пилот и летняя трасса в 1.0](../../screenshots/premium/release/before/alpine.jpg) | ![Пилот и летняя трасса в 2.0](../../screenshots/premium/release/after/alpine.jpg) |
| Осень | ![Осень в 1.0](../../screenshots/premium/release/before/autumn.jpg) | ![Осень в 2.0](../../screenshots/premium/release/after/autumn.jpg) |
| Зима | ![Зима в 1.0](../../screenshots/premium/release/before/north.jpg) | ![Зима в 2.0](../../screenshots/premium/release/after/north.jpg) |
| Из шлема | ![Из шлема в 1.0](../../screenshots/premium/release/before/helmet.jpg) | ![Из шлема в 2.0](../../screenshots/premium/release/after/helmet.jpg) |
| Перекрёсток | ![Перекрёсток в 1.0](../../screenshots/premium/release/before/city.jpg) | ![Перекрёсток в 2.0](../../screenshots/premium/release/after/city.jpg) |
| Встречный автомобиль | ![Встречный автомобиль в 1.0](../../screenshots/premium/release/before/traffic.jpg) | ![Встречный автомобиль в 2.0](../../screenshots/premium/release/after/traffic.jpg) |
| Сверху | ![Сверху в 1.0](../../screenshots/premium/release/before/plan.jpg) | ![Сверху в 2.0](../../screenshots/premium/release/after/plan.jpg) |
| Разбор | ![Разбор в 1.0](../../screenshots/premium/release/before/report.jpg) | ![Разбор в 2.0](../../screenshots/premium/release/after/report.jpg) |
| Каталог | ![Каталог в 1.0](../../screenshots/premium/release/before/catalog.jpg) | ![Каталог в 2.0](../../screenshots/premium/release/after/catalog.jpg) |
| Меню заезда | ![Меню заезда в 1.0](../../screenshots/premium/release/before/lobby.jpg) | ![Меню заезда в 2.0](../../screenshots/premium/release/after/lobby.jpg) |
| Главный экран | ![Главный экран в 1.0](../../screenshots/premium/release/before/home.jpg) | ![Главный экран в 2.0](../../screenshots/premium/release/after/home.jpg) |

Мотоциклы [vinish.dev](https://vinish.dev/free-3d-models/motorcycles), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Адаптированы материалы, графика и анимация. [Остальные ресурсы](../../ASSETS.md).

## Архив · Portfolio Edition 1.0

Снимки сделаны в работающем приложении через Playwright в Chrome 157.0.8103.79. На компьютере использован размер окна 1440 × 810. Каталог и итог курса сняты целиком по границе панели при 1440 × 1950. Сенсорный экран эмулирован в 390 × 844. [Камеры и моменты](frames.json) · [Протокол](../../TEST_REPORT.md).

## Выбор режима

![Главное меню](images/home.jpg)

[О проекте](images/info.jpg) · [Гараж](images/garage.jpg) · [Действие на телефоне](images/phone.jpg)

![Выбор маршрута](images/routes.jpg)

## Три полных заезда

Кадры на трассе получены в движении. Время и оставшееся расстояние видны на игровом интерфейсе. Кнопки выбора используют отдельные кадры 3D-сцен со скрытыми приборами.

| Альпийский перевал | Золотая осень | Северный перевал |
| --- | --- | --- |
| ![Мост](images/alpine.jpg) | ![Осенний лес](images/autumn.jpg) | ![Снежные склоны](images/north.jpg) |
| [Финиш 8,4 км](images/finish-alpine.jpg) | [Финиш 6,72 км](images/finish-autumn.jpg) | [Финиш 7,488 км](images/finish-north.jpg) |

### Визуальный стенд после правки берега и перил

[Деревянный мост, 987 м](images/season-bridge.jpg) · [Осеннее озеро, 2640 м](images/season-lake.jpg) · [Зимний склон, 3670 м](images/season-frost.jpg). Фиксированные позиции из tests/scenery.mjs, туристический мотоцикл, камера следования, Chrome 1440 × 810. Эти кадры дополняют полные заезды выше.

## Дорожная стратегия мотоциклиста

[Полный каталог](images/catalog.jpg) · [Выбор действия](images/001-question.jpg) · [Разбор](images/001-report.jpg) · [Сравнение](images/002-comparison.jpg) · [План](images/003-plan.jpg) · [Итог курса](images/results.jpg)

| Урок | Сцена | Урок | Сцена |
| --- | --- | --- | --- |
| 01 · Перекрёсток | ![Фургон](images/001-rider-view.jpg) | 02 · Парковка | ![Дверь](images/002-motion-hold.jpg) |
| 03 · Дистанция | ![Выбоина](images/003-motion-accelerate.jpg) | 04 · Покрытие | ![Рельсы](images/004-motion-hold.jpg) |
| 05 · Грузовик | ![Правый поворот](images/005-plan-view.jpg) | 06 · Поток | ![Интервал](images/006-motion-accelerate.jpg) |
| 07 · Обгон | ![Поворот налево](images/007-motion-hold.jpg) | 08 · Двор | ![Выезд](images/008-motion-hold.jpg) |
| 09 · Переход | ![Автобус](images/009-motion-hold.jpg) | 10 · Торможение | ![Стоп-сигналы](images/010-motion-late.jpg) |

![Один момент с высоты](images/005-plan-view.jpg)

[Сценарий записи на 75 секунд](DEMO.md)
