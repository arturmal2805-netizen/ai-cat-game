# Current — Butter V24.6 published, 10 December 2026

## Butter V24.8 sculpted paw-local plates, 14 December 2026 — checked WIP

The isolated code branch `codex/butter-v248-sculpted-petals` is pushed at
`2830f46425566be52d935758e47ecd0f6e70a4d2`. Curved wax plates are
longer and smoother, use a coherent outer hinge, and open around the actual
planted paws. The original solver still supports all four paws. Node 22
focused tests passed 19/19; production build and native Chromium temporal
load/release passed. At 10 seconds the native bench showed 8 of 14 local
cells opened, 180 indexed rind triangles removed, 0.347 m peak plate lift,
no WebGL errors and negligible support error on all four paws. Exact source
overlay, compressed QA bundle, screenshots and measurements are in
`docs/qa/2026-12-14/butter-sculpted-petals/` on the code branch.

Visual progress is visible in the normal and close bench cameras, but the
cream bowl remains too pale/uniform and the fracture still does not match
the player's reference. **Do not merge, deploy, claim 1:1 or player approval.**
Production `main` remains V24.6 at
`6e8edb89972e454c3ecf026309d908be4d783aca`.

## Paw-local Butter seams, 11 December 2026 — WIP

The isolated `codex/butter-v247-wax-shell` work branch now gates the rind
furrows and crack shader to regions selected by actual planted paws. The
previous candidate detached patches locally but still painted shader seams
across all 14 potential crown sectors from global cage strain. In the new
native 10-second frame, exactly the 8 opened patches have visible seams;
the other 6 remain clean. Four native paw contacts remain supported, 175 rind
triangles are cut, Node 22 focused tests pass 19/19, production build and
native Chromium temporal load/release pass. Evidence and actual frames are
at `docs/qa/2026-12-11/butter-paw-local-seams/` on the work branch.

The pieces still look too thin and the bowl too harsh compared with the
player's reference. Wider slab and source-mesh-fragment trials made tiles
or sharp shards, so they were rejected. **No production merge or release**;
published V24.6 remains at `6e8edb89972e454c3ecf026309d908be4d783aca`.

## Active Butter V24.7 work, not published

On isolated branch `codex/butter-v247-wax-shell` based on published main
`6e8edb89972e454c3ecf026309d908be4d783aca`, Butter shell fracture is
limited to two nearby patches per planted paw. The released wax vertices now
follow the rendered body mesh, and small actual shell cuts expose the core.
Node 22 targeted tests (19/19) and native Chromium four-paw load/release pass.
At 10 seconds the native bench records eight open patches 0.38–0.52 m from
planted paws, 175 removed source triangles and zero paw support error.

**Visual review still fails the player's reference:** the wax pieces read as
thin scratched parts and the central bowl is too harsh. Do not publish or
claim player approval. Evidence and reproducible build hash are on the work
branch at `docs/qa/2026-12-10/butter-v247-wax-shell/`. The prior V24.6
production remains unchanged.

## Latest release

