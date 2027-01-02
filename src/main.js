import * as THREE from 'three';
import { VoxelWorld } from './world.js';
import { buildWorld, populate, stairHeight, CX, HOUSE, EXAM_QUEUE, TEACHER_STAND } from './school.js';
import { createScenery } from './scenery.js';
import { createPlayer, createSeatedPlayer, createWalker } from './characters.js';
import { loadCharacterModels, hasModel, createModel, setCharacterShadows } from './characterModels.js';
import { createRooms, inStudyRoom } from './rooms.js';
import { createSealedRoomCulling } from './sealedRoom.js';
import { uploadBeforeDrawing } from './earlyUploads.js';
import { createHiddenCulling } from './hiddenCulling.js';
import { divideLarge } from './divideMesh.js';
import { uploadPrivate } from './vaultUpload.js';
import { backupNow, restoreBackup, upload as syncCloud } from './cloud.js';
import { Seats } from './seats.js';
import { SeatWaitlist } from './seatWait.js';
import { PlayerController, WALK_SPEED, RUN_SPEED } from './walk.js';
import { NavGrid } from './nav.js';
import { createSky, createClouds } from './sky.js';
import { Dust, createBlobShadow } from './groundfx.js';
import { StepSound } from './stepSound.js';
import { Music } from './music.js';
import { Ambience } from './ambience.js';
import { StudyMusic } from './studyMusic.js';
import { createTargetMarker } from './targetMarker.js';
import { createBroadcast } from './broadcast.js';
import { heralds } from './herald.js';
import { createUiSounds } from './uiSound.js';
import { RegionManager } from './regions.js';
import { createPicker } from './picker.js';
import { createWatering } from './watering.js';
import { createHarvesting } from './harvesting.js';
import { createClearing } from './clearing.js';
import { createCertView } from './certView.js';
import { inTicketEvent } from './certViewRules.js';
import { createFarm } from './farm.js';
import { FIELDS } from './fieldPlan.js';
import { createFireflies, createFireflyLamp } from './fireflies.js';
import { createFireflyField } from './fireflyField.js';
import { createOpenGround } from './openGround.js';
import { createLanterns, knowsLantern, landedAt, lanternWindow } from './lanterns.js';
import { createSkyLanterns } from './skyLanterns.js';
import { createLanternDialog } from './lanternDialog.js';
import { createLampBurner } from './fireflyRules.js';
import { createRoad, SPAWN } from './road.js';
import { createStreetLamps } from './streetLamps.js';
import { createBubble, updateBubbles, setBubbleOcclusion } from './bubble.js';
import { createHudMotion } from './hudMotion.js';
import { ITEMS, Ledger, PET_CARD, PLAYER, stoneId } from './inventory.js';
import { createBag } from './bag.js';
import { ticketsOf } from './tickets.js';
import { ticketText } from './ticketText.js';
import { createMailbox, RECORD_DAYS } from './mailbox.js';
import { createAtms, createAtmUI } from './atm.js';
import { LOW_POWER } from './quality.js';
import { freeze, settleFrozen, X_AXIS } from './toon.js';
import { gameNow, dayOf, minuteOfDay, DAY_MINUTES, clockText, dateText, durationText } from './clock.js';
import { ROUTINE, ENERGY, WORLD, HUNTING, VENDOR, BLESSING, CERTIFY, TRAITS, LANTERN, LOTO, TRAINING, BOAR, SPIRIT, PET, WORKS } from './config.js';
import { trained, trainingIntellect } from './training.js';
import { createFireworks } from './fireworks.js';
import { createFireworksShow } from './fireworksShow.js';
import { createFireworksPanel } from './fireworksPanel.js';
import { glyphsOf } from './fireworksRules.js';
import { createBoarHunt } from './boarHunt.js';
import { boarFieldObstacles, createBoarField } from './boarField.js';
import { boarDeskObstacles, createBoarDesk } from './boarDesk.js';
import { createBoatPier } from './boatPier.js';
import { BERTH_BOUNDS, ashoreSpot, inBerth } from './boatDeck.js';
import { boatOpen, boatWait } from './boatTrade.js';
import { boarClosedMenu, boarSellerLine, boarTicketMenu, boarTicketReply } from './boarTicket.js';
import { createBoarPanel } from './boarPanel.js';
import { CheerPose } from './cheerPoses.js';
import { BOAR_ENTRANCE, BOAR_FIELD, BOAR_NAME, BOAR_PLACE, boardOf, boardPoint, inLane, huntGatherAt, huntStart, huntTime, inBoarField, inBoarRing, restSpot, zoneSpot } from './boarRules.js';
import { fireworksSkyMinutes, fireworksWindow } from './fireworksSchedule.js';
import { createLoto } from './loto.js';
import { createLotoCourt } from './lotoCourt.js';
import { createLotoDialog, createLotoSign } from './lotoDialog.js';
import { HIT, LOTO_CLUE_LABELS, lotoEnd, lotoSignOpen, lotoStart } from './lotoRules.js';
import { createBlessing, createBlessingDialog } from './blessing.js';
import { blessingScore } from './blessingRules.js';
import { createMarket, shopOpen, shopHours, fishShopOpen, fishShopHours, martOpen, martHours } from './market.js';
import { createBoatUI, createShopUI, createFishShopUI, createMartUI } from './marketDialog.js';
import { createEstate, chiefOpen, chiefHours } from './estate.js';
import { createChiefUI } from './chiefDialog.js';
import { Town } from './villagers.js';
import { createAwaySim } from './villagerAway.js';
import { villagerProfiles } from './villagerData.js';
import { createVillage } from './village.js';
import { createQuarter, plazaFloor } from './quarter.js';
import { createFieldMart } from './fieldMart.js';
import { createMountain } from './mountain.js';
import { createCountryside } from './countryside.js';
import { createDistrict } from './district.js';
import { book, heldTonight, holdAfterLeaving, leaveRoom, release } from './lodging.js';
import { MOUNTAIN, terrainHeight, terrainFloor, navSurface, nearShelter } from './terrain.js';
import { createNoticeBoard } from './notice.js';
import { createSettings, wipeGame } from './settings.js';
import { createCloudSync } from './cloudSync.js';
import { skyMinutes } from './darkSky.js';
import { watchUpdates, updateOffered } from './updates.js';
import { createFullscreenToggle } from './fullscreen.js';
import { createRiver } from './river.js';
import { CASTLE_LOOK, CASTLE_STAND, ISLE_BOUNDS, ISLE_LOOK, ISLE_NAME, ISLE_STAND, createRiverIsle } from './riverIsle.js';
import { FIREWORKS_NAME, SAND_CASTLE_NAME, sandFestClosedMenu, sandFestMenu, sandFestReply, sandHostLine } from './sandFest.js';
import { boarOnDuty, fireworksOnDuty } from './keeperShift.js';
import { WEST_DOCK, crossingDeck, crossingFloor, dockX } from './riverShape.js';
import { BANK_POINTS } from './fishZones.js';
import { createAngler } from './angler.js';
import { createKanjiQuiz } from './kanjiQuiz.js';
import { createPlayerFishing } from './fishing.js';
import { createVitals } from './vitals.js';
import { paintPortrait } from './portrait.js';
import { buildStudyHall, createStudyHall, hallBounds, hallLabelSpots, STUDY_HALLS } from './studyHall.js';
import { createWorldMap } from './worldMap.js';
import { createMapCapture, restoreMap, showMap } from './mapPhoto.js';
import { VERSION } from './version.js';
import { createInn, INN, INN_STAND, INN_DOOR } from './inn.js';
import { createRyokan, RYOKAN } from './ryokan.js';
import { createStudy } from './study.js';
import { createExams } from './exams.js';
import { createExamHall, passedInternalReason, qualifyMail, qualifyTag, retakeReason } from './examHall.js';
import { createNightTeacher } from './nightTeacher.js';
import { createInternalDialog } from './internalDialog.js';
import { certify } from './certify.js';
import { DECKS, READINGS, unitOf, RELEARN } from './studyDecks.js';
import { OFFLINE_GAP, activityOf, homeActivity, moodOf } from './stamina.js';
import { createFoodUI, eateryOpen, eateryHours } from './eatery.js';
import { createBank, bankOpen, bankHours } from './bank.js';
import { createBankUI } from './bankDialog.js';
import { createHallUI, hallMenu } from './hallDesk.js';
import { createQuestBoard } from './questBoard.js';
import { createEventBoard } from './eventBoard.js';
import { intellectToday } from './intellectRules.js';
import { createDex } from './dexBoard.js';
import { createToolbarToggle } from './toolbarToggle.js';
import { createRanking } from './ranking.js';
import { createHallRank } from './hallRankBoard.js';
import { createStandingsBoard } from './lanternBoard.js';
import { createProfile } from './profile.js';
import { traits } from './traits.js';
import { economy, SHOPKEEPERS, CLASS_TEACHERS } from './economy.js';
import { priceOf, trade } from './trade.js';
import { loadingStep, loadingDone, hasEntered, startGame } from './loading.js';
import { createRegen } from './regen.js';
import { iconTag, loadItemImages } from './itemArt.js';
import { JOIN_RADIUS } from './queue.js';
import { redrawCanvases } from './canvasRestore.js';
import { createLodgeDesk } from './lodgeDesk.js';
import { createScheduleBoard } from './scheduleBoard.js';
import { createHoverTip } from './hoverTip.js';
import { createRenderTuning, MAX_PIXEL_RATIO } from './renderTuning.js';
import { adoptLights, createLightPool } from './lightPool.js';
import { coins } from './format.js';
import { haltStores, readSaved } from './persist.js';
import { writeGameItem, removeGameItem } from './seal.js';
import { worldKey } from './saveKeys.js';
import { createArena } from './arena.js';
import { ISLAND_BOUNDS, createArenaIsland, islandBlocksView, islandFloor, islandNavFloor, onIsland, watchSpot } from './arenaIsland.js';
import { createArenaTrip } from './arenaTrip.js';
import { SPIRIT_VISIT, createSpiritCave, spiritChores } from './spiritCave.js';
import { createSpiritButton } from './spiritButton.js';
import { spiritGarden } from './spiritGarden.js';
import { createSpiritGate } from './spiritGate.js';
import { ARRIVAL as CAVE_ARRIVAL, GATE as CAVE_GATE, SPIRIT_NAME, caveBlocksView, caveFloor, caveNavFloor, inCave } from './spiritPlaces.js';
import { SPIRIT_SEED, needOf } from './spiritRules.js';
import { BOOST_SEED } from './boostRules.js';
import { createTownGate } from './arenaGate.js';
import { createArenaFx } from './arenaFx.js';
import { createArenaBattle } from './arenaBattle.js';
import { createArenaPets } from './arenaPets.js';
import { createArenaDuel } from './arenaDuel.js';
import { createArenaCast } from './arenaCast.js';
import { createArenaSummon } from './arenaSummon.js';
import { BOARD_SIZE, PALETTES, bracketKey, createBracketDialog, drawBracket } from './arenaBoard.js';
import { arenaLines, arenaMenu, createArenaDesk } from './arenaDesk.js';
import { NPC } from './npcIds.js';
import { stashPopups } from './popupStash.js';
import { quests } from './quests.js';
import { elementOf } from './petAffinity.js';
import { createPetCompany } from './petCompany.js';
import { createPetModel, hasPetModel, loadPetModels, modelReady as petModelReady } from './petModel.js';
import { PET_CENTER_NAME, createPetCenter } from './petCenter.js';
import { HOUSE_LAYER, aboveCeiling, buildPetHouse, inPetHouse, lidOver, openSideOf, solidSideOf } from './petHousePlan.js';
import { createPetCenterDialog } from './petCenterDialog.js';
import { createWildPets } from './wildPets.js';
import { petWilds } from './petWilds.js';
import { createPetBattle } from './petBattle.js';
import { createTrainBattle } from './trainBattle.js';
import { createTrainCave } from './trainCave.js';
import { createTrainFields } from './trainField.js';
import { createTrainGate } from './trainGate.js';
import { createTrainHud } from './trainHud.js';
import { TRAIN_EDGE, TRAIN_Y, ZONES, trainBlocksView, trainFloor, trainNavFloor, zoneAt } from './trainPlaces.js';
import { bossLeft } from './trainSpoils.js';
import { spaceOf, stranded, surfacePoint } from './spaces.js';
import { createPetBattleHud } from './petBattleHud.js';
import { createPetFx } from './petFx.js';
import { createPetRaid } from './petRaid.js';
import { townWorks } from './townWorks.js';
import { createTownWorksView } from './townWorksView.js';
import { createWorksDialog } from './worksDialog.js';
import { dailyMark } from './daily.js';
import { createPetRaidStage, raidSeats, raidSite } from './petRaidStage.js';
import { Skirmish } from './petSkirmish.js';
import { createPetRaidQuiz } from './petRaidQuiz.js';
import { elementNote, findElement } from './petElements.js';
import { pets } from './petHome.js';
import { createPetCardDialog } from './petCardDialog.js';
import { CARD_DECK } from './petCards.js';
import { createPetRaidHud } from './petRaidHud.js';
import { createPetRite } from './petRite.js';
import { createPetCallBar } from './petCallBar.js';
import { createPetComputer } from './petComputer.js';
import { createPetExpDialog } from './petExpDialog.js';
import { createPetStoreDialog } from './petStoreDialog.js';
import { createPetPanel } from './petPanel.js';
import { createPetShopDialog } from './petShopDialog.js';
import { STAND } from './petPose.js';
import { PERSON_HEIGHT, PERSON_RADIUS } from './petYield.js';
import { diamondRoom } from './drillRules.js';

const FRAME_RATE = LOW_POWER ? 30 : 60;
const IDLE_FRAME_RATE = 10;
const READING_FRAME_RATE = 10;
const POPUP_FRAME_RATE = 10;
const BAG_FRAME_RATE = Math.min(FRAME_RATE, 30);
const SCENE_POPUP_FRAME_RATE = Math.min(FRAME_RATE, 30);
const WATCHING_FRAME_RATE = 20;
const SLEEP_FRAME_RATE = 2;
const STUDY_FRAME_RATE = 10;
const MAX_STEP = 0.12;
const SIM_SPAN = 0.6;
const IDLE_AFTER = 8000;
const CAVE_IDLE_AFTER = 120000;
const SHADOW_SPAN = LOW_POWER ? 30 : 45;
const POINT_LIGHT_SLOTS = LOW_POWER ? 4 : 6;
const NAV_BOUNDS = { x0: WORLD.x0, x1: Math.max(WORLD.x1, ISLAND_BOUNDS.x1, TRAIN_EDGE), z0: MOUNTAIN.z0, z1: Math.max(84, ISLE_BOUNDS.z1) };
const MAP_BOUNDS = { x0: WORLD.x0, x1: WORLD.x1, z0: NAV_BOUNDS.z0, z1: NAV_BOUNDS.z1 };
const MAP_HOUR = 14;
const MAP_TILES_PER_FRAME = 1;
const WAKE_LEAD = 2;
const WARM_IDLE_WAIT = 1000;
const PET_PORTRAIT_TURN = 0.5;
const PET_CALL = 'petCenter';
const RAID_STAND_GAP = 16;
const BOSS_VIEW = { every: 0.8, yield: 4000, wide: 0.5, pitch: 0.16 };

let loopRunning = false;
let loopFrame = 0;
let loopTimer = 0;

function wakeLoop() {
  clearTimeout(loopTimer);
  loopTimer = 0;
  if (loopRunning && !loopFrame) loopFrame = requestAnimationFrame(runLoop);
}

function sleepLoop(wait) {
  if (wait > WAKE_LEAD) loopTimer = setTimeout(wakeLoop, wait - WAKE_LEAD);
  else wakeLoop();
}

function runLoop(time) {
  loopFrame = 0;
  sleepLoop(stepFrame(time));
}

function startLoop() {
  loopRunning = true;
  wakeLoop();
}

function stopLoop() {
  loopRunning = false;
  clearTimeout(loopTimer);
  cancelAnimationFrame(loopFrame);
  loopFrame = 0;
}

startGame();
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(MAX_PIXEL_RATIO);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = LOW_POWER ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
uploadBeforeDrawing(renderer);
document.getElementById('app').appendChild(renderer.domElement);
const CONTEXT_WAIT = 4000;
const CONTEXT_RELOAD_GAP = 60000;
const CONTEXT_RELOAD_KEY = 'contextReloadAt';
let contextTimer = 0;
function armContextReload() {
  clearTimeout(contextTimer);
  contextTimer = setTimeout(reloadLostContext, CONTEXT_WAIT);
}
function reloadLostContext() {
  contextTimer = 0;
  if (!renderer.getContext().isContextLost()) return;
  if (document.hidden) {
    document.addEventListener('visibilitychange', armContextReload, { once: true });
    return;
  }
  const last = Number(sessionStorage.getItem(CONTEXT_RELOAD_KEY)) || 0;
  if (Date.now() - last < CONTEXT_RELOAD_GAP) return;
  sessionStorage.setItem(CONTEXT_RELOAD_KEY, String(Date.now()));
  location.reload();
}
renderer.domElement.addEventListener('webglcontextlost', armContextReload);
renderer.domElement.addEventListener('webglcontextrestored', () => {
  clearTimeout(contextTimer);
  uploadBeforeDrawing(renderer);
  redrawCanvases();
  tuning.invalidateShadows();
});

const scene = new THREE.Scene();
scene.matrixAutoUpdate = false;
const lightPool = createLightPool(scene, POINT_LIGHT_SLOTS);
const sky = createSky(scene, { renderer });
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 500);

