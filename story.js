// 《罪》 — Complete 6-Floor Seven Deadly Sins War Story

window.PrideStory = (() => {
  const SAVE_KEY = "pride_neon_abyss_save_v2";

  const DEFAULT_SAVE = {
    crystals: 40,
    bestScore: 0,
    runs: 0,
    clears: 0,
    seenTutorial: false,
    seenIntro: false,
    films: [],
    upgrades: {
      maxHp: 0,
      crit: 0,
      coins: 0,
      revive: 0,
      dzyVip: 0,
    },
    archives: ["file_01"],
    defeated: [], endings: [], marks: [], challengeWins: 0,
    wealth: false, rematch: false,
  };

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return structuredClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      const unique = (list, valid) => [...new Set(Array.isArray(list) ? list.filter(valid) : [])];
      // A legacy clear proves all six kills, but does not identify a specific ending.
      const floor = parsed.checkpoint?.floorNum;
      const reached = Number.isInteger(floor) && floor >= 1 && floor <= 6 ? floor - 1 : 0;
      const validMark = id => typeof id === "string" && /^f[1-5]_[wf]$/.test(id);
      const current = unique(parsed.checkpoint?.player?.choices, validMark).filter(id => Number(id[1]) <= reached);
      const unlocked = Array.from({length: parsed.clears > 0 ? 6 : reached}, (_, i) => i + 1);
      return {
        ...structuredClone(DEFAULT_SAVE),
        ...parsed,
        defeated: [...new Set([...unlocked, ...unique(parsed.defeated, n => Number.isInteger(n) && n >= 1 && n <= 6)])],
        films: unique(parsed.films, id => typeof id==="string" && /^(?:(?:in|out)[1-6]|road[1-5]|sovereign|crown|seventh_dawn)$/.test(id)),
        endings: unique(parsed.endings, id => ["sovereign", "crown", "seventh_dawn"].includes(id)),
        marks: [...new Set([...unique(parsed.marks, validMark), ...current])],
        challengeWins: Number.isSafeInteger(parsed.challengeWins) && parsed.challengeWins > 0 ? parsed.challengeWins : 0,
        wealth: parsed.clears > 0 && parsed.wealth === true,
        rematch: parsed.clears > 0 && parsed.rematch === true,
        upgrades: { ...DEFAULT_SAVE.upgrades, ...(parsed.upgrades || {}) },
        archives: Array.from(new Set(["file_01", ...(parsed.archives || [])])),
      };
    } catch {
      return structuredClone(DEFAULT_SAVE);
    }
  }

  const campaign = loadSave();
  let save = campaign;
  let stored = true;

  // Practice starts with the player's unlocked perks, but never writes to the campaign.
  function setPractice(enabled) {
    if (enabled === (save !== campaign)) return;
    save = enabled ? structuredClone({ ...campaign, checkpoint: null }) : campaign;
  }
  function persist() {
    if (save !== campaign) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
      stored = true;
    } catch {
      stored = false;
    }
  }

  const UPGRADE_DEFS = [
    { id: "maxHp",  name: "原罪心核",       desc: "开局生命上限 +1♥",                       max: 3, costs: [25, 50, 85],     col: "#ff1e97" },
    { id: "crit",   name: "傲慢直觉",       desc: "全局暴击率 +8%",                         max: 4, costs: [20, 40, 65, 95], col: "#ffe36e" },
    { id: "coins",  name: "霓虹黑卡",       desc: "开局额外携带 +15 金币",                  max: 4, costs: [15, 30, 50, 75], col: "#35e6ff" },
    { id: "revive", name: "不屈频率 · 复活", desc: "每局濒死触发一次满血清屏复活",           max: 1, costs: [80],             col: "#7dffb3" },
    { id: "dzyVip", name: "原罪援护无人机", desc: "开局自带「赛博援护无人机」自动追踪射击", max: 1, costs: [35],             col: "#ff9b42" },
  ];

  const ARCHIVE_FILES = [
    {
      id: "file_01",
      code: "SIN #01",
      title: "原罪之首：傲慢（PRIDE）与弑王政变",
      unlockHint: "初始解锁",
      body: "新东京地下的「七罪议会」由七位赛博原罪化身共治。其余六罪——暴食、暴怒、怠惰、色欲、嫉妒、贪婪——暗中结盟发动政变，联手打碎了『傲慢』的王座，将她打落最底层的训练废墟。而她们犯下最大的错误，就是没能彻底销毁她。",
    },
    {
      id: "file_02",
      code: "SIN #02",
      title: "第一战 · 暴食（GLUTTONY）的饕餮街",
      unlockHint: "抵达或击败 F1 暴食之王解锁",
      body: "别西卜（暴食）靠吞噬整条地下唱片街的霓虹算力与欲望维生，手下满是贪吃的弹跳蛛与糖弹无人机。他在六罪政变里只图分一杯羹，却第一个撞上了复仇归来的傲慢。",
    },
    {
      id: "file_03",
      code: "SIN #03",
      title: "第二战 · 暴怒（WRATH）的熔岩炼狱",
      unlockHint: "抵达或击败 F2 暴怒之王解锁",
      body: "萨麦尔（暴怒）掌管地下熔岩电弧反应堆，麾下全是不顾生死的狂怒自爆球与重盾烈焰兵。他痛恨傲慢永远冷静优雅的姿态，誓要用全屏熔岩火海将她融化。",
    },
    {
      id: "file_04",
      code: "SIN #04",
      title: "第三战 · 怠惰（SLOTH）的极寒冰库",
      unlockHint: "抵达或击败 F3 怠惰之王解锁",
      body: "贝尔菲戈（怠惰）将数万条活跃意识冻在零下两百度的全息数据冰库中，派出极寒狙击手与瞬移冰法师封锁一切躁动。他坚信唯有静止才是永恒——直到傲慢用弹幕烧穿冰墙。",
    },
    {
      id: "file_05",
      code: "SIN #05",
      title: "第四战 · 色欲（LUST）的魅影剧场",
      unlockHint: "抵达或击败 F4 色欲之王解锁",
      body: "阿斯莫德（色欲）在紫红丝绒与心形霓虹吊灯构筑的剧场里编织幻象，驾驭魅惑蝶机与玫瑰幻影。她试图用甜美假象瓦解傲慢的意志，却忘了傲慢只相信自己。",
    },
    {
      id: "file_06",
      code: "SIN #06",
      title: "第五战 · 嫉妒（ENVY）的翡翠镜廊",
      unlockHint: "抵达或击败 F5 嫉妒之王解锁",
      body: "利维坦（嫉妒）是六罪中最执着于取代傲慢的影魔。在破碎的翡翠镜廊中，他与镜像刺客们不仅能反弹子弹，更会直接复制傲慢自己的光刃、激光与黑洞招式——这是一场与『影子』的宿命对决。",
    },
    {
      id: "file_07",
      code: "SIN #07",
      title: "终局 · 贪婪（GREED）的星渊王座",
      unlockHint: "抵达或击败 F6 贪婪之王解锁",
      body: "玛门（贪婪）才是当年弑王政变的真正幕后主谋。他端坐于低重力星际金库顶端，企图吞并七宗罪全部权柄成为唯一伪神。傲慢手握回收的五枚原罪印记，步入最终决战。",
    },
  ];

  // Clean X-Friend Cameo Roster (avatar + name in dialogue box!)
  const CAMEOS = {
    dzy: {
      id: "dzy",
      name: "Dzy",
      col: "#ff9b42",
      avatar: "./assets/dzy_avatar.png",
      spriteKey: "dzyNpc",
      greet: "……给你的，拿好。（护盾 +1 · 暴击 +10%）",
      repeat: "一路顺风。",
    },
    isk: {
      id: "isk",
      name: "Isk真白",
      col: "#8ec5ff",
      avatar: "./assets/cameos/isk_avatar.png",
      spriteKey: "iskNpc",
      greet: "路过看看，顺手送你一点智慧加成。（✦智慧 +25% · 金币 +10）",
      repeat: "加油，别被弹幕刮到了。",
    },
    luojiuyue: {
      id: "luojiuyue",
      name: "luojiuyue",
      col: "#f3a8ff",
      avatar: "./assets/cameos/luojiuyue_avatar.png",
      spriteKey: "luojiuyueNpc",
      greet: "偶遇啦！送你一颗赛博宠蛋和回血祝福～（🥚宠蛋 +1 · ♥生命 +2）",
      repeat: "玩得开心呀～",
    },
  };

  // Complete 6-Floor Seven Deadly Sins Story Dialogues
  const DIALOGUES = {
    tutorial_intro: [
      { speaker: "boss", name: "七罪议会广播 // 弑王政变", col: "#ff1e56", text: "『原罪之首「傲慢」已被六罪联手逐出王座！全深渊六层领主已瓜分权柄，立刻清剿残余信号！』" },
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "六个人联手背后偷袭，才勉强把我打落到底层廊道？真是群难看的蠢货。" },
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "先跟着上方提示活动一下筋骨——今天我要从暴食一路杀到贪婪，把你们六个的王冠全砸碎！" },
    ],
    tutorial_clear: [
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "六把武器、冲刺与大招全都热身完毕。接下来，轮到六大原罪领主还债了。" },
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "踏进右侧传送门——第一站，先拿最贪吃的【暴食】开刀！" },
    ],
    intro: [
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "【第一罪 · 暴食领地】雨夜霓虹饕餮街……暴食这胖骷髅居然把我的地下唱片街改造成了自助吞噬场。" },
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "先挑一件首发霓虹神装，杀穿这条街，把第一枚『原罪印记』夺回来！" },
    ],
    f2_enter: [
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "【第二罪 · 暴怒领地】熔岩电弧炼狱……满场狂怒自爆球和熔岩重盾兵，真是符合暴怒那毫无章法的脾气。" },
    ],
    f3_enter: [
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "【第三罪 · 怠惰领地】极寒全息冰库……小心脚下冰面打滑和冷库里的狙击手与瞬移法师。" },
    ],
    f4_enter: [
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "【第四罪 · 色欲领地】紫红迷幻魅影剧场……满天花瓣、飞天小魅魔和真假难辨的幻象？可惜，这套对我没用。" },
    ],
    f5_enter: [
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "【第五罪 · 嫉妒领地】翡翠故障镜廊……每面碎镜里都映着试图模仿我的影魔。嫉妒，你演得再像也只是赝品！" },
    ],
    f6_enter: [
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "【最终罪 · 贪婪王座】低重力星际金库核心……策划整场弑王政变的幕后主谋『贪婪』就在门后。该清算总账了！" },
    ],

    // 6 Sin Boss Pre-Fight Clashes
    boss_skull: [
      { speaker: "boss", bossKind: "boss_skull", name: "暴食之王 // 饕餮骷髅霸主", col: "#ffe36e", text: "桀桀桀！傲慢，你掉进底层居然没摔碎？正好，吞掉你的原罪核心，我就能吃下整座新东京！" },
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "就凭你这副只知道乱吞垃圾的骨架？小心我先把你吐出来的能量球全轰爆！" },
    ],
    boss_mech: [
      { speaker: "boss", bossKind: "boss_mech", name: "暴怒之王 // 炼狱机甲领主", col: "#ff6624", text: "傲慢！！我最讨厌你那副高高在上、永远不慌不忙的臭脸！今天我要把你连同地板一起轰成岩浆！" },
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "光靠嗓门大和砸地板就能赢的话，这王座早就归你了。冲过发亮的地板，先给你的熔炉泄泄压！" },
    ],
    boss_archon: [
      { speaker: "boss", bossKind: "boss_archon", name: "怠惰之王 // 极寒时间执政官", col: "#35e6ff", text: "何必如此执着于王座呢，傲慢？留在这座冰库里沉睡，放弃挣扎，不是最轻松的归宿吗……" },
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "让我躺平认输？做梦！冰柱熄灭后能挡住弹幕，正好借来用用！" },
    ],
    boss_lust: [
      { speaker: "boss", bossKind: "boss_lust", name: "色欲之王 // 飞天魅魔·阿斯莫德", col: "#ff4db8", avatar: "./assets/boss_lust_avatar.png", text: "哎呀呀，尊贵的『傲慢』大小姐终于光临我的玫瑰剧场了？沉醉在我的魅影与心形弹幕里，乖乖交出权柄吧～" },
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "廉价的玫瑰香水和分身把戏。只有真身在地面留下倒影，骗不了我。" },
    ],
    boss_envy: [
      { speaker: "boss", bossKind: "boss_envy", name: "嫉妒之王 // 镜面拟态影魔", col: "#22ff88", text: "为什么七罪之首永远是你，傲慢？！你的光刃、激光、黑洞——我全都复制下来了！现在，看看谁才是真正的王！" },
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "连我用得最多的武器都记住了？你一亮招，我就知道该往哪儿躲。" },
    ],
    boss_dragon: [
      { speaker: "boss", bossKind: "boss_dragon", name: "贪婪之王 // 星渊黄金巨龙", col: "#ffe36e", text: "竟然真的踏平了五位原罪走到这里……不愧是『傲慢』！但六罪政变本就是为了将你们全部收归我的金库——七罪权柄，归我独享！" },
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "原来把另外五个蠢货当枪使的幕后黑手就是你，贪婪。" },
      { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "留着金币能增伤，花 12 枚能修好平台再补盾。你这金库，我接管了！" },
    ],
  };

  // Post-Boss Sin Mark Branching Choices (F1..F5)
  const POST_BOSS_STORIES = {
    1: {
      lines: [
        { speaker: "boss", bossKind: "boss_skull", name: "暴食之王 // 崩解印记", col: "#ffe36e", text: "唔……别吃掉我……是贪婪承诺分我们三成算力，我们才敢联手偷袭你的……" },
        { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "第一枚『暴食印记』到手。怎么处置这团残余原罪？" },
      ],
      choices: [
        { label: "✦ 统御暴食 · 智慧 +25 · 钥匙 +1 · 护盾 +1", detail: "过量治疗转盾，满盾时可多挡一次。商店补给贵 2 金币。", col: "#35e6ff", effect: "wisdom", amount: 25, reward: "f1_w" },
        { label: "🔥 吞噬暴食 · 愤怒 +25 · 金币 +20 · 生命 +1", detail: "拾取红心后武器增伤 50%，持续 5 秒。每两点红心恢复 1 生命。", col: "#ff1e56", effect: "fury", amount: 25, reward: "f1_f" },
      ],
    },
    2: {
      lines: [
        { speaker: "boss", bossKind: "boss_mech", name: "暴怒之王 // 熄火核心", col: "#ff6624", text: "哼……输给正面的你，我认栽！去上面揍扁贪婪和嫉妒那两个阴险家伙吧！" },
        { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "第二枚『暴怒印记』已回收——我的选择是：" },
      ],
      choices: [
        { label: "✦ 令暴怒宣誓臣服（智慧 +25 · 护盾 +2）", col: "#35e6ff", effect: "wisdom", amount: 25, reward: "f2_w", detail: "冲刺擦过敌弹回 1 盾，每次冲刺限一次。冲刺冷却增加 0.2 秒。" },
        { label: "🔥 吞噬过载暴怒火核（愤怒 +25 · 炸弹 +3 · 暴击 +10%）", col: "#ff1e56", effect: "fury", amount: 25, reward: "f2_f", detail: "冲刺擦过敌弹后武器增伤 30%，持续 3 秒。护盾上限减 1。" },
      ],
    },
    3: {
      lines: [
        { speaker: "boss", bossKind: "boss_archon", name: "怠惰之王 // 冻结残音", col: "#35e6ff", text: "真有活力啊，傲慢……前面就是色欲的魅影剧场了，别被她的假分身骗了……" },
        { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "第三枚『怠惰印记』回收完毕！" },
      ],
      choices: [
        { label: "✦ 解冻冰库中被困意识（智慧 +30 · 护盾回满）", col: "#35e6ff", effect: "wisdom", amount: 30, reward: "f3_w", detail: "腾空时附近敌弹减速 45%。落地后移动减速 25%，持续 0.4 秒。" },
        { label: "🔥 击碎冰核夺取极寒魔力（愤怒 +30 · 生命回满）", col: "#ff1e56", effect: "fury", amount: 30, reward: "f3_f", detail: "站稳时武器增伤 20%，腾空时武器伤害降低 15%。" },
      ],
    },
    4: {
      lines: [
        { speaker: "boss", bossKind: "boss_lust", name: "色欲之王 // 飞天魅魔·阿斯莫德", col: "#ff4db8", avatar: "./assets/boss_lust_avatar.png", text: "真不解风情呢……不过，嫉妒在第五层镜廊里可是复制了你全部招式，祝你好运哦，傲慢小姐～" },
        { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "第四枚『色欲印记』到手，只剩嫉妒和贪婪了。" },
      ],
      choices: [
        { label: "✦ 净化剧场魅惑力场（智慧 +30 · 金币 +25 · 护盾 +2）", col: "#35e6ff", effect: "wisdom", amount: 30, reward: "f4_w", detail: "幻影每 2 秒拦截一枚近身敌弹。碰到「幻」字假奖励会让它沉睡 5 秒。" },
        { label: "🔥 夺取玫瑰霓虹狂热（愤怒 +30 · 暴击 +12% · 炸弹 +2）", col: "#ff1e56", effect: "fury", amount: 30, reward: "f4_f", detail: "幻影每 0.8 秒发射追踪弹。碰到「幻」字假奖励会让它沉睡 5 秒。" },
      ],
    },
    5: {
      lines: [
        { speaker: "boss", bossKind: "boss_envy", name: "嫉妒之王 // 碎裂镜面", col: "#22ff88", text: "哈哈……连完全复制了你的招式都赢不了……看来『傲慢』这个名字，确实只属于你一个人……去终结贪婪吧！" },
        { speaker: "pride", name: "傲慢 // PRIDE", col: "#ff1e97", text: "五枚原罪印记全部集齐！推开星渊之门，去见最后一位——【贪婪】！" },
      ],
      choices: [
        { label: "✦ 接纳镜像回响，以七罪共主之姿迎战（智慧 +35 · 满盾）", col: "#35e6ff", effect: "wisdom", amount: 35, reward: "f5_w", detail: "镜盾每 3 秒反弹一枚近身敌弹。终战增援一名镜像刺客。" },
        { label: "🔥 震碎万千镜面，以绝对狂傲独尊（愤怒 +35 · 满血 · 暴击 +10%）", col: "#ff1e56", effect: "fury", amount: 35, reward: "f5_f", detail: "镜盾每 1.5 秒反弹一枚近身敌弹。终战增援两名镜像刺客。" },
      ],
    },
  };

  const PRIDE_QUIPS = {
    combo: [
      "就这？热身还没结束呢。",
      "六罪联军就这点本事？",
      "看清楚了，这才是『傲慢』的节奏。",
    ],
    souvenir: [
      "还算配得上我的品位。",
      "收下了，火力再上一个档次。",
      "勉强及格的战利品。",
    ],
    phase2: [
      "终于认真起来了？正合我意！",
      "原罪暴走也救不了你，准备退场吧。",
    ],
  };

  function unlockArchive(id) {
    if (!save.archives.includes(id)) {
      save.archives.push(id);
      persist();
      return ARCHIVE_FILES.find((f) => f.id === id) || null;
    }
    return null;
  }

  function addCrystals(n) {
    save.crystals = Math.max(0, save.crystals + n);
    persist();
  }

  function buyUpgrade(id) {
    const def = UPGRADE_DEFS.find((u) => u.id === id);
    if (!def) return { ok: false, msg: "未知天赋" };
    const lv = save.upgrades[id] || 0;
    if (lv >= def.max) return { ok: false, msg: "已达满级！" };
    const cost = def.costs[lv];
    if (save.crystals < cost) return { ok: false, msg: `原罪结晶不足（需 ${cost}💎）` };
    save.crystals -= cost;
    save.upgrades[id] = lv + 1;
    persist();
    return { ok: true, msg: `${def.name} Lv.${lv + 1} 已激活！`, def, lv: lv + 1 };
  }

  function recordRun(score, cleared, bonus = 0, ending = null, rematch = false) {
    save.checkpoint = null;
    save.crystals += bonus;
    save.runs++;
    if (cleared) {
      save.clears++;
      if (ending && !save.endings.includes(ending)) save.endings.push(ending);
      if (rematch) save.challengeWins++;
    }
    if (score > save.bestScore) save.bestScore = score;
    persist();
  }

  // Derive the ending from permanent decisions. Combat meters may reset many times.
  function choiceTotals(choices) {
    const totals = { wisdom: 0, fury: 0 };
    for (const chapter of Object.values(POST_BOSS_STORIES)) {
      const choice = chapter.choices.find(ch => choices.includes(ch.reward));
      if (choice) totals[choice.effect] += choice.amount;
    }
    return totals;
  }

  function getEnding(wisdom, fury) {
    if (wisdom >= 30 && fury >= 30 && Math.abs(wisdom - fury) <= 25) {
      return {
        id: "seventh_dawn",
        badge: "⚡ 七宗罪隐藏真结局 // TRUE ENDING S",
        title: "第七黎明 · SEVENTH DAWN",
        col: "#ffe36e",
        quote: "「七宗罪不是枷锁，而是人类最鲜活的欲望。从今往后，新东京由我重写秩序。」",
        epilogue: "傲慢集齐六枚原罪印记却未曾迷失，她既令败服的六大原罪重归秩序，又将星渊金库的无尽算力化作自由霓虹洒向新东京。黎明破晓时，七罪议会的最高王座上，白发少女微微抬眸——新时代开始了。",
      };
    }
    if (fury > wisdom) {
      return {
        id: "crown",
        badge: "🔥 愤怒线真结局 // ENDING B",
        title: "唯一原罪 · CROWN OF PRIDE",
        col: "#ff1e97",
        quote: "「六罪政变？正好省得我分权。从今晚起，深渊只需要一位原罪——傲慢。」",
        epilogue: "傲慢单手捏碎贪婪巨龙的黄金核心，将暴食、暴怒、怠惰、色欲、嫉妒与贪婪六枚印记尽数吞噬。新东京所有全息大屏同时亮起白发少女加冕的剪影——七罪时代终结，傲慢纪元降临。",
      };
    }
    return {
      id: "sovereign",
      badge: "✦ 智慧线真结局 // ENDING A",
      title: "七罪共主 · SOVEREIGN PRIDE",
      col: "#35e6ff",
      quote: "「王座夺回来了，顺便也给那六个不听话的家伙上了一课。走吧，回雨夜唱片街喝一杯。」",
      epilogue: "傲慢干脆利落地粉碎了贪婪的阴谋，重立七罪契约并解除了地下深渊对新东京的封锁。她拍掉外套上的星尘，伴着雨夜电音潇洒走回霓虹街角——无人再敢质疑原罪之首的威严。",
    };
  }

  return {
    get save() { return save; },
    get practice() { return save !== campaign; },
    get stored() { return stored; },
    setPractice,
    persist,
    UPGRADE_DEFS,
    ARCHIVE_FILES,
    DIALOGUES,
    POST_BOSS_STORIES,
    CAMEOS,
    PRIDE_QUIPS,
    unlockArchive,
    addCrystals,
    buyUpgrade,
    recordRun,
    choiceTotals,
    getEnding,
  };
})();
