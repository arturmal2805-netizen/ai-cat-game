# V20 interior and V21 travel implementation tracker

2026-11-28. Additive to V19, V19.1 and V19.2. No release claim.

Primary visual reference: latest user supplied pink Jelly / collection wall / white giant image. Keep underwater context. Never use concept art as actual game evidence. Existing physics mesh and IDs retained. No building geometry or world scale changes.

## V20 requirements

- **PARTIAL / IMPLEMENTED BASELINE** — 2. КРИТИЧЕСКОЕ ПРАВИЛО — НЕ ТРОГАТЬ ДРУГИЕ ЛОКАЦИИ
- **PARTIAL / IMPLEMENTED BASELINE** — 3. КАК ИСПОЛЬЗОВАТЬ ФОТОРЕФЕРЕНС
- **PARTIAL / IMPLEMENTED BASELINE** — 4. ПРЕДВАРИТЕЛЬНЫЙ ТЕХНИЧЕСКИЙ АУДИТ
- **PARTIAL / IMPLEMENTED BASELINE** — 5. ОСНОВНАЯ ПРОБЛЕМА — СЛИШКОМ ПРОСТОЙ ВИЗУАЛЬНЫЙ УРОВЕНЬ
- **PARTIAL / IMPLEMENTED BASELINE** — 6. НОВАЯ ЦВЕТОВАЯ ПАЛИТРА
- **PARTIAL / IMPLEMENTED BASELINE** — 7. ПЕРЕРАБОТКА ПОЛА
- **PARTIAL / IMPLEMENTED BASELINE** — 8. КОЛЛЕКЦИОННЫЕ СТЕЛЛАЖИ
- **PARTIAL / IMPLEMENTED BASELINE** — 9. ГЛАВНАЯ ВЫВЕСКА — MEGA SQUISH COLLECTION
- **PARTIAL / IMPLEMENTED BASELINE** — 10. ГЛАВНЫЙ ПРОЗРАЧНЫЙ РОЗОВЫЙ СКВИШ
- **PARTIAL / IMPLEMENTED BASELINE** — 11. КЛЮЧЕВОЕ ТРЕБОВАНИЕ — ФИЗИКА ПРОЗРАЧНОГО СКВИША
- **PARTIAL / IMPLEMENTED BASELINE** — 12. ПЛАТФОРМА ГЛАВНОГО СКВИША
- **PARTIAL / IMPLEMENTED BASELINE** — 13. БОКОВЫЕ ПОДИУМЫ
- **PARTIAL / IMPLEMENTED BASELINE** — 14. ОГРОМНЫЙ БЕЛЫЙ СКВИШ НА ЗАДНЕМ ПЛАНЕ
- **PARTIAL / IMPLEMENTED BASELINE** — 15. ВЕРТИКАЛЬНОЕ НАПОЛНЕНИЕ
- **PARTIAL / IMPLEMENTED BASELINE** — 16. ДЕКОРАТИВНЫЕ БАННЕРЫ CHICHI
- **PARTIAL / IMPLEMENTED BASELINE** — 17. РАСТЕНИЯ И ЦВЕТОЧНЫЙ ДЕКОР
- **PARTIAL / IMPLEMENTED BASELINE** — 18. МАЛЕНЬКИЕ СКВИШИ ДОЛЖНЫ ВЫГЛЯДЕТЬ КАК КОЛЛЕКЦИОННЫЕ ПРЕДМЕТЫ
- **PARTIAL / IMPLEMENTED BASELINE** — 19. УЛУЧШЕНИЕ АРХИТЕКТУРНОГО ОСВЕЩЕНИЯ
- **PARTIAL / IMPLEMENTED BASELINE** — 20. БЛИКИ, BLOOM И ОТРАЖЕНИЯ
- **PARTIAL / IMPLEMENTED BASELINE** — 21. ПОВЫШЕНИЕ КАЧЕСТВА ГЕОМЕТРИИ
- **PARTIAL / IMPLEMENTED BASELINE** — 22. ДЕСЯТЬ ТЕМАТИЧЕСКИХ ЗОН
- **PARTIAL / IMPLEMENTED BASELINE** — 23. КОТИКИ И ЖИВАЯ АТМОСФЕРА
- **PARTIAL / IMPLEMENTED BASELINE** — 24. СИСТЕМА ФИЗИКИ ИЗ V19
- **PARTIAL / IMPLEMENTED BASELINE** — 25. ОПТИМИЗАЦИЯ ПРОИЗВОДИТЕЛЬНОСТИ
- **PARTIAL / IMPLEMENTED BASELINE** — 26. КОНКРЕТНАЯ ПОЭТАПНАЯ РЕАЛИЗАЦИЯ
- **PARTIAL / IMPLEMENTED BASELINE** — 27. ОБЯЗАТЕЛЬНАЯ СВЕРКА С РЕФЕРЕНСОМ
- **PARTIAL / IMPLEMENTED BASELINE** — 28. НЕ ИЗМЕНЯЙ КАМЕРУ РАДИ КРАСИВОГО СКРИНШОТА
- **PARTIAL / IMPLEMENTED BASELINE** — 29. СИСТЕМА ПРОВЕРКИ ПРОГРЕССА
- **PARTIAL / IMPLEMENTED BASELINE** — 30. ЗАПРЕЩЁННЫЕ УПРОЩЕНИЯ
- **PARTIAL / IMPLEMENTED BASELINE** — 31. ФИНАЛЬНЫЕ ТЕСТЫ
- **PARTIAL / IMPLEMENTED BASELINE** — 32. ФИНАЛЬНАЯ ВИЗУАЛЬНАЯ ПРЕЗЕНТАЦИЯ
- **PARTIAL / IMPLEMENTED BASELINE** — 33. КРИТЕРИИ ПРИЁМКИ
- **PARTIAL / IMPLEMENTED BASELINE** — 34. ИТОГОВОЕ УКАЗАНИЕ