const sun = sky.light;
const shadowSize = LOW_POWER ? 1024 : 2048;
sun.shadow.mapSize.set(shadowSize, shadowSize);
Object.assign(sun.shadow.camera, { left: -SHADOW_SPAN, right: SHADOW_SPAN, top: SHADOW_SPAN, bottom: -SHADOW_SPAN, near: 1, far: 140 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
const tuning = createRenderTuning({ renderer, scene, camera, sun, frameRate: FRAME_RATE });
navigator.getBattery?.()
  .then((battery) => {
    const follow = () => tuning.limitForBattery(!battery.charging);
    follow();
    battery.addEventListener('chargingchange', follow);
  })
  .catch(() => {});

const itemImages = loadItemImages();
const characterModels = loadCharacterModels();
const petModels = loadPetModels();
await loadingStep(0.4, 'Dựng trường khảo thí');
const world = new VoxelWorld();
const layout = buildWorld(world);
for (const hall of STUDY_HALLS) buildStudyHall(world, hall);
buildPetHouse(world);
const scenery = createScenery(scene, layout);
const roof = scenery.roof;

for (const child of scene.children) {
  if (child.isMesh || child === roof) freeze(child);
}

await loadingStep(0.52, 'Dựng nhà, khơi sông');
await characterModels;
await petModels;
const school = populate(scene);
const nightTeacher = createNightTeacher(school);
const clouds = createClouds(scene);
const notice = createNoticeBoard(scene);
const atms = createAtms(scene, terrainFloor);
const village = createVillage();
scene.add(village.lights);
const streetLamps = createStreetLamps();
scene.add(streetLamps.group);
const river = createRiver();
const boatPier = createBoatPier(scene, gameNow());
const riverIsle = createRiverIsle({ visitHost: (host) => goDo(sandHostDesk, { stand: host.stand, x: host.at.x, z: host.at.z }, 'sandFest'), now: () => context.minutes });
scene.add(riverIsle.lamps);
const studyHalls = STUDY_HALLS.map((hall) => createStudyHall(scene, hall));
const studyHallSeats = studyHalls.flatMap((hall) => hall.seats);
const internalHallSeats = studyHalls.flatMap((hall) => hall.internalSeats);
const inn = createInn(scene);
const ryokan = createRyokan(scene);
const quarter = createQuarter();
const blessing = createBlessing(scene);
const petCenter = createPetCenter(scene, {
  visitor: () => player.position,
  crowd: () => petCompany.bodies(),
  walkable: (x, z) => player.nav.heightAt(x, z) !== null,
  stored: () => pets.store(PLAYER),
  owners: () => [PLAYER, ...(town?.members ?? []).map((member) => member.id)],
});
const countryside = createCountryside();
const district = createDistrict();
school.obstacles.push(
  ...notice.obstacles,
  ...atms.obstacles,
  ...village.obstacles,
  ...river.obstacles,
  ...boatPier.obstacles,
  ...riverIsle.obstacles,
  ...studyHalls.flatMap((hall) => hall.obstacles),
  ...inn.obstacles,
  ...ryokan.obstacles,
  ...quarter.obstacles,
  ...blessing.obstacles,
  ...countryside.obstacles,
  ...district.obstacles,
  ...streetLamps.obstacles,
  ...boarFieldObstacles(),
  ...boarDeskObstacles(),
  ...petCenter.obstacles,
);

await loadingStep(0.62, 'Gieo mạ, mở chợ');
const modelReady = hasModel('player');
const avatar = modelReady ? createModel('player') : createPlayer();
scene.add(avatar.group);
const dust = new Dust(scene);
const stepSound = new StepSound();
const uiSounds = createUiSounds();
const villageMusic = new Music('assets/music/village');
const fieldMusic = new Music('assets/music/field');
const riversideMusic = new Music('assets/music/riverside');
const caveMusic = new Music('assets/music/spirit-cave');
const lotoMusic = new Music('assets/music/loto');
const bossMusic = new Music('assets/music/boss.m4a');
const LOTO_MUSIC_RANGE = 35;
const blessingTracks = ['blessing-1', 'blessing-2'].map((name) => new Music(`assets/music/${name}`));
let blessingTrack = null;
const riverAmbience = new Ambience({ bed: 'assets/music/river', volume: 0.3 });
const FIELD_REGIONS = new Set(FIELDS.map((field) => field.region));
const QUIET_REGIONS = new Set([...FIELD_REGIONS, 'river', 'mountain', 'spiritGate', 'spiritCave', ...ZONES.map(({ no }) => `trainCave${no}`)]);
let soundRegion = null;
function lotoMusicWanted(focus) {
  const now = context.minutes;
  if (!lotoSignOpen(now) && !lotoLive(now)) return false;
  return Math.hypot(focus.x - lotoCourt.center.x, focus.z - lotoCourt.center.z) < LOTO_MUSIC_RANGE;
}

function updateSoundscape(focus) {
  const village = soundRegion !== null && !QUIET_REGIONS.has(soundRegion);
  const shore = village ? regions.shoreAt(focus.x, focus.z) : null;
  const riverside = soundRegion === 'river' || shore?.zone === 'near';
  riverAmbience.set(riverside || soundRegion === 'spiritCave');
  const bossing = !!petRaid.live(context.minutes) && raidStage.near();
  const dueling = trainBattle.active;
  bossMusic.set(bossing || dueling);
  const blessed = !bossing && blessing.member(PLAYER, context.minutes);
  if (!blessed) blessingTrack = null;
  else blessingTrack ??= blessingTracks[Math.floor(Math.random() * blessingTracks.length)];
  for (const track of blessingTracks) track.set(track === blessingTrack);
  const festival = !studyMusic.playing && !bossing && !blessed && lotoMusicWanted(focus);
  lotoMusic.set(festival);
  fieldMusic.set(FIELD_REGIONS.has(soundRegion) && !studyMusic.playing && !bossing && !blessed && !festival);
  riversideMusic.set(riverside && !studyMusic.playing && !bossing && !blessed && !festival);
  caveMusic.set((soundRegion === 'spiritCave' || soundRegion?.startsWith('trainCave')) && !dueling && !studyMusic.playing && !bossing && !blessed && !festival);
  villageMusic.set(village && !shore && !studyMusic.playing && !bossing && !blessed && !festival);
}
const player = new PlayerController({
  camera,
  domElement: renderer.domElement,
  world,
  obstacles: school.obstacles,
  avatar,
  dust,
  stepSound,
  shadow: createBlobShadow(scene, 0.34),
});
player.surfaceAt = (x, z) => islandFloor(x, z) ?? caveFloor(x, z) ?? trainFloor(x, z) ?? crossingDeck(x, z) ?? boatPier.floorAt(x, z) ?? stairHeight(x, z) ?? plazaFloor(x, z) ?? terrainFloor(x, z);
player.terrainAt = terrainHeight;
player.overWater = (x, z) => boatPier.floorAt(x, z) !== null;
player.viewBlocked = (x, y, z) => islandBlocksView(x, y, z) || caveBlocksView(x, y, z) || trainBlocksView(x, y, z) || boatPier.blocksView(x, y, z) || (petCenter.visited && aboveCeiling(y));

const ledger = new Ledger();
trade.start({ ledger });
const purse = ledger.purse(PLAYER);
if (purse.sleeping && purse.lodging) book(purse.lodging, PLAYER);
else if (purse.heldRoom) book(purse.heldRoom.room, PLAYER);
createBag(purse, { tickets: playerTickets, onCards: () => petCardUI.open() });
function playerTickets() {
  if (!hasEntered()) return [];
  const now = gameNow();
  return ticketsOf(PLAYER, now, { arena, lanterns, loto, fireworks, boarHunt, held: purse.heldRoom }).map((ticket) => ticketText(ticket, now));
}
const mailbox = createMailbox({
  onTravel: travelTo,
  onClaim({ money = 0, intellect = 0, pet = null }) {
    if (pet !== null) return fetchPet(pet);
    if (money > 0) {
      economy.reward(purse, money);
      regen.coin(money, player.position);
    }
    if (intellect > 0) {
      purse.addIntellect(intellect);
      regen.intellect(intellect, player.position);
    }
    uiSounds.correct();
  },
});
const vitals = createVitals(purse);
paintPortrait(renderer, modelReady ? createModel('player') : createPlayer(), document.getElementById('vitalsPortrait'));
const market = createMarket();
const shopUI = createShopUI({ market, purse });
const fishShopUI = createFishShopUI({ market, purse });
const martUI = createMartUI({ market, purse });
const boatUI = createBoatUI({ purse });
const estate = createEstate({ houses: [...village.houses, ...quarter.homes, ...district.homes] });
let town = null;
const NAMES = new Map(villagerProfiles().map((profile) => [profile.id, profile.name]));
const nameOf = (id) => (id === PLAYER ? 'bạn' : NAMES.get(id) ?? 'người khác');
const chiefUI = createChiefUI({ estate, purse, nameOf });
const foodUI = createFoodUI({ purse });
const bank = createBank({ ledger, estate, now: gameNow });
const bankUI = createBankUI({ bank, purse });
const atmUI = createAtmUI({ bank, purse });
const hallUI = createHallUI({ economy, now: gameNow });
const HALL_PLACES = new Map(
  STUDY_HALLS.map((hall) => {
    const { out } = hallBounds(hall);
    return [hall.deck, { name: hall.name, point: { x: hall.x, z: hall.front + out * 2 } }];
  }),
);
const EXAM_PLACE = { name: 'Trường khảo thí', point: TEACHER_STAND };
const questBoard = createQuestBoard({
  list: () => quests.view(PLAYER, dayOf(gameNow()), purse.money),
  active: () => quests.active(PLAYER, dayOf(gameNow())),
  reward: (scope) => economy.questReward(scope),
  placeOf: (deck, kind) => (kind === 'exam' ? EXAM_PLACE : HALL_PLACES.get(deck)) ?? null,
  onTravel: (point) => travelTo(point),
  act: playerQuestAct,
});
quests.onChange((id) => {
  if (id === PLAYER) questBoard.refresh();
});
createEventBoard({
  now: gameNow,
  arenaOver: (at) => arena.isOver(at),
  lotoOver: (now) => !!loto.result(now),
  boarOver: (now) => boarHunt.over(now),
  intellect: () => intellectToday(PLAYER, gameNow(), { arena, lanterns, loto, fireworks, boarHunt, trainingUntil: training?.until ?? null }),
});
createDex();
const toolbar = createToolbarToggle();
function playerQuestAct(quest, action) {
  const day = dayOf(gameNow());
  if (action === 'accept') {
    if (quests.accept(PLAYER, quest.scope, quest.index, day, purse.money)) uiSounds.pop();
    return;
  }
  if (action === 'drop') {
    quests.drop(PLAYER, quest.scope, quest.index, day);
    return;
  }
  const paid = quests.turnIn(PLAYER, quest.scope, quest.index, day, (scope) => economy.payQuest(purse, scope));
  if (paid === null) return;
  uiSounds.correct();
  if (paid > 0) regen.coin(paid, player.position);
}
const VENUES = {
  shop: { isOpen: shopOpen, ui: shopUI },
  fish: { isOpen: fishShopOpen, ui: fishShopUI },
  chief: { isOpen: chiefOpen, ui: chiefUI },
  bank: { isOpen: bankOpen, ui: bankUI },
  eatery: { isOpen: eateryOpen, ui: foodUI },
};
bank.onCollect((owner, taken) => {
  if (owner === PLAYER) sayPlayer(`🏦 Ngân hàng trừ ${coins(taken)} nợ quá hạn`, 3);
});
bank.onMature((owner, term) => {
  if (owner !== PLAYER) return;
  const lines = [`Sổ ${term.days} ngày đã đáo hạn, ${coins(term.value)} (gốc + lãi) đã chuyển vào tài khoản không kỳ hạn.`];
  if (bank.overdue(PLAYER)) lines.push('Bạn đang có khoản vay quá hạn, số tiền này có thể bị trừ để trả nợ.');
  mailbox.notify({ icon: '🏦', lines, place: 'Ngân hàng · Xóm Bàn Cờ', point: district.bankDoor });
});

createFullscreenToggle();

let placeLocked = false;
createSettings({ onRestoreBackup: restoreGame });
createCloudSync();
function freezeGame() {
  stopLoop();
  haltStores();
  placeLocked = true;
}
async function resetGame() {
  freezeGame();
  await backupNow('reset').catch(() => {});
  wipeGame();
  window.location.reload();
}
async function restoreGame(id) {
  freezeGame();
  try {
    await restoreBackup(id);
  } finally {
    window.location.reload();
  }
}
watchUpdates();

const regions = new RegionManager({ scene, obstacles: school.obstacles });
regions.add({
  id: 'school',
  name: 'Trường khảo thí',
  bounds: { x0: -22, z0: -42, x1: 23, z1: 32 },
  pinned: true,
});
regions.add(createRoad());
const martOptions = { openMart: () => martUI.open(), isMartOpen: () => martOpen(gameNow()), martHours };
const fieldMart = createFieldMart(martOptions);
regions.add(
  quarter.region({
    ...martOptions,
    estate,
    nameOf,
    isNight: () => context.night,
    sleep: () => sleepAtHome(),
  }),
);
regions.add(fieldMart.region);
for (const region of countryside.regions()) regions.add(region);
const districtRegion = district.region({
  rentLodge: (id) => lodgeDesk.rent(id),
  bank,
  openBank: () => bankUI.open(),
  arenaMenu: () => arenaMenu(arena),
  openArena: (choice) => openArena(choice),
  hallMenu: () => hallMenu(economy),
  openHall: (choice) => (choice === 'works' ? worksUI.open() : hallUI.open(choice)),
  lanternMenu: () => lanternMenu(),
  openLantern: (choice) => registerLantern(choice),
  minutes: () => gameNow(),
  estate,
  nameOf,
  isNight: () => context.night,
  sleep: () => sleepAtHome(),
  openEatery: (keeper) => foodUI.openBranch(keeper),
  eateryHours,
});
regions.add(districtRegion);
const farm = createFarm({ ledger, nameOf, nav: () => player.nav });
regions.add(farm);
const arenaIsland = createArenaIsland({ onPortal: () => arenaTrip?.leave(), onBoard: () => bracketDialog.open(), boardSize: BOARD_SIZE, camera, night: () => shownNight, shown: () => onIsland(player.position) });
regions.add(arenaIsland.region);
const townGate = district.arenaDesk ? createTownGate({ desk: district.arenaDesk, isOpen: () => arena.event?.phase === 'running', onEnter: () => arenaTrip?.enter() ?? null }) : null;
if (townGate) regions.add(townGate.region);
const spiritCave = createSpiritCave({ purse, nameOf, visitor: () => player.position, shown: () => inCave(player.position), onLeave: () => passGate(CAVE_GATE.exit), onCare: () => uiSounds.pop(), onBloom: spiritBloomed, onHarvest: spiritHarvested });
regions.add(spiritCave.region);
const spiritGate = createSpiritGate({ onEnter: (onward) => passGate(CAVE_ARRIVAL, onward ? walkToMyTree : null) });
regions.add(spiritGate.region);
const trainCaves = ZONES.map((zone) => createTrainCave({
  zone,
  here: () => zoneAt(player.position) === zone,
  shown: () => zoneAt(player.position) === zone && !trainBattle.onField,
  visitor: () => player.position,
  pet: () => pets.view(PLAYER),
  bossReady: () => bossLeft(PLAYER, context.minutes),
  eye: () => camera.position,
  onLeave: ({ gate }) => passGate(gate.exit),
  onMeet: meetTrainMob,
}));
for (const { region } of trainCaves) regions.add(region);
for (const zone of ZONES) regions.add(createTrainGate({ zone, onEnter: enterZone }));
for (const region of farm.extraRegions) regions.add(region);
for (const region of village.regions({
    estate,
    nameOf,
    openShop: () => shopUI.open(),
    openFishShop: () => fishShopUI.open(),
    isFishShopOpen: () => fishShopOpen(gameNow()),
    fishShopHours,
    openChief: () => chiefUI.open(),
    openEatery: (keeper) => (keeper ? foodUI.openBranch(keeper) : foodUI.open()),
    isEateryOpen: () => eateryOpen(gameNow()),
    eateryHours,
    isShopOpen: () => shopOpen(gameNow()),
    isChiefOpen: () => chiefOpen(gameNow()),
    shopHours,
    chiefHours,
    isNight: () => context.night,
    sleep: () => sleepAtHome(),
    rentLodge: (id) => lodgeDesk.rent(id),
  })) {
  regions.add(region);
}
regions.add(
  river.region({
    player,
    day: () => context.day,
    startFishing: (spot, berth) => fishing.start(spot, berth),
  }),
);
regions.add(riverIsle.region);
const PLACE_KEY = 'langsch.player';
const BLESSING_KEY = 'langsch.blessing';
const VILLAGERS_KEY = worldKey('villagers');
function loadPlace() {
  const saved = readSaved(PLACE_KEY);
  if (saved && [saved.x, saved.z, saved.yaw].every(Number.isFinite)) return saved;
  return null;
}
const savedPlace = loadPlace();
regions.stream(savedPlace?.x ?? SPAWN.x, savedPlace?.z ?? SPAWN.z);

await loadingStep(0.72, 'Mở lối đi');
player.nav = new NavGrid(world, (p) => player.collides(p), NAV_BOUNDS, {
  surfaceAt: (x, z) => (x > WORLD.x1 ? trainNavFloor(x, z) ?? caveNavFloor(x, z) ?? islandNavFloor(x, z) : crossingFloor(x, z) ?? boatPier.floorAt(x, z) ?? stairHeight(x, z) ?? plazaFloor(x, z) ?? navSurface(x, z)),
  blocked: (p) => player.blocks(p),
});
regions.onLoad = (region) => {
  adoptLights(region.handle.group);
  if (!region.staticNav) player.nav.bake(region.bounds);
};
regions.onUnload = (region) => {
  if (!region.staticNav) player.nav.bake(region.bounds);
};

const villagerRoot = new THREE.Group();
villagerRoot.matrixAutoUpdate = false;
scene.add(villagerRoot);

const picker = createPicker();
const regionControls = [...document.querySelectorAll('[data-region]')];
const hoverTip = createHoverTip({ renderer, camera, regions, player, working: () => effectTask });
regions.onChange = (region) => {
  if (region) soundRegion = region.id;
  for (const control of regionControls) control.hidden = control.dataset.region !== region?.id;
  hoverTip.reset();
  picker.close();
};

const playerBubble = createBubble();
playerBubble.sprite.position.set(0, modelReady ? 2.12 : 1.95, 0);
avatar.group.add(playerBubble.sprite);
const sayPlayer = (text, seconds = 2.2, options) => playerBubble.show(text, seconds, clock.elapsedTime, options);
const coordsX = document.getElementById('coordsX');
const coordsY = document.getElementById('coordsY');
let coordsKey = '';
function showCoords() {
  const x = Math.round(player.position.x);
  const y = Math.round(player.position.z);
  const key = `${x},${y}`;
  if (key === coordsKey) return;
  coordsKey = key;
  coordsX.textContent = x;
  coordsY.textContent = y;
}
const VIEW_STEP = 0.4;

function segmentHitsBox(from, to, box) {
  let enter = 0;
  let exit = 1;
  for (const [a, b, min, max] of [
    [from.x, to.x, box.minX, box.maxX],
    [from.y, to.y, box.minY ?? 0, box.maxY ?? 3],
    [from.z, to.z, box.minZ, box.maxZ],
  ]) {
    const d = b - a;
    if (Math.abs(d) < 1e-9) {
      if (a < min || a > max) return false;
      continue;
    }
    let t0 = (min - a) / d;
    let t1 = (max - a) / d;
    if (t0 > t1) [t0, t1] = [t1, t0];
    enter = Math.max(enter, t0);
    exit = Math.min(exit, t1);
    if (enter > exit) return false;
  }
  return true;
}

setBubbleOcclusion((from, to) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const steps = Math.ceil(Math.hypot(dx, dy, dz) / VIEW_STEP);
  for (let i = 1; i < steps; i++) {
    const k = i / steps;
    const x = from.x + dx * k;
    const y = from.y + dy * k;
    const z = from.z + dz * k;
    if (world.blocksView(Math.floor(x), Math.floor(y), Math.floor(z), player.hiddenLayers) || boatPier.blocksView(x, y, z)) return true;
  }
  for (const box of school.obstacles) {
    if (box.seeThrough || boarField.isFaded(box.board)) continue;
    if (to.x >= box.minX && to.x <= box.maxX && to.z >= box.minZ && to.z <= box.maxZ) continue;
    if (from.x >= box.minX && from.x <= box.maxX && from.z >= box.minZ && from.z <= box.maxZ) continue;
    if (segmentHitsBox(from, to, box)) return true;
  }
  return false;
});
const BUBBLE_STAND = new THREE.Vector3(0, modelReady ? 2.12 : 1.95, 0);
const BUBBLE_LYING = new THREE.Vector3(0, 1.15, -1.1);
function placeBubble() {
  const k = player.restAmount;
  const anchor = playerBubble.sprite.position.lerpVectors(BUBBLE_STAND, BUBBLE_LYING, k);
  if (k > 0) anchor.applyAxisAngle(X_AXIS, -avatar.group.rotation.x);
}

const effects = {
  water: createWatering(scene, avatar),
  harvest: createHarvesting(scene, avatar),
  clear: createClearing(scene, avatar),
};
const regen = createRegen({ scene, camera, purse });
const busyEffect = () => Object.values(effects).find((effect) => effect.busy);
let effectTask = null;

let fieldTask = null;
let heldFarm = null;
const FARM_HOLD_REACH = 1;
const IDLE_ACTIONS = ['look', 'busy'];

function holdFarm(task) {
  farm.crew.releaseAll(PLAYER);
  heldFarm = null;
  if (!task?.region.farmland || IDLE_ACTIONS.includes(task.action.id)) return;
  if (task.region.hold(task.target)) heldFarm = task.target;
}

function keepFarmHold() {
  if (!heldFarm || effectTask || fieldTask?.target === heldFarm) return;
  const { stand } = heldFarm;
  if (Math.hypot(player.position.x - stand.x, player.position.z - stand.z) > FARM_HOLD_REACH) holdFarm(null);
}

let lanternTrip = null;
const VENDOR_MENU = {
  title: 'Gánh hàng rong',
  icon: '🏮',
  foods: VENDOR.foods,
  seller: NPC.vendor,
  hungry: 'Cô hàng: "Ăn gì không em? Nóng hổi đây!"',
  full: 'Cô hàng: "Em còn no mà, lát đói gọi cô nghen!"',
};
let vendorVisit = false;
let servingVendor = false;

function visitVendor() {
  const vendor = town.vendor;
  vendor.hold();
  const dx = player.position.x - vendor.position.x;
  const dz = player.position.z - vendor.position.z;
  const gap = Math.hypot(dx, dz);
  if (gap <= VENDOR.reach) {
    vendorVisit = false;
    servingVendor = true;
    player.faceToward(vendor.position.x, vendor.position.z);
    vendor.say('Ăn gì không em?', 2);
    foodUI.open(VENDOR_MENU);
    return;
  }
  vendorVisit = true;
  const keep = VENDOR.chat / gap;
  player.requestMove(new THREE.Vector3(vendor.position.x + dx * keep, 0, vendor.position.z + dz * keep), false);
}

let watchTrip = null;

player.onArrive = () => {
  const watch = watchTrip;
  watchTrip = null;
  if (watch && Math.hypot(watch.spot.x - player.position.x, watch.spot.z - player.position.z) <= 0.8) {
    player.faceToward(watch.stage.x, watch.stage.z);
    if (watch.pitch) player.lookUpToward(watch.stage, watch.pitch);
    else player.faceTarget(watch.stage, { then: () => {} });
    return;
  }
  if (vendorVisit) {
    vendorVisit = false;
    visitVendor();
    return;
  }
  const task = fieldTask;
  fieldTask = null;
  if (!task || Math.hypot(task.target.stand.x - player.position.x, task.target.stand.z - player.position.z) > 0.8) return;
  player.faceToward(task.target.x, task.target.z);
  const cost = task.region.farmland ? ENERGY.costs[task.action.id] ?? 0 : 0;
  if (cost && purse.energy < cost) {
    sayTired();
    return;
  }
  const stand = { x: player.position.x, z: player.position.z };
  player.faceTarget(task.target, {
    work: true,
    then: () => {
      if (fieldTask || player.path || player.posture !== 'free' || Math.hypot(player.position.x - stand.x, player.position.z - stand.z) > 0.3) return;
      perform(task, cost);
    },
  });
};

function stopWork() {
  fieldTask = null;
  lanternTrip = null;
  vendorVisit = false;
  fishing.stop();
  busyEffect()?.cancel();
  if (effectTask) effectTask.region.animate?.(effectTask.target, null);
  effectTask = null;
}

function sayTired() {
  sayPlayer('Đói quá, hết sức làm rồi! Ra quán ăn nạp năng lượng nhé.', 2.6);
}

function followUp(task) {
  const next = task.region.followUp?.(task.action.id, task.target);
  if (!next) return;
  const cost = ENERGY.costs[next] ?? 0;
  if (cost && purse.energy < cost) {
    sayTired();
    return;
  }
  const action = task.region.actionFor(task.target);
  if (action.id === next) perform({ ...task, action, choice: null }, cost);
}

function perform(task, cost) {
  const finish = () => {
    const reply = task.region.act(task.action.id, task.target, task.choice);
    const farmed = task.region.farmland && task.region.didChange?.();
    if (farmed) {
      playerWorked('farm', cost);
      playerQuest('farm');
      uiSounds.pop();
      if (task.action.id === 'fertilize') sayPlayer(ITEMS.fertilizer.icon, 1.2, { plain: true });
      if (task.action.id === 'harvest' && reply) sayPlayer(reply, 1.2, { plain: true });
      const quizIcon = CERTIFY.harvestQuizIcons[task.action.id];
      if (quizIcon && !kanjiQuiz.open && !exams.running && Math.random() < CERTIFY.harvestQuiz) harvestQuiz.ask({ quick: true });
    } else if (reply) sayPlayer(reply, 1.8);
    if (cost && task.region.didChange?.()) purse.spendEnergy(cost);
    if (heldFarm === task.target && task.region.actionFor(task.target).id !== 'clear') holdFarm(null);
    if (farmed) followUp(task);
  };
  const settings = task.action.effect;
  const effect = settings && effects[settings.kind];
  if (!effect) {
    finish();
    return;
  }
  if (settings.applyAt === 'start') {
    finish();
    effect.start(settings);
    return;
  }
  effectTask = task;
  task.region.animate?.(task.target, settings.kind, settings.duration);
  effect.start(settings, () => {
    effectTask = null;
    finish();
    if (settings.then) effects[settings.then.kind]?.start(settings.then);
  });
}
const PLACE_SEARCH_CELLS = 8;
function clearSpotNear(x, z) {
  const { nav } = player;
  let best = null;
  let bestDistance = Infinity;
  for (let dj = -PLACE_SEARCH_CELLS; dj <= PLACE_SEARCH_CELLS; dj++) {
    for (let di = -PLACE_SEARCH_CELLS; di <= PLACE_SEARCH_CELLS; di++) {
      const distance = di * di + dj * dj;
      if (distance >= bestDistance) continue;
      const spot = { x: x + di * nav.cell, z: z + dj * nav.cell };
      spot.y = nav.heightAt(spot.x, spot.z);
      if (spot.y === null || player.collides(spot)) continue;
      best = spot;
      bestDistance = distance;
    }
  }
  return best;
}
const resumeAt = savedPlace && !boatPier.open && inBerth(savedPlace.x, savedPlace.z) ? ashoreSpot(0) : savedPlace;
const savedSpot = resumeAt ? clearSpotNear(resumeAt.x, resumeAt.z) : null;
if (savedSpot && !stranded(savedSpot.x, savedSpot.y)) {
  player.place(new THREE.Vector3(savedSpot.x, savedSpot.y, savedSpot.z), savedPlace.yaw);
  if (Number.isFinite(savedPlace.facing)) player.facing = savedPlace.facing;
  if (savedPlace.resting) player.restoreRest();
} else player.place(new THREE.Vector3(SPAWN.x, SPAWN.y, SPAWN.z), 0);

let arenaTrip = null;
function savePlace() {
  if (placeLocked) return;
  const at = arenaTrip?.returnSpot() ?? (player.posture === 'free' || !player.seat ? player.position : player.seat.spot);
  try {
    writeGameItem(PLACE_KEY, JSON.stringify({ x: at.x, z: at.z, yaw: player.yaw, facing: player.facing, resting: player.resting }));
    writeGameItem(BLESSING_KEY, JSON.stringify(blessing.standing(PLAYER, gameNow())));
    if (town?.started) writeGameItem(VILLAGERS_KEY, JSON.stringify(town.snapshot(clock.elapsedTime, context.minutes)));
  } catch {}
}
let placeSavedAt = 0;
let restSynced = player.resting;
function syncRest() {
  if (player.resting === restSynced) return;
  restSynced = player.resting;
  ledger.flush();
  savePlace();
  syncCloud().catch(() => {});
}
addEventListener('pagehide', () => {
  ledger.flush();
  savePlace();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') {
    economy.resume();
    return;
  }
  ledger.flush();
  savePlace();
});
player.setEnabled(true);

const marker = createTargetMarker(scene);
let tripPending = false;
player.onTarget = (point) => {
  if (point) marker.show(point);
  else marker.hide();
  playerBubble.setTrip(tripPending && !!point);
  tripPending = false;
};
function passGate(spot, then = null) {
  player.getUp(() =>
    summon.run({ ceremony: false }, () => {
      const y = spot.y ?? player.nav.heightAt(spot.x, spot.z) ?? 0;
      player.clearPath();
      player.place(new THREE.Vector3(spot.x, y, spot.z), spot.facing + Math.PI);
      catchFrom.copy(player.position);
      refreshSpiritButton();
      then?.();
    }),
  );
}
function walkToMyTree() {
  const target = spiritCave.myTarget;
  if (target) goDo(spiritCave.region, target, 'look', true);
}
function visitMyTree() {
  leaveLine();
  if (inCave(player.position)) walkToMyTree();
  else startTrip(() => goDo(spiritGate.region, spiritGate.onwardTarget, 'visit', true));
}
const caveExit = () => spaceOf(player.position)?.gate.exit ?? null;
function outOfCave(go) {
  const exit = caveExit();
  if (exit) passGate(exit, go);
  else go();
}
function spiritBloomed(text) {
  uiSounds.correct();
  sayPlayer(text, 1.8);
}
function spiritHarvested(prize) {
  const gifts = [prize.diamond > 0 ? `+${prize.diamond} 💎` : '', prize.intellect > 0 ? `+${prize.intellect} 💡` : '', prize.money > 0 ? `+${coins(prize.money)}` : '', prize.boost > 0 ? `+${prize.boost} ${iconTag(ITEMS[BOOST_SEED])}` : ''].filter(Boolean);
  if (prize.diamond > 0) regen.diamond(prize.diamond, player.position);
  if (prize.intellect > 0) regen.intellect(prize.intellect, player.position);
  if (prize.money > 0) regen.coin(prize.money, player.position);
  uiSounds.correct();
  sayPlayer(`🌟 ${prize.jackpot ? 'Đại cơ duyên! ' : ''}${gifts.join(' · ')} (${prize.picks}/${SPIRIT.harvests})${prize.withered ? ' · Cây đã tàn' : ''}`, 4);
}
purse.onChange(({ item, amount }) => {
  if (item !== SPIRIT_SEED || !(amount > 0)) return;
  uiSounds.correct();
  mailbox.notify({ icon: ITEMS[SPIRIT_SEED].icon, lines: [`Bạn nhặt được ${amount} ${ITEMS[SPIRIT_SEED].name.toLowerCase()}!`], place: SPIRIT_NAME, point: CAVE_GATE.stand, visit: SPIRIT_VISIT, keep: true, days: RECORD_DAYS });
});
function startTrip(go) {
  if (caveExit()) {
    outOfCave(() => startTrip(go));
    return;
  }
  tripPending = true;
  go();
  if (player.posture === 'free' && !player.lying && !player.path) tripPending = false;
}
function travelTo(point, visit = null) {
  stopWork();
  closeMap();
  if (visit === SPIRIT_VISIT) {
    visitMyTree();
    return;
  }
  startTrip(() => {
    if (visit === 'teacher') {
      leaveLine();
      goTeacher(true);
    } else if (visit === 'arena' && district.arenaDesk) {
      leaveLine();
      const { at } = district.arenaDesk;
      goDo(districtRegion, { kind: 'arena', id: 'arena', index: 'arena', x: at.x, z: at.z, stand: district.arenaStand }, 'visit', true);
    } else player.requestMove(new THREE.Vector3(point.x, 0, point.z), true);
  });
}

