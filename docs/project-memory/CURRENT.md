# Текущий статус

## Активная работа: V23.1 Squish Warehouse, 2026-11-30

Каноническая память `codex/ocean-recovery-memory` сообщает, что последний
проверенный live main — **2828973a15de1c17dbcfb4376a822038a51b345b**.
Текущая доработка ведётся отдельно в `/workspace/chichi-squish-polish`, ветка
`codex/v23-squish-physics`. Проверенный remote checkpoint исходников:
**80420db8c08c673d8a2bfc9f2cd27a88595d6107**. Ни этот checkpoint, ни
следующие QA-документы не опубликованы на Pages.

Шесть материалов проходят Node22 unit/regression проверки (последний проход
15/15 Slime/native-paw/камера после последней правки, ранее 18/18 Cloud/физика/контакт/камера и 38/38 управление/адгезия/LOD/residency).
Шесть материалов прошли нативный Chromium проход с оригинальной моделью кота,
60 Hz нагрузкой и фиксированными камерами, а также четыре scripted action
состояния каждый. Jelly дополнительно прошёл отдельный браузерный тест волны:
первое приземление сохраняет 4/4 контакта; более сильная версия, потерявшая
контакт, отклонена и архивирована. Cloud получил ограниченный неровный нижний
контур и согласованный с ним ворс; первая версия закрыла глаз и была отклонена.
Новый вариант прошёл статическую и четырёхэтапную проверку в браузере, но
изменил только около 1% кадра игрушки и остаётся далеко от референса.
Slime: три существующие физические нити утолщены с 0,06 до 0,12 м при
сохранении натяжения, отрыва и уменьшения радиуса при растяжении. Фронтальный
браузерный сценарий прошёл 4 состояния; в области нитей изменилось 12,43%
пикселей без роста числа вызовов отрисовки. Дополнительная плёнка была
отклонена как почти невидимая и более дорогая. Реальный выход лапы в браузере
ещё не снят; подробности — `docs/qa/2026-11-30/v23-slime-strand-visibility/`.
Перед релизом требуется
завершить player flow impact/second impact, визуальную сверку с предоставленным JPG,
проверку производительности на устройстве игрока и прочие критерии V23.1.
Исходные байты JPG не смонтированы; честные отличия и текущие кадры —
`docs/CHICHI_V23_REFERENCE_COMPARISON.md`. Не объявлять V23 принятым или
опубликованным по успешным unit тестам.

## Исторический снимок ниже — 2026-11-18

Обновлено **2026-11-18, Europe/Kiev**. История: [архив](history/CURRENT-before-handoff-2026-11-18.md).

## Последняя подтверждённая публикация