## V21 requirements

- **IMPLEMENTED BASELINE / COVERAGE QA** — 1. ГЛАВНАЯ ЗАДАЧА
- **IMPLEMENTED BASELINE / COVERAGE QA** — 2. СТРОГИЕ ОГРАНИЧЕНИЯ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 3. ПРИНЦИП ИНТЕГРАЦИИ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 4. НОВАЯ ЛОГИКА ОТПРАВКИ КОТИКА
- **IMPLEMENTED BASELINE / COVERAGE QA** — 5. КАК ДОЛЖЕН ВЫГЛЯДЕТЬ ПОРТАЛ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 6. АНИМАЦИЯ ИСЧЕЗНОВЕНИЯ КОТИКА
- **IMPLEMENTED BASELINE / COVERAGE QA** — 7. СКОРОСТЬ СИСТЕМЫ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 8. ОСОБЫЙ МАРШРУТ — WAREHOUSE И СУБМАРИНА
- **IMPLEMENTED BASELINE / COVERAGE QA** — 9. ТЕЛЕПОРТАЦИЯ НА БАТУТ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 10. ТЕЛЕПОРТАЦИЯ В SPA
- **IMPLEMENTED BASELINE / COVERAGE QA** — 11. ТЕЛЕПОРТАЦИЯ В ТРЦ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 12. ТЕЛЕПОРТАЦИЯ В РЕСТОРАН И НА НАБЕРЕЖНУЮ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 13. ТЕЛЕПОРТАЦИЯ В ЛЮБУЮ ДРУГУЮ ЛОКАЦИЮ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 14. УНИКАЛЬНЫЕ ТЕМЫ ПОРТАЛОВ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 15. МНОЖЕСТВО КОТИКОВ ОДНОВРЕМЕННО
- **IMPLEMENTED BASELINE / COVERAGE QA** — 16. КОНТАКТЫ, КОЛЛИЗИИ И БЕЗОПАСНОЕ ПОЯВЛЕНИЕ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 17. УПРАВЛЕНИЕ AI И СОСТОЯНИЯМИ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 18. ПОВТОРНЫЕ КОМАНДЫ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 19. ИНТЕРФЕЙС
- **IMPLEMENTED BASELINE / COVERAGE QA** — 20. КАМЕРА
- **IMPLEMENTED BASELINE / COVERAGE QA** — 21. ОПТИМИЗАЦИЯ ПОРТАЛОВ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 22. СОХРАНЕНИЕ СОСТОЯНИЯ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 23. АВТОМАТИЧЕСКОЕ ТЕСТИРОВАНИЕ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 24. РЕЕСТР ПОКРЫТИЯ ВСЕХ ЛОКАЦИЙ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 25. ПОРЯДОК РЕАЛИЗАЦИИ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 26. НЕ ЗАСТРЕВАЙ НА ОДНОМ ПОРТАЛЕ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 27. ФИНАЛЬНЫЕ КРИТЕРИИ ПРИЁМКИ
- **IMPLEMENTED BASELINE / COVERAGE QA** — 28. ФИНАЛЬНОЕ УКАЗАНИЕ