await loadingStep(0.82, 'Gọi dân làng');
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const normal = new THREE.Vector3();
const seats = new Seats(school.seats.filter((seat) => seat.use === 'exam'));
const trainingSeats = new Seats(school.seats.filter((seat) => seat.use === 'training'));
const playerSeats = new Seats([...school.seats, ...studyHallSeats, ...internalHallSeats]);
const studySeats = new Seats(studyHallSeats);
const internalSeats = new Seats(internalHallSeats);
const seatWait = new SeatWaitlist(
  studySeats,
  STUDY_HALLS.map((hall, i) => ({ deck: hall.deck, waitSpots: studyHalls[i].waitSpots, look: studyHalls[i].teacher.at, area: hallBounds(hall), entry: studyHalls[i].entry })),
);
const seatedAvatar = modelReady ? createModel('player', { seated: true }) : createSeatedPlayer();
const playerSeatBubble = createBubble();
playerSeatBubble.sprite.position.set(0, modelReady ? 1.92 : 1.55, 0);
seatedAvatar.group.add(playerSeatBubble.sprite);
let bookIconOn = false;
let bookTurn = 0;
scene.add(seatedAvatar.group);
player.attachSeating({
  seats: playerSeats,
  model: seatedAvatar,
  onDisplace: (member, seat) => town?.displaced(member, seat),
});

town = new Town({
  root: villagerRoot,
  stepSound,
  nav: player.nav,
  seats,
  trainingSeats,
  studySeats,
  internalSeats,
  seatWait,
  school,
  examDesk: EXAM_QUEUE,
  farm: farm.crew,
  ledger,
  market,
  estate,
  places: { ...village.places, boat: boatPier.place, eateries: [village.places.eatery, village.places.eastEatery, district.eatery].filter(Boolean), homes: new Map([...village.places.doors, ...quarter.homeDoors, ...district.homeDoors]) },
  lodges: [...district.lodges, ryokan.lodge],
  river,
  bank,
  bankDesk: district.bankDesk,
  atms: atms.list,
  classrooms: studyHalls.map((hall, i) => ({ deck: STUDY_HALLS[i].deck, teacher: hall.teacher })),
  dust,
});

town.saved = readSaved(VILLAGERS_KEY);
town.floorAt = boatPier.floorAt;
player.avoid = (position, dirX, dirZ, remaining) => town.playerAvoidance(position, dirX, dirZ, remaining);
player.blockers = () => town.restingBlockers();
town.martStands = [quarter.martStand, fieldMart.stand];
town.blessing = blessing;
town.beast = spiritCave.beast;
const arena = createArena({ ledger, roster: () => town.members.map((member) => member.id), present: (id) => id === PLAYER && !purse.sleeping });
const arenaFx = createArenaFx(scene);
const summon = createArenaSummon({ sounds: uiSounds });
const arenaPets = createArenaPets({ company: () => petCompany, fx: () => petFx });
town.arenaPose = (id) => arenaPets.poseOf(id);
arenaTrip = createArenaTrip({ arena, player, town, standOf: arenaPets.standOf, busy: () => exams.running || fishing.active, say: (text) => sayPlayer(text, 2.4), warp: (at, color, size) => arenaFx.beam(at, color, size), summon, gate: townGate, wake: () => purse.sleeping && wakeUp('⚔️ Dậy đi lôi đài!', true), closeMap });
town.arena = arena;
town.arenaDesk = district.arenaDesk;
const portraits = new Map();
function portraitOf(id) {
  if (portraits.has(id)) return portraits.get(id);
  const profile = town.all.find((member) => member.id === id)?.profile;
  const model = id === PLAYER ? (modelReady ? createModel('player') : createPlayer()) : profile ? (profile.model && hasModel(profile.model) ? createModel(profile.model) : createWalker(profile.look)) : null;
  const img = new Image();
  if (model) paintPortrait(renderer, model, img);
  portraits.set(id, img.getAttribute('src'));
  return portraits.get(id);
}
const arenaBattle = createArenaBattle({ arena, fx: arenaFx, troupe: arenaPets, nameOf, portraitOf, here: () => arenaTrip.here, cast: createArenaCast({ nameOf }), hidden: () => arenaDuel.open, onHit: (stage) => arenaTrip.cheer(stage), onWatch: watchStage });
const arenaDuel = createArenaDuel({ arena, nameOf, portraitOf, now: () => gameNow(), sounds: uiSounds, onTurn: () => arenaBattle.played(), onLeave: () => arenaTrip.leave(), veil: (keep) => (keep ? town.veil(keep) : town.unveil()), focus: (stage, toward) => arenaIsland.focusStage(stage, toward) });
const bracketDialog = createBracketDialog({ arena, nameOf, now: () => gameNow() });
const arenaDesk = createArenaDesk({ arena, minutes: () => gameNow(), greet: (text, duration) => district.arenaDesk?.say(text, duration) });
arena.onFinish((event) => {
  for (const { id, wins, rank, fought } of event.places) if (fought) pets.attend(id, 'arena', { score: wins, champion: rank === 1 });
  if (!event.entrants.includes(PLAYER)) return;
  mailbox.notify({ icon: '⚔️', lines: arenaLines(event, nameOf), keep: true, days: RECORD_DAYS, tag: 'arena' });
});
if (arena.purged) mailbox.removeWhere((mail) => mail.tag === 'arena' || mail.icon === '⚔️');

function watchStage(stage) {
  if (arenaTrip.fighting || purse.sleeping) return;
  const spot = watchSpot(stage);
  watchTrip = { stage, spot };
  player.requestMove(new THREE.Vector3(spot.x, 0, spot.z), true);
}

function updateArena(dt) {
  arena.tick(gameNow());
  if (!hasEntered()) return;
  const now = gameNow();
  arenaTrip.update(now, clock.elapsedTime);
  arenaPets.update(arena.event, now, clock.elapsedTime);
  arenaBattle.update(now, dt, player.position);
  arenaIsland.paintBoard(bracketKey(arena.event, now), (ctx) => drawBracket(ctx, BOARD_SIZE, arena.event, { nameOf, now, palette: PALETTES.board }));
  if (!arenaDuel.running && arenaTrip.fighting && arena.liveMatch(PLAYER) && !kanjiQuiz.open && !exams.running) arenaDuel.run();
}
const blessingDialog = createBlessingDialog({
  blessing,
  minutes: () => context.minutes,
  onJoin: () => {
    if (!economy.joinBlessing(PLAYER, blessing.session(context.minutes), purse)) {
      sayPlayer(`Mình chưa đủ ${coins(BLESSING.fee)} lệ phí chúc phúc.`, 2.4);
      return false;
    }
    const joined = blessing.join(PLAYER, context.minutes);
    if (joined) {
      playerDid('blessing');
      dropBlessingMail();
      openTally(blessing.session(context.minutes));
    }
    return joined;
  },
  onStart: () => blessing.startTest(PLAYER, context.minutes),
});
try {
  blessing.resume(PLAYER, readSaved(BLESSING_KEY), gameNow());
} catch {}
const openGround = createOpenGround({
  bounds: { x0: WORLD.x0, x1: WORLD.x1, z0: NAV_BOUNDS.z0, z1: NAV_BOUNDS.z1 },
  heightAt: (x, z) => player.nav.heightAt(x, z),
  allowed: (x, y, z) => !inStudyRoom({ x, y, z }) && !inPetHouse({ x, z }),
});
const fireflyField = createFireflyField({ ground: openGround });
town.fireflies = fireflyField;
const chargeFee = (kind) => (who, fee) => {
  if (!ledger.purse(who).spend(fee)) return false;
  economy.collect(fee, who, kind);
  return true;
};
const lanterns = createLanterns({
  human: (id) => id === PLAYER,
  ground: openGround,
  roster: () => [PLAYER, ...town.members.map((member) => member.id)],
  budget: () => economy.lanternLeft(),
  reward: (who, now, points) => {
    const wallet = ledger.purse(who);
    const energy = points > 0 ? economy.payLantern(points) : 0;
    if (energy > 0) wallet.add('energy', energy);
    return { energy };
  },
  award: (who, { intellect, money, solved, settled }) => {
    const wallet = ledger.purse(who);
    pets.attend(who, 'lantern', { score: solved, paid: settled || null });
    if (intellect > 0) wallet.addIntellect(intellect);
    const paid = economy.payPrize(wallet, money, 'lantern');
    if (who !== PLAYER) return;
    const gifts = [intellect > 0 ? `+${intellect} trí lực` : '', paid > 0 ? `+${coins(paid)}` : ''].filter(Boolean);
    mailbox.notify({ icon: '🏮', lines: [[`Hội đèn trời đã kết thúc: bạn giải được ${solved} đèn`, ...gifts].join(' · ')], keep: true, days: 1 });
  },
  charge: chargeFee('lantern'),
});
town.lanterns = lanterns;
const lotoCourt = createLotoCourt(scene);
const loto = createLoto({
  payout: (winners, pot) => economy.payLoto(winners, pot),
  award: (winners, intellect) => {
    for (const id of winners) ledger.purse(id).addIntellect(intellect);
  },
  human: (id) => id === PLAYER,
  charge: chargeFee('loto'),
});
town.loto = loto;
town.lotoCourt = lotoCourt;
const fireworks = createFireworks({
  charge: (who, fee) => {
    if (!ledger.purse(who).spend(fee)) return false;
    economy.fireworksFee(fee, who);
    return true;
  },
  sponsor: () => economy.sponsorFireworks(),
  pay: (id, money) => economy.payFireworks(ledger.purse(id), money),
  refund: (value) => economy.returnFireworks(value),
  award: (id, intellect) => ledger.purse(id).addIntellect(intellect),
  prize: () => economy.fireworksPrize(),
  human: (id) => id === PLAYER,
});
town.fireworks = fireworks;
fireworks.onFinish(({ places }) => {
  for (const { id, words } of places) if (words > 0) pets.attend(id, 'fireworks', { score: words });
});
town.fireworksField = riverIsle.field;
const fireworksShow = createFireworksShow({ anchor: CASTLE_LOOK, eye: { x: riverIsle.field.watch.x, y: 1.6, z: riverIsle.field.watch.z } });
scene.add(fireworksShow.group);
const fireworksPanel = createFireworksPanel();
const boarHunt = createBoarHunt({
  charge: chargeFee('boar'),
  prize: () => economy.boarPrize(),
  sponsor: (value) => economy.sponsorBoar(value),
  pay: (id, money) => economy.payBoar(ledger.purse(id), money),
  refund: (value) => economy.returnBoar(value),
  award: (id, intellect) => ledger.purse(id).addIntellect(intellect),
  human: (id) => id === PLAYER,
  able: (id) => town.members.find((member) => member.id === id)?.boarAhead() ?? false,
  skillOf: (id) => traits.skill(id, 'hunt'),
});
town.boarHunt = boarHunt;
const MATERIAL_KINDS = new Set(['produce', 'fish', 'game', 'snack', 'fertilizer', 'seed']);
const materials = () => Object.keys(ITEMS).filter((item) => MATERIAL_KINDS.has(ITEMS[item].kind) && priceOf(item) >= 2).map((item) => ({ item, price: priceOf(item) }));
const raidEvents = [];
const petRaid = createPetRaid({ purseOf: (id) => ledger.purse(id), onLost: (severity) => ({ money: economy.raidLoot(severity), wrecks: townWorks.wreck(severity, materials()) }), onEvent: (event) => raidEvents.push(event), answersLive: (id) => id === PLAYER });
town.petRaid = petRaid;
town.repairWorks = (day) => townWorks.repair(day, (cost) => economy.payRepair(cost));
const worksView = createTownWorksView(
  scene,
  [
    ['shop', village.places.shop, village.places.shop.look],
    ['eatery', village.places.eatery, village.places.eatery.look],
    ['fish', village.places.fish, village.places.fish.look],
    ['chief', village.places.chief, village.places.chief.look],
    ['bank', district.bankDoor, null],
    ['hall', district.hallStand, district.hallLook],
    ['petCenter', petCenter.porch, petCenter.door],
  ]
    .filter(([, at]) => at)
    .map(([id, at, look]) => ({ id, at, look: look ?? { x: at.x, z: at.z + 1 } })),
);
const raidSites = new Map();
const navHeight = (x, z) => player.nav.heightAt(x, z);
function raidSiteOf(place) {
  if (!raidSites.has(place)) raidSites.set(place, raidSite(PET.raid.places[place], navHeight));
  return raidSites.get(place);
}
const raidStandOf = (place) => {
  const { x, z } = raidSiteOf(place);
  return new THREE.Vector3(x + RAID_STAND_GAP, 0, z);
};
const raidPlaces = { day: null, taken: new Map(), seats: null };
town.raidSeat = () => raidStandOf(petRaid.live(context.minutes)?.place ?? 'middle');
town.raidPlaceOf = (id, behind = false) => {
  if (raidPlaces.day !== context.day) Object.assign(raidPlaces, { day: context.day, taken: new Map(), seats: raidSeats(town.raidSpot, navHeight) });
  const { taken, seats } = raidPlaces;
  if (!taken.has(id) || behind) {
    const used = new Set(taken.values());
    const seat = (behind ? seats.back : [...seats.side, ...seats.back]).find((place) => !used.has(place));
    if (!seat) return town.raidSeat();
    taken.set(id, seat);
  }
  const { x, z } = taken.get(id);
  return new THREE.Vector3(x, 0, z);
};
Object.defineProperty(town, 'raidSpot', { get: () => raidSiteOf(petRaid.live(context.minutes)?.place ?? 'middle') });
const boarField = createBoarField(scene, { dust });
const boarDesk = createBoarDesk(scene);
town.boarDesk = boarDesk;
const boarPanel = createBoarPanel({ onPick: (board) => boarHunt.throwStones(PLAYER, board) });
const playerThrow = new CheerPose();
town.lanternDesk = district.lanternDesk;
town.hallDesk = district.hallDesk;
const everyone = [{ id: PLAYER, name: 'Bạn' }, ...town.all.map((member) => ({ id: member.id, name: member.name })), ...SHOPKEEPERS, ...CLASS_TEACHERS];
await economy.start({
  ledger,
  bank,
  estate,
  staff: () => [
    { id: town.teacher.id, role: 'teacher' },
    { id: town.vendor.id },
    ...town.guards.map((guard) => ({ id: guard.id, role: 'guard' })),
  ],
  people: () => everyone.map((person) => person.id),
  villagers: () => town.members.map((member) => member.id),
  now: gameNow,
  paused: () => document.hidden,
  away: createAwaySim({ town, contextAt }),
  totals: { arena: arena.totalDamage, lantern: lanterns.totalOf, fireworks: fireworks.totalOf, boar: boarHunt.totalOf },
  progress: (share) => loadingStep(0.82 + share * 0.08, 'Làng qua những ngày vắng'),
});
const BED_NEED_ICONS = { ripe: '🧺', water: '💧', clear: '🍂', empty: '🫘' };
function assetsOf(id) {
  const house = estate.houseOf(id);
  const homes = house ? [{ icon: '🏡', title: `Nhà số ${house.id}`, detail: estate.sizeName(house), point: town.places.homes.get(house.id) ?? null }] : [];
  return [...homes, ...farm.leasesOf(id).map((lease) => ({ icon: '🌾', title: `X: ${Math.round(lease.point.x)}`, left: lease.left, point: lease.point, badges: lease.needs.map((need) => BED_NEED_ICONS[need]) }))];
}
const traitHolders = new Set([PLAYER, ...town.members.map((member) => member.id)]);
const profileDialog = createProfile({
  ledger,
  bank,
  estate,
  arena,
  people: everyone,
  portraitOf,
  assetsOf,
  takesPart: (id) => traitHolders.has(id),
  canLocate: (id) => !!whereIs(id),
  onLocate: (id) => showOnMap(id),
  onTravel: (point) => {
    stashPopups();
    travelTo(point);
  },
  self: PLAYER,
  onReset: resetGame,
});
createRanking({ ledger, bank, estate, arena, lanterns, fireworks, boarHunt, people: everyone, learners: traitHolders, now: gameNow, onPick: profileDialog.open });
const hallRank = createHallRank({ people: [{ id: PLAYER, name: 'Bạn' }, ...town.all.map((member) => ({ id: member.id, name: member.name }))], onPick: profileDialog.open });
document.getElementById('vitals').addEventListener('click', () => profileDialog.open(PLAYER));
createStandingsBoard({ buttonId: 'lanternBtn', boardId: 'lanternBoard', icon: '🏮', active: () => lanterns.active(gameNow()), standings: () => lanterns.standings(gameNow()), people: everyone, every: 0, onPick: profileDialog.open });
createStandingsBoard({ buttonId: 'fireworksBtn', boardId: 'fireworksBoard', icon: '🎆', active: () => fireworks.live(gameNow()), standings: () => fireworks.standings(gameNow()), people: everyone, every: 5000, onPick: profileDialog.open });
window.census = () => economy.census();
window.fireworksPace = () => fireworks.pace(PLAYER);

window.uploadVault = uploadPrivate;

let context = null;

function contextAt(minutes) {
  const minute = minuteOfDay(minutes);
  return {
    minutes,
    minute,
    day: dayOf(minutes),
    night: minute >= ROUTINE.home || minute < ROUTINE.wake,
    shopOpen: shopOpen(minutes),
    fishOpen: fishShopOpen(minutes),
    boatOpen: boatOpen(minutes),
    martOpen: martOpen(minutes),
    chiefOpen: chiefOpen(minutes),
    bankOpen: bankOpen(minutes),
  };
}
context = contextAt(gameNow());

function playerDid(kind) {
  traits.practice(PLAYER, kind, context.minutes);
}

function playerWorked(kind, effort) {
  playerDid(kind);
  traits.train(PLAYER, kind, effort, context.day);
}

function caughtBy(work) {
  playerQuest(work);
  return elementNote(findElement(purse, work));
}
function playerQuest(kind, deck = null) {
  quests.note(PLAYER, kind, context.day, 1, deck);
}

function settlePlayerTraits() {
  traits.settle(PLAYER, context.day, { tired: purse.energy < ENERGY.low, debt: bank.debt(PLAYER) > 0 });
}
settlePlayerTraits();

const angler = createAngler(scene, avatar);
const kanjiQuiz = createKanjiQuiz({ practiceOpen: (item) => certify.groupsCertified(PLAYER, item.deck, item.groups) });

function gainIntellect() {
  purse.addIntellect(1);
  regen.intellect(1, player.position);
  uiSounds.correct();
}

function dropIntellect(source) {
  if (Math.random() >= CERTIFY.dropChance) return;
  if (!economy.claimDrop(source, PLAYER)) return;
  gainIntellect();
}

function harvestPrize() {
  const prize = economy.harvestPrize(PLAYER);
  if (prize === 'intellect') return gainIntellect();
  if (prize === 'coin') {
    purse.earn(CERTIFY.harvestCoin);
    regen.coin(CERTIFY.harvestCoin, player.position);
  } else {
    purse.add('energy', 1);
    sayPlayer(`+1 ${ITEMS.energy.icon}`, 1.2, { plain: true });
  }
  uiSounds.correct();
}

const answerSound = (right) => (right ? uiSounds.correct() : uiSounds.wrong());

function sideAsk(options, onCorrect) {
  return kanjiQuiz.ask({ closeAfter: CERTIFY.sideCloseMs, onAnswer: answerSound, ...options, keys: certify.pool(PLAYER) }).then((result) => {
    if (result.empty) return { correct: true, entry: null, skipped: true };
    if (result.entry && !result.cancelled) certify.markWeak(PLAYER, result.entry.key, result.correct);
    if (result.correct) onCorrect();
    return result;
  });
}

const sideQuiz = (onCorrect) => ({
  get open() {
    return kanjiQuiz.open;
  },
  ask: (options) => sideAsk(options, onCorrect),
  cancel: () => kanjiQuiz.cancel(),
});
const harvestQuiz = sideQuiz(harvestPrize);
const fishQuiz = sideQuiz(() => dropIntellect('fish'));
const huntQuiz = sideQuiz(() => dropIntellect('hunt'));

const certView = createCertView({
  actor: PLAYER,
  viewsLeft: () => economy.dropsLeft('certView', PLAYER),
  onViewed: () => {
    if (economy.claimDrop('certView', PLAYER)) gainIntellect();
  },
});
const fishing = createPlayerFishing({
  river,
  purse,
  angler,
  quiz: fishQuiz,
  harvest: effects.harvest,
  player,
  say: (text, seconds) => sayPlayer(text, seconds),
  now: () => clock.elapsedTime,
  minutes: () => context.minutes,
  skill: () => traits.skill(PLAYER, 'fish'),
  train: playerWorked,
  onCatch: () => caughtBy('fish'),
  sounds: uiSounds,
});
const mountain = createMountain({
  nav: () => player.nav,
  stepSound,
  purse,
  quiz: huntQuiz,
  player,
  say: (text, seconds) => sayPlayer(text, seconds),
  day: () => context.day,
  train: playerWorked,
  onCatch: () => caughtBy('hunt'),
  onBoarHit(dx, dz) {
    stopWork();
    leaveLine();
    player.knockBack(dx, dz, HUNTING.knockback);
    const lost = Math.min(purse.energy, HUNTING.boarHit);
    if (lost > 0) purse.spendEnergy(lost);
    sayPlayer('Ui da! Lợn rừng húc!', 2);
  },
});
regions.add(mountain.region());
town.wildlife = mountain.wildlife;

const studyMusic = new StudyMusic({ study: ['assets/music/study'] });
const exams = createExams({ quiz: kanjiQuiz, sounds: uiSounds });
const examHall = createExamHall({
  purse,
  exams,
  mailbox,
  minutes: () => context.minutes,
  say: (text) => sayPlayer(text, 3),
  onRegister: (deck) => goExamSeat(deck),
  onTrain: () => goExamSeat(null, 'training'),
  onRetakeReady(deck) {
    sendQualifyMail(deck, retakeReason(deck));
  },
  arenaClash: (now, span) => arena.clash(PLAYER, now, span),
});
const endOfDay = () => (dayOf(context.minutes) + 1) * DAY_MINUTES;
function sendQualifyMail(deck, reason) {
  mailbox.removeTag(qualifyTag(deck));
  mailbox.notify({ ...qualifyMail(deck, reason, context.minutes), point: TEACHER_STAND, visit: 'teacher' });
}
const study = createStudy({
  purse,
  music: studyMusic,
  sounds: uiSounds,
  exams,
  arenaClash: (span) => arena.clash(PLAYER, gameNow(), span),
  onPaid(mode, deck) {
    playerDid('study');
    traits.note(PLAYER, 'study', context.day);
    if (mode === 'review') playerQuest('review', deck);
  },
  onQualified(deck) {
    sendQualifyMail(deck, passedInternalReason(deck));
  },
  onLearn: (deck) => playerQuest('learn', deck),
  onSitMinute: (deck) => playerQuest('sit', deck),
  onRead: (room) => playerQuest('read', room),
  onDrillIntellect(amount) {
    purse.addIntellect(amount);
    regen.intellect(amount, player.position);
    uiSounds.correct();
  },
  onDrillDiamond(amount) {
    regen.diamond(amount, player.position);
    uiSounds.correct();
  },
  onSitOver(result) {
    const seat = player.seat;
    if (!seat?.study) return;
    playerSeats.rest(seat, 'player', clock.elapsedTime + CERTIFY.seatRest);
    player.standUp();
    if (result) sayPlayer(result, 6);
    else sayPlayer(`Hết lượt ngồi. Sang ghế khác hoặc đợi ${Math.round(CERTIFY.seatRest / 60)} phút.`, 3);
  },
});
player.lookTarget = school.teacherHead;
player.onFacingTeacher = () => {
  if (player.seat?.study) {
    study.open(player.seat.deck);
    toolbar.autoHide(true);
  }
  if (player.seat?.internal) beginInternalExam();
  if (player.seat && player.seat === examTrip?.seat) beginExamSitting();
};
player.onStand = () => {
  study.close();
  toolbar.autoHide(false);
};


