import * as THREE from 'three';
import { SPIRIT } from './config.js';
import { DAY_MINUTES, dayOf, gameNow, minuteOfDay } from './clock.js';
import { ITEMS, PLAYER } from './inventory.js';
import { badgeMaterial } from './studyIcon.js';
import { caveObstacles, createCaveScenery } from './spiritCaveScenery.js';
import { bloomingTrees, createSpiritCircle, createSpiritTrees, stepOf, tallOf, treeTop } from './spiritTree.js';
import { createSpiritFauna } from './spiritFauna.js';
import { createSpiritRitual } from './spiritRitual.js';
import { spiritGarden } from './spiritGarden.js';
import { CAVE, CAVE_BOUNDS, GATE, PLOTS, PORTAL, SPIRIT_NAME, inCave, plotStand } from './spiritPlaces.js';
import { SPIRIT_SEED, canPayCare, isRipe, needOf, progressOf, wantsCare } from './spiritRules.js';

const SEED = ITEMS[SPIRIT_SEED];
const COST = Object.entries(SPIRIT.care)
  .map(([item, count]) => `${count} ${ITEMS[item].icon}`)
  .join(' · ');
export const SPIRIT_VISIT = 'spiritTree';
const BADGE = { scale: 0.46, lift: 0.4 };
const TIP = { reach: 2.6, height: 2.7 };

export function spiritChores(position) {
  const tree = spiritGarden.treeOf(PLAYER);
  const day = dayOf(gameNow());
  const kind = tree && needOf(tree, day);
  if (!kind) return [];
  return [{ key: `${kind}:spirit`, kind, bed: 'spirit', crops: ['Cây thần kì'], here: inCave(position), place: SPIRIT_NAME, point: GATE.stand, visit: SPIRIT_VISIT }];
}

export function createSpiritCave({ purse, nameOf, visitor, shown, onLeave, onCare, onBloom, onHarvest }) {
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
      const tall = tallOf(stepOf(myTree()));
      if (!spiritGarden.care(purse, today())) return null;
      onCare();
      const { plot, cares, fruit } = myTree();
      const { x, z } = PLOTS[plot];
      built?.ritual.start({ from: visitor(), base: { x, y: CAVE.y, z }, tall, onBloom: () => onBloom(fruit ? '🧺 Trái chín rồi!' : `✨ ${cares}/${SPIRIT.days}`) });
      return null;
    },
    harvest() {
      const prize = spiritGarden.harvest(purse);
      if (prize) onHarvest(prize);
      return null;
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
    if (isRipe(found.tree)) return { id: 'harvest', hint: 'hand' };
    if (wantsCare(found.tree, today())) return { id: 'care', hint: 'water', choices: { title: 'Chăm cây thần kì', options: [{ id: 'care', name: COST }], menu: true } };
    return { id: 'look', hint: null };
  }

  const plotTarget = (plot) => ({ kind: 'spiritPlot', id: plot, index: plot, plot, ...PLOTS[plot], stand: plotStand(plot) });
  let built = null;
  const resting = (tree) => needOf(tree, today()) === null;

  const beast = {
    level: CAVE.y,
    spine: () => built?.fauna.spine() ?? [],
    shove: (point) => built?.fauna.shove(point) ?? null,
  };

  return {
    beast,
    get myTarget() {
      const tree = myTree();
      return tree ? plotTarget(tree.plot) : null;
    },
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
      nearbyLabel(target) {
        const owner = spiritGarden.ownerAt(target.plot);
        return owner === null || owner === PLAYER ? null : `Cây của ${nameOf(owner)}`;
      },
      timeLeft(target) {
        const found = target.plot === undefined ? null : treeAt(target.plot);
        return found?.owner === PLAYER && resting(found.tree) ? DAY_MINUTES - minuteOfDay(gameNow()) : null;
      },
      growth(target) {
        const found = treeAt(target.plot);
        return found ? progressOf(found.tree) : null;
      },
      nearbyTarget(position) {
        let near = null;
        let reach = TIP.reach;
        for (const { plot } of spiritGarden.all()) {
          const gap = Math.hypot(PLOTS[plot].x - position.x, PLOTS[plot].z - position.z);
          if (gap >= reach) continue;
          near = plot;
          reach = gap;
        }
        return near === null ? null : plotTarget(near);
      },
      topOf(target) {
        if (target.plot === undefined) return new THREE.Vector3(PORTAL.x, CAVE.y + 3.4, PORTAL.z);
        const found = treeAt(target.plot);
        const top = found ? treeTop(stepOf(found.tree)) + 0.2 : CAVE.y + 0.5;
        return new THREE.Vector3(target.x, Math.min(top, CAVE.y + TIP.height), target.z);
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
        const badges = { ripe: badgeMaterial('🧺'), care: badgeMaterial('✨') };
        const badge = new THREE.Sprite(badges.care);
        badge.scale.setScalar(BADGE.scale);
        badge.renderOrder = 6;
        const circle = createSpiritCircle();
        const fauna = createSpiritFauna();
        const ritual = createSpiritRitual();
        scenery.group.add(trees.group, badge, circle.mesh, fauna.group, ritual.group);
        const clickables = [];
        let drawn = null;

        function syncTargets() {
          clickables.splice(0, clickables.length, ...(shown() ? [...scenery.clickables, ...trees.clickables] : []));
        }

        function redraw() {
          const day = today();
          const inviting = !myTree() && purse.count(SPIRIT_SEED) > 0;
          const key = `${spiritGarden.version}:${day}:${inviting}`;
          if (key === drawn) return;
          drawn = key;
          const own = myTree()?.plot ?? null;
          trees.show(spiritGarden.all(), { own, inviting });
          fauna.settle(bloomingTrees(spiritGarden.all(), own));
          syncTargets();
          const tree = myTree();
          const need = tree && needOf(tree, day);
          circle.mesh.visible = !!tree;
          badge.visible = !!need;
          if (!tree) return;
          const spot = PLOTS[tree.plot];
          circle.mesh.position.set(spot.x, CAVE.y + 0.07, spot.z);
          badge.position.set(spot.x, treeTop(stepOf(tree)) + BADGE.lift, spot.z);
          if (need) badge.material = badges[need];
        }

        built = {
          fauna,
          ritual,
          group: scenery.group,
          clickables,
          update(t, dt = 0) {
            const open = shown();
            if (open !== clickables.length > 0) syncTargets();
            if (!open) return;
            ritual.update(dt);
            if (ritual.growing) badge.visible = false;
            else redraw();
            const glow = ritual.glow;
            trees.shine(glow);
            if (glow > 0 && !ritual.growing) trees.raise(ritual.swell);
            scenery.update(t, dt);
            trees.update(t);
            circle.update(t);
            fauna.update(t, dt, visitor());
            badge.material.opacity = 0.35 + 0.65 * Math.abs(Math.sin(t * 3.2));
          },
        };
        return built;
      },
    },
  };
}