## Current audit

Existing sending owners: world.perform / performResident, leisure runtime, MallWorld.start/startReady, ResortSpaWorld.startReady/call/invitations, WaterfrontWorld.invite/startReady, WarehouseWorld.invite/startReady. Registry and four native owners are implemented; see checkpoint and generated coverage. Generic native coverage remains pending; must not silently skip an owner. Existing Warehouse has actual bounded three-boat fleet, real gangplanks and pressure doors. Preserve these.

Space request: general manual jump native PC VERIFIED (20 tests and actual keyboard/airborne/release frames under docs/qa/2026-11-28/chichi-space), separate from venue transport; exact camera/walker source hashes preserved in protection manifest.

## V22 additive dynamic physics

Full exact request: [V22](specifications/warehouse-dynamic-physics-v22-2026-11-28.md). Adds time-dependent local material state, static load vs impact, 3 distinct Slime modes, bounded physical immersion, contact age/history, real 0/.2/.5/1/2/4/6/10s game frames, 3 impact levels, material audio and real depth/time plots. Existing main pink is Jelly, not liquid Slime. Keep all previous work and finished jump/camera.

- **PARTIAL / IMPLEMENTED BASELINE** — 1. ГЛАВНАЯ ЦЕЛЬ
- **PARTIAL / IMPLEMENTED BASELINE** — 2. НЕ ТРОГАТЬ СУЩЕСТВУЮЩИЙ МИР
- **PARTIAL / IMPLEMENTED BASELINE** — 3. ГЛАВНОЕ ИЗМЕНЕНИЕ — TIME-DEPENDENT DEFORMATION
- **PARTIAL / IMPLEMENTED BASELINE** — 4. НЕ ПУТАЙ ПРУЖИНУ, ПЕНУ И ВЯЗКУЮ ЖИДКОСТЬ
- **PARTIAL / IMPLEMENTED BASELINE** — 5. СОЗДАЙ DYNAMIC MATERIAL PROFILE V2
- **PARTIAL / IMPLEMENTED BASELINE** — 6. ОСНОВНОЙ ЦИКЛ ФИЗИКИ
- **PARTIAL / IMPLEMENTED BASELINE** — 7. РАЗДЕЛИ СТАТИЧЕСКУЮ НАГРУЗКУ И УДАРНЫЙ ИМПУЛЬС
- **PARTIAL / IMPLEMENTED BASELINE** — 8. СИСТЕМА CONTACT AGE
- **PARTIAL / IMPLEMENTED BASELINE** — 9. TIME-DEPENDENT CREEP SOLVER
- **PARTIAL / IMPLEMENTED BASELINE** — 10. SLIME — DEEP IMMERSION SYSTEM
- **PARTIAL / IMPLEMENTED BASELINE** — 11. ФИЗИЧЕСКАЯ ПОДДЕРЖКА ПРИ ПОГРУЖЕНИИ
- **PARTIAL / IMPLEMENTED BASELINE** — 12. НЕЗАВИСИМЫЕ РЕЖИМЫ СЛАЙМА
- **PARTIAL / IMPLEMENTED BASELINE** — 13. JELLY — IMPACT, WOBBLE & STATIC EQUILIBRIUM
- **PARTIAL / IMPLEMENTED BASELINE** — 14. MEMORY FOAM — PRESSURE HISTORY
- **PARTIAL / IMPLEMENTED BASELINE** — 15. CLOUD — EXTREME SOFT COMPRESSION
- **PARTIAL / IMPLEMENTED BASELINE** — 16. BUTTER — PLASTIC DEFORMATION OVER TIME
- **PARTIAL / IMPLEMENTED BASELINE** — 17. CRUNCHY — PRESSURE-SENSITIVE FILLER
- **PARTIAL / IMPLEMENTED BASELINE** — 18. ДИНАМИЧЕСКАЯ ГЛУБИНА ПОГРУЖЕНИЯ
- **PARTIAL / IMPLEMENTED BASELINE** — 19. CAT BODY DEFORMATION COUPLING
- **PARTIAL / IMPLEMENTED BASELINE** — 20. АНИМАЦИЯ ВЫХОДА ИЗ ГЛУБОКОГО СЛАЙМА
- **PARTIAL / IMPLEMENTED BASELINE** — 21. ПЕРЕНОС ВЕСА МЕЖДУ ЛАПАМИ
- **PARTIAL / IMPLEMENTED BASELINE** — 22. НЕЛИНЕЙНАЯ РЕАКЦИЯ НА СИЛУ ПРЫЖКА
- **PARTIAL / IMPLEMENTED BASELINE** — 23. CONTACT AREA EVOLUTION
- **PARTIAL / IMPLEMENTED BASELINE** — 24. ДЕФОРМАЦИЯ ОБЪЁМА И МАССЫ
- **PARTIAL / IMPLEMENTED BASELINE** — 25. НЕ ДОПУСКАЙ БЕСКОНЕЧНОГО ПРОВАЛИВАНИЯ
- **PARTIAL / IMPLEMENTED BASELINE** — 26. ФИЗИКА ВНЕШНЕГО МЕША
- **PARTIAL / IMPLEMENTED BASELINE** — 27. SHADER RESPONSE
- **PARTIAL / IMPLEMENTED BASELINE** — 28. ЗВУКОВОЙ ОТКЛИК
- **PARTIAL / IMPLEMENTED BASELINE** — 29. AI-ПОВЕДЕНИЕ НА МЯГКИХ МАТЕРИАЛАХ
- **PARTIAL / IMPLEMENTED BASELINE** — 30. ТЕСТЫ ДЛИТЕЛЬНОГО СТОЯНИЯ
- **PARTIAL / IMPLEMENTED BASELINE** — 31. ТЕСТЫ СИЛЫ ПРЫЖКА
- **PARTIAL / IMPLEMENTED BASELINE** — 32. ТЕСТЫ ПОЗЫ КОТИКА
- **PARTIAL / IMPLEMENTED BASELINE** — 33. DEBUG PANEL — DYNAMIC DEFORMATION
- **PARTIAL / IMPLEMENTED BASELINE** — 34. REFERENCE VALIDATION
- **PARTIAL / IMPLEMENTED BASELINE** — 35. ПРОИЗВОДИТЕЛЬНОСТЬ
- **PARTIAL / IMPLEMENTED BASELINE** — 36. ПОРЯДОК РЕАЛИЗАЦИИ
- **PARTIAL / IMPLEMENTED BASELINE** — 37. КРИТЕРИИ ПРИЁМКИ
- **PARTIAL / IMPLEMENTED BASELINE** — 38. САМОЕ ГЛАВНОЕ ТРЕБОВАНИЕ