const fireflies = createFireflies({ scene, field: fireflyField });
const skyLanterns = createSkyLanterns(scene, { known: (key) => knowsLantern(PLAYER, key) });
const lanternDialog = createLanternDialog({ sounds: uiSounds, attempt: (id, answer) => lanterns.attempt(PLAYER, id, answer, context.minutes) });
const fireflyLamp = createFireflyLamp(scene);
const playerLamp = createLampBurner();
const catchFrom = player.position.clone();
function playerPetBody() {
  if (arenaTrip.emerging || player.cloaked) return null;
  const seated = player.posture !== 'free' && !!player.seat;
  const { x, z } = seated ? player.seat.spot : player.position;
  return { x, y: player.position.y, z, facing: player.facing, speed: seated ? 0 : Math.hypot(player.velocity.x, player.velocity.z), settled: seated || player.resting };
}
const caveMobs = () => trainCaves.flatMap((cave) => cave.bodies());
function peopleAround() {
  const people = town.all
    .filter((member) => member.visible && member.near)
    .map(({ position, facing, velocity, state, seatRef }) => {
      const seated = state === 'seated';
      const { x, z } = (seated && seatRef?.spot) || position;
      const pace = seated ? 0 : velocity;
      return { seated, x, y: position.y, z, vx: Math.sin(facing) * pace, vz: Math.cos(facing) * pace, radius: PERSON_RADIUS, height: PERSON_HEIGHT };
    });
  if (player.posture === 'free' && !player.cloaked) {
    const { x, y, z } = player.position;
    people.push({ x, y, z, vx: player.velocity.x, vz: player.velocity.z, radius: PERSON_RADIUS, height: PERSON_HEIGHT });
  }
  people.push(...caveMobs());
  return people;
}
const petCompany = createPetCompany({
  scene,
  self: PLAYER,
  selfBody: playerPetBody,
  members: () => town.members,
  floorAt: (x, z) => boatPier.floorAt(x, z) ?? player.nav.heightAt(x, z),
  clearAt: (x, z) => player.nav.bodyClear(x, z),
  crowd: peopleAround,
});
const wildPets = createWildPets({ scene, ground: openGround, heightAt: (x, z) => player.nav.heightAt(x, z) });
town.wildPets = wildPets;
town.petCenter = petCenter;
const worksUI = createWorksDialog({ purse, sounds: uiSounds });
const petPortraits = new Map();
const portraitQueue = [];
function drawPetPortrait(key, species, coat, form) {
  const model = createPetModel(species, coat, form);
  model.setPose({ ...STAND, t: 0, phase: 0, sit: 1 });
  model.group.rotation.y = PET_PORTRAIT_TURN;
  const img = new Image();
  paintPortrait(renderer, model, img);
  petPortraits.set(key, img.getAttribute('src'));
}
function drawQueuedPortrait() {
  const next = portraitQueue[0];
  if (!next) return;
  drawPetPortrait(next.key, next.species, next.coat, next.form);
  portraitQueue.shift();
  petPanel.repaint();
  petComputer.repaint();
  petExpDialog.repaint();
  petStoreUI.repaint();
  if (portraitQueue.length) setTimeout(drawQueuedPortrait, 60);
}
function petPortrait({ species, coat, form = 'cub' }) {
  if (!hasPetModel(species)) return null;
  const key = `${species}:${coat}:${form}`;
  if (petPortraits.has(key)) return petPortraits.get(key);
  if (petModelReady(species, coat, form)) {
    drawPetPortrait(key, species, coat, form);
    return petPortraits.get(key);
  }
  if (!portraitQueue.some((item) => item.key === key)) {
    portraitQueue.push({ key, species, coat, form });
    if (portraitQueue.length === 1) setTimeout(drawQueuedPortrait, 60);
  }
  return null;
}
const petCardUI = createPetCardDialog({ purse, sounds: uiSounds, onStudy: () => travelTo(HALL_PLACES.get(CARD_DECK).point) });
const ALTAR_NEAR = 4;
const petAltarSpot = {
  near: () => inPetHouse(player.position) && Math.hypot(player.position.x - petCenter.spots.altar.at.x, player.position.z - petCenter.spots.altar.at.z) < ALTAR_NEAR && townWorks.open('petCenter'),
  evolve() {
    const form = pets.evolveNeeds(purse)?.form;
    if (!form) return;
    const evolve = () => {
      const done = pets.evolve(purse);
      if (done) uiSounds.correct();
      if (done === 'grown') {
        const { name, element } = pets.view(PLAYER);
        sayPlayer(`${name} thức tỉnh hệ ${elementOf(element).name}!`, 3.2);
      }
      return done;
    };
    if (petRite.owner !== null) sayPlayer('Chờ bé kia tiến hóa xong đã nhé!', 2.2);
    else if (!petRite.start(PLAYER, { color: RITE_COLOR[form], evolve })) evolve();
  },
  go: () => startTrip(() => {
    const { stand, at } = petCenter.spots.altar;
    leaveLine();
    goDo(petCorners.altar, { stand, x: at.x, z: at.z }, 'petCenter', true);
  }),
};
const petRite = createPetRite({ company: petCompany, altar: { spot: petCenter.spots.altar, flare: (color) => petCenter.flare(color) } });
const RITE_COLOR = { grown: 0xfff0c0, fierce: 0xffb070, warlord: 0xff8a50, overlord: 0xff7a5a, spirit: 0xa8f4ea, celestial: 0xffe9ae, divine: 0xd8ecff };
town.petRite = (id, form, evolve) => petRite.start(id, { color: RITE_COLOR[form], evolve });
town.bulkyPets = () => [...petCompany.bulky(), ...caveMobs()];
const petBusy = () => petBattle.active || trainBattle.active || petRaid.fighting(PLAYER) || petRite.owner === PLAYER;
const petPanel = createPetPanel({ busy: petBusy, purse, portrait: petPortrait, sounds: uiSounds, onCards: () => petCardUI.open() });
const petCenterUI = createPetCenterDialog({ purse, portrait: petPortrait, sounds: uiSounds, onReveal: (pet) => petCenter.say('⭐'.repeat(pet.stars), 2.4) });
purse.onChange(({ item, amount }) => {
  if (ITEMS[item]?.kind !== 'wildPet' || !(amount > 0)) return;
  mailbox.removeTag(PET_CALL);
  mailbox.notify({ icon: ITEMS[item].icon, lines: [`Bạn có ${ITEMS[item].name.toLowerCase()}.`], place: PET_CENTER_NAME, point: petCenter.stand, keep: true, tag: PET_CALL });
});
function petCenterBroken() {
  if (townWorks.open('petCenter')) return false;
  sayPlayer('Trung tâm đang hư, chờ sửa xong đã.', 2.4);
  return true;
}
function openPetCenter() {
  if (petCenterBroken()) return;
  mailbox.removeTag(PET_CALL);
  attendPlayer(petCenter, () => petCenterUI.isOpen);
  petCenter.greet();
  petCenterUI.open();
}
const petCenterDesk = {
  act() {
    openPetCenter();
    return null;
  },
};
const petShopUI = createPetShopDialog({ purse, sounds: uiSounds });
const petShopDesk = {
  act() {
    if (petCenterBroken()) return null;
    const { shop } = petCenter.spots;
    attendPlayer(shop, () => petShopUI.isOpen);
    shop.greet();
    petShopUI.open();
    return null;
  },
};
const petCorner = (page) => ({
  act() {
    if (!petCenterBroken() && !petPanel.open(page)) sayPlayer('Dắt theo một bé đã nhé!', 2.4);
    return null;
  },
});
function careOption(pet) {
  if (pet.inCare) return { name: `${pet.name} · còn ${Math.ceil(pet.restLeft)} phút`, icon: '💊', info: true };
  const plan = pets.carePlan(PLAYER, pet.no);
  const health = `${pet.name} ${Math.floor(pet.health * 100)}%`;
  if (!plan) return { name: `${health} · tự khỏe sau ${Math.ceil((1 - pet.health) * PET.health.minutes)} phút`, icon: '💤', info: true };
  return { id: pet.no, fee: plan.fee, name: `${health} · ${coins(plan.fee)} · ${Math.ceil(plan.to - gameNow())} phút`, icon: '💊' };
}
function openPetCare() {
  if (petBusy()) {
    sayPlayer('Thú cưng đang đánh mà!', 2);
    return;
  }
  const weary = pets.list(PLAYER).filter((pet) => pet.inCare || 1 - pet.health >= PET.health.least);
  if (!weary.length) {
    sayPlayer('Các bé đều khỏe!', 2);
    return;
  }
  picker.open({ title: 'Lồng chăm sóc', options: weary.map(careOption), x: window.innerWidth / 2, y: window.innerHeight / 2, menu: true }, ({ id, fee }) => {
    if (purse.money < fee) {
      sayPlayer('Không đủ tiền rồi!', 2);
      return;
    }
    if (pets.care(purse, id)) uiSounds.pop();
  });
}
const petCareSpot = {
  act() {
    if (!petCenterBroken()) openPetCare();
    return null;
  },
};
const petReadyTag = (no) => `petReady:${no}`;
const petPickup = {
  act(id, { no }) {
    const pet = pets.one(PLAYER, no);
    if (!pet || pet.restLeft > 0 || petBusy()) return null;
    petCompany.enterFrom(PLAYER, petCenter.lodgerSpot(`${PLAYER}:${no}`));
    pets.lead(PLAYER, no);
    uiSounds.correct();
    sayPlayer(`${pet.name}, về nhà thôi!`, 2.2);
    return null;
  },
};
function fetchPet(no) {
  const pet = pets.one(PLAYER, no);
  if (!pet || pet.lead || pet.restLeft > 0) return true;
  if (petBusy()) {
    sayPlayer('Thú cưng đang đánh mà!', 2);
    return false;
  }
  const { stand } = petCenter;
  startTrip(() => {
    leaveLine();
    goDo(petPickup, { no, stand, x: stand.x, z: stand.z }, 'petCenter', true);
  });
  return false;
}
function watchRestingPets() {
  const lead = pets.view(PLAYER);
  if (lead?.restLeft > 0 && !petBusy() && !petRaid.live(context.minutes) && !petCompany.bodyOf(PLAYER)) pets.lead(PLAYER, null);
  for (const { no, name, lead: here } of pets.takeRested(PLAYER)) {
    if (here) continue;
    mailbox.removeTag(petReadyTag(no));
    mailbox.notify({ icon: '🐾', lines: [`${name} khỏe lại rồi, đón bé về nhé!`], keep: true, days: RECORD_DAYS, tag: petReadyTag(no), attach: { pet: no } });
  }
}
pets.onChange((id, kind) => {
  if (id !== PLAYER || (kind !== 'lead' && kind !== 'sell')) return;
  const mine = pets.list(PLAYER);
  const current = mine.find((pet) => pet.lead);
  mailbox.removeWhere(({ tag, claimed, attach }) => !claimed && attach?.pet !== undefined && tag === petReadyTag(attach.pet) && (attach.pet === current?.no || !mine.some((pet) => pet.no === attach.pet)));
});
const petComputer = createPetComputer({ purse, portrait: petPortrait, sounds: uiSounds, altar: petAltarSpot, busy: petBusy });
const petExpDialog = createPetExpDialog({ purse, portrait: petPortrait, onEmpty: () => sayPlayer('Bạn chưa có thú cưng nào.', 2.2), onPet: (no) => petPanel.open(null, no) });
const petStoreUI = createPetStoreDialog({ purse, portrait: petPortrait, sounds: uiSounds });
const petStoreSpot = {
  act() {
    if (!petCenterBroken()) petStoreUI.open();
    return null;
  },
};
const petRecordAt = (page) => ({
  act() {
    if (!petCenterBroken() && !petComputer.open(page)) sayPlayer('Bạn chưa có thú cưng nào.', 2.2);
    return null;
  },
});
const petCorners = { shop: petShopDesk, store: petStoreSpot, computer: petRecordAt(), altar: petRecordAt('evolve'), kitchen: petCorner('care'), care: petCareSpot };
const levelWith = (base) => (x, z) => {
  const floor = navHeight(x, z);
  return floor !== null && Math.abs(floor - base()) < 1.6;
};
const petFx = createPetFx(scene, {
  floorAt: navHeight,
  shake(amount) {
    if (petBattle.active || trainBattle.active || raidStage.near()) petShake = Math.max(petShake, Math.min(1.2, amount));
  },
});
const BATTLE_PITCH = 0.3;
let heldLook = null;
const battleLook = {
  hold() {
    heldLook = { yaw: player.yaw, pitch: player.pitch };
    player.pitch = BATTLE_PITCH;
  },
  turned: () => (heldLook ? { yaw: player.yaw - heldLook.yaw, pitch: player.pitch - BATTLE_PITCH } : { yaw: 0, pitch: 0 }),
  restore() {
    if (heldLook) Object.assign(player, heldLook);
    heldLook = null;
  },
};
function enterZone({ name, levels: [low, high], arrival }) {
  passGate(arrival, () => {
    const pet = pets.view(PLAYER);
    if (pet && low - pet.lv >= PET.train.riskyGap) sayPlayer(`${name} toàn quái Lv ${low}–${high}, cẩn thận!`, 2.8);
  });
}
const trainBattle = createTrainBattle({ scene, self: PLAYER, purse, field: createTrainFields(), look: battleLook, fx: petFx, hud: createTrainHud({ portrait: petPortrait }), sounds: uiSounds, onEnd: trainOver });
function meetTrainMob(mob, cave) {
  if (trainBattle.active || player.posture !== 'free' || player.lying || purse.sleeping || arenaTrip.here || popupOpen()) return;
  const pet = pets.view(PLAYER);
  const blocker = !pet ? 'Phải dắt theo một thú cưng mới đánh được.' : pet.inCare ? `${pet.name} đang ở lồng chăm sóc.` : pet.restLeft > 0 ? `${pet.name} đang mệt, nghỉ thêm ${Math.ceil(pet.restLeft)} phút nữa.` : petRaid.fighting(PLAYER) ? 'Thú cưng đang đánh boss.' : null;
  cave.calm(mob, blocker ? 5 : undefined);
  player.clearPath();
  if (blocker) {
    sayPlayer(blocker, 2.4);
    return;
  }
  stopWork();
  document.body.classList.add('training');
  trainBattle.start({ foes: mob.body.foes, zone: mob.zone, boss: !!mob.boss, mob, cave });
}
function trainOver({ outcome, encounter: { mob, cave, zone }, name }) {
  document.body.classList.remove('training');
  if (outcome === 'win') cave.beaten(mob);
  else cave.calm(mob, PET.train.calm * 2);
  if (outcome !== 'lose') return;
  const { arrival } = ZONES[zone];
  player.place(new THREE.Vector3(arrival.x, TRAIN_Y, arrival.z), 0);
  sayPlayer(`${name} kiệt sức rồi, về thôi!`, 2.6);
}
const petBattle = createPetBattle({
  self: PLAYER,
  purse,
  company: petCompany,
  wilds: wildPets,
  fx: petFx,
  hud: createPetBattleHud({ purse }),
  portrait: petPortrait,
  sounds: uiSounds,
  player: () => player.position,
  say: (text, seconds) => sayPlayer(text, seconds),
  allowed: () => !purse.sleeping && !arenaTrip.here && !arenaTrip.fighting && player.posture === 'free' && !player.lying,
  clearAt: levelWith(() => player.position.y),
});
function catchWildPet(wild) {
  if (petBattle.active) return null;
  if (!wildPets.reachable(wild, player.position)) return wild.state === 'gone' || wild.state === 'flee' || wild.state === 'battle' ? 'Nó chạy mất rồi!' : 'Xa quá, lại gần thêm chút!';
  const blocker = petRaid.fighting(PLAYER) ? 'Thú cưng đang đánh boss.' : petBattle.blocker();
  if (blocker) return blocker;
  if (!purse.spendEnergy(PET.wild.energy)) return 'Mệt quá, không đuổi nổi nữa!';
  playerWorked('hunt', PET.wild.energy);
  player.faceToward(wild.x, wild.z);
  player.faceTarget(wild, { then: () => {} });
  petBattle.start(wild);
  return null;
}
const RAID_CALL = 'petRaid';
const RAID_JOIN_RANGE = 24;
const MAX_LIVE_EVENTS = 200;
const raidStage = createPetRaidStage({
  scene,
  raid: petRaid,
  company: petCompany,
  fx: petFx,
  player: () => player.position,
  self: PLAYER,
  nudge: (body, dx, dz) => town.nudge(body, dx, dz),
  people: () => [...town.all.filter((member) => member.visible && member.near), ...(player.posture === 'free' ? [player] : [])],
  floorAt: navHeight,
  siteOf: raidSiteOf,
  sounds: uiSounds,
});
const raidJoinable = () => !petBattle.active && raidStage.closeTo(RAID_JOIN_RANGE) && (petRaid.canJoin(PLAYER) || petRaid.canReturn(PLAYER));
function joinRaid() {
  if (petRaid.fighting(PLAYER) || petBattle.active) return;
  if (!petRaid.live(context.minutes)) return;
  const fighter = petRaid.fighter(PLAYER);
  const blocker = fighter && fighter.hp <= 0 ? 'Thú cưng kiệt sức rồi.' : petBattle.blocker();
  if (blocker) {
    sayPlayer(blocker, 2.4);
    return;
  }
  if (petRaid.join(PLAYER)) uiSounds.pop();
  else sayPlayer('Đội đánh boss đủ người rồi.', 2.4);
}
const raidDesk = {
  act() {
    joinRaid();
    return null;
  },
};
const raidHud = createPetRaidHud({
  onJoin: joinRaid,
  portrait: petPortrait,
  onSwap(no) {
    if (!petBusy() && pets.lead(PLAYER, no) && petRaid.join(PLAYER)) uiSounds.pop();
  },
});
const raidQuiz = createPetRaidQuiz({
  actor: PLAYER,
  onAnswer(correct, answered) {
    if (!answered || !petRaid.answer(PLAYER, correct)) return;
    if (correct) {
      uiSounds.correct();
      petCompany.cheer(PLAYER);
    } else uiSounds.wrong();
  },
});
const raidSaid = new Set();

function announceRaid(raid, stage) {
  const key = `${raid.day}:${stage}`;
  if (raidSaid.has(key)) return;
  raidSaid.add(key);
  const { icon, name } = PET.raid.bosses[raid.boss];
  const place = PET.raid.places[raid.place].name.toLowerCase();
  const text = stage === 'soon' ? `${icon} ${name} sắp tràn vào ${place}, còn ${Math.max(1, Math.ceil(raid.start - context.minutes))} phút!` : `${icon} ${name} đang tấn công ${place}!`;
  broadcast.show(text);
}

const WORKS_CALL = 'townWorks';
const worksMailed = dailyMark('langsch.worksMail');
function mailWorks() {
  const damaged = townWorks.damaged();
  if (!damaged.length) {
    if (mailbox.hasTag(WORKS_CALL)) mailbox.removeTag(WORKS_CALL);
    return;
  }
  if (worksMailed.done(townWorks.version)) return;
  worksMailed.mark(townWorks.version);
  mailbox.removeTag(WORKS_CALL);
  const lists = damaged.map((id) => `${WORKS.names[id]}: ${townWorks.needs(id).map(({ item, left }) => `${ITEMS[item].name} × ${left}`).join(', ')}`);
  mailbox.notify({ icon: '🔨', lines: ['Thị trưởng kêu gọi bà con tùy lòng góp đồ sửa làng.', ...lists], place: WORKS.names.hall, point: district.hallStand, keep: true, tag: WORKS_CALL });
}
townWorks.onMended((donors) => {
  const mine = donors[PLAYER];
  if (!mine) return;
  mailbox.notify({ icon: '🏛️', lines: [`Làng đã sửa xong. Thị trưởng cảm ơn bạn đã góp ${mine} món.`], keep: true, days: 1 });
});

let raidMailDay;
function mailRaid(now) {
  const raid = petRaid.expected(now);
  const day = raid?.day ?? null;
  if (day === raidMailDay) return;
  raidMailDay = day;
  if (!raid) {
    mailbox.removeTag(RAID_CALL);
    return;
  }
  if (mailbox.hasTag(RAID_CALL)) return;
  const { icon, name } = PET.raid.bosses[raid.boss];
  mailbox.notify({ icon, lines: [`${name} sẽ tấn công ${PET.raid.places[raid.place].name.toLowerCase()} lúc ${clockText(minuteOfDay(raid.start))} tối nay.`], place: PET.raid.places[raid.place].name, point: raidStandOf(raid.place), keep: true, expires: raid.end, tag: RAID_CALL });
}

function reportRaid({ raid, won, prizes, damage }) {
  const { icon, name } = PET.raid.bosses[raid.boss];
  if (damage) {
    const wrecks = damage.wrecks.map(({ id, loss }) => `${WORKS.names[id]} −${loss} máu`);
    mailbox.notify({ icon, lines: [`${name} phá làng ${dateText(raid.day * DAY_MINUTES)}: cướp ${coins(damage.money)}${wrecks.length ? ` · ${wrecks.join(' · ')}` : ''}`], keep: true, days: 1 });
  }
  const mine = prizes.find((prize) => prize.id === PLAYER);
  if (hasEntered()) broadcast.show(won ? `Cả làng đã đánh bại ${name}!` : `${name} phá làng rồi bỏ đi!`);
  if (!mine) return;
  const gifts = won ? [...Object.entries(mine.stones).map(([stone, count]) => [stoneId(stone), count]), ...(mine.cards ? [[PET_CARD, mine.cards]] : [])] : Object.entries(PET.raid.lostGift);
  const stones = gifts.map(([item, count]) => `+${count} ${ITEMS[item].icon}`).join(' ');
  mailbox.notify({ icon, lines: [`${name} ${won ? 'bại trận' : 'bỏ đi'} · Hạng ${mine.rank}/${prizes.length} · 💥 ${mine.damage} · ${stones}${mine.gain > 0 ? ` · +${mine.gain} exp` : ''}`], keep: true, expires: endOfDay() });
}

let battling = false;
function clearScreen(on) {
  if (battling === on) return;
  battling = on;
  toolbar.autoHide(on);
  document.body.classList.toggle('pet-battling', on);
}

let bossSeenAt = -Infinity;
function watchBoss(t) {
  const focus = petRaid.fighting(PLAYER) && raidStage.near() ? raidStage.focus : null;
  player.watching = focus;
  if (!focus) {
    bossSeenAt = -Infinity;
    return;
  }
  if (player.cameraGoal || t - bossSeenAt < BOSS_VIEW.every || performance.now() - player.draggedAt < BOSS_VIEW.yield) return;
  bossSeenAt = t;
  const site = raidStage.site;
  const aim = Math.atan2(-(site.x - player.position.x), -(site.z - player.position.z));
  if (Math.abs(Math.atan2(Math.sin(aim - player.yaw), Math.cos(aim - player.yaw))) > BOSS_VIEW.wide) player.lookUpToward(site, BOSS_VIEW.pitch);
}