**827e3708979cb95c4675e38caf6354364c733b64**, origin/main.
[Игра](https://arturmal2805-netizen.github.io/ai-cat-game/?v=827e370),
[workflow44305576620](https://github.com/arturmal2805-netizen/ai-cat-game/actions/runs/44305576620):
полный test/deploy/pages SUCCESS; сервер/release/sharedsaves проверены CI.
HTTP2026-11-18T12:53:03.520067+00:00: одно приложение, реальные JS/CSS совпали.
JS5681cfb381526eddc877a80448535fecf0272a52c95da9744ad8edfd43a44be2;
CSSeb9e72f520559ea58aefb78c10bbe4c2990e345caff015428b04e81f6ed141d2.
Прямой Worker/api/status из этой среды: HTTP-tunnel403; не ошибка токена,
не свидетельство отказа игровогоAI. Прямую проверку не считать выполненной;
release/sharedsaves подтверждены соответствующим успешным шагом CI.
[Квитанция](../qa/2026-11-18/ai-context-publication/live-verification.json).

Релиз только упаковывает повторяющиеся строки AI-запросов; число вызовов,
котики/данные, схемы ответов/валидация/бюджеты сохранены. На147котиках текст
плана19281→15620символов; карьеры5734→4090; вечер+покупки+семьи30661→21175.
Это символы/байты, не измеренные токены/стоимость/latency. ПлатныйQAневызывался.
Публичная карта/JS/CSS прежние39148734bd3f4a0265a6ec9aff8ab4b41f36c0b4.
Проходы/двери опубликованы3914873; переднее дно+46м — e8ab6ffc24453e1e3ead9acf5190f90acff88730.

## Кандидат публикации SPA — подготовка, ещё НЕ опубликован

Исходники **a8ea3753c44068cb6940b21e7f0796c5394a4282**, remote
**codex/underwater-spa-resort**, /workspace/chichi-underwater-spa-resort.
Релиз готовится отдельно: /workspace/chichi-spa-functional-publication,
codex/spa-functional-publication, merge актуального main827e370 и SPA.
Runtime public/server/shared-world при слиянии идентичен проверяемому SPA:
конфликтовали ТОЛЬКО3 add/add документа ai-context-compact. Опубликованные
измерения сохранены в прежнем каталоге, SPA в ai-context-compact-spa-wip.
Один app script; Node22 build, cat model bytes прежние.

Native PASS: реальный причал→боковой проход→лифт→массаж→лифт→причал→SQLite;
11dry+3wet процедуры на отдельных фикстурах с общими receipts/балансами;
холодная перезагрузка при Y=-65.05: точная высота/закрытые двери, настоящий
подъём/выход, World release и второй reload без списания. Source snapshots/
bundles/PNG/logs: docs/qa/2026-11-18/resort-spa/native-{shore,furnished,cold-reload}.
4native-contact/recovery unit cases PASS; full CI44337958092 на0c73207 идёт.
Телефон:14процедур/SQLite PASS, дополнительный UI test прерван из-за неверного
фокуса острова в QAпослеreload; итоговый focused held-touch test новой компактной
панели идёт отдельно, не повторяет все14циклов. Финальный release CI ещё требуется.

Реализованы14зон/3уровня/9водныхобъёмов,6массажныхкабинетов,6стеклянных
кабан, сакура/фонари/мебель/садовыекаскады на sharedwater; отдельная камера/
inspection, лестницы/pressureglass/полный радиус. Поддержка native тела/лап
на лежаке проверена настоящими skinnedvertices, не числами reaction.

Это ПЕРВЫЙ ФУНКЦИОНАЛЬНЫЙ ЭТАП SPA, НЕ полный референс/84готовых действия.
Остаются подробный groomingstaff/социальныепарныепроцедуры/сауна/звуки,
все84фазы, mid-procedure/water reload, общий автономный multi-cat/phone tour,
marinekeepout/artistical detail и сравнение с референсом/performance.
Пользователь требует публиковать проверенные этапы быстрее. Не добавлять
новую художественную работу в этот выпуск. Не объявлять окончательную
готовность или Mac/iPhone FPS. Main/live всё ещё827e370, пока не подтверждены
финальный workflow и actualassets. Старые worktrees сохранены; никаких
платных AI QA вызовов. Диагностика только по?profile=1 и скрывается послезакрытия.

## Проверенная независимая резервная копия R10

[Архив/инструкция/квитанции](https://github.com/arturmal2805-netizen/ai-cat-game/tree/archive/project-memory-2026-11-18-r10/backups),
commit **e38a822797b3a9c970c85ff5826f7b338fb35831**.263669636байт в6частях; общийSHA256
1ddb1c75b512a5e2c55c724947e4a870d5b675d7fdcd5267b0ef5deadefd683c.
Снова скачан сGitHub безlocalalternates; SHA256/всеpartbytes совпали.
В новомGitrepo восстановлены30/30worktrees: HEADdiff/indexdiff/status/files exact.
Только тестовыекопии удалялись после проверки; оригинальные деревья не тронуты.
Fresh restoredSPA4adcbd3: npmci/Node22.23.5 и19targetedtests PASS.
Backupинкрементальный: требует39148734bd3f4a0265a6ec9aff8ab4b41f36c0b4.
Не fullGit; ignoreddeps/caches/liveDB/credentials исключены. LFSfilter не обнаружен
на trackedfiles всех30деревьев. Snapshotпамятиced69e712a7838431a5aec779181c8e11053b88d;
эти финальные квитанции сохранены отдельным последующим doccommit.
[Локальные копии квитанций](../qa/2026-11-18/project-memory-handoff/).

Последняя проверка телефонной кнопки обнаружила конфликт выбора контроллера:
сухой пол SPA ниже моря попадал сначала в submarine.controlChichi. Теперь
реальная поддержка dryfloor проверяется раньше классификации океанской глубины.
Нативный focused held-touch прогон новой версии pending, fullsuite CI0c73207
уже перешёл к wrangler dry-run. Финальный productionCI всё равно обязателен.

Финальные локальные проверки завершены: native-phone-controls PASS — настоящий
held-touch W, >1м движения на сухомполу, submarine controller неактивен,
inspection скрыт, World release. Native14 phone procedures/SQLite такжеPASS
отдельно от последующего aborted QA add-on. Exact snapshots/manifests в
docs/qa/2026-11-18/resort-spa/native-phone-{procedures,controls}.
Test-only CI44337958092 на0c73207 SUCCESS (deploy/pages skipped). Runtime
кандидата идентичен a8ea3753c44068cb6940b21e7f0796c5394a4282; послеmerge
дополнительного изменения runtime нет. Публикация/финальныйworkflow ещёpending.