Current physics audit: integrated e646a6b (agent075c3ca4). V2 profiles, actual local material-node creep/plastic history, physical static paw/body weight, separate one-shot landing impulse and history transfer across LOD are implemented. CPU50/50 plus focused9/9 pass on agent branch; parent combined94/94PASS. Three Slime modes use distinct bounded rheology; ultra displaced-contact-volume is an artistic cross-section proxy, NOT a full fluid solver. Native temporal images/true deep limb wrapping/full adhesive exit/COM load transfer/audio/AI/global regression remain OPEN.

## V21 implementation checkpoint

Shared CatTeleportationSystem + 12 pooled cat-head portals + real destination adapter helpers implemented. Five core tests cover token cancellation, negative floors, group separation, changing support, safe snapshots, no particle buffer uploads. Four-owner actual-game baseline archived in docs/qa/2026-11-28/cat-teleport/owner-handoff. World generic commands wired, but generic native coverage and gather/moveResident/autonomous preliminary travel remain OPEN. Initial complete venue registry + free hero SPA retention added after that run; not yet native verified. Source-preservation pins updated only for explicitly authorized transport/command files; all model/exterior/economy/save pins remain unchanged. Full generated catalogue/remaining gaps: CAT_TELEPORT_DESTINATION_COVERAGE.md.

## Integrated continuation checkpoint

Parent bf763498 (remote verified): V22 constitutive baseline + V21 generic/recall/drop ownership dispatch, safe save projection and followed-camera rebasing integrated. Source and intermediate real-game evidence stored; no publication or reference parity claim.

V20 Pass1: owned HDR/material/floor/shelf/podium refinements and2220 unchangedcollectibles implemented. Repeated actual before/after11/14views archived in docs/qa/2026-11-28/squish-v20/pass1. IMPORTANT: later found QA pause wrapper blocked internal PMREM conversion and even mapreadback; these old lighting captures are rejected as acceptance proof. Corrected gate must permit offscreen/internal passes and fresh browser regenerate cache. New actual-capture verification running. Production lighting has not been shown faulty by that diagnostic.