function updateRaid(dt, t) {
  const now = context.minutes;
  if (!economy.catching) {
    petRaid.tick(now);
    town.repairWorks(context.day);
  }
  worksView.update(t, camera);
  const news = raidEvents.splice(0);
  for (const event of news) if (event.type === 'join') raidStage.renew(event.id);
  const events = news.filter((event) => event.type !== 'join');
  if (events.length && events.length <= MAX_LIVE_EVENTS) raidStage.receive(events);
  for (const event of events) if (event.type === 'over') reportRaid(event);
  const live = petRaid.live(now);
  if (!economy.catching) {
    mailRaid(now);
    mailWorks();
  }
  if (hasEntered()) {
    const coming = petRaid.upcoming(now);
    if (coming) announceRaid(coming, 'soon');
    if (live) announceRaid(live, 'live');
  }
  petFx.setNight(Math.max(0, shownNight));
  raidStage.update(dt, t, camera, { live, now, night: Math.max(0, shownNight) });
  town.raidAlarm = live ? raidSiteOf(live.place) : null;
  const inRaid = !!live && petRaid.fighting(PLAYER) && raidStage.near() && !petBattle.active;
  clearScreen(inRaid || petBattle.active || trainBattle.active);
  raidQuiz.update(dt, inRaid);
  const fallen = !!live && raidStage.near() && petRaid.fighter(PLAYER)?.hp === 0;
  raidHud.show(!!live && raidStage.near() && !petBattle.active && raidJoinable(), fallen ? pets.bench(PLAYER) : []);
}
const SPAR = { task: 'petCatch', beat: 0.85, near: 1.75, color: 0xfff0d0 };
const petSpars = new Map();
function endSpar(id) {
  const spar = petSpars.get(id);
  if (!spar) return;
  petSpars.delete(id);
  petCompany.station(id, null);
  wildPets.calm(spar.wild);
}
town.petBeat = (id) => {
  const body = petCompany.bodyOf(id);
  if (!body) return;
  const angle = Math.random() * Math.PI * 2;
  const ahead = { x: Math.sin(angle), z: Math.cos(angle) };
  petCompany.act(id, 'lunge', ahead, 1);
  petFx.struck({ x: body.x + ahead.x, y: body.y + 0.5, z: body.z + ahead.z, floor: body.floor }, SPAR.color, 0.7);
};
town.petSpar = (id, wild, on) => {
  endSpar(id);
  if (!on) return;
  const member = town.members.find((item) => item.id === id);
  const gap = Math.hypot(member.position.x - wild.x, member.position.z - wild.z) || 1;
  const reach = Math.min(SPAR.near + wildPets.bodyOf(wild).radius, gap);
  const skirmish = new Skirmish({ x: wild.x + ((member.position.x - wild.x) / gap) * reach, z: wild.z + ((member.position.z - wild.z) / gap) * reach }, wild, levelWith(() => wild.y));
  petCompany.station(id, skirmish.post('me'));
  wildPets.engage(wild, skirmish.post('me'), skirmish.post('foe'));
  petSpars.set(id, { wild, member, skirmish, beatAt: clock.elapsedTime + SPAR.beat, turn: 0 });
};
function updateSpars(dt, t) {
  for (const [id, spar] of petSpars) {
    const { wild, member, skirmish } = spar;
    if (member.task !== SPAR.task) {
      endSpar(id);
      continue;
    }
    skirmish.update(dt);
    if (t < spar.beatAt) continue;
    spar.beatAt = t + SPAR.beat;
    spar.turn += 1;
    const body = petCompany.bodyOf(id);
    if (!body) continue;
    const gap = Math.hypot(wild.x - body.x, wild.z - body.z) || 1;
    const ahead = { x: (wild.x - body.x) / gap, z: (wild.z - body.z) / gap };
    const mine = { x: body.x, y: body.y + body.height / 2, z: body.z, floor: body.floor };
    const other = wildPets.bodyOf(wild);
    const theirs = { x: other.x, y: other.y + other.height / 2, z: other.z, floor: other.floor };
    if (spar.turn % 2) {
      petCompany.act(id, 'lunge', ahead, gap * 0.6);
      petFx.play('strike', mine, theirs, SPAR.color);
    } else {
      wildPets.act(wild, 'lunge', { x: -ahead.x, z: -ahead.z }, gap * 0.6);
      petFx.play('strike', theirs, mine, SPAR.color);
    }
  }
}
const wildPetSpot = { act: (id, target) => catchWildPet(target.wild) };
let petSeenAt = 0;
const petCallBar = createPetCallBar({
  portrait: petPortrait,
  onOpen: ({ no }) => petPanel.open(null, no),
  onCall({ no, name }) {
    if (petBusy() || !pets.lead(PLAYER, no)) return;
    uiSounds.pop();
    sayPlayer(`${name}, đi nào!`, 2);
    updateCallBar();
  },
});
function updateCallBar() {
  watchRestingPets();
  const hidden = !hasEntered() || petBusy() || popupOpen() || !!(petRaid.live(context.minutes) && petRaid.fighter(PLAYER));
  const resting = hidden ? [] : pets.resting(PLAYER);
  const lead = pets.view(PLAYER);
  const alone = resting.length > 0 && !(lead && !(lead.restLeft > 0));
  petCallBar.show(resting, alone ? pets.bench(PLAYER) : []);
}
function keepOffPets() {
  const pets = town.bulkyPets();
  if (!pets.length) return;
  const walkers = town.all.filter((member) => member.visible && member.near && member.state !== 'seated');
  if (player.posture === 'free' && !player.cloaked) walkers.push(player);
  for (const walker of walkers) {
    for (const pet of pets) {
      const { x, y, z } = walker.position;
      const gap = Math.hypot(x - pet.x, z - pet.z);
      const overlap = pet.radius * 0.8 + 0.28 - gap;
      if (overlap <= 0 || gap < 1e-3 || Math.abs(y - pet.y) > 1.4) continue;
      const push = Math.min(0.12, overlap);
      town.nudge(walker, ((x - pet.x) / gap) * push, ((z - pet.z) / gap) * push);
    }
  }
}
function updatePets(dt, t) {
  petCompany.update(dt, t, camera);
  petRite.update(t);
  keepOffPets();
  followWildTrip();
  petBattle.update(dt);
  trainBattle.update(dt, t);
  updateSpars(dt, t);
  updateRaid(dt, t);
  if (worldMap.isOpen) updateWildMarks(t);
  wildPets.update(dt, { x: player.position.x, z: player.position.z, speed: Math.hypot(player.velocity.x, player.velocity.z) }, camera, petCompany.bodies());
  petCenter.update(dt, t, camera, Math.max(0, shownNight), context.minutes);
  player.hiddenLayers[petCenter.visited ? 'add' : 'delete'](HOUSE_LAYER);
  if (t < petSeenAt) return;
  petSeenAt = t + 1;
  petPanel.refresh();
  updateCallBar();
}
let lampSeat = null;

function playerLampLit() {
  return playerLamp.lit(context.night, player.posture === 'seated' && !!player.seat?.study, purse.count('firefly'));
}

function updateLamp(t) {
  const lit = playerLampLit();
  const seat = lit ? player.seat : null;
  if (seat !== lampSeat) {
    lampSeat = seat;
    fireflyLamp.show(seat);
  }
  fireflyLamp.update(t);
  playerLamp.tick(lit, context.minutes, purse);
}

function catchFireflies(t, dt) {
  fireflyField.step(t, player.position);
  fireflies.update(t, dt, context.night);
  const catching = context.night && player.posture === 'free' && !player.lying && !purse.sleeping && !exams.running;
  const from = { x: catchFrom.x, z: catchFrom.z };
  catchFrom.copy(player.position);
  if (!catching) return;
  const caught = fireflyField.catchAlong(from, player.position);
  if (!caught) return;
  purse.add('firefly', caught);
  sayPlayer(`✨ ${purse.count('firefly')}`, 1.2);
}

const PLAYER_ATTEND = 2.5;
const listeners = new Set();

function attendPlayer(npc, busy = null) {
  npc.attend(player, busy ? null : PLAYER_ATTEND);
  if (busy) listeners.add({ npc, busy });
}

function updateListeners() {
  for (const entry of listeners) {
    if (entry.busy()) continue;
    entry.npc.release(player);
    listeners.delete(entry);
  }
}

function openExamDesk() {
  if (exams.running) return;
  examHall.open();
  attendPlayer(nightTeacher.present ? nightTeacher : school.teacherAttention, () => examHall.isOpen || exams.running);
}
const internalDialog = createInternalDialog();
const examSitting = {
  get isOpen() {
    return internalDialog.isOpen || exams.running;
  },
};

const sitDim = document.getElementById('sitDim');
const SIT_DIM_MS = 1200;
let sitDimmed = false;
sitDim.addEventListener('transitionrun', (event) => {
  if (event.propertyName === 'opacity') sitDimmed = false;
});
sitDim.addEventListener('transitionend', (event) => {
  if (event.propertyName === 'opacity') sitDimmed = sitDim.classList.contains('on');
});
let internalTrip = null;

function internalSeatFor(deck) {
  return internalSeats.nearestFree(player.position, 'player', (seat) => seat.deck === deck);
}

function internalReady(deck) {
  return exams.running || !!study.internalBlocker(deck) || !!internalSeatFor(deck);
}

function serveInternal(deck, teacher) {
  const seat = exams.running ? null : internalSeatFor(deck);
  const blocker = exams.running ? null : study.internalBlocker(deck);
  if (blocker) teacher.say(blocker, clock.elapsedTime);
  if (!seat || blocker) {
    teacher.attend(player, PLAYER_ATTEND);
    return;
  }
  teacher.attend(player);
  internalSeats.reserve(seat, 'player');
  internalDialog.ask(deck, {
    onAccept: () => {
      teacher.attend(player, PLAYER_ATTEND);
      leaveLine();
      internalTrip = { deck, teacher, seat, started: false };
      player.requestSeat(seat);
    },
    onCancel: () => {
      internalSeats.unreserve(seat, 'player');
      teacher.attend(player, PLAYER_ATTEND);
    },
  });
}

function updateInternalTrip() {
  const trip = internalTrip;
  if (!trip || trip.started) return;
  if (player.seat === trip.seat || player.pendingSeat === trip.seat) return;
  internalSeats.unreserve(trip.seat, 'player');
  internalTrip = null;
}

function beginInternalExam() {
  const trip = internalTrip;
  if (!trip || trip.started || player.seat !== trip.seat) return;
  trip.started = true;
  sitDim.classList.add('on');
  setTimeout(async () => {
    const line = player.seat === trip.seat ? await study.takeInternal(trip.deck) : null;
    sitDim.classList.remove('on');
    internalTrip = null;
    if (line) trip.teacher.say(line, clock.elapsedTime);
    if (player.seat === trip.seat) player.standUp();
  }, SIT_DIM_MS);
}

let examTrip = null;

function goExamSeat(deck, kind = 'exam') {
  if (examTrip && !examTrip.started) seats.unreserve(examTrip.seat, 'player');
  examTrip = null;
  const seat = (kind === 'training' ? trainingSeats : seats).nearestFree(player.position, 'player');
  if (!seat) {
    sayPlayer('Hết ghế trống rồi, đợi chút nhé.', 2.4);
    return;
  }
  seats.reserve(seat, 'player');
  examTrip = { deck, kind, seat, started: false };
  player.requestSeat(seat);
}

function updateExamTrip() {
  const trip = examTrip;
  if (!trip || trip.started) return;
  if (player.posture === 'standing' || player.pendingAction) return;
  if (player.seat === trip.seat || player.pendingSeat === trip.seat) return;
  seats.unreserve(trip.seat, 'player');
  examTrip = null;
}

function beginExamSitting() {
  const trip = examTrip;
  if (!trip || trip.started || player.seat !== trip.seat) return;
  trip.started = true;
  if (trip.kind === 'training') {
    beginTraining(trip);
    return;
  }
  sitDim.classList.add('on');
  setTimeout(async () => {
    if (player.seat === trip.seat) await examHall.sit(trip.deck);
    sitDim.classList.remove('on');
    examTrip = null;
    if (player.seat === trip.seat) player.standUp();
  }, SIT_DIM_MS);
}
const trainingOpen = document.getElementById('trainingOpen');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let training = null;

