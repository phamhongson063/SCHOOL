import { createTeacher } from './characters.js';
import { hasModel, createModel } from './characterModels.js';
import { createAttention } from './attention.js';
import { createBubble, nameColor } from './bubble.js';
import { homelandOf } from './profileRules.js';
import { SHOPKEEPERS } from './economy.js';
import { examOpen } from './examRules.js';
import { NPC } from './npcIds.js';

const MODEL = 'scholar';
const NAME_HEIGHT = 1.85;
const ATTEND_RANGE = 5;

export function createNightTeacher(school) {
  const npc = hasModel(MODEL) ? createModel(MODEL, { seated: true }) : createTeacher();
  const { group } = npc;
  const seat = school.teacher.group;
  const name = SHOPKEEPERS.find((keeper) => keeper.id === NPC.nightTeacher)?.name ?? '';
  const bubble = createBubble();
  bubble.sprite.position.set(0, NAME_HEIGHT, 0);
  bubble.setName(name, nameColor(NPC.nightTeacher), homelandOf(NPC.nightTeacher, name)?.flag);
  group.add(bubble.sprite);
  group.position.copy(seat.position);
  seat.parent.add(group);
  const attention = createAttention(group, { range: ATTEND_RANGE });
  let present = false;

  function show(shown) {
    present = shown;
    group.visible = shown;
    group.matrixWorldAutoUpdate = shown;
  }
  show(false);

  return {
    get present() {
      return present;
    },
    attend: attention.attend,
    release: attention.release,
    owns(object) {
      for (let node = object; node; node = node.parent) if (node === group) return true;
      return false;
    },
    update(t, minutes) {
      const wanted = !school.teacherPresent && (present || !examOpen(minutes));
      if (wanted !== present) show(wanted);
      if (!present) return;
      attention.update(t);
      npc.head.rotation.y = Math.sin(t * 0.4) * 0.45;
      npc.head.rotation.x = 0.08 + Math.sin(t * 0.8) * 0.04;
      npc.pose?.();
    },
  };
}