V21 dispatch: ea5dec9+d9850d9,69 agent CPU/Worker tests +Node22 build PASS. Recall and moveResident now shared portal, deferred greeting after real arrival; generic cold preparation/token cancellation/current native service entry; dynamic placed IDs and lost-support failure; transient save projection. Parent preserves asynchronous Warehouse invite .result, Waterfront manual request after arrival, and instantDispatch removes preliminary leisure flight. 48-operation cap and Warehouse departure safe wait remain; full native generic/group/phone/cold-save not yet verified.

V22 limitations: vertical scalar constitutive history within actual volumetric cage, not full3D viscous tensor/fluid; native immersion calibration/limb wrapping/automatic deep body transition unfinished. Sticky withdrawal is bounded resistance with existing real strands, not verified full9-stage exit. Existing equal planted-paw shares remain, COM transfer pending. No new material audio or AI choreography claimed.

## Native verification update — 2026-11-28

Current integrated source85c1027; PR22. This publishes a verified interactive baseline,
not a declaration that every artistic/advanced fluid requirement above is accepted.
All requirements remain listed and the explicit limitations below stay open.

V22 actual native temporal PASS: all5 materials, original createCat rig/four actual
skinned paws, continuous fixed60 staticweight83.385N, every0/.2/.5/1/2/4/6/10s load
and .2/.5/2/6/10s recovery.65real images + actual depth/time graph and exact source
archived in docs/qa/2026-11-28/squish-v22/native-temporal. Jelly remains .1223m at2/10s;
Foam .1311→.2307, Slime .0875→.2513, Butter .0403→.1255, Cloud .2189→.4468m.
No synthetic height curve; native paws on actual triangles, positive cage/noGLfaults.
These are developerbench states, not proof of every production hero/AI transition.

V20 actual standalone final14 views PASS, including every10 authored UI camera
verified against actual selected toy target (with authored -2mZ offset), overview,
3 explicit developer close views. All2220 placements/10anchors preserved.3newSlime
modes select the SAME existing mesh; real WebAudio gesture unlock/mute/max4voices
PASS. Actual audible listening and physical-phone/MacFPS are not established.
Corrected final output /workspace/qa/squish-v20-decor-final pending archive. The
combined post-temporal interior shots are REJECTED: developer override persisted;
that is why standalone camera-target assertions now accompany every sector frame.

Queue now accepts384bounded pendingoperations;12visualslots unchanged.129cat CPU
completion/spacing PASS. Nativecandidatequeries4038→258 after checking visualpool
availability first; no per-frame search for every waiting cat. Repeated same-island
commands clear only selected stale records and skip old physical capture atcommit;
55parent command/queue/save/purchase/protection/jump tests PASS. Saveformat, shared
merge rules, originalcatgeometry/exterior/coins/diamonds/inventory remain unchanged.

Complete CI3shards+test PASS at6e1cd3f; current85c1027 CI running. Local full1334tests
had1329PASS and5failures:4missing sparse historical fixture paths and1old pin guard
for explicit Space evolution. Exact historical Gitbytes restored; all17fixturecases
and19controller/protection cases rerun PASS. Do not rewrite the original log as a
single allPASS run. Newmostcurrent fullCI is required before merge/publication.

StillOPEN: reference image parity (soft reflected floor/material atmosphere/collectible
variety remain visibly behind the supplied art), full3Dfluid wrapping, nativecalibrated
ultrabuoancy, COMweightshift, complete9stage stickyexit, everypose/impactlevel/full
video/AI/audio acceptance and physicaldeviceFPS. Existing exact V19tracker remains
mandatory. Neither CI nor nativepass means the user visually approved this work.

## Final release-candidate correction — 2026-11-28

Camera rebase is integrated at49c5038: actual production 120m transfer keeps
follow distance2.4575–2.4715m. Four owners, five-resident recall/latest-command
replacement, generic hero/resident send and safe save projection native PASS.
Full source49c5038 CI3shards/build/Wrangler dry-run PASS. PR deploy/pages skips
are expected; publication is still pending and must be verified on main.

All65 real phone temporal states now PASS in addition to65PC. Exact mobile,
production portal/camera/generic and corrected same-camera BEFORE evidence is
remote-verified on codex/squish-final-native-evidence at474ede6c2694be971a70d0182380d64206034c99.
Phone emulation is not a physical-device FPS measurement. Art comparison remains
visibly short of the supplied reference; all advanced limitations above remain.

