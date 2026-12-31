import * as THREE from 'three';
import { SPIRIT } from './config.js';
import { DAY_MINUTES, dayOf, gameNow, minuteOfDay } from './clock.js';
import { ITEMS, PLAYER } from './inventory.js';
import { badgeMaterial } from './studyIcon.js';
import { caveObstacles, createCaveScenery } from './spiritCaveScenery.js';
import { createSpiritTrees, stepOf, treeTop } from './spiritTree.js';
import { spiritGarden } from './spiritGarden.js';
import { CAVE, CAVE_BOUNDS, GATE, PLOTS, PORTAL, SPIRIT_NAME, inCave, plotStand } from './spiritPlaces.js';
import { SPIRIT_SEED, canPayCare, isRipe, wantsCare } from './spiritRules.js';

const SEED = ITEMS[SPIRIT_SEED];
const COST = Object.entries(SPIRIT.care)
  .map(([item, count]) => `${count} ${ITEMS[item].icon}`)
  .join(' · ');
const BADGE = { scale: 0.46, lift: 0.4 };
const TIMER_REACH = 2.6;
const OWN = { inner: 0.72, outer: 0.92, color: 0x7fd8ff };

export function spiritChores(position) {
  const tree = spiritGarden.treeOf(PLAYER);
  const day = dayOf(gameNow());
  const kind = tree && (isRipe(tree, day) ? 'ripe' : wantsCare(tree, day) ? 'care' : null);
  if (!kind) return [];
  return [{ key: `${kind}:spirit`, kind, bed: 'spirit', crops: ['Cây thần kì'], here: inCave(position), place: SPIRIT_NAME, point: GATE.stand }];
}