- Butter V24.6 is **published and verified**, not yet visually approved by the player. Source commit `c7e50971b6408df6d6548c5256b9e2e4bd4d0184`; [PR 36](https://github.com/arturmal2805-netizen/ai-cat-game/pull/36) merged to main `6e8edb89972e454c3ecf026309d908be4d783aca`. Remote main SHA verified.
- [Game](https://arturmal2805-netizen.github.io/ai-cat-game/?v=6e8edb89) and [FPS diagnostics](https://arturmal2805-netizen.github.io/ai-cat-game/?v=6e8edb89&profile=1). The diagnostic query is intentionally consumed after opening the panel.
- Main [Actions run 48504279414](https://github.com/arturmal2805-netizen/ai-cat-game/actions/runs/48504279414) completed successfully: all three test shards, independent test, Worker deploy with release/save verification, and Pages. PR run 48503597795 passed its required test jobs.
- Live Pages HTML/JS/CSS were fetched and checked byte-for-byte against the Node 22 production build. SHA256: HTML `cda276e0ec2fbdd805d2cee08072a49e7bd29afff4f43dbae0cedd33efc8afef`; JS `a0eaa2a7811d7761decb33411766068c918dbc185c8ae50138e701a1b7afc9af`; CSS `6009872ae8865f57fb8d358ee2e71be2eac6ad5bdac240cba496a6664983b2d3`.
- Butter now forms visible geometric furrows around contact, opens shell plates around the bowl and exposes the live deformed cream core. The native four-paw 12-stage loaded sequence and separate release pass; see [V24.6 QA](https://github.com/arturmal2805-netizen/ai-cat-game/tree/main/docs/qa/2026-12-10/butter-v246-reference-stage). No WebGL or HTTP errors in the native capture.
- Remaining artistic gap: shell petals still look somewhat geometric and lighter/flatter than the supplied reference. The 12-stage image is a target, not an identical game render. Mac/phone hardware FPS and audio perception have not been verified for this release. Next work should compare actual in-game frames against the player's Butter reference and refine the curved wax shell/cream boundary without losing four-paw contact or the measured performance budget.

## Historical status — 29 November 2026

## Published and verified

- LIVE main **2828973a15de1c17dbcfb4376a822038a51b345b**.
- [Game](https://arturmal2805-netizen.github.io/ai-cat-game/?v=2828973a).
- Source **462b33b2f6af46d804ae879b4dfa05dbacb83eb5**. NormalPR22 squashmerge,
  noadmin/bypass. Entire root tree **cf1963c7df7370359e7a0a148f3de84e0ed686a2**
  is IDENTICAL for source andmain; publictree4021f79556d501db0669803b73a5bc19e9d0dd0b.
- Exactsource PRfullCI46192566136 PASS. Mainworkflow **46238432684** ALLSIX
  jobsSUCCESS:3testshards,independentbuild/Wranglerdryrun,deploy,pages.
- ActualPagesHTTP200 HTML/JS/CSS are byte-identical to independentNode22 production
  rebuild, checked29Nov07:48UTC. JS34ad57d48ea376ca93d71c6e039e361c8468b95a6cd7d1eeb648f779cd560a54;
  CSS6009872ae8865f57fb8d358ee2e71be2eac6ad5bdac240cba496a6664983b2d3;
  HTMLdee547552a2026dd461ca56147f17c3bd8cf4021db9df390c97b0128623c63a8.
- Exactmain serverfullrelease/header/protocol/configured/cloudSave and isolated
  cloudpurchases/readback/retry verified by SUCCESS normalGitHubActions step.
  ResumedCloud policy blocksWorkerhost andrawActionsloghost: failedlocalCONNECT403
  retainedasUNVERIFIED, no rawbody/unseenloglines/counts invented. AllowedGitHub
  APIfullrun/stepmetadata+exactexecutionsource archived. No policybypass/AIspend.
- Finalremote evidence **232fe5aa90becb3aa06264b3ef555b6424475138**, branch
  `codex/squish-final-native-evidence`: [live receipt](https://github.com/arturmal2805-netizen/ai-cat-game/tree/codex/squish-final-native-evidence/docs/qa/2026-11-29/squish-published),
  actualPNG/source/phone65/productionmanual andfailedattempts preserved.
- Parent source `/workspace/chichi-squish-v16`, codex/warehouse-squish-v16 remains
  frozen at462b33b (onlyuntrackedpycache); do notreset oldworktrees. Evidence
  worktree `/workspace/chichi-squish-final-native-evidence` clean232fe5a.
- Lastpreviousstable541293e remainsimmutablehistory, notcurrentlive. External
  obsoleteWorkersBuild checkFAIL alsoexistedthere; actualActionsallSUCCESS and
  observedPagebytes establishthisrelease. No all-external-checks-green claim.

## Current native verification

Production originalChichi PC source50818fa PASS:
`/workspace/qa/squish-v22-production-manual-supported` and `.log`. Real portal,
original submarine/pressuredoors, pointer press/recovery, AI visit/manual handoff,
actual S+D+Space,4.48695m rise above platform, actual Jelly landing4contacts,
max paw/actualtriangleerror.000769m, safeReturn, noGL/HTTP faults. No actor/camera
coordinate mutation. Final source462b33b adds supported AI exit trajectory below.

Final phone production manual source462b33b PASS, no GPU currently running:
`/workspace/qa/squish-v22-production-manual-phone` and`.log`; bothnativeResultfiles
passed, noJS/HTTP,4actualcontacts, maxpawerror.000552m and4.48695mSpaceheight.
Phone includes final actual-cap AI exit trajectory. EveryoriginalPNG/JSON/source
snapshot/gzipbundle/overlay/log hashed and archived withPCproof below.

Earlier actual native130 temporal frames PASS:65PC +65PHONE for5materials, original
createCat/four skinned paws/83.385N staticweight/fixed60, load0,.2,.5,1,2,4,6,10s
andrelease.2,.5,2,6,10s. Actual2→10s depth: Jelly.1223→.1223m, Foam.1311→.2307,
Slime.0875→.2513, Butter.0403→.1255, Cloud.2189→.4468. Positivecage/noGLHTTP.
These are native developerbench captures, not every production animation.

V20 final14actualviews PASS:10authored UI camera targets+overview+3close, all2220
placements/10anchors unchanged. Source49 containsPC65+14art evidence. Native
3Slime UI shares SAMEgeometry; trusted WebAudio unlock/mute/max4voices PASS.
Actual emittedsound/listening and hardwareFPS unverified. Visualgap vs reference
remains, no1:1 or artisticapproval claim.

Actual portals/camera/generic source49 PASS:
`/workspace/qa/cat-teleport-v22-camera-rebase`; all4owners, five-resident recall,
latestcommandreplacement/safeprojection/save-load/generichero+resident callbacks.
Luna actualSPA -164.988→MallNikefloor2 -156.32→net.7018878. Camera2.4575→max2.4715m
across120m transfer; originalcat/carrierIDs retained.

Separate remoteevidence branch `codex/squish-final-native-evidence` at
**232fe5aa90becb3aa06264b3ef555b6424475138** (remoteverified): phone65, finalproductionportals/camera,
corrected actualsame-camera BEFORE3views, phoneUI, BOTHproductionmanualPC+phone,
16/25CPUlogs underdocs/qa/2026-11-28/squish-v22/production-manual. Parentfinished allarchives afteragentusageLimit, includingbothrejectedattempts andpublishedreceipt. Actual evidenceworktree
/workspace/chichi-squish-final-native-evidence. Do notpush evidenceHEAD toPRsource.

## Latest real bug fixes

-77caeca (agentf644622): original20lowsectorcaps absent fromnavigation. Query-only
meshes reuse EXACToriginalgeometry/material/matrices; boundedtrianglequeries,
0outside/<=10nearbyfootrays, +.012clearance givesA.foot+.472 platform/.402goldlip.
AIapproach/exitgrounding andmanualsafeRelease useactualsupport<=.65step; original
toyrelease/flight/camera unchanged. NO highfurniturecaps ornewrenderdraws.
-6feddfc (agent22deaef): measured3last AIexit descentframes clippedcap by.063/.218/
.377m then snappedup. Exit-only firstframe caches realcapY inexisting9.81flight;
sameXZ/launchformula, noairclamp. Actualgeometry/trajectorysecond-difference/
omittedcallback regressionsPASS. Parent16+25targetedtestsPASS.
-274d342 camera rebase(optional): shifts existing facecamera worldpoint histories
without toggling/restarting.65s transition; nativefollow proof above.
-705c982 commandrepeats clearONLYselected stale catLocations;4explicitappcommits
skipoldposecapture retainingworldsync. No saveformat/sharedmergerule change.
-0af6fa portal visualacquire beforearrival search;129cats allarrive, queries
4038→258, max12effects/384boundedpending.

## Requirements and preserved scope

ExactV16–V22 specs in source `docs/specifications/warehouse-*.md`; mandatory41section
`docs/SQUISH_V19_IMPLEMENTATION_TRACKER.md` and V20/V21/V22 tracker retainallrequirements.
V22 originalpink remainsJelly.343node XPBD volume cage/true localcreep/plastic
histories/physicalstaticweight vs one-shotJ=m*v*(1+e) impact/3Slimerheologies/
localLODhistory/audiooptin are implementedbaseline. Full3Dfluidwrapping/true
buoyancycalibration/COMweighttransfer/full9stageadhesiveexit/everypose/fullcycle
videos/listening/photorealreferenceparity/physicaldevice60FPS remain OPEN.

Ordinarymanual Space:6m/s launch9.81 fixed60/noairdoublejump; venuejump retains
priority. Main walking/camera/obstacle sections hashes protected. Existing400+
model/exterior/economy/savepins preserved; onlyexplicitSpace/V21transport files
authorizedexacthashupdates. No playerworldwrites, no paidAI calls.

## Active continuation after publication

User explicitly requested DO the unfinished visual/complexphysics reference polish.
Do notrepeat publicationcomplete as ifnewtaskwerefinished. Previouspublish2828973
remainsLIVE. Newfreshparent /workspace/chichi-squish-polish, branch
`codex/warehouse-reference-polish`, remoteVERIFIED **cc2659e5145cbee6e67521d78a973a42da78a5dd**.
Alloldworktrees/pycache/userdata preserved. Cone sparsepublic/src/scripts/test/
docsprojectmemory/specifications; reapplyremovesonlyNEWtreeexcludedQA (disk3GBfree).
Node_modules symlinkoriginal. Node22build completed97f10c5; newerfrontendQA compiles
currentexactmodules itself. NoWorkerfunctionalitychange; generatedindexrestored.

ImplementedWIP:97f10c5 one256x128 shared roomirradianceatlas from EXISTING10sector
shelfstrips/goldrims; scopedPBRbouncediffuse/pearlfloor/verticalsoftboxes inSAME
ownedHDR; no globallights/environment/exposure/geometry/draw/RT changes. cc2659e
atlasHalfFloat filterablecoreWebGL2/256KiB, immutabledeterministic/noframeuploads.
Two meaningfulfield/resource/hookcompositiontestsPASS. Analyticirradiance NOT
raytracing or fake reflectedimage. Actualgameappearance mustjudge next.

Agentoptics5f751080→parentd9047f7: actualexistingJellybody/ears frontsurface pass
withoutdepthwrites, physicalthickness/Fresnelabsorption, bubbles→ears→body sort;
noextraresources/RT/passes. Existingbubble21 protruded; narrowauthorized+0.10mY
centerfixpreserves32spherecount/radii; all2016vertices withinACTUALbodytriangles
before/under42N.4testsPASS; nativevisualpending. Body/ear/faceindices/restvertices
unchanged. Exactnote docs/project-memory/warehouse-jelly-optics-2026-11-29.md.

AgentCOM32a4df8e→parent25d5454: cachednativegeometryvolume/boneanatomyCOM estimate
(64%torso/25%head/10%limbs/1%tail), nonnegative1–4pawconvexsupportshares, mg83.385N
andone-shotimpactmassconserved; actualcurrenttoe pressurepoints. Fixedrevealed
nativetiltedleg/world-Y correction usingactualtriangleplane/legaxis. Existing
<.06mgeometryassertions kept.2,000layoutsmaxresultant error9.375e-13m. Parent
combined30testsPASS, /workspace/qa/squish-polish-integrated-tests.log. Bodymass
fractionsestimated; outsidesupporthull nearestfeasiblepoint, nofallingtippingclaim.

**ONE GPU RUNNING** parentexec41239: PassA native3same-closeviews
/workspace/qa/squish-polish-pass-a(.log). Actualsourcecc2659e clean snapshot/bundle.
No parent source/harness/build changes untilfinishes. ExistingvalidBEFORE14frames
/workspace/qa/squish-v20-decor-final useoriginalsamecamera; sourcegraphicsdiff
throughquery-onlycapsmustdocument, notinventbyteidentity. InspectPNG/GL/noHTTP,
compareinlineuserreferencesagain, correctandrepeatall10sectors/phone/materials.

Agent physics_reference_polish currentlyisolated next adhesive-gap task at
/workspace/chichi-squish-support-load (COMbranch32a4df8) WITHOUTGPU/build. Confirmed
liftedpaw skipdropscontact andoldfilamentend followsdownwardpressure notnativepaw.
Approved boundedrealpawadhesive→existing3filamentpool→tensiontear/retract lifecycle,
otherplantedpaws carrymg viaCOM, no extra physicalweight/impact, no manual lock,
no secondarypressurefield/newmodel. Narrowdiagnosticsapproved: staticLoadphysical
only andseparateexplicitadhesiveLoad. Need meaningfulnativeendpoint/positivevolume/
conservation/canceltests, checkpointandparentreview/nativebeforeintegration.
Agent jelly_optics_polish completed5f751; noadditionalGPU.

Next: finishPassA→inspectcompare/refine→integrateverifiedadhesion ifready→actual
allsector/nativePC+phone/temporal+manual/reference loops→remotecheckpoints/fullCI
normalPR/mainpublishingandactualliveproof. User's earlierpublish/parallelautonomy
persists, no repeatpermission. Keepall41V19/38V22requirements andhonestadvanced
fluidwrapping/buoyancy/fullreference/physicalFPS gaps; no1:1claim.

Node22 PATH `/home/agent/.npm/_npx/52027bd8fc0022aa/node_modules/.bin`.
OneGPU only; privateSQLite; no secrets/liveworlds inGit. Neverstagepycache.
Sparsehistoricalfixtures mustrestoreexactGitbytes ifmissing; no testweakening.
Parent currently onlyuntrackedpycache; generatedindex cachekeyrestorealreadydone.
Priorcanonicalstatusandallhistoricalnotes preservedbyte-for-byte in
[history](history/CURRENT-before-final-squish-release-2026-11-28.md).