Production native manual review found the visible .472m sector platform absent
from navigation.77caeca adds query-only meshes sharing the exact original20 low
cylinder cap geometries/materials/matrices, bounded nearby triangle queries and
.012m foot clearance. Rendering/geometry/exterior/ten anchors unchanged. AI ground
approach/exit and safe manual release now use this real static support. Existing
toy release/9.81 flight and global controller remain unchanged.16 integrated
platform/manual/art/decor tests PASS; final production input rerun pending.
The audit chooses actual native WASD toward the toy from the authored exit yaw,
rather than assuming S always faces the target. No actor/camera placement hack.

Production manual PC source50818fa now PASS: actual origin portal/original
submarine/doors, native pointer press/recovery, AI handoff, real S+D/Space
4.48695m rise above raised platform, actual Jelly landing with4contacts and
max paw/support error.000769m, then safe Return. No coordinate mutation.
Evidence /workspace/qa/squish-v22-production-manual-supported.
Follow-up6feddfc fixes a measured three-frame AI exit clip into the raised cap:
only first exit-frame landing Y is queried before caching the original ballistic
arc. Same XZ/launch formula/9.81 gravity; no late upward floor correction.
Actual geometry/trajectory second-difference regression and omitted-callback
compatibility PASS. Final production phone run includes this follow-up.

## Reference polish continuation — 29 November2026

Published2828973 baseline retained. New work branchcodex/warehouse-reference-polish
fromexactmain; no older worktree reset. PassA candidate adds one shared static
256x128RGBA diffuse irradiance atlas from EXISTING10sector shelf strips/goldrims,
plus vertical white panels in the SAME owned HDR. Composed per-material lighting
keeps all global lights/environment/renderer untouched, no extra draw/RT and no
per-frame texture upload. Pearl floor uses stronger low-roughness clearcoat.
Actual GPU comparison pending; analytic localbounce is NOT raytracing/reflectedimage.
14initial architecture/navigation/detail tests PASS. Native COM load transfer and
actual Jelly shell/bubble optical ordering are independent parallel drafts.
Full reference parity still OPEN. This checkpoint is WIP, not published.

PassA actualnative3closeviews atcc2659e: shader/HTTP/actualcameraPASS, artistic
CHANGES_REQUIRED. Jellyrealbubbles/translucency improved; floor showedbroadwhite
HDRreflectionpatches; original giantbodyUVseamnormals visiblyfaceted. Exactsource
PNG/JSON/bundle andexplicitreview remoteevidence dcf7ac4998abd8809e1de5743956d6d9e9152b05
under docs/qa/2026-11-29/reference-polish/pass-a (evidencebranchonly).
PassB corrects addedbounce toBRDF_Lambert(material.diffuseColor), respecting
metalness; reducesfloorIBL/roughnessovershoot andbroadsoftboxenergy, raisesJelly
absorptionboundedly.740crown/bow/starcharms joinexistingmaterialbatches; original
2220body/smilevertices/indices/instanceposes/colours hash-identical to2828973.
7preservation/optics/lighttestsPASS; initialstarindexbatchmismatchcaughtbytests
andfixedBEFOREbrowserrun. True giantnormaltransport andnativeadhesiveexit drafts
remainisolated; nofakeverifiedclaim untilactualnewimages/tests.

PassC/D native close-up review (29 November): continuous enlarged torso removes
the intersecting belly/head crescent, while the giant continues to cast its floor
shadow without receiving hard roof-rib bands. Floor reflection intensity was
reduced and a derivative-antialiased pearl tile/grout shader added. Jelly now has
broader softbox highlights and stronger bounded absorption; actual shell and all
32 inclusions remain unchanged/contained. Native visual comparison improves on
PassA but remains CHANGES_REQUIRED: the room and plush/glass materials still lag
the supplied high-detail reference. See local review artifacts
/workspace/qa/squish-polish-pass-d and do not claim 1:1 parity.

Focused post-edit unit coverage19/19 PASS (giant geometry/contact, jelly shell,
room lights, COM support, real slime adhesion at the 16-contact cap). Real browser
advanced scenario12/12 PASS across actual butter rest/press/crack/fracture/reset
and slime rest/stretch/release/twist/merge/split; GL/HTTP errors0. Full native
65-frame temporal evidence from the released profile is not a replacement for
every updated visual/material/device path. Browser profile-panel UI revalidation
and PR CI/Pages required before publishing.
