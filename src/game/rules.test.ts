import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLevelUps,
  calculateDamage,
  canReincarnate,
  computeHeroStats,
  computeSkillTreeBonuses,
  createDefaultSave,
  ENEMY_CONFIGS,
  getBiomeAt,
  getBossRushOrder,
  getCurrentQuest,
  getDungeonFloorConfig,
  getGearPower,
  getSalvageValue,
  getUpgradeCost,
  MAP_COLS,
  MAP_ROWS,
  QUEST_CHAIN,
  rebirthMultipliers,
  REBIRTH_MIN_LEVEL,
  rollEquipmentDrop,
  TILE_SIZE,
  xpForLevel,
} from './rules';
import { CAMPAIGN_QUESTS, REGION_LIST } from './content';

test('xp curve strictly increases with level', () => {
  assert.ok(xpForLevel(2) > xpForLevel(1));
  assert.ok(xpForLevel(10) > xpForLevel(5));
});

test('applyLevelUps handles multi-level spillover cleanly', () => {
  const threshold1 = xpForLevel(1);
  const threshold2 = xpForLevel(2);
  const res = applyLevelUps(1, threshold1 + threshold2 + 12);
  assert.equal(res.level, 3);
  assert.equal(res.xp, 12);
  assert.equal(res.levelsGained, 2);
});

test('computeHeroStats scales with gear tiers, rebirths, and outfits', () => {
  const base = computeHeroStats('warrior', 1, { weaponTier: 1, armorTier: 1, ringTier: 1 }, 0, 'classic');
  const upgraded = computeHeroStats('warrior', 5, { weaponTier: 3, armorTier: 2, ringTier: 2 }, 1, 'crimson');

  assert.ok(upgraded.maxHp > base.maxHp);
  assert.ok(upgraded.atk > base.atk);
  assert.ok(upgraded.def > base.def);
  assert.ok(upgraded.speed > base.speed);
  assert.ok(upgraded.critChance > base.critChance);
});

test('equipped rarity gear adds bonus stats cleanly', () => {
  const weapon = rollEquipmentDrop(5, () => 0.9, 'epic', 'weapon');
  const withoutEq = computeHeroStats('mage', 5, { weaponTier: 1, armorTier: 1, ringTier: 1 }, 0, 'classic');
  const withEq = computeHeroStats('mage', 5, { weaponTier: 1, armorTier: 1, ringTier: 1 }, 0, 'classic', {
    weapon,
    armor: null,
    ring: null,
  });

  assert.equal(weapon.rarity, 'epic');
  assert.ok(withEq.atk > withoutEq.atk);
  assert.ok(getGearPower(weapon) > 0);
  assert.ok(getSalvageValue(weapon).gold > 20);
});

test('dungeon floor configs cycle all 8 bosses and scale rewards', () => {
  const f1 = getDungeonFloorConfig(1);
  const f2 = getDungeonFloorConfig(2);
  const f3 = getDungeonFloorConfig(3);
  const f8 = getDungeonFloorConfig(8);
  const f9 = getDungeonFloorConfig(9);
  assert.equal(f1.bossKind, 'moss_warden');
  assert.equal(f2.bossKind, 'ember_monarch');
  assert.equal(f3.bossKind, 'titan');
  assert.equal(f8.bossKind, 'malachar');
  assert.equal(f9.bossKind, 'moss_warden');
  assert.ok(f9.rewardGold > f1.rewardGold);
  assert.ok(f8.rewardXp > f1.rewardXp);
});

test('boss rush order lists all 8 unique bosses ending with Malachar', () => {
  const order = getBossRushOrder();
  assert.equal(order.length, 8);
  assert.equal(new Set(order).size, 8);
  assert.equal(order[0], 'moss_warden');
  assert.equal(order[7], 'malachar');
});

test('rebirthMultipliers cap speed reasonably while boosting power', () => {
  const r0 = rebirthMultipliers(0);
  const r2 = rebirthMultipliers(2);
  const r20 = rebirthMultipliers(20);
  assert.equal(r0.atkMult, 1);
  assert.ok(r2.atkMult > r0.atkMult);
  assert.ok(r20.spdMult <= 1.45);
});

