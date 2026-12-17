// Phase 2 Expanded Arsenal & Synergy Engine:
//  - 6 Distinct Weapons (1-6) EACH with a signature [R] Active Skill!
//  - 22 Souvenirs with wild cross-synergies!

window.CyberArsenal = (() => {
  // iconSheet: 0 = NB3 icons_sheet.png (0..15), 1 = icons_extra.png (0..15)
  const WEAPONS = [
    {
      id: "smg", key: "1", name: "霓虹冲锋枪", iconSheet: 0, iconIdx: 12,
      col: "#35e6ff", rgb: [0.22, 0.92, 1.0],
      fireRate: 0.15, speed: 300, dmg: 12, spread: 0.06, pierce: 0, kind: "gun",
      desc: "高频全自动双色弹幕",
      skillName: "超载弹幕风暴", skillCd: 7.0, skillDesc: "3.2 秒内射速提升至 2.2 倍！",
    },
    {
      id: "railgun", key: "2", name: "电弧激光炮", iconSheet: 0, iconIdx: 13,
      col: "#ff1e97", rgb: [1.0, 0.14, 0.62],
      fireRate: 0.42, speed: 460, dmg: 30, spread: 0.012, pierce: 4, kind: "railgun",
      desc: "高伤穿透电弧光束，连穿 4 名敌人",
      skillName: "轨道离子巨炮", skillCd: 8.5, skillDesc: "沿准星轰出贯穿全屏的粗大离子光柱！",
    },
    {
      id: "katana", key: "3", name: "赛博光刃", iconSheet: 0, iconIdx: 14,
      col: "#7dffb3", rgb: [0.49, 1.0, 0.70],
      fireRate: 0.26, speed: 0, dmg: 26, spread: 0, pierce: 99, kind: "melee",
      desc: "贴身挥刀反射一发来弹，冲刺或斩弹强化下一刀与剑气",
      skillName: "次元瞬闪居合", skillCd: 6.5, skillDesc: "瞬间清屏弹幕并对全房敌人发动连锁次元斩！",
    },
    {
      id: "shotgun", key: "4", name: "脉冲霰弹枪", iconSheet: 1, iconIdx: 10,
      col: "#ff9b42", rgb: [1.0, 0.60, 0.26],
      fireRate: 0.56, speed: 270, dmg: 10, spread: 0.34, pellets: 5, pierce: 0, kind: "shotgun",
      desc: "一次轰出 5 颗高击退霓虹霰弹",
      skillName: "360° 破片爆散", skillCd: 7.5, skillDesc: "向四周环形轰出 14 颗爆炸脉冲霰弹！",
    },
    {
      id: "guitar", key: "5", name: "音符电吉他", iconSheet: 1, iconIdx: 11,
      col: "#ffe36e", rgb: [1.0, 0.88, 0.43],
      fireRate: 0.24, speed: 230, dmg: 17, spread: 0.12, pierce: 2, kind: "guitar",
      desc: "发射弹跳霓虹音符 ♪ ♫，命中附带音浪连锁电击",
      skillName: "重低音震荡波", skillCd: 8.0, skillDesc: "清除弹幕，眩晕普通敌人 2 秒、领主 0.3 秒。",
    },
    {
      id: "blackhole", key: "6", name: "黑洞奇点炮", iconSheet: 1, iconIdx: 12,
      col: "#b86bff", rgb: [0.72, 0.42, 1.0],
      fireRate: 0.72, speed: 120, dmg: 26, spread: 0.02, pierce: 99, kind: "blackhole",
      desc: "发射引力黑洞球，吸附拉扯敌人与弹幕后坍缩引爆！",
      skillName: "奇点超新星坍缩", skillCd: 9.0, skillDesc: "立即引爆场上所有黑洞并触发 4 倍坍缩伤害！",
    },
  ];

  // 22 Souvenirs
  const SOUVENIRS = [
    // Original 12 (iconSheet 0: NB3 icons_sheet.png 0..11)
    {
      id: "prism", max: 2, scope: "主武器", iconSheet: 0, iconIdx: 0, name: "棱镜分裂", col: "#35e6ff", price: 14,
      desc: "首级多发 2 枚，二级再加 1 枚。分裂弹共享伤害，黑洞转为扩大引力范围。",
      onFire(ctx, lvl) { ctx.extraBullets += 1 + lvl; },
    },
    {
      id: "homing", max: 2, scope: "弹体", iconSheet: 0, iconIdx: 1, name: "智能制导", col: "#ff1e97", price: 16,
      desc: "弹体自动追踪，二级提高转向速度。黑洞缓慢追向目标。",
      onBulletSpawn(b, lvl) { b.homing = (b.homing || 0) + lvl; },
    },
    {
      id: "arc_bounce", max: 2, scope: "弹体", iconSheet: 0, iconIdx: 2, name: "电弧弹射", col: "#ffe36e", price: 13,
      desc: "每级多反弹 2 次，撞墙增伤 10%，反弹后可再次命中。",
      onBulletSpawn(b, lvl) { b.bouncesLeft = (b.bouncesLeft || 0) + lvl * 2; },
    },
    {
      id: "nova", max: 3, scope: "命中", iconSheet: 0, iconIdx: 3, name: "脉冲爆破", col: "#ff5c9e", price: 17,
      desc: "命中造成范围伤害，升级扩大半径并提高伤害。",
      onBulletSpawn(b, lvl) { b.nova = (b.nova || 0) + lvl; },
    },
    {
      id: "egg_pack", max: 4, scope: "宠物", iconSheet: 0, iconIdx: 4, name: "赛博宠蛋盒", col: "#7dffb3", price: 14,
      desc: "获得 2 枚宠蛋。按 H 立即孵化，或留到清房后自动强化孵化。",
      onAcquire(api) { api.addEgg(); api.addEgg(); },
    },
    {
      id: "thruster", max: 2, scope: "移动", iconSheet: 0, iconIdx: 5, name: "喷射推进翼", col: "#73c8ff", price: 14,
      desc: "空中跳跃次数 +1 · 移速 +12%",
      onAcquire(api) { api.player.maxJumps += 1; api.player.jumpsLeft = api.player.maxJumps; },
    },
    {
      id: "overclock", max: 3, scope: "主武器", iconSheet: 0, iconIdx: 6, name: "超频核心", col: "#ff9b42", price: 15,
      desc: "每级射速 +18%、弹速 +16%、伤害 +6%，获得 1 护盾。",
      onAcquire(api) { api.player.shield = Math.min(api.player.maxShield, api.player.shield + 1); },
    },
    {
      id: "vampire", max: 3, scope: "击杀", iconSheet: 0, iconIdx: 7, name: "猩红芯片", col: "#ff3366", price: 18,
      desc: "每次击杀按等级积累点数，满 5 点恢复 1 生命或护盾。",
      onKill(api, lvl) {
        api.player.vampCounter = (api.player.vampCounter || 0) + lvl;
        if (api.player.vampCounter >= 5) {
          api.player.vampCounter -= 5;
          if (api.player.hp < api.player.maxHp) {
            api.player.hp++;
            api.floatText(api.player.x, api.player.y - 46, "+1 HP ♥", "#ff3366");
          } else {
            api.player.shield = Math.min(api.player.maxShield, api.player.shield + 1);
            api.floatText(api.player.x, api.player.y - 46, "+1 SHIELD ◆", "#35e6ff");
          }
        }
      },
    },
    {
      id: "magnet", max: 2, scope: "拾取", iconSheet: 0, iconIdx: 8, name: "赛博磁铁", col: "#b88cff", price: 12,
      desc: "每级扩大吸附范围，金币收益 +50%。",
    },
    {
      id: "cryo", max: 2, scope: "命中", iconSheet: 0, iconIdx: 9, name: "冰霜核心", col: "#6be8ff", price: 15,
      desc: "减速 50%，再击中受冻目标增伤 25%。升级延长冰冻。",
      onBulletSpawn(b, lvl) { b.cryo = (b.cryo || 0) + lvl; },
    },
    {
      id: "giant", max: 2, scope: "弹体", iconSheet: 0, iconIdx: 10, name: "巨型等离子", col: "#ffa6f2", price: 16,
      desc: "每级弹体半径 +40%、伤害 +22%。黑洞扩大伤害范围。",
      onBulletSpawn(b, lvl) {
        b.r = (b.r || 2.5) * (1 + lvl * 0.40);
        b.dmg = Math.round(b.dmg * (1 + lvl * 0.22));
      },
    },
    {
      id: "phantom", max: 3, scope: "移动", iconSheet: 0, iconIdx: 11, name: "双生残影", col: "#d1a3ff", price: 17,
      desc: "冲刺或空中跳射出 6 枚冲击弹，升级增加弹数与伤害。",
      onDashOrAirJump(api, lvl) {
        const n = 4 + lvl * 2;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          api.spawnExtraBullet(api.player.x, api.player.y - 24, a, 13 + lvl * 4, "#d1a3ff");
        }
      },
    },

    // 10 Brand-New Phase 2 Synergies (iconSheet 1: icons_extra.png 0..9)
    {
      id: "chain_lightning", max: 3, scope: "命中", iconSheet: 1, iconIdx: 0, name: "连锁雷电", col: "#5ceeff", price: 18,
      desc: "命中时电弧传至附近 2 名敌人，每级多连 1 名。",
      onBulletSpawn(b, lvl) { b.chain = (b.chain || 0) + lvl; },
    },
    {
      id: "fire_trail", max: 3, scope: "移动", iconSheet: 1, iconIdx: 1, name: "烈焰滑步", col: "#ff6633", price: 15,
      desc: "冲刺和空中跳留下火焰，升级延长时间并提高伤害。",
      onDashOrAirJump(api, lvl) { api.spawnFirePool(api.player.x, api.player.y, 2.8 + lvl * 0.8, 12 + lvl * 6); },
    },
    {
      id: "back_shot", max: 1, scope: "主武器", iconSheet: 1, iconIdx: 2, name: "背部副炮", col: "#ff85c8", price: 14,
      desc: "向背后同步射击。光刃附加反向剑气，近身斩只结算一次。",
      onFire(ctx, lvl) { ctx.backShot = (ctx.backShot || 0) + lvl; },
    },
    {
      id: "shield_burst", max: 3, scope: "受伤", iconSheet: 1, iconIdx: 3, name: "反应装甲", col: "#35e6ff", price: 16,
      desc: "受击清除附近弹幕，反伤并掉落 2 金币。升级扩大范围与伤害。",
      onPlayerHurt(api, lvl) { api.empClearBullets(140 + lvl * 40, 22 * lvl); },
    },
    {
      id: "golden_gun", max: 2, scope: "主武器", iconSheet: 1, iconIdx: 4, name: "氪金弹头", col: "#ffe36e", price: 16,
      desc: "每持有 10 金币，每级增加 10% 伤害，最多增加 80%。",
    },
    {
      id: "lucky_egg", max: 3, scope: "宠物", iconSheet: 1, iconIdx: 5, name: "幸运孵化器", col: "#7dffb3", price: 17,
      desc: "立即孵化全部宠蛋，击杀掉蛋概率随等级为 37%、49%、60%。",
      onAcquire(api) { api.hatchAllEggs(); },
      onKill(api, lvl) { if (Math.random() < Math.min(0.6, 0.25 + lvl * 0.12)) api.dropEggAtLastKill(); },
    },
    {
      id: "gravity_boots", max: 1, scope: "移动", iconSheet: 1, iconIdx: 6, name: "反重力浮空靴", col: "#8ce8ff", price: 19,
      desc: "空中按住 Space 即可自由悬停飞行！（雅典娜神赐）",
      onAcquire(api) { api.player.canFly = true; },
    },
    {
      id: "crit_visor", max: 3, scope: "命中", iconSheet: 1, iconIdx: 7, name: "赛博暴击镜", col: "#ffea5c", price: 17,
      desc: "每级增加 14% 概率触发 1.85 倍金色闪电暴击！",
    },
    {
      id: "orbital_saw", max: 3, scope: "近身", iconSheet: 1, iconIdx: 8, name: "轨道霓虹锯", col: "#ff4287", price: 17,
      desc: "每级获得一把环绕锯，接触敌人时每秒最多触发 10 次。",
      onAcquire(api) { api.addSawblade(); },
    },
    {
      id: "devil_pact", max: 2, scope: "主武器", iconSheet: 1, iconIdx: 9, name: "阿瑞斯血契", col: "#ff1e56", price: 22,
      desc: "首级伤害 +35% 并多发 1 枚，二级再加 15% 伤害。每级获得 2 护盾。",
      onAcquire(api) { api.player.shield = Math.min(api.player.maxShield, api.player.shield + 2); },
      onFire(ctx, lvl) { ctx.extraBullets += 1; },
    },
  ];

  const BY_ID = Object.fromEntries(SOUVENIRS.map((s) => [s.id, s]));

  function hoardBonus(player) {
    return player.wealth || player.treasury ? Math.min(4, Math.floor(player.coins / 10)) * 0.05 : 0;
  }

  function getStats(player, weapon) {
    const oc = player.souvenirs.overclock || 0;
    const thr = player.souvenirs.thruster || 0;
    const goldLvl = player.souvenirs.golden_gun || 0;
    const devilLvl = player.souvenirs.devil_pact || 0;
    const critLvl = player.souvenirs.crit_visor || 0;
    const extraCrit = (player.dzyCoffeeBuff ? 0.10 : 0) + (player.metaCritBonus || 0);
    const overdriveMul = (player.overdriveTimer || 0) > 0 ? 2.2 : 1.0;

    const gold = Math.min(0.8, goldLvl * Math.floor(player.coins / 10) * 0.10);
    const pact = devilLvl > 0 ? 0.35 + (devilLvl > 1 ? 0.15 : 0) : 0;
    const hoard = hoardBonus(player);
    const stance = player.choices?.includes("f3_f") ? (player.onGround ? 0.2 : -0.15) : 0;
    const dmgMul = (1 + oc * 0.06 + gold + pact + hoard) * (1 + stance) * (player.counterTime > 0 ? 1.3 : 1);
    return {
      moveSpeed: 138 * (1 + thr * 0.12) * (player.landingSlow > 0 ? 0.75 : 1),
      fireInterval: Math.max(0.045, weapon.fireRate / ((1 + oc * 0.18) * overdriveMul)),
      bulletSpeed: weapon.speed * (1 + oc * 0.16),
      baseDmg: Math.round(weapon.dmg * dmgMul * (player.feastTime > 0 ? 1.5 : 1)),
      critChance: Math.min(0.90, 0.06 + critLvl * 0.14 + extraCrit),
      magnetRadius: 44 + (player.souvenirs.magnet || 0) * 150,
      coinBonus: 1 + (player.souvenirs.magnet || 0) * 0.5,
    };
  }

  return { WEAPONS, SOUVENIRS, BY_ID, getStats, hoardBonus };
})();