function trainingClock(until) {
  const left = Math.max(0, Math.ceil((until - context.minutes) * 60));
  return `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

function showTraining(on) {
  sitDim.classList.toggle('on', on);
  trainingOpen.hidden = on;
}

trainingOpen.addEventListener('click', () => {
  if (!training) return;
  training.minimized = false;
  showTraining(true);
});

async function runTraining(session) {
  const seated = () => !purse.sleeping && player.posture === 'seated' && player.seat === session.seat;
  const timeUp = () => context.minutes >= session.until;
  while (seated() && !timeUp()) {
    if (session.minimized) {
      await pause(200);
      continue;
    }
    const keys = certify.pool(PLAYER);
    if (!keys.length) break;
    const onAnswer = (right) => {
      session.total += 1;
      if (!right) {
        uiSounds.wrong();
        return;
      }
      uiSounds.correct();
      session.correct += 1;
    };
    const result = await kanjiQuiz.ask({ keys, note: `✅ ${session.correct} ❌ ${session.total - session.correct}`, clock: trainingClock(session.until), quick: true, brief: true, closeAfter: BLESSING.quizCloseMs, lock: BLESSING.answerLock, choices: 3, kind: Math.random() < 0.5 ? 'reading' : 'meaning', minimizable: true, onAnswer });
    if (result.entry && !result.cancelled) certify.markWeak(PLAYER, result.entry.key, result.correct);
    if (result.minimized) {
      session.minimized = true;
      showTraining(false);
      continue;
    }
    await pause(TRAINING.gap * 1000);
  }
  return seated() && timeUp();
}

function beginTraining(trip) {
  examTrip = null;
  if (!examHall.startTraining()) {
    player.standUp();
    return;
  }
  const session = (training = { seat: trip.seat, until: context.minutes + TRAINING.minutes, correct: 0, total: 0, minimized: false });
  showTraining(true);
  setTimeout(async () => {
    const satFull = await runTraining(session);
    training = null;
    sitDim.classList.remove('on');
    trainingOpen.hidden = true;
    if (player.posture === 'seated' && player.seat === session.seat) player.standUp();
    trained(PLAYER, TRAINING.minutes - Math.max(0, session.until - context.minutes));
    const gained = trainingIntellect(session, satFull);
    if (gained > 0) {
      purse.addIntellect(gained);
      regen.intellect(gained, player.position);
    }
    sayPlayer(`Rèn luyện xong: đúng ${session.correct}/${session.total} câu${gained > 0 ? `, +${gained} 💡` : ''}.`, 3);
  }, SIT_DIM_MS);
}

const TEACHER_MENU = [
  { id: 'book', name: 'Đặt chỗ', icon: '🪑', art: 'scroll' },
  { id: 'internal', name: 'Kiểm tra nội bộ', icon: '📝', art: 'scroll' },
  { id: 'rank', name: 'Bảng xếp hạng', icon: '🏆', art: 'scroll' },
];
const BOOK_REACH = 1.2;
const BOOK_RETRIES = 3;
let booking = null;

function endBooking() {
  if (!booking) return;
  seatWait.leave('player');
  if (booking.seat && player.seat !== booking.seat) studySeats.unreserve(booking.seat, 'player');
  booking = null;
  bookIconOn = false;
}

function takeBookedSeat(seat) {
  if (!booking) {
    studySeats.unreserve(seat, 'player');
    return;
  }
  booking.seat = seat;
  player.requestSeat(seat);
}

function bookSeat(deck, teacher) {
  leaveLine();
  if (booking?.deck === deck && !booking.seat) {
    booking.retries = 0;
    player.requestMove(booking.target, false);
    return;
  }
  endBooking();
  const spot = seatWait.join(deck, 'player', { ready: () => true, take: takeBookedSeat });
  if (!spot) {
    teacher.say('Chỗ chờ kín rồi con.', clock.elapsedTime);
    return;
  }
  booking = { deck, target: spot.clone(), seat: null, retries: 0, settled: false };
  bookIconOn = true;
  player.requestMove(booking.target, false);
  seatWait.update(clock.elapsedTime);
}

function updateBookIcon() {
  bookTurn = bookIconOn ? seatWait.turnOf('player') || bookTurn || 1 : 0;
  const lineTurn = playerLine?.joined && !playerLine.served ? playerLine.queue.turnOf(player) : 0;
  playerBubble.setTurn(bookTurn || lineTurn || null);
}

function updateBooking() {
  const b = booking;
  if (!b) return;
  if (player.lying || player.posture === 'standing' || player.pendingAction) return;
  if (b.seat) {
    if (player.seat === b.seat) {
      booking = null;
      bookIconOn = false;
    } else if (player.pendingSeat !== b.seat) endBooking();
    return;
  }
  if (player.posture !== 'free' || player.destination !== b.target) {
    endBooking();
    return;
  }
  if (player.path) return;
  if (Math.hypot(b.target.x - player.position.x, b.target.z - player.position.z) > BOOK_REACH) {
    if (b.retries++ >= BOOK_RETRIES) endBooking();
    else player.requestMove(b.target, false);
    return;
  }
  if (b.settled) return;
  b.settled = true;
  const look = seatWait.look(b.deck);
  if (look) player.faceToward(look.x, look.z);
}

const noticeSpot = {
  act() {
    scheduleBoard.open();
    return null;
  },
};

const hallRankSpot = {
  act(id, target) {
    hallRank.open(target.deck);
    return null;
  },
};
const lodgeDesk = createLodgeDesk({ purse, context: () => context, onRent: (id) => sleepAtLodge(id) });

const blessingAltar = {
  act() {
    blessingDialog.openStatue(PLAYER);
    return null;
  },
};

const blessingDesk = {
  act() {
    blessingDialog.open(PLAYER);
    attendPlayer(blessing.official, () => blessingDialog.isOpen);
    return null;
  },
};

const boarEntrySpot = restSpot(BOAR_ENTRANCE.corner);
const BOAR_STAND = new THREE.Vector3(boarEntrySpot.x, 0, boarEntrySpot.z);

const lotoDesk = {
  act() {
    openLotoDesk();
    return null;
  },
};

const boarTicketDesk = {
  act() {
    openBoarDesk();
    return null;
  },
};

const sandHostDesk = {
  act() {
    if (!fireworksOnDuty(context.minutes)) {
      picker.open({ title: FIREWORKS_NAME, options: sandFestClosedMenu(), menu: true, x: window.innerWidth / 2, y: window.innerHeight / 2 });
      return null;
    }
    const host = riverIsle.host;
    attendPlayer(host);
    host.say(sandHostLine(Math.random()), 2.2);
    if (fireworks.joined(PLAYER, context.minutes)) {
      goWatchFireworks();
      return null;
    }
    picker.open({ title: FIREWORKS_NAME, options: sandFestMenu(Math.round(fireworks.pot(context.minutes))), menu: true, x: window.innerWidth / 2, y: window.innerHeight / 2 }, (option) => {
      if (option.id !== 'join') return;
      const outcome = fireworks.register(PLAYER, context.minutes);
      if (outcome === 'ok') {
        sayPlayer('🎆', 1.6);
        mailbox.removeTag(FIREWORKS_CALL);
      }
      if (outcome === 'ok' || outcome === 'already') goWatchFireworks();
      const reply = sandFestReply(outcome, fireworksWindow(context.minutes)?.start);
      if (reply) host.say(reply, 2.6);
    });
    return null;
  },
};

const innDesk = {
  act() {
    return lodgeDesk.rent('inn');
  },
};

const ryokanDesk = {
  act() {
    return lodgeDesk.rent(ryokan.lodge.id);
  },
};

let playerLine = null;
const EXAM_LINE_FULL = 'Hàng chờ khảo thí kín rồi, lát quay lại nhé.';

function stepInLine() {
  const index = playerLine.queue.indexOf(player);
  playerLine.index = index;
  const spot = playerLine.queue.slot(index);
  player.requestMove(new THREE.Vector3(spot.x, 0, spot.z), false);
}

function approachLine() {
  const tail = playerLine.queue.tail();
  player.requestMove(new THREE.Vector3(tail.x, 0, tail.z), false);
}

function leaveLine() {
  if (!playerLine) return;
  playerLine.queue.leave(player);
  playerLine = null;
}

function joinLine(kind, open, dialog, { serveIf = null, fullText = null } = {}) {
  const queue = town.queues[kind];
  if (playerLine?.queue === queue) {
    if (playerLine.joined) stepInLine();
    else approachLine();
    return;
  }
  leaveLine();
  playerLine = { queue, open, dialog, serveIf, fullText, index: -1, joined: false, served: false, retries: 0, retryAt: 0 };
  approachLine();
}

function retryLine(line, move) {
  const t = clock.elapsedTime;
  if (t < line.retryAt) return;
  line.retryAt = t + (line.retries++ < 3 ? 0 : 1);
  move();
}

boatPier.onBerth = (open) => {
  player.nav.bake(BERTH_BOUNDS);
  town.clearBerth(inBerth, ashoreSpot, open);
  if (!open && playerLine?.queue === town.queues.boat) {
    leaveLine();
    player.clearPath();
    sayPlayer('Thuyền buôn rời bến rồi!', 2.4);
  }
  if (!inBerth(player.position.x, player.position.z)) return;
  const { x, z } = ashoreSpot(0);
  player.relocate(x, player.nav.heightAt(x, z) ?? 0, z);
};

function updateLine() {
  const line = playerLine;
  if (!line) return;
  if (line.served) {
    if (!line.dialog.isOpen) leaveLine();
    return;
  }
  if (!line.joined) {
    if (line.queue.reached(player.position)) {
      if (!line.queue.hasRoom(player)) {
        leaveLine();
        if (line.fullText) sayPlayer(line.fullText, 2.4);
        return;
      }
      line.joined = true;
      line.retries = 0;
      line.queue.join(player);
      stepInLine();
      return;
    }
    if (player.path || player.posture !== 'free' || player.lying) return;
    retryLine(line, approachLine);
    return;
  }
  const index = line.queue.indexOf(player);
  if (index !== line.index) {
    line.retries = 0;
    stepInLine();
    return;
  }
  if (player.path || player.posture !== 'free' || player.lying) return;
  const spot = line.queue.slot(index);
  const reach = index === 0 ? JOIN_RADIUS : 1.5;
  if (Math.hypot(spot.x - player.position.x, spot.z - player.position.z) > reach) {
    retryLine(line, stepInLine);
    return;
  }
  line.retries = 0;
  const look = index === 0 ? line.queue.look : line.queue.slot(index - 1);
  player.faceToward(look.x, look.z);
  if (index > 0) return;
  if (line.serveIf && !line.serveIf()) return;
  line.served = true;
  line.open();
}

function goDo(region, target, id, run = false) {
  fieldTask = { region, target, action: { id }, choice: null };
  holdFarm(fieldTask);
  player.requestMove(new THREE.Vector3(target.stand.x, 0, target.stand.z), run);
}

function goTeacher(run = false) {
  if (!town.queues.exam.hasRoom(player)) {
    sayPlayer(EXAM_LINE_FULL, 2.4);
    return;
  }
  joinLine(
    'exam',
    openExamDesk,
    examHall,
    { serveIf: () => seats.anyFree('player') || trainingSeats.anyFree('player'), fullText: EXAM_LINE_FULL },
  );
}

function clickTargets() {
  return [...raidStage.clickables, ...petCompany.clickables, ...wildPets.clickables, ...petCenter.clickables, ...skyLanterns.clickables, ...scenery.clickables, ...regions.clickables, ...town.clickables, ...notice.clickables, ...atms.clickables, school.root, ...studyHalls.flatMap((hall) => [hall.group, hall.teacher.group]), ...blessing.clickables, ...lotoCourt.clickables, ...boarDesk.clickables, ...boatPier.clickables, ...(boarJoinable() ? boarField.clickables : []), inn.group, ryokan.group];
}

function sceneClick(clientX, clientY, run) {
  pointer.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  if (boarClick()) return true;
  const targets = clickTargets();
  if (roof.visible) targets.push(roof);
  const hit = raycaster.intersectObjects(targets, true)[0];
  if (!hit) return false;
  const petOwner = petCompany.ownerAt(hit.object);
  if (petOwner !== null) {
    if (petOwner === PLAYER) petPanel.open();
    else petCompany.cheer(petOwner);
    return true;
  }
  player.getUp();
  stopWork();
  const wild = wildPets.wildAt(hit.object);
  if (wild) {
    leaveLine();
    goDo(wildPetSpot, { stand: wildPets.standFor(wild, player.position), x: wild.x, z: wild.z, wild }, 'catch');
    return true;
  }
  if (raidStage.owns(hit.object)) {
    leaveLine();
    if (raidStage.closeTo(RAID_JOIN_RANGE)) joinRaid();
    else goDo(raidDesk, { stand: raidStandOf(petRaid.live(context.minutes)?.place ?? 'middle'), x: raidStage.site.x, z: raidStage.site.z }, 'raid', true);
    return true;
  }
  const petSpot = petCenter.targetOf(hit);
  if (petSpot?.kind === 'lodger') {
    const lodger = petCenter.lodgerOf(petSpot.key);
    if (lodger?.owner === PLAYER) petPanel.open(null, lodger.no);
    else petCenter.cheer(petSpot.key);
    return true;
  }
  if (petSpot) {
    leaveLine();
    const corner = petCenter.spots[petSpot.kind] ?? petCenter;
    goDo(petCorners[petSpot.kind] ?? petCenterDesk, { stand: corner.stand, x: corner.at.x, z: corner.at.z }, 'petCenter');
    return true;
  }
  const queueing = playerLine;
  const lanternId = skyLanterns.lanternAt(hit.object);
  if (lanternId !== null) {
    openLantern(lanternId);
    return true;
  }
  const villager = town.villagerAt(hit.object);
  if (villager === town.vendor) {
    leaveLine();
    visitVendor();
    return true;
  }
  if (villager) {
    villager.greet?.(player.position);
    return true;
  }
  if (school.isTeacher(hit.object) || nightTeacher.owns(hit.object)) {
    leaveLine();
    goTeacher();
    return true;
  }
  const classroom = studyHalls.findIndex((hall) => hall.teacher.owns(hit.object));
  if (classroom >= 0) {
    const { deck } = STUDY_HALLS[classroom];
    const { teacher } = studyHalls[classroom];
    const reading = READINGS[deck];
    const gems = diamondRoom(deck) && purse.roomDiamondsLeft(deck, dayOf(gameNow())) > 0;
    const options = reading ? TEACHER_MENU.filter((option) => option.id !== 'internal') : TEACHER_MENU;
    picker.open({ title: `${gems ? '💎 ' : ''}${(reading ?? DECKS[deck] ?? RELEARN).title}`, options, x: clientX, y: clientY, menu: true }, (option) => {
      if (option.id === 'book') {
        bookSeat(deck, teacher);
        return;
      }
      if (option.id === 'rank') {
        leaveLine();
        endBooking();
        goDo(hallRankSpot, { stand: teacher.stand, x: teacher.at.x, z: teacher.at.z, deck }, 'rank');
        return;
      }
      endBooking();
      joinLine(`teacher:${deck}`, () => serveInternal(deck, teacher), examSitting, { serveIf: () => internalReady(deck) });
    });
    return true;
  }
  if (blessing.ownsStatue(hit.object)) {
    leaveLine();
    if (blessing.onPlaza(player.position)) blessingDialog.openStatue(PLAYER);
    else goDo(blessingAltar, { stand: blessing.altar, x: blessing.statueAt.x, z: blessing.statueAt.z }, 'altar');
    return true;
  }
  if (blessing.official.owns(hit.object)) {
    leaveLine();
    goDo(blessingDesk, { stand: blessing.official.stand, x: blessing.official.at.x, z: blessing.official.at.z }, 'blessing');
    return true;
  }
  if (lotoCourt.owns(hit.object)) {
    leaveLine();
    if (lotoCourt.inside(player.position)) {
      player.clearPath();
      player.faceToward(lotoCourt.caller.at.x, lotoCourt.caller.at.z);
      openLotoDesk();
    } else goDo(lotoDesk, { stand: lotoCourt.stand, x: lotoCourt.caller.at.x, z: lotoCourt.caller.at.z }, 'loto');
    return true;
  }
  if (boarDesk.owns(hit.object) || boarField.owns(hit.object)) {
    leaveLine();
    goDo(boarTicketDesk, { stand: boarDesk.stand, x: boarDesk.at.x, z: boarDesk.at.z }, 'boar');
    return true;
  }
  if (boatPier.owns(hit.object)) {
    if (!boatPier.open) {
      leaveLine();
      sayPlayer(`${durationText(boatWait(context.minutes))} nữa thuyền buôn mới ghé lại!`, 2.4);
      return true;
    }
    if (boatPier.sells(hit.object, player.position)) {
      joinLine('boat', () => boatUI.open(), boatUI);
      return true;
    }
    leaveLine();
    player.requestMove(new THREE.Vector3(hit.point.x, 0, hit.point.z), run);
    return false;
  }
  if (inn.owns(hit.object)) {
    leaveLine();
    goDo(innDesk, { stand: INN_STAND, x: INN_DOOR.x, z: INN_DOOR.z }, 'inn');
    return true;
  }
  if (ryokan.owns(hit.object)) {
    leaveLine();
    goDo(ryokanDesk, { stand: ryokan.lodge.stand, x: ryokan.door.x, z: ryokan.door.z }, 'inn');
    return true;
  }
  if (notice.owns(hit.object)) {
    leaveLine();
    goDo(noticeSpot, { stand: notice.stand, x: notice.group.position.x, z: notice.group.position.z }, 'notice');
    return true;
  }
  const atm = atms.atmOf(hit.object);
  if (atm) {
    joinLine(`atm:${atm.id}`, () => atmUI.open(atm), atmUI);
    return true;
  }
  const region = regions.regionOf(hit.object) ?? regions.active;
  if (region?.interact?.(hit.object, player.position)) {
    leaveLine();
    return true;
  }
  const target = region?.target?.(hit, player.position);
  const blank = target ? null : region?.blankTap?.(hit);
  if (blank) {
    if (queueing) leaveLine();
    sayPlayer(blank, 1.8);
    return false;
  }
  const kind = target?.kind;
  const venue = VENUES[kind];
  const branch = kind === 'eatery' && town.queues[`eatery:${target.id}`] ? `eatery:${target.id}` : kind;
  if (WORKS.names[branch] && target && venue && !townWorks.open(branch)) {
    leaveLine();
    sayPlayer(`${WORKS.names[branch]} đang hư, chờ sửa xong đã.`, 2.4);
    return true;
  }
  if (target && venue && town.queues[branch]) {
    if (!venue.isOpen(gameNow())) {
      leaveLine();
      sayPlayer(region.act('visit', target), 2.4);
      return true;
    }
    joinLine(
      branch,
      () => {
        const reply = region.act('visit', target);
        if (reply) sayPlayer(reply, 2.4);
      },
      venue.ui,
    );
    return true;
  }
  if (queueing) leaveLine();
  if (target) {
    const action = region.actionFor(target);
    const go = (choice) => {
      fieldTask = { region, target, action, choice };
      holdFarm(fieldTask);
      player.requestMove(new THREE.Vector3(target.stand.x, 0, target.stand.z), run);
    };
    const pick = (option) => {
      if (!option.here) return go(option.id);
      const reply = region.act(action.id, target, option.id);
      if (reply) sayPlayer(reply, 1.8);
    };
    if (action.choices) picker.open({ ...action.choices, x: clientX, y: clientY }, pick);
    else go();
    return true;
  }
  const point = hit.point.clone();
  if (hit.face) {
    normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    point.addScaledVector(normal, 0.3);
  }
  const seat = playerSeats.at(hit.point);
  if (seat && !seat.internal && playerSeats.canTake(seat, 'player')) {
    if (seat.study && player.seat !== seat && !seatWait.openTo(seat, 'player', clock.elapsedTime)) {
      sayPlayer('Ghế này đã có người đặt.', 2.4);
      return false;
    }
    const rest = playerSeats.restLeft(seat, 'player', clock.elapsedTime);
    if (rest > 0 && player.seat !== seat) {
      sayPlayer(`Ghế này phải đợi ${Math.ceil(rest / 60)} phút nữa.`, 2.4);
      return false;
    }
    player.requestSeat(seat, run);
    return true;
  }
  if (inBoarRing(point.x, point.z)) return false;
  player.requestMove(point, run || huntingAt(point));
  return false;
}

player.onClick = (clientX, clientY, run) => {
  if (petBattle.active || trainBattle.active || shootFirework(clientX, clientY)) return;
  if (sceneClick(clientX, clientY, run)) uiSounds.click();
};

const ui = {
  modeBtn: document.getElementById('modeBtn'),
};

function setLabel(button, text) {
  button.title = text;
  button.setAttribute('aria-label', text);
}

const worldMap = createWorldMap({
  bounds: MAP_BOUNDS,
  onPick: (stand) => {
    worldMap.close();
    const wild = wildPets.list().find(({ slot }) => wildMarks[slot]?.at?.x === stand.x && wildMarks[slot].at.z === stand.z);
    if (wild) {
      startTrip(() => approachWild(wild));
      return;
    }
    const lantern = lanterns.list.find((item) => item.doneAt === null && item.x === stand.x && item.z === stand.z);
    if (lantern) {
      stopWork();
      outOfCave(() => openLantern(lantern.id));
      return;
    }
    startTrip(() => player.requestMove(new THREE.Vector3(stand.x, 0, stand.z), true));
  },
  onWalk: (point) => {
    worldMap.close();
    startTrip(() => player.requestMove(new THREE.Vector3(point.x, 0, point.z), true));
  },
  onClose: mapClosed,
});
const HOME_NAME = 'Nhà của bạn';
const midRiver = BANK_POINTS[Math.floor(BANK_POINTS.length / 2)] ?? null;
let homeLabel = null;
let boarLabel = null;
const HALL_LABELS = hallLabelSpots();
for (const [name, at, stand] of [
  ['Trường khảo thí', { x: CX, z: (HOUSE.front + HOUSE.back) / 2 }, TEACHER_STAND],
  ...STUDY_HALLS.map((hall) => [hall.name, HALL_LABELS.get(hall.deck), HALL_PLACES.get(hall.deck).point]),
  [HOME_NAME, null],
  ['Tượng thần', blessing.statueAt, blessing.official.stand],
  ['Quán ăn', village.places.eatery],
  ['Quán Bàn Cờ', district.eatery],
  ['Quán đầu cầu', village.places.eastEatery],
  ['Tiệm buôn', village.places.shop],
  ['Hàng cá', village.places.fish],
  ['Thuyền buôn', boatPier.at, boatPier.stand],
  ['Ngân hàng', district.bankDoor],
  ['Lôi đài', district.arenaStand],
  ['Hội đèn', district.lanternStand],
  ['Tòa thị chính', district.hallLook, district.hallStand],
  ['Nhà Lý trưởng', village.places.chief],
  ['Quán trọ', INN, INN_STAND],
  ['旅館', RYOKAN, ryokan.lodge.stand],
  ['Bến sông Hoài', midRiver],
  ['Bến Bàn Cờ', { x: dockX(WEST_DOCK), z: WEST_DOCK.z0 + 3 }, { x: dockX(WEST_DOCK), z: WEST_DOCK.z0 - 1.5 }],
  [ISLE_NAME, ISLE_LOOK, ISLE_STAND],
  [SAND_CASTLE_NAME, CASTLE_LOOK, CASTLE_STAND],
  ['Sân lô tô', lotoCourt.center, lotoCourt.stand],
  [BOAR_PLACE, BOAR_FIELD, BOAR_STAND],
  [SPIRIT_NAME, CAVE_GATE, CAVE_GATE.stand],
  [PET_CENTER_NAME, petCenter.label, petCenter.porch],
  ...ZONES.map(({ name, gate }) => [name, gate, gate.stand]),
]) {
  const label = worldMap.add(name, at, stand ?? at);
  if (name === HOME_NAME) homeLabel = label;
  if (name === BOAR_PLACE) boarLabel = label;
}

const lanternLabels = Array.from({ length: LANTERN.count }, () => worldMap.add('🏮', null, null, { lead: true, kind: 'lantern' }));
let lanternLabelKey = '';

function updateLanternLabels(now) {
  const shown = lanterns.list
    .filter((lantern) => lantern.doneAt === null && now >= lantern.dropAt)
    .map((lantern) => ({ lantern, known: knowsLantern(PLAYER, lantern.key) }))
    .sort((a, b) => a.known - b.known);
  const key = shown.map(({ lantern, known }) => `${lantern.id}${known ? '+' : '-'}`).join(',');
  if (key === lanternLabelKey) return;
  lanternLabelKey = key;
  lanternLabels.forEach((label, i) => {
    const item = shown[i];
    label.el.classList.toggle('unknown', Boolean(item && !item.known));
    worldMap.move(label, item ? { x: item.lantern.x, z: item.lantern.z } : null);
  });
}

const WILD_MARK_EVERY = 0.5;
const wildMarks = petWilds.slots.map(() => ({ species: null, label: null, at: null }));
let wildMarkedAt = -Infinity;

function markWild(mark, wild) {
  if (!wild) {
    if (mark.at) worldMap.move(mark.label, null);
    mark.at = null;
    return;
  }
  if (mark.species !== wild.species) {
    if (mark.label) worldMap.move(mark.label, null);
    mark.species = wild.species;
    mark.label = worldMap.add(PET.species[wild.species].name, null, null, { lead: true, kind: 'face wild', image: petPortrait({ species: wild.species, coat: 'ember' }) });
    mark.at = null;
  }
  const at = { x: Math.round(wild.x), z: Math.round(wild.z) };
  if (mark.at?.x === at.x && mark.at?.z === at.z) return;
  mark.at = at;
  worldMap.move(mark.label, at);
}

function updateWildMarks(t) {
  if (t < wildMarkedAt + WILD_MARK_EVERY) return;
  wildMarkedAt = t;
  const list = wildPets.list();
  wildMarks.forEach((mark, slot) => markWild(mark, list.find((wild) => wild.slot === slot)));
}

const WILD_TRIP = { stop: 5.5, walkFrom: HUNTING.runNotice + 4, retries: 3 };
let wildTrip = null;

function approachWild(wild, retries = WILD_TRIP.retries) {
  const gap = Math.hypot(player.position.x - wild.x, player.position.z - wild.z);
  if (gap <= WILD_TRIP.stop + 1) {
    wildTrip = null;
    player.faceToward(wild.x, wild.z);
    return;
  }
  const reach = WILD_TRIP.stop / gap;
  const x = wild.x + (player.position.x - wild.x) * reach;
  const z = wild.z + (player.position.z - wild.z) * reach;
  const spot = clearSpotNear(x, z) ?? { x, z };
  const target = new THREE.Vector3(spot.x, 0, spot.z);
  player.requestMove(target, gap > WILD_TRIP.walkFrom);
  wildTrip = { wild, key: wild.key, target, retries };
}

function followWildTrip() {
  if (!wildTrip || player.posture !== 'free' || player.lying) return;
  const { wild, key, target, retries } = wildTrip;
  if (player.destination !== target || wild.key !== key || wild.state === 'gone') {
    wildTrip = null;
    return;
  }
  if (!player.path) {
    if (retries > 0) approachWild(wild, retries - 1);
    else wildTrip = null;
    return;
  }
  if (player.running && Math.hypot(player.position.x - wild.x, player.position.z - wild.z) < WILD_TRIP.walkFrom) player.running = false;
}

const raidLabel = worldMap.add('🐲', null, null, { lead: true, kind: 'raid' });

function markRaid() {
  const raid = petRaid.live(context.minutes) ?? petRaid.upcoming(context.minutes);
  if (raid) raidLabel.el.textContent = PET.raid.bosses[raid.boss].icon;
  worldMap.move(raidLabel, raid ? raidSiteOf(raid.place) : null, raid ? raidStandOf(raid.place) : null);
}

let selfLabel = null;
const faceLabels = new Map();
let mapFocus = null;

function whereIs(id) {
  const position = id === PLAYER ? player.position : town.all.find((member) => member.id === id)?.position;
  return position ? surfacePoint(position) : null;
}

function faceLabelOf(id) {
  if (!faceLabels.has(id)) {
    const name = town.all.find((member) => member.id === id)?.name ?? '';
    faceLabels.set(id, worldMap.add(name, null, null, { lead: true, kind: 'face', image: portraitOf(id) }));
  }
  return faceLabels.get(id);
}

function refreshHomeLabel() {
  const house = estate.houseOf(PLAYER);
  const door = house ? town.places.homes.get(house.id) ?? null : null;
  worldMap.move(homeLabel, door);
}

function openMap(at, locked = false) {
  if (worldMap.isOpen) return;
  if (mapCapture) stepMapCapture(Infinity);
  refreshHomeLabel();
  selfLabel ??= worldMap.add('Bạn', null, null, { lead: true, kind: 'self', image: portraitOf(PLAYER) });
  worldMap.move(selfLabel, surfacePoint(player.position));
  worldMap.move(boarLabel, BOAR_FIELD, boarJoinable() ? boarDesk.stand : BOAR_STAND);
  updateLanternLabels(context.minutes);
  wildMarkedAt = -Infinity;
  updateWildMarks(clock.elapsedTime);
  markRaid();
  worldMap.open(at, { locked });
}

function showOnMap(id) {
  const at = whereIs(id);
  if (!at || worldMap.isOpen) return;
  const label = id === PLAYER ? null : faceLabelOf(id);
  mapFocus = { label, restore: stashPopups() };
  if (label) worldMap.move(label, at);
  openMap(at, true);
}

function mapClosed() {
  const focus = mapFocus;
  mapFocus = null;
  if (!focus) return;
  if (focus.label) worldMap.move(focus.label, null);
  focus.restore?.();
}

function closeMap() {
  if (mapFocus) mapFocus.restore = null;
  worldMap.close();
}

ui.modeBtn.addEventListener('click', () => openMap(surfacePoint(player.position)));

const restBtn = document.getElementById('restBtn');
const actionBar = document.getElementById('actionBar');
let restShown = '';
function refreshRest() {
  const lying = player.resting;
  const seated = player.posture !== 'free';
  const blessed = blessing.blessed(PLAYER, player.position, context.minutes);
  const usable = lying || (!seated && !purse.sleeping && !town.restBlocked(player.position));
  const key = `${lying}|${usable}|${seated}|${blessed}`;
  if (key === restShown) return;
  restShown = key;
  actionBar.hidden = seated;
  restBtn.hidden = blessed && !lying;
  restBtn.disabled = !usable;
  restBtn.setAttribute('aria-pressed', String(lying));
  setLabel(restBtn, lying ? 'Đứng dậy' : 'Nằm nghỉ');
}
restBtn.addEventListener('click', () => {
  if (player.resting) player.getUp();
  else if (!town.restBlocked(player.position) && !blessing.blessed(PLAYER, player.position, context.minutes)) {
    leaveLine();
    stopWork();
    player.lieDown();
  }
  refreshRest();
});

const runBtn = document.getElementById('runBtn');
let runShown = '';
function refreshRun() {
  const walking = !!player.path && !player.tired;
  const key = `${walking}|${player.running}`;
  if (key === runShown) return;
  runShown = key;
  runBtn.hidden = !walking;
  runBtn.setAttribute('aria-pressed', String(walking && player.running));
}
runBtn.addEventListener('click', () => {
  if (player.path && !player.tired) player.running = true;
  refreshRun();
});

for (const button of [ui.modeBtn, restBtn, runBtn]) {
  button.addEventListener('pointerup', () => button.blur());
}

const vitalsHud = document.getElementById('vitals');
const lanternBtn = document.getElementById('lanternBtn');
const fireworksBtn = document.getElementById('fireworksBtn');
const spiritButton = createSpiritButton({ onVisit: () => travelTo(CAVE_GATE.stand, SPIRIT_VISIT) });
function refreshSpiritButton() {
  const tree = spiritGarden.treeOf(PLAYER);
  spiritButton.show(!!tree && inCave(player.position), tree && needOf(tree, dayOf(gameNow())));
}
refreshSpiritButton();
const hudMotion = createHudMotion([
  { el: vitalsHud, active: () => vitalsHud.classList.contains('low'), waves: { '--energy-pulse': 0.9 } },
  { el: vitalsHud, active: () => vitalsHud.classList.contains('regen'), waves: { '--regen-halo': 1.6 } },
  { el: restBtn, active: () => !actionBar.hidden && !restBtn.hidden && restBtn.getAttribute('aria-pressed') === 'true', waves: { '--rest-z': 2.4 } },
  { el: lanternBtn, active: () => !lanternBtn.hidden, waves: { '--lantern-float': 2.4, '--lantern-fade': 1.1 } },
  { el: fireworksBtn, active: () => !fireworksBtn.hidden, waves: { '--fireworks-pulse': 1.3 } },
  { el: spiritButton.el, active: () => spiritButton.calling, waves: { '--spirit-glow': 1.6 } },
]);

const scheduleBoard = createScheduleBoard({
  context: () => context,
  placeOf: (deck) => (deck ? HALL_PLACES.get(deck) : EXAM_PLACE)?.point ?? null,
  onTravel: (point) => travelTo(point),
});

const BASE_FOV = 55;
function frameCamera() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const narrow = Math.max(0, 1 - width / height);
  camera.fov = BASE_FOV + narrow * 32;
  camera.setViewOffset(width, height, 0, -narrow * 0.3 * height, width, height);
  player.distanceScale = 1 + narrow * 0.75;
}
function fitView() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  frameCamera();
}
window.addEventListener('resize', fitView);
fitView();

scheduleBoard.refresh(true);

const clock = new THREE.Clock();
let lastFrame = 0;
let lastInput = performance.now();
for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel']) {
  window.addEventListener(
    type,
    () => {
      lastInput = performance.now();
      wakeLoop();
    },
    { passive: true },
  );
}
document.addEventListener('visibilitychange', wakeLoop);
const SCROLL_PAUSE = 300;
let lastScroll = -Infinity;
document.addEventListener('scroll', () => (lastScroll = performance.now()), { capture: true, passive: true });

tuning.trackOutlines();

const rooms = createRooms();
const sealedRoom = createSealedRoomCulling({ renderer, scene, camera, rooms, house: petCenter, openSide: openSideOf, solidSide: solidSideOf, lid: lidOver });
const hiddenCulling = createHiddenCulling({ renderer, scene, camera });
town.view = rooms;
const regionBox = (region) =>
  (region.cullBox ??= new THREE.Box3(new THREE.Vector3(region.bounds.x0, -2, region.bounds.z0), new THREE.Vector3(region.bounds.x1, 30, region.bounds.z1)));
function cullRooms() {
  rooms.update(camera);
  setCharacterShadows(false);
  for (const region of regions.regions) {
    const group = region.handle?.group;
    if (group) group.visible = (region.shown?.() ?? true) && rooms.seesBox(regionBox(region));
  }
}

const dialogs = [...document.querySelectorAll('dialog')];
const bagPanel = document.getElementById('bagPanel');
const popupOpen = () => purse.sleeping || !bagPanel.hidden || dialogs.some((dialog) => dialog.open);
const scenePopups = [() => fishing.active && kanjiQuiz.open, () => arenaDuel.open, () => lotoUI.isOpen, () => petPanel.isOpen];
const scenePopupOpen = () => !purse.sleeping && bagPanel.hidden && scenePopups.some((open) => open());

const blessingReminded = new Set();
let blessingMail = null;
let blessingMailKey = null;
function dropBlessingMail() {
  if (blessingMail !== null) mailbox.remove(blessingMail);
  blessingMail = null;
  blessingMailKey = null;
}

const broadcast = createBroadcast();
let blessingAnnounced;
function announceBlessing() {
  const session = blessing.session(context.minutes);
  if (blessingAnnounced === undefined) blessingAnnounced = session;
  if (!session || session === blessingAnnounced) return;
  blessingAnnounced = session;
  broadcast.show('Sự kiện chúc phúc đã bắt đầu! Hãy tới quảng trường chúc phúc để nhận chúc phúc.');
}

const heraldBeats = new Map();
const HERALD_TEXT = {
  arena: (at, left) => `Lôi đài ${clockText(at)} sắp khai mạc, còn ${left} phút!`,
  blessing: (at, left) => `Chúc phúc ${clockText(at)} sắp bắt đầu, còn ${left} phút!`,
  lantern: (at, left) => `Hội đèn trời ${clockText(at)} sắp thả đèn, còn ${left} phút!`,
  loto: (at, left) => `Lô tô chữ ${clockText(at)} sắp hô, còn ${left} phút!`,
  fireworks: (at, left) => `Hội pháo hoa ${clockText(at)} ở ${SAND_CASTLE_NAME} sắp bắn, còn ${left} phút!`,
  boar: (at, left) => `${BOAR_NAME} ${clockText(at)} xuống núi, còn ${left} phút!`,
};
const heraldText = ({ kind, at, left }) => HERALD_TEXT[kind](at, left);

let lanternAnnounced = null;
function announceLanterns() {
  if (!hasEntered()) return;
  const slot = lanternWindow(context.minutes);
  if (!slot) return;
  const beat = `${slot.day}:${Math.floor((context.minutes - slot.start) / LANTERN.remindEvery)}`;
  if (beat === lanternAnnounced) return;
  lanternAnnounced = beat;
  broadcast.show(`Hội đèn trời đang diễn ra đến ${clockText(LANTERN.end)}! Đèn trời đang rơi khắp làng, ghi danh ở Hội đèn trời rồi mở bản đồ tìm đèn giải đố nhé.`);
}

function lanternMenu() {
  return [
    { id: 'join', name: `Ghi danh · ${coins(LANTERN.fee)}`, icon: '🏮', art: 'scroll' },
    { id: 'hours', name: `Thả đèn ${clockText(LANTERN.start)}–${clockText(LANTERN.end)}`, icon: '🕖', info: true },
  ];
}

function registerLantern(choice) {
  if (choice !== 'join') return;
  const desk = district.lanternDesk;
  const outcome = lanterns.register(PLAYER, context.minutes);
  if (outcome === 'ok') {
    uiSounds.pop();
    const later = lanternWindow(context.minutes) ? 'Đèn đang rơi rồi, mau đi đón đèn nhé con.' : `${clockText(LANTERN.start)} nhớ ra đón đèn nhé con.`;
    desk?.say(`Ghi danh xong! ${later}`, 2.6);
    return;
  }
  const lines = {
    already: 'Con ghi danh hôm nay rồi mà.',
    poor: `Con chưa đủ ${coins(LANTERN.fee)} lệ phí.`,
    closed: `Bà nhận ghi danh từ ${clockText(LANTERN.signOpen)} đến ${clockText(LANTERN.end)}.`,
  };
  desk?.say(lines[outcome] ?? '', 2.4);
}

const LANTERN_REFUSALS = {
  gone: 'Đèn này bay đi mất rồi.',
  unregistered: 'Phải ghi danh ở Hội đèn trời trước đã.',
  unknown: 'Đoạn hội thoại này mình chưa học.',
};

function openLantern(id) {
  const now = context.minutes;
  const lantern = lanterns.get(id);
  const reason = lanterns.blocker(PLAYER, id, now);
  if (LANTERN_REFUSALS[reason]) {
    sayPlayer(LANTERN_REFUSALS[reason], 2.2);
    return;
  }
  if (reason === 'locked') {
    sayPlayer(`Chờ ${Math.ceil(lanterns.lockLeft(PLAYER, id, now))} giây nữa mới thử lại được.`, 2.2);
    return;
  }
  const gap = Math.hypot(lantern.x - player.position.x, lantern.z - player.position.z);
  if (reason === 'falling' || gap > LANTERN.reach) {
    lanternTrip = id;
    if (gap > LANTERN.reach * 0.5) player.requestMove(new THREE.Vector3(lantern.x, 0, lantern.z), true);
    return;
  }
  lanternTrip = null;
  player.faceToward(lantern.x, lantern.z);
  lanternDialog.show(lantern);
}

function updateLanterns() {
  const now = context.minutes;
  lanterns.tick(now);
  skyLanterns.update(lanterns.list, now, clock.elapsedTime);
  if (lanternDialog.open) {
    const shown = lanterns.get(lanternDialog.lanternId);
    if (!shown || (shown.doneAt !== null && shown.by !== PLAYER)) lanternDialog.gone(lanternDialog.lanternId);
  }
  if (lanternTrip !== null && !player.path && player.posture === 'free' && !player.lying && !popupOpen()) {
    const lantern = lanterns.get(lanternTrip);
    const near = lantern && Math.hypot(lantern.x - player.position.x, lantern.z - player.position.z) <= LANTERN.reach;
    if (!lantern || lantern.doneAt !== null || !near) lanternTrip = null;
    else if (now >= landedAt(lantern)) openLantern(lanternTrip);
  }
  if (worldMap.isOpen) updateLanternLabels(now);
  announceLanterns();
}

function heraldEvents() {
  if (!hasEntered()) return;
  const due = heralds(context.minutes);
  if (!due.some((item) => heraldBeats.get(item.kind) !== item.beat)) return;
  for (const item of due) heraldBeats.set(item.kind, item.beat);
  broadcast.show(due.map(heraldText).join('   ✦   '));
}

const LOTO_CALL = 'lotoCall';
const LOTO_AWAY = 'lotoAway';
const LOTO_RESULT_KEY = 'langsch.lotoResult';
const LOTO_MARKED_KEY = 'langsch.lotoMarked';
const lotoSign = createLotoSign();
const lotoUI = createLotoDialog({
  onTap(cell) {
    const outcome = loto.tap(PLAYER, cell, context.minutes);
    if (outcome === 'hit') uiSounds.correct();
    else if (outcome === 'wrong') uiSounds.wrong();
    if (outcome === 'hit' && loto.bingo(PLAYER, context.minutes)) sayPlayer('Kinh! 🎉', 2.5);
  },
});
let lotoCalled = null;
let lotoPlacesSaid = null;
let lotoAutoFor = null;
let lotoWasInside = false;
let lotoAwayFor = null;
let lotoAwayMail = false;
let lotoAnnounced = null;
let lotoRemindedFor = null;

const lotoNameOf = (id) => (id === PLAYER ? 'Bạn' : everyone.find((person) => person.id === id)?.name ?? '');
const lotoWords = (now) => loto.cardOf(PLAYER, now).map((key) => unitOf(key)?.word ?? '');

const LOTO_RANKS = ['nhất', 'nhì', 'ba', 'tư', 'năm'];
const lotoNames = (ids) => ids.map(lotoNameOf).join(', ');
const lotoWon = (place, rank) => `Kinh! Bạn đạt giải ${LOTO_RANKS[rank]}${place.prize > 0 ? ` · ${coins(place.prize)}` : ''} · +${LOTO.intellect} trí lực`;

function lotoOutcome(result) {
  if (!result) return null;
  const mine = result.places.findIndex((place) => place.ids.includes(PLAYER));
  if (mine >= 0) return lotoWon(result.places[mine], mine);
  if (result.places.length) return result.places.map((place, rank) => `Giải ${LOTO_RANKS[rank]}: ${lotoNames(place.ids)}`).join(' · ');
  return 'Hết lượt, không ai Kinh.';
}

function lotoMine(now) {
  const rank = loto.placeOf(PLAYER, now);
  return rank ? lotoWon(loto.places(now)[rank - 1], rank - 1) : null;
}

function lotoLive(now) {
  const day = dayOf(now);
  return now >= lotoStart(day) && now < lotoEnd(day) && !loto.result(now);
}

function openLotoDesk() {
  const now = context.minutes;
  attendPlayer(lotoCourt.caller, () => lotoSign.isOpen);
  if (loto.joined(PLAYER, now)) {
    if (lotoLive(now)) lotoUI.open(lotoWords(now));
    else if (!loto.result(now)) lotoSign.show(`Bạn đã có vé. Phiên hô lúc ${clockText(LOTO.start)}.`);
    else lotoSign.show(lotoOutcome(loto.result(now)));
    return;
  }
  if (!lotoSignOpen(now)) {
    lotoSign.show(`Vé lô tô bán từ ${clockText(LOTO.signOpen)} đến ${clockText(LOTO.start)}.`);
    return;
  }
  lotoSign.show(`Mua vé lô tô chữ? Lệ phí ${coins(LOTO.fee)}.`, () => {
    const outcome = loto.register(PLAYER, context.minutes);
    if (outcome === 'ok') {
      sayPlayer('🎴', 1.6);
      mailbox.removeTag(LOTO_CALL);
    } else if (outcome === 'poor') sayPlayer(`Mình chưa đủ ${coins(LOTO.fee)} mua vé.`, 2.4);
    else if (outcome === 'closed') sayPlayer('Hết giờ bán vé rồi.', 2);
  });
}

function lotoBoard(now, open, result) {
  const day = dayOf(now);
  if (open) return { title: 'Lô tô chữ', text: open.call.text, note: `${LOTO_CLUE_LABELS[open.call.kind]} · Vòng ${open.round} · ${open.turn}/${open.size}` };
  if (result) return { title: 'Lô tô chữ', text: result.places.length ? 'Kinh!' : 'Hết lượt', note: result.places.map((place, rank) => `${LOTO_RANKS[rank]}: ${lotoNames(place.ids)}`).join(' · ') };
  if (now < lotoStart(day)) return { title: 'Lô tô chữ', text: clockText(LOTO.start), note: `Quỹ ${Math.round(loto.pot(now))} 🪙` };
  return { title: 'Lô tô chữ', text: clockText(LOTO.start), note: '' };
}

function remindLoto(now) {
  const day = dayOf(now);
  const selling = lotoSignOpen(now) && !loto.joined(PLAYER, now);
  if (!selling) {
    if (lotoRemindedFor !== null) mailbox.removeTag(LOTO_CALL);
    lotoRemindedFor = null;
    return;
  }
  if (lotoRemindedFor === day) return;
  lotoRemindedFor = day;
  mailbox.removeTag(LOTO_CALL);
  mailbox.notify({ icon: '🎴', lines: [`Lô tô chữ hô lúc ${clockText(LOTO.start)}. Lên sân lô tô mua vé nhé.`], place: 'Sân lô tô', point: lotoCourt.stand, tag: LOTO_CALL });
}

function markLotoCalls(now) {
  if (!loto.joined(PLAYER, now) || !loto.result(now)) return;
  const day = dayOf(now);
  const tag = `${day}@${LOTO.start}`;
  let marked = null;
  try {
    marked = localStorage.getItem(LOTO_MARKED_KEY);
  } catch {}
  if (marked === tag) return;
  try {
    writeGameItem(LOTO_MARKED_KEY, tag);
  } catch {}
  const card = loto.cardOf(PLAYER, now);
  const marks = loto.marksOf(PLAYER, now);
  const heard = new Set();
  for (let i = 0; i < loto.closedCount(now); i++) {
    const call = loto.callAt(now, i);
    for (const key of call?.keys ?? []) heard.add(key);
  }
  for (const key of heard) {
    const cell = card.indexOf(key);
    if (cell >= 0) certify.markWeak(PLAYER, key, marks[cell] === HIT);
  }
}

function reportLoto(now) {
  const last = loto.lastResult();
  if (!last || !last.entrants.includes(PLAYER)) return;
  const tag = last.start === null ? String(last.day) : `${last.day}@${last.start}`;
  let shown = null;
  try {
    shown = localStorage.getItem(LOTO_RESULT_KEY);
  } catch {}
  if (shown === tag) return;
  try {
    writeGameItem(LOTO_RESULT_KEY, tag);
  } catch {}
  const mine = last.places.find((place) => place.ids.includes(PLAYER));
  if (mine && last.day === dayOf(now) && mine.prize > 0) regen.coin(mine.prize, player.position);
  const when = last.day === dayOf(now) ? '' : ` tối ${dateText(last.day * DAY_MINUTES)}`;
  mailbox.notify({ icon: '🎴', lines: [`Lô tô chữ${when}: ${lotoOutcome(last)}`], keep: true, expires: endOfDay() });
}

function announceLotoPlaces(now) {
  const day = dayOf(now);
  const places = loto.places(now);
  if (lotoPlacesSaid?.day !== day) lotoPlacesSaid = { day, count: places.length };
  if (places.length <= lotoPlacesSaid.count) return;
  const rank = places.length - 1;
  lotoPlacesSaid.count = places.length;
  lotoCourt.say(`Kinh! Giải ${LOTO_RANKS[rank]}: ${lotoNames(places[rank].ids)}`, LOTO.callSeconds - 0.5);
}

const LOST_CALL = 'lostWords';
let lostMailed = mailbox.hasTag(LOST_CALL);
function remindLost() {
  if (!hasEntered()) return;
  const many = certify.lostTotal(PLAYER) >= CERTIFY.lostMail;
  if (many === lostMailed) return;
  lostMailed = many;
  mailbox.removeTag(LOST_CALL);
  if (!many) return;
  const hall = HALL_PLACES.get(RELEARN.id);
  mailbox.notify({ icon: '🍂', lines: [`Bạn đã quên ít nhất ${CERTIFY.lostMail} từ. Hãy tới ${hall.name} ôn lại nhé.`], place: hall.name, point: hall.point, keep: true, tag: LOST_CALL });
}

function updateLoto() {
  const now = context.minutes;
  const day = dayOf(now);
  loto.tick(now);
  markLotoCalls(now);
  const open = loto.current(now);
  const result = loto.result(now);
  if (open && open.index !== lotoCalled) {
    lotoCalled = open.index;
    lotoCourt.say(open.call.text, LOTO.callSeconds - 0.5);
  }
  announceLotoPlaces(now);
  lotoCourt.setBoard(lotoBoard(now, open, result));
  playerBubble.setLoto(loto.near(PLAYER, now));
  if (hasEntered()) {
    remindLoto(now);
    if (lotoLive(now) && lotoAnnounced !== day) {
      lotoAnnounced = day;
      broadcast.show('Lô tô chữ bắt đầu hô! Lên sân lô tô nhé.');
    }
  }
  const playing = loto.joined(PLAYER, now) && lotoLive(now);
  const inside = lotoCourt.inside(player.position);
  if (playing && inside && (!lotoWasInside || lotoAutoFor !== day) && !lotoUI.isOpen && !popupOpen()) {
    lotoAutoFor = day;
    lotoUI.open(lotoWords(now));
  }
  lotoWasInside = inside;
  if (playing && !inside && hasEntered() && lotoAwayFor !== day) {
    lotoAwayFor = day;
    lotoAwayMail = true;
    mailbox.notify({ icon: '🎴', lines: ['Lô tô chữ đang hô, lên sân dò vé nhé.'], place: 'Sân lô tô', point: lotoCourt.stand, tag: LOTO_AWAY });
  }
  if (lotoAwayMail && (!playing || inside)) {
    lotoAwayMail = false;
    mailbox.removeTag(LOTO_AWAY);
  }
  if (lotoUI.isOpen) {
    lotoUI.render({
      marks: loto.marksOf(PLAYER, now),
      call: open?.call ?? null,
      round: open?.round ?? 0,
      turn: open?.turn ?? 0,
      size: open?.size ?? 0,
      left: open?.left ?? 0,
      prize: Math.round(loto.pot(now)),
      waiting: now < lotoStart(day) ? `Bắt đầu lúc ${clockText(LOTO.start)}` : '…',
      outcome: lotoOutcome(result) ?? lotoMine(now) ?? (loto.bingo(PLAYER, now) ? 'Kinh!' : null),
    });
  }
  reportLoto(now);
}

const FIREWORKS_CALL = 'fireworksCall';
const FIREWORKS_AWAY = 'fireworksAway';
const FIREWORKS_RESULT_KEY = 'langsch.fireworksResult';
const FIREWORKS_VIEW = { range: 70, pitch: -0.3 };
let fireworksRemindedFor = null;
let fireworksAwayFor = null;
let fireworksAwayMail = false;
let fireworksAnnounced = null;
let fireworksBurstAt = null;
let fireworksWatching = false;

const fireworksNear = () => Math.hypot(player.position.x - CASTLE_LOOK.x, player.position.z - CASTLE_LOOK.z) < FIREWORKS_VIEW.range;

function watchFireworks() {
  player.lookUpToward(riverIsle.field.sky, FIREWORKS_VIEW.pitch);
}

let fireworksWalk = false;
function goWatchFireworks() {
  const { watch } = riverIsle.field;
  fireworksWalk = true;
  player.requestMove(new THREE.Vector3(watch.x, 0, watch.z), true);
}

function arriveFireworks() {
  if (!fireworksWalk || player.path) return;
  const { watch } = riverIsle.field;
  fireworksWalk = false;
  if (Math.hypot(player.position.x - watch.x, player.position.z - watch.z) < 0.8) watchFireworks();
}

function shootFirework(clientX, clientY) {
  if (!fireworksPanel.open) return false;
  pointer.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const shell = fireworksShow.pick(raycaster);
  if (!shell) return false;
  const outcome = fireworks.shoot(PLAYER, shell.char, context.minutes);
  if (!outcome) return true;
  fireworksShow.pop(shell);
  if (outcome === 'wrong') {
    uiSounds.wrong();
    fireworksPanel.flash('wrong', 'Sai!');
  } else if (outcome === 'done') {
    uiSounds.correct();
  } else uiSounds.pop();
  return true;
}

function fireworksOutcome(last) {
  const rank = last.places.findIndex((place) => place.id === PLAYER);
  const champion = last.places[0];
  const head = champion && champion.score > 0 ? `Vô địch: ${champion.id === PLAYER ? 'Bạn' : lotoNameOf(champion.id)}` : 'Chưa ai bắn trúng chữ nào.';
  if (rank < 0) return head;
  const mine = last.places[rank];
  const gifts = [mine.prize > 0 ? coins(mine.prize) : '', mine.intellect > 0 ? `+${mine.intellect} trí lực` : ''].filter(Boolean).join(' · ');
  return `${head} · Bạn hạng ${rank + 1}/${last.places.length} · 🎆 ${mine.score}${gifts ? ` · ${gifts}` : ''}`;
}

function reportFireworks(now) {
  const last = fireworks.lastResult();
  if (!last || !last.entrants.includes(PLAYER)) return;
  const tag = `${last.day}:${last.start}`;
  let shown = null;
  try {
    shown = localStorage.getItem(FIREWORKS_RESULT_KEY);
  } catch {}
  if (shown === tag) return;
  try {
    writeGameItem(FIREWORKS_RESULT_KEY, tag);
  } catch {}
  const mine = last.places.find((place) => place.id === PLAYER);
  if (mine && last.day === dayOf(now)) {
    if (mine.prize > 0) regen.coin(mine.prize, player.position);
    if (mine.intellect > 0) regen.intellect(mine.intellect, player.position);
  }
  const when = last.day === dayOf(now) ? '' : ` ${Number.isFinite(last.start) ? `${clockText(last.start)} ` : ''}${dateText(last.day * DAY_MINUTES)}`;
  mailbox.notify({ icon: '🎆', lines: [`${FIREWORKS_NAME}${when}: ${fireworksOutcome(last)}`], keep: true, expires: endOfDay() });
}

const fireworksTag = (window) => `${window.day}:${window.slot}`;

function remindFireworks(now) {
  const window = fireworksWindow(now);
  if (!window || fireworks.joined(PLAYER, now)) {
    if (fireworksRemindedFor !== null) mailbox.removeTag(FIREWORKS_CALL);
    fireworksRemindedFor = null;
    return;
  }
  if (fireworksRemindedFor === fireworksTag(window)) return;
  fireworksRemindedFor = fireworksTag(window);
  mailbox.removeTag(FIREWORKS_CALL);
  mailbox.notify({ icon: '🎆', lines: [`${FIREWORKS_NAME} bắn lúc ${clockText(window.start)} ở ${SAND_CASTLE_NAME}. Gặp chủ hội ghi danh nhé.`], place: SAND_CASTLE_NAME, point: CASTLE_STAND, tag: FIREWORKS_CALL });
}

function fireworksAmbient(now, near) {
  const from = fireworksBurstAt ?? now;
  fireworksBurstAt = now;
  if (!near) return;
  for (const { key } of fireworks.burstsBetween(from, now, now)) {
    const glyphs = glyphsOf(key);
    if (glyphs.length) fireworksShow.ambient(glyphs[Math.floor(Math.random() * glyphs.length)]);
  }
}

function updateFireworks(dt, t) {
  const now = context.minutes;
  riverIsle.field.tick(t);
  if (!economy.catching) fireworks.tick(now);
  const live = fireworks.live(now);
  const near = fireworksNear();
  fireworksShow.show(live && near);
  if (!live) {
    if (fireworksBurstAt !== null) fireworksShow.clear();
    fireworksBurstAt = null;
  } else fireworksAmbient(now, near);
  const word = fireworks.current(PLAYER, now);
  arriveFireworks();
  const watching = !!word && riverIsle.field.inside(player.position);
  if (watching) {
    if (!fireworksWatching && !fireworksWalk) watchFireworks();
    const card = unitOf(word.key);
    fireworksShow.setWord(`${word.index}:${word.key}`, word.tiles.sky);
    fireworksPanel.show(true);
    fireworksPanel.render({
      word: `${word.index}:${word.key}`,
      reading: card?.reading ?? '',
      meaning: card?.meaning ?? '',
      size: word.answer.length,
      filled: word.filled,
      left: word.left,
      limit: word.limit,
    });
  } else {
    fireworksShow.setWord(null, []);
    fireworksPanel.show(false);
  }
  fireworksWatching = watching;
  document.body.classList.toggle('fireworks-watch', watching);
  fireworksShow.update(dt, t);
  if (!hasEntered()) return;
  remindFireworks(now);
  const playing = fireworks.playing(PLAYER, now);
  const window = fireworksWindow(now);
  if (live && window && fireworksAnnounced !== fireworksTag(window)) {
    fireworksAnnounced = fireworksTag(window);
    broadcast.show(`${FIREWORKS_NAME} bắt đầu! Lên ${SAND_CASTLE_NAME} ngắm pháo hoa nhé.`);
  }
  const inside = riverIsle.field.inside(player.position);
  if (playing && !inside && window && fireworksAwayFor !== fireworksTag(window)) {
    fireworksAwayFor = fireworksTag(window);
    fireworksAwayMail = true;
    mailbox.notify({ icon: '🎆', lines: [`${FIREWORKS_NAME} đang bắn chữ, lên ${SAND_CASTLE_NAME} nhé.`], place: SAND_CASTLE_NAME, point: CASTLE_STAND, tag: FIREWORKS_AWAY });
  }
  if (fireworksAwayMail && (!playing || inside)) {
    fireworksAwayMail = false;
    mailbox.removeTag(FIREWORKS_AWAY);
  }
  reportFireworks(now);
}

const BOAR_CALL = 'boarCall';
const BOAR_RESULT_KEY = 'langsch.boarResult';
const BOAR_VIEW = { beaten: 5, shake: 0.32, power: 0.13, throw: 0.45, stand: 9, pitch: 0.42 };
const boarGround = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const boarSpot = new THREE.Vector3();
const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let boarBeatenUntil = -Infinity;
let boarShake = 0;
let petShake = 0;
let playerThrowUntil = -Infinity;
let boarRemindedFor = null;
let boarAnnounced = null;

const playerInBoarField = () => inBoarField(player.position.x, player.position.z);
const huntingAt = ({ x, z }) => boarHunt.playing(PLAYER, context.minutes) && inBoarField(x, z);
const playerHunting = () => huntingAt(player.position);
const huntStamina = () => (playerHunting() ? boarHunt.staminaOf(PLAYER, context.minutes) : null);

function answerSpot() {
  const board = boarField.boardAt(raycaster);
  if (board !== null) return boardPoint(board, 0, BOAR_VIEW.stand);
  const at = raycaster.ray.intersectPlane(boarGround, boarSpot);
  return at && zoneSpot(at);
}

function boarClick() {
  if (!playerHunting()) return false;
  if (boarField.aimedAt(raycaster)) {
    boarHunt.throwStones(PLAYER);
    return true;
  }
  const wanted = answerSpot();
  if (!wanted) return false;
  const spot = boarHunt.claimSpot(PLAYER, wanted, town.boarBodies());
  leaveLine();
  player.getUp();
  stopWork();
  watchTrip = { spot, stage: { x: BOAR_FIELD.x, z: BOAR_FIELD.z }, pitch: BOAR_VIEW.pitch };
  player.requestMove(new THREE.Vector3(spot.x, 0, spot.z), true);
  return true;
}

function boarJoinable() {
  return boarHunt.signOpen(context.minutes) && !boarHunt.joined(PLAYER, context.minutes);
}

function openBoarDesk() {
  const now = context.minutes;
  const place = { title: BOAR_NAME, menu: true, x: window.innerWidth / 2, y: window.innerHeight / 2 };
  if (!boarOnDuty(now) || !boarHunt.signOpen(now)) {
    picker.open({ ...place, options: boarClosedMenu() });
    return;
  }
  attendPlayer(boarDesk);
  if (boarHunt.joined(PLAYER, now)) {
    boarDesk.say(boarTicketReply('already', boarHunt.live(now)), 2.6);
    return;
  }
  boarDesk.say(boarSellerLine(Math.random()), 2.2);
  picker.open({ ...place, options: boarTicketMenu(boarHunt.prize()) }, (option) => {
    if (option.id !== 'join') return;
    const outcome = boarHunt.register(PLAYER, context.minutes);
    if (outcome === 'ok') {
      sayPlayer('🐗', 1.6);
      mailbox.removeTag(BOAR_CALL);
    }
    const reply = boarTicketReply(outcome, boarHunt.live(context.minutes));
    if (reply) boarDesk.say(reply, 2.6);
  });
}

function boarCrew() {
  if (!boarHunt.live(context.minutes)) return [];
  const crew = town.boarCrew();
  if (playerInBoarField() && player.posture === 'free' && !player.lying && !purse.sleeping) crew.push({ id: PLAYER, at: player.position });
  return crew;
}

boarHunt.onEvent((event) => {
  if (event.type === 'finish') for (const { id, hits } of event.places) if (hits > 0) pets.attend(id, 'boar', { score: hits });
  if (economy.catching) return;
  const watching = playerInBoarField();
  town.boarEvent(event);
  if (event.type === 'smash') {
    boarField.smash(event);
    if (watching) boarShake = BOAR_VIEW.shake;
  } else if (event.type === 'throw') {
    boarField.hurl(event);
    if (event.id !== PLAYER) return;
    playerThrowUntil = clock.elapsedTime + BOAR_VIEW.throw;
    const { x, z } = boarHunt.boars[event.target];
    if (!player.path) player.faceToward(x, z);
    uiSounds.pop();
  } else if (event.type === 'damage') {
    boarField.wound(boarHunt.boars[event.target], event.amount, event.id === PLAYER);
  } else if (event.type === 'reveal') {
    if (event.right.includes(PLAYER)) uiSounds.correct();
    else if (event.wrong.includes(PLAYER)) uiSounds.wrong();
  } else if (event.type === 'hit') {
    if (event.id !== PLAYER) return;
    stopWork();
    leaveLine();
    player.knockBack(event.dx, event.dz, HUNTING.knockback);
    boarShake = BOAR_VIEW.shake;
    sayPlayer('Ui da!', 1.6);
  } else if (event.type === 'finish') {
    if (event.won) boarBeatenUntil = clock.elapsedTime + BOAR_VIEW.beaten;
    if (hasEntered()) broadcast.show(event.won ? `Cả làng đã hạ được ${BOAR_NAME}!` : `${BOAR_NAME} chạy thoát lên núi rồi!`);
  }
});

function shakeCamera(dt) {
  if (boarShake <= 0 && petShake <= 0) return;
  boarShake = Math.max(0, boarShake - dt);
  petShake = Math.max(0, petShake - dt * 2);
  if (calmMotion.matches) return;
  const power = Math.max(BOAR_VIEW.power * (boarShake / BOAR_VIEW.shake), petShake * 0.13);
  camera.position.x += (Math.random() - 0.5) * power;
  camera.position.y += (Math.random() - 0.5) * power;
}

function remindBoar(now) {
  const day = dayOf(now);
  if (!boarJoinable()) {
    if (boarRemindedFor !== null) mailbox.removeTag(BOAR_CALL);
    boarRemindedFor = null;
    return;
  }
  if (boarRemindedFor === day) return;
  boarRemindedFor = day;
  mailbox.removeTag(BOAR_CALL);
  mailbox.notify({ icon: '🐗', lines: [`${BOAR_NAME} xuống núi lúc ${clockText(BOAR.start)}. Ra ${BOAR_PLACE.toLowerCase()} mua vé cùng cả làng nhé.`], place: BOAR_PLACE, point: boarDesk.stand, tag: BOAR_CALL });
}

function reportBoar(now) {
  const last = boarHunt.lastResult();
  const mine = last?.places.find((place) => place.id === PLAYER);
  if (!mine) return;
  const tag = String(last.day);
  let shown = null;
  try {
    shown = localStorage.getItem(BOAR_RESULT_KEY);
  } catch {}
  if (shown === tag) return;
  try {
    writeGameItem(BOAR_RESULT_KEY, tag);
  } catch {}
  const today = last.day === dayOf(now);
  if (today && mine.prize > 0) regen.coin(mine.prize, player.position);
  if (today && mine.intellect > 0) regen.intellect(mine.intellect, player.position);
  const gifts = [mine.prize > 0 ? coins(mine.prize) : '', mine.intellect > 0 ? `+${mine.intellect} trí lực` : ''].filter(Boolean).join(' · ');
  const when = today ? '' : ` ${dateText(last.day * DAY_MINUTES)}`;
  mailbox.notify({ icon: '🐗', lines: [`${BOAR_NAME}${when}: ${last.won ? 'cả làng thắng' : 'heo chạy thoát'} · Bạn ném trúng ${mine.hits} viên${gifts ? ` · ${gifts}` : ''}`], keep: true, expires: endOfDay() });
}

function playerAtEvent() {
  const now = context.minutes;
  const { position } = player;
  if (arenaTrip.here || arenaTrip.fighting || arenaTrip.emerging || exams.running || training) return true;
  if (blessing.member(PLAYER, now) || (blessing.active(now) && blessing.onPlaza(position))) return true;
  if (lotoLive(now) && !loto.result(now) && lotoCourt.inside(position)) return true;
  if (fireworks.live(now) && fireworksNear()) return true;
  if (boarHunt.live(now) && playerInBoarField()) return true;
  return inTicketEvent(ticketsOf(PLAYER, now, { arena, lanterns, loto, fireworks, boarHunt }), now);
}

const playerBusy = () => petBattle.active || trainBattle.active || updateOffered() || regions.active?.id === 'school' || fishing.active || study.focused || !!player.seat?.study || !!effectTask || !!playerLine || kanjiQuiz.open || popupOpen();

let livesNotedIn = TRAITS.checkSeconds;
let viewsSeenAt = null;
function updateVillageLife(dt) {
  livesNotedIn -= dt;
  if (livesNotedIn <= 0) {
    livesNotedIn = TRAITS.checkSeconds;
    town?.noteLives();
    settlePlayerTraits();
  }
  if (economy.catching || economy.behind) {
    viewsSeenAt = null;
    return;
  }
  const now = context.minutes;
  if (viewsSeenAt !== null && now - viewsSeenAt <= OFFLINE_GAP) town.viewCertificates(viewsSeenAt, now);
  viewsSeenAt = now;
}

function updateBoar(dt, t, night) {
  const now = context.minutes;
  const beaten = t < boarBeatenUntil;
  const waiting = now >= huntGatherAt(context.day) && now < huntStart(context.day);
  boarField.update(dt, t, camera, boarHunt, { shown: beaten || ((waiting || huntTime(now)) && !boarHunt.over(now)), beaten, now, night, watcher: playerInBoarField() ? player.position : null });
  boarDesk.update(t, camera, night, now);
  const playing = playerHunting();
  boarPanel.show(playing);
  if (playing) {
    const view = boarHunt.view(now, PLAYER);
    boarPanel.render(view, boardOf(player.position.x, player.position.z), !!view.round?.lanes.some((lane) => inLane(lane, player.position)));
  }
  playerThrow.update(avatar, t < playerThrowUntil ? 'throw' : arenaPets.poseOf(PLAYER), t, dt);
  if (!hasEntered()) return;
  remindBoar(now);
  if (boarHunt.live(now) && boarAnnounced !== context.day) {
    boarAnnounced = context.day;
    broadcast.show(`${BOAR_NAME} đã xuống ${BOAR_PLACE.toLowerCase()}!`);
  }
  reportBoar(now);
}

const ARENA_CALL = 'arenaCall';
let arenaCallFor = null;
function callArena() {
  const event = arena.event;
  const open = event?.phase === 'open' && district.arenaDesk;
  if (arenaCallFor !== null && (!open || event.at !== arenaCallFor)) {
    mailbox.removeTag(ARENA_CALL);
    arenaCallFor = null;
  }
  if (!open || arenaCallFor === event.at) return;
  arenaCallFor = event.at;
  mailbox.notify({
    icon: '⚔️',
    lines: [`Lôi đài ${clockText(event.at)} đang mở ghi danh. Bạn hãy tới quầy lôi đài gặp người đăng ký.`],
    place: 'Lôi đài · Xóm Bàn Cờ',
    point: district.arenaStand,
    visit: 'arena',
    tag: ARENA_CALL,
  });
}

const arenaPointer = new THREE.Vector3();
function openArena(choice) {
  const options = choice ? null : arenaMenu(arena);
  if (!options) {
    arenaDesk.act(choice);
    return;
  }
  const { at } = district.arenaDesk;
  arenaPointer.set(at.x, 2.2, at.z).project(camera);
  const x = ((arenaPointer.x + 1) / 2) * window.innerWidth;
  const y = ((1 - arenaPointer.y) / 2) * window.innerHeight;
  picker.open({ title: 'Lôi đài', options, menu: true, x, y }, (option) => arenaDesk.act(option.id));
}

function remindBlessing() {
  const next = blessing.upcoming(context.minutes, BLESSING.remindBefore);
  if (blessingMailKey && next?.key !== blessingMailKey && blessing.session(context.minutes) !== blessingMailKey) dropBlessingMail();
  if (!next || blessingReminded.has(next.key)) return;
  blessingReminded.add(next.key);
  blessingMailKey = next.key;
  blessingMail = mailbox.notify({
    icon: '✨',
    lines: [`Giờ chúc phúc ${next.hours} sắp bắt đầu. Bạn hãy tới sân tượng gặp quan để tham gia nhận chúc phúc.`],
    place: 'Sân chúc phúc · Xóm Văn Miếu',
    point: blessing.official.stand,
  });
}

let blessingQuizIn = BLESSING.firstQuiz;
let blessingAsk = null;
function updateBlessingQuiz(dt) {
  if (purse.sleeping || !blessing.blessed(PLAYER, player.position, context.minutes) || !blessing.testing(PLAYER, context.minutes)) {
    blessingQuizIn = BLESSING.firstQuiz;
    return;
  }
  if (kanjiQuiz.open || fishing.active || exams.running || popupOpen()) return;
  blessingQuizIn -= dt;
  if (blessingQuizIn > 0) return;
  blessingQuizIn = BLESSING.quizSeconds;
  const keys = certify.pool(PLAYER);
  if (!keys.length) return;
  const session = blessing.session(context.minutes);
  const tally = blessingTally?.session === session ? blessingTally : { correct: 0, wrong: 0 };
  const ask = (blessingAsk = { session, answered: false });
  const onAnswer = (right, chosen) => {
    ask.answered = true;
    if (right) uiSounds.correct();
    else uiSounds.wrong();
    if (session && (right || chosen !== null)) tallyBlessing(session, right);
  };
  kanjiQuiz.ask({ keys, note: `✅ ${tally.correct} ❌ ${tally.wrong}`, quick: true, brief: true, closeAfter: BLESSING.quizCloseMs, lock: BLESSING.answerLock, choices: 3, kind: Math.random() < 0.5 ? 'reading' : 'meaning', onAnswer }).then((result) => {
    if (blessingAsk === ask) blessingAsk = null;
    if (result.entry && !result.cancelled) certify.markWeak(PLAYER, result.entry.key, result.correct);
  });
}

const TALLY_KEY = 'langsch.blessingTally';
function loadTally() {
  const saved = readSaved(TALLY_KEY);
  if (saved && typeof saved.session === 'string' && Number.isFinite(saved.correct)) return { session: saved.session, correct: saved.correct, wrong: Number.isFinite(saved.wrong) ? saved.wrong : 0 };
  return null;
}
let blessingTally = loadTally();
function saveTally() {
  try {
    if (blessingTally) writeGameItem(TALLY_KEY, JSON.stringify(blessingTally));
    else removeGameItem(TALLY_KEY);
  } catch {}
}
function openTally(session) {
  if (!session || blessingTally?.session === session) return;
  settleBlessing();
  blessingTally = { session, correct: 0, wrong: 0 };
  saveTally();
}
function tallyBlessing(session, right) {
  if (session !== blessing.session(context.minutes)) return;
  openTally(session);
  if (right) blessingTally.correct += 1;
  else blessingTally.wrong += 1;
  saveTally();
}
function settleBlessing() {
  if (!blessingTally) return;
  const { session, correct, wrong } = blessingTally;
  blessingTally = null;
  saveTally();
  const score = blessingScore(correct, wrong);
  const { money, intellect } = economy.payBlessing(PLAYER, session, score);
  if (correct + wrong > 0) pets.attend(PLAYER, 'blessing', { score });
  const lines = [`Buổi chúc phúc đã kết thúc. Bạn trả lời đúng ${correct} câu, sai ${wrong} câu.`];
  if (!money && !intellect) lines.push('Chưa đủ số câu đúng để nhận thưởng, lần sau cố gắng hơn nhé!');
  mailbox.notify({
    icon: '✨',
    lines,
    keep: true,
    expires: endOfDay(),
    attach: money || intellect ? { money, intellect } : null,
  });
}
function updateBlessingRewards() {
  const session = blessing.session(context.minutes);
  if (blessingAsk && !blessingAsk.answered && blessingAsk.session !== session) kanjiQuiz.cancel();
  if (blessingTally && session !== blessingTally.session) settleBlessing();
}

const sleepVeil = document.getElementById('sleepVeil');
const sleepEnergy = document.getElementById('sleepEnergy');

function showSleep(on) {
  sleepVeil.classList.toggle('on', on);
  player.setEnabled(!on);
}

function dropStaleRoom() {
  const held = purse.heldRoom;
  if (!held || heldTonight(held, context)) return;
  if (purse.lodging !== held.room) release(held.room, PLAYER);
  purse.dropHeldRoom();
}

function drainEnergy() {
  dropStaleRoom();
  const asleep = purse.sleeping;
  const lodging = asleep && purse.lodging;
  const moving = activityOf(Math.hypot(player.velocity.x, player.velocity.z), WALK_SPEED, RUN_SPEED);
  const resting = lodging || homeActivity(estate.houseOf(PLAYER));
  const lying = nearShelter(player.position.x, player.position.z) ? 'shelter' : inStudyRoom(player.position) ? 'studyRest' : 'rest';
  const studying = !!player.seat?.study;
  const activity = asleep ? resting : player.resting ? lying : player.posture === 'seated' ? (studying ? (playerLampLit() ? 'lampStudy' : 'study') : 'seated') : moving;
  const offline = asleep ? lodging || 'idle' : player.resting ? lying : 'idle';
  const stamina = asleep ? null : huntStamina();
  purse.liveEnergy(context.minutes, stamina === null ? activity : 'spared', asleep ? resting : offline, offline);
  vitals.lend(stamina);
  player.tired = (stamina ?? purse.energy) <= 0;
  if (!asleep) return;
  if (lodging && purse.full) {
    wakeUp('Khoẻ re rồi, đi tiếp thôi!');
    return;
  }
  if (!lodging && !context.night) {
    wakeUp('☀️ Sáng rồi, dậy thôi!');
    return;
  }
  const text = `⚡ ${Math.floor(purse.energy)}/${ENERGY.max}`;
  if (sleepEnergy.textContent !== text) sleepEnergy.textContent = text;
}

function sleepAtHome() {
  if (purse.sleeping) return;
  fishing.stop();
  purse.setSleeping(true);
  showSleep(true);
}

function sleepAtLodge(id) {
  if (purse.sleeping) return;
  fishing.stop();
  player.getUp();
  purse.setSleeping(true, id);
  showSleep(true);
}

function wakeUp(message, keepRoom = false) {
  const { lodging } = purse;
  const held = lodging ? holdAfterLeaving(lodging, purse.heldRoom?.night, context, keepRoom) : null;
  if (lodging) leaveRoom(PLAYER);
  purse.setSleeping(false);
  if (held && book(held.room, PLAYER)) purse.holdRoom(held.room, held.night);
  showSleep(false);
  sayPlayer(message, 2.4);
}

document.getElementById('wakeBtn').addEventListener('click', () => wakeUp('Dậy rồi!'));
if (purse.sleeping) showSleep(true);

await itemImages;
await loadingStep(0.9, 'Thắp đèn lồng');
scene.updateMatrixWorld();
divideLarge(scene);
const mapKey = VERSION === 'dev' ? null : [VERSION, dayOf(context.minutes), ...STUDY_HALLS.map((hall) => hall.deck)].join('-');
const mapRestored = await restoreMap(worldMap.ground, mapKey);
const releaseRegions = mapRestored ? null : regions.hold();
await arenaFx.warmUp(renderer, () => renderer.compileAsync(scene, camera)).catch(() => {});
let mapCapture = null;
if (!mapRestored) {
  const minutes = dayOf(context.minutes) * DAY_MINUTES + MAP_HOUR * 60;
  mapCapture = createMapCapture({
    renderer,
    scene,
    bounds: MAP_BOUNDS,
    hide: [villagerRoot, petCompany.root, wildPets.root, avatar.group, seatedAvatar.group, player.shadow.mesh, clouds.group, boatPier.boat, arenaIsland.region.handle?.group, spiritCave.region.handle?.group, ...trainCaves.map(({ region }) => region.handle?.group)].filter(Boolean),
    reveal: () => [boarField.root, boarDesk.root, petCenter.root, ...regions.regions.map((region) => region.handle?.group).filter(Boolean)],
    light: (view, at) => sky.update(minutes, view, at, SHADOW_SPAN),
    look: (day) => {
      applyNight(day ? 0 : Math.max(0, shownNight));
      if (day) petCenter.showWhole();
    },
  });
}

const idleTime = () => new Promise((resolve) => (globalThis.requestIdleCallback ? requestIdleCallback(() => resolve(), { timeout: WARM_IDLE_WAIT }) : setTimeout(resolve, WARM_IDLE_WAIT)));

function warmRegions() {
  regions.warm(() => renderer.compileAsync(scene, camera), idleTime).catch(() => {});
}

function stepMapCapture(count) {
  const jobs = regions.regions.map((region) => region.handle?.job).filter((job) => job?.waiting);
  if (jobs.length && count !== Infinity) return;
  for (const job of jobs) job.finish();
  const done = mapCapture.step(count);
  tuning.invalidateShadows();
  if (!done) return;
  showMap(mapCapture.canvas, worldMap.ground, mapKey);
  mapCapture = null;
  releaseRegions();
}

await loadingStep(0.95);
renderer.shadowMap.needsUpdate = true;
renderer.render(scene, camera);
await loadingStep(0.97);

let shownNight = -1;
let framesShown = 0;

function applyNight(k) {
  school.setNight(k);
  for (const hall of studyHalls) hall.setNight(k);
  inn.setNight(k);
  ryokan.setNight(k);
  village.setNight(k);
  district.setNight(k);
  river.setNight(k);
  riverIsle.setNight(k);
  streetLamps.setNight(k);
  lightPool.apply();
}
function stepFrame(time) {
  const busy = !!player.path || Math.hypot(player.velocity.x, player.velocity.z) > 0.2 || player.lying || !!effectTask || fishing.active || fireworksShow.visible || petBattle.active || trainBattle.active || (!!context && playerHunting());
  if (busy) lastInput = performance.now();
  const idle = performance.now() - lastInput > IDLE_AFTER;
  const watching = scenePopupOpen();
  const popup = !watching && popupOpen();
  if (popup && !busy && performance.now() - lastScroll < SCROLL_PAUSE) return lastScroll + SCROLL_PAUSE - performance.now();
  const reading = study.visible;
  const inHang = trainCaves.some((cave) => cave.moving());
  const resting = reading || (idle && !(inHang && document.hasFocus() && performance.now() - lastInput < CAVE_IDLE_AFTER));
  const still = resting && ((idle && !document.hasFocus()) || (!town.anyMoving() && !mountain.moving() && !petCompany.moving() && !inHang && !petCenter.moving() && !wildPets.moving() && !raidStage.moving()));
  const frameRate = purse.sleeping
    ? SLEEP_FRAME_RATE
    : study.focused
      ? STUDY_FRAME_RATE
      : watching
      ? SCENE_POPUP_FRAME_RATE
      : popup
        ? busy || !bagPanel.hidden
          ? BAG_FRAME_RATE
          : POPUP_FRAME_RATE
        : still
          ? reading
            ? READING_FRAME_RATE
            : IDLE_FRAME_RATE
          : resting
            ? WATCHING_FRAME_RATE
            : FRAME_RATE;
  const interval = 1000 / frameRate - 2;
  if (time - lastFrame < interval) return lastFrame + interval - performance.now();
  lastFrame = time;
  if (LOW_POWER) {
    if (popup) tuning.pauseResolution();
    else tuning.adaptResolution(time, frameRate);
  }
  const elapsed = clock.getDelta();
  const dt = Math.min(elapsed, MAX_STEP);
  const t = clock.elapsedTime;
  context = contextAt(gameNow());
  drainEnergy();
  syncRest();
  keepFarmHold();
  if (t >= placeSavedAt) {
    placeSavedAt = t + 3;
    savePlace();
  }
  const covered = study.dimmed || sitDimmed;
  if (mapCapture && !covered) stepMapCapture(MAP_TILES_PER_FRAME);
  const night = sky.update(skyMinutes(fireworksSkyMinutes(context.minutes)), camera, player.position, SHADOW_SPAN);
  tuning.refreshShadows(t);
  if (Math.abs(night - shownNight) > 0.01 || (night === 0 && shownNight !== 0)) {
    shownNight = night;
    applyNight(night);
  }
  notice.refresh(context.day);
  dust.update(t);
  stepSound.listen(camera);
  riverAmbience.update(dt);
  playerSeatBubble.setStudy(!!player.seat?.study && study.focused);
  mailbox.tick();
  scheduleBoard.refresh();
  refreshRest();
  refreshRun();
  if (farm.tick()) {
    mailbox.sync([...farm.chores(PLAYER, player.position), ...spiritChores()]);
    refreshSpiritButton();
  }
  cullRooms();
  const simSpan = Math.min(elapsed, SIM_SPAN);
  const simSteps = Math.max(1, Math.ceil(simSpan / MAX_STEP));
  if (!economy.catching) {
    for (let i = 0; i < simSteps; i++) {
      town.update(t, simSpan / simSteps, context, player, camera, i === simSteps - 1);
      if (!economy.behind) boarHunt.step(simSpan / simSteps, context.minutes, boarCrew());
    }
    updateArena(dt);
  }
  if (shopUI.isOpen && !context.shopOpen) {
    shopUI.close();
    sayPlayer(`Tiệm đóng cửa rồi, mở ${shopHours()} nhé!`, 2.4);
  }
  if (fishShopUI.isOpen && !context.fishOpen) {
    fishShopUI.close();
    sayPlayer(`Hàng cá đóng cửa rồi, mở ${fishShopHours()} nhé!`, 2.4);
  }
  if (boatUI.isOpen && !context.boatOpen) {
    boatUI.close();
    sayPlayer('Thuyền buôn rời bến rồi!', 2.4);
  }
  if (!economy.catching) {
    bank.tick(context.minutes);
    bank.mature();
  }
  if (bankUI.isOpen && !context.bankOpen) {
    bankUI.close();
    sayPlayer(`Ngân hàng đóng cửa rồi, mở ${bankHours()} nhé!`, 2.4);
  }
  district.update(t, context, camera);
  updateLine();
  updateInternalTrip();
  updateExamTrip();
  seatWait.update(t);
  updateBooking();
  updateBookIcon();
  updateListeners();
  school.update(t);
  nightTeacher.update(t, context.minutes);
  for (const hall of studyHalls) hall.update(t, camera);
  inn.update(t);
  ryokan.update(t);
  village.update(t, context, camera);
  streetLamps.update(t);
  river.update(dt, context.minutes);
  boatPier.update(t, camera, context.minutes);
  clouds.update(dt, night);
  player.held = kanjiQuiz.open || certView.open || arenaTrip.fighting || arenaTrip.emerging || petBattle.active || trainBattle.active;
  watchBoss(t);
  player.update(dt);
  trainBattle.frame(dt, t, camera);
  shakeCamera(dt);
  arenaDuel.frame(camera);
  placeBubble();
  updatePets(dt, t);
  updateBubbles(camera, t);
  regen.update(dt, t, player.position, player.restAmount, player.resting, context.minutes);
  for (const effect of Object.values(effects)) effect.update(dt);
  fishing.update();
  mountain.update(dt, { camera, night, rest: context.night, canHit: !petBattle.active && !trainBattle.active && player.posture === 'free' && !player.lying && !kanjiQuiz.open && !certView.open && !purse.sleeping });
  angler.update(dt);
  regions.update(t, dt, player.position);
  updateSoundscape(player.position);
  updateVillageLife(simSpan);
  if (hasEntered()) certView.update(simSpan, { event: playerAtEvent(), busy: playerBusy() });
  blessing.update(dt, context.minutes, camera, night);
  lotoCourt.update(t, camera, night, context.minutes);
  updateLoto();
  remindLost();
  updateFireworks(dt, t);
  updateBoar(dt, t, night);
  updateBlessingQuiz(dt);
  updateBlessingRewards();
  remindBlessing();
  callArena();
  announceBlessing();
  heraldEvents();
  catchFireflies(t, dt);
  updateLamp(t);
  updateLanterns();
  if (servingVendor) {
    if (foodUI.isOpen) town.vendor.hold(2);
    else servingVendor = false;
  }
  hoverTip.update(t);
  tuning.updateOutlines(t);
  playerBubble.update(t);
  hudMotion.update(t);
  showCoords();
  playerBubble.setMood(moodOf(huntStamina() ?? purse.energy));
  if (seatedAvatar.group.visible) {
    seatedAvatar.head.rotation.x = 0.12 + Math.sin(t * 1.1) * 0.05;
    seatedAvatar.head.rotation.y = Math.sin(t * 0.4) * 0.2;
    seatedAvatar.pose?.();
  }
  if (avatar.group.visible) avatar.pose?.();
  marker.update(t);
  lightPool.update(dt, camera);
  if (!covered) {
    sealedRoom.apply(t, petCenter.visited);
    hiddenCulling.apply(t);
    renderer.render(scene, camera);
    settleFrozen();
  }
  if (framesShown < 2 && ++framesShown === 2) {
    loadingDone();
    if (mapRestored) warmRegions();
  }
  return lastFrame + interval - performance.now();
}
startLoop();