test('calculateDamage produces positive damage and triggers crits near upper RNG', () => {
  const normal = calculateDamage(25, 1, 8, 0.2, 0.5);
  const crit = calculateDamage(25, 1, 8, 0.2, 0.95);
  const floor = calculateDamage(1, 0.5, 999, 0, 0.1);

  assert.equal(normal.crit, false);
  assert.equal(crit.crit, true);
  assert.ok(crit.damage > normal.damage);
  assert.equal(floor.damage, 2);
});

test('upgrade costs rise monotonically with tier', () => {
  const t1 = getUpgradeCost('weaponTier', 1);
  const t2 = getUpgradeCost('weaponTier', 2);
  const t3 = getUpgradeCost('weaponTier', 3);
  assert.ok(t2.gold > t1.gold && t3.gold > t2.gold);
  assert.ok(t3.ore >= t1.ore);
});

test('canReincarnate enforces level or boss defeat gate', () => {
  assert.equal(canReincarnate(1, 0), false);
  assert.equal(canReincarnate(REBIRTH_MIN_LEVEL, 0), true);
  assert.equal(canReincarnate(3, 1), true);
});

test('biome lookup covers all 9 regions across the 264x216 expanded world', () => {
  assert.equal(MAP_COLS, 264);
  assert.equal(MAP_ROWS, 216);
  assert.equal(REGION_LIST.length, 9);
  assert.equal(getBiomeAt(44 * TILE_SIZE, 36 * TILE_SIZE), 'frostfall');
  assert.equal(getBiomeAt(132 * TILE_SIZE, 36 * TILE_SIZE), 'thunder_coast');
  assert.equal(getBiomeAt(220 * TILE_SIZE, 36 * TILE_SIZE), 'skyforge');
  assert.equal(getBiomeAt(44 * TILE_SIZE, 108 * TILE_SIZE), 'village');
  assert.equal(getBiomeAt(132 * TILE_SIZE, 108 * TILE_SIZE), 'forest');
  assert.equal(getBiomeAt(220 * TILE_SIZE, 108 * TILE_SIZE), 'rift_heart');
  assert.equal(getBiomeAt(44 * TILE_SIZE, 180 * TILE_SIZE), 'moonfen');
  assert.equal(getBiomeAt(132 * TILE_SIZE, 180 * TILE_SIZE), 'desert');
  assert.equal(getBiomeAt(220 * TILE_SIZE, 180 * TILE_SIZE), 'ruins');
});

test('expanded roster has 34 enemy archetypes and 26 campaign quests', () => {
  assert.equal(Object.keys(ENEMY_CONFIGS).length, 34);
  assert.equal(CAMPAIGN_QUESTS.length, 26);
  assert.equal(QUEST_CHAIN.length, 26);
});

test('skill tree bonuses and Dawnheart blessing boost hero stats', () => {
  const bonuses = computeSkillTreeBonuses('warrior', { w_might: 2, w_bulwark: 1, w_blood: 3 });
  assert.ok(bonuses.atkPct > 0);
  assert.ok(bonuses.hpPct > 0);
  assert.equal(bonuses.lifestealPct, 0.09);

  const plain = computeHeroStats('warrior', 10, { weaponTier: 2, armorTier: 2, ringTier: 2 }, 0, 'classic');
  const blessed = computeHeroStats(
    'warrior',
    10,
    { weaponTier: 2, armorTier: 2, ringTier: 2 },
    0,
    'classic',
    undefined,
    { w_might: 2, w_bulwark: 1, w_blood: 3 },
    true,
  );
  assert.ok(blessed.atk > plain.atk);
  assert.ok(blessed.maxHp > plain.maxHp);
  assert.ok(blessed.lifestealPct > plain.lifestealPct);
});

test('quest chain wraps safely and default v2 save initializes cleanly', () => {
  assert.equal(getCurrentQuest(0).id, QUEST_CHAIN[0].id);
  assert.equal(getCurrentQuest(QUEST_CHAIN.length).id, QUEST_CHAIN[0].id);
  const save = createDefaultSave('mage');
  assert.equal(save.saveVersion, 2);
  assert.equal(save.heroClass, 'mage');
  assert.equal(save.level, 1);
  assert.ok(save.hpPotions >= 3);
  assert.ok(Array.isArray(save.unlockedRegions) && save.unlockedRegions.includes('village'));
});