export function createSpiritCave({ purse, nameOf, shown, onLeave, onCare, onHarvest }) {
  const today = () => dayOf(gameNow());
  const myTree = () => spiritGarden.treeOf(PLAYER);
  const treeAt = (plot) => {
    const owner = spiritGarden.ownerAt(plot);
    return owner === null ? null : { owner, tree: spiritGarden.treeOf(owner) };
  };

  const actions = {
    plant(plot) {
      if (!spiritGarden.plant(purse, plot)) return null;
      onCare();
      return `🌱 Gieo ${SEED.name.toLowerCase()} xong!`;
    },
    care() {
      if (!canPayCare(purse)) return `Không đủ! Cần ${COST}.`;
      if (!spiritGarden.care(purse, today())) return null;
      onCare();
      return `🌿 ${myTree().cares}/${SPIRIT.days}`;
    },
    harvest() {
      const prize = spiritGarden.harvest(purse, today());
      if (prize) onHarvest(prize);
      return null;
    },
    look(plot) {
      const found = treeAt(plot);
      return found && found.owner !== PLAYER ? `Cây của ${nameOf(found.owner)} đó!` : null;
    },
  };

  function plotAction(plot) {
    const found = treeAt(plot);
    if (!found) {
      const seeds = purse.count(SPIRIT_SEED);
      if (myTree() || !seeds) return { id: 'look', hint: null };
      return { id: 'plant', hint: 'seed', choices: { title: 'Chọn hạt giống', options: [{ id: 'plant', icon: SEED.icon, art: SEED.art, name: `${SEED.name} ×${seeds}` }], menu: true } };
    }
    if (found.owner !== PLAYER) return { id: 'look', hint: null };
    if (isRipe(found.tree, today())) return { id: 'harvest', hint: 'hand' };
    if (wantsCare(found.tree, today())) return { id: 'care', hint: 'water', choices: { title: 'Chăm cây thần kì', options: [{ id: 'care', icon: '🌿', name: COST }], menu: true } };
    return { id: 'look', hint: null };
  }

  const plotTarget = (plot) => ({ kind: 'spiritPlot', id: plot, index: plot, plot, ...PLOTS[plot], stand: plotStand(plot) });
  let built = null;
  const resting = (tree) => tree.caredDay !== null && !isRipe(tree, today()) && !wantsCare(tree, today());

  return {
    region: {
      id: 'spiritCave',
      name: SPIRIT_NAME,
      bounds: CAVE_BOUNDS,
      staticNav: true,
      shown,
      obstacles: caveObstacles(),
      target(hit) {
        const { portal, plots } = hit.object.userData;
        if (portal) return { kind: 'spiritPortal', id: 'spiritPortal', index: 'spiritPortal', x: PORTAL.x, z: PORTAL.z, stand: PORTAL.stand };
        const plot = plots?.[hit.instanceId];
        return plot === undefined ? null : plotTarget(plot);
      },
      actionFor(target) {
        return target.plot === undefined ? { id: 'visit', hint: 'hand' } : plotAction(target.plot);
      },
      labelOf(target) {
        const found = target.plot === undefined ? null : treeAt(target.plot);
        return found && found.owner !== PLAYER ? `Cây của ${nameOf(found.owner)}` : null;
      },
      timeLeft(target) {
        const found = target.plot === undefined ? null : treeAt(target.plot);
        return found?.owner === PLAYER && resting(found.tree) ? DAY_MINUTES - minuteOfDay(gameNow()) : null;
      },
      growth(target) {
        const found = treeAt(target.plot);
        return found ? found.tree.cares / SPIRIT.days : null;
      },
      nearbyTarget(position) {
        const tree = myTree();
        if (!tree) return null;
        const spot = PLOTS[tree.plot];
        return Math.hypot(spot.x - position.x, spot.z - position.z) < TIMER_REACH ? plotTarget(tree.plot) : null;
      },
      topOf(target) {
        if (target.plot === undefined) return new THREE.Vector3(PORTAL.x, CAVE.y + 3.4, PORTAL.z);
        const found = treeAt(target.plot);
        return new THREE.Vector3(target.x, found ? treeTop(stepOf(found.tree, today())) + 0.2 : CAVE.y + 0.5, target.z);
      },
      act(action, target) {
        if (target.plot === undefined) {
          onLeave();
          return null;
        }
        return actions[action]?.(target.plot) ?? null;
      },
      load() {
        if (built) return built;
        const scenery = createCaveScenery();
        const trees = createSpiritTrees();
        const badges = { harvest: badgeMaterial('🧺'), care: badgeMaterial('✨') };
        const badge = new THREE.Sprite(badges.care);
        badge.scale.setScalar(BADGE.scale);
        badge.renderOrder = 6;
        const ring = new THREE.Mesh(new THREE.RingGeometry(OWN.inner, OWN.outer, 36), new THREE.MeshBasicMaterial({ color: OWN.color, transparent: true, opacity: 0.8, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2;
        scenery.group.add(trees.group, badge, ring);
        const targets = [...scenery.clickables, ...trees.clickables];
        const clickables = [];
        let drawn = null;

        function redraw() {
          const day = today();
          const key = `${spiritGarden.version}:${day}`;
          if (key === drawn) return;
          drawn = key;
          trees.show(spiritGarden.all(), day);
          const tree = myTree();
          const need = tree && (isRipe(tree, day) ? 'harvest' : wantsCare(tree, day) ? 'care' : null);
          ring.visible = !!tree;
          badge.visible = !!need;
          if (!tree) return;
          const spot = PLOTS[tree.plot];
          ring.position.set(spot.x, CAVE.y + 0.06, spot.z);
          badge.position.set(spot.x, treeTop(stepOf(tree, day)) + BADGE.lift, spot.z);
          if (need) badge.material = badges[need];
        }

        built = {
          group: scenery.group,
          clickables,
          update(t, dt = 0) {
            const open = shown();
            if (open !== clickables.length > 0) clickables.splice(0, clickables.length, ...(open ? targets : []));
            if (!open) return;
            redraw();
            scenery.update(t, dt);
            trees.update(t);
            badge.material.opacity = 0.35 + 0.65 * Math.abs(Math.sin(t * 3.2));
          },
        };
        return built;
      },
    },
  };
}
