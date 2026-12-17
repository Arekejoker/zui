// Phase 3 Multi-Biome & Dynamic Level Mechanics Dungeon Generator
// 6 Distinct Biomes, branching routes and interactive level mechanics:
//   - Moving Elevator Platforms (horizontal & vertical)
//   - High-Speed Cyber Conveyor Belts
//   - Crumbling Hologram Bridges (vanish after stepping on, regenerate)
//   - Timed Security Laser Grids (telegraph -> beam)
//   - Destructible Cyber Barricade Pillars (block bullets until blasted)
//   - Challenge Arena (2-Wave Elite Gauntlet) & Neon Piano Rhythm Mini-Game Room!

window.CyberDungeon = (() => {
  const W = 480;
  const FLOOR_Y = 236;

  // Coordinates are measured at the player's feet. Allow a double jump with some lateral drift.
  function atNorthDoor(x, y, stage) {
    if (stage) return Math.abs(x - stage.width/2) <= 32 && Math.abs(y - stage.north) <= 44;
    return Math.abs(x - W / 2) <= 32 && y >= 52 && y <= 152;
  }

  const BIOMES = [
    {
      id: "neon_bar",
      sin: "暴食 GLUTTONY",
      name: "暴食 · 雨夜霓虹饕餮街",
      enName: "F1 // GLUTTONY DISTRICT",
      bgTint: "rgba(9, 5, 22, 0.44)",
      skyBg: "#0a0820",
      bldgCol: "#140e30",
      accent1: "#ff1e97",
      accent2: "#35e6ff",
      spotCols: ["rgba(255,30,151,0.06)", "rgba(53,230,255,0.07)", "rgba(255,227,110,0.05)"],
      weather: "rain",
      gravityMul: 1.0,
      frictionMul: 1.0,
      bossKind: "boss_skull",
      bossName: "暴食之王 · 饕餮骷髅霸主",
      bossQuote: "「把你的霓虹能量全吞干净，先问我答不答应！」",
    },
    {
      id: "reactor",
      sin: "暴怒 WRATH",
      name: "暴怒 · 熔岩电弧炼狱",
      enName: "F2 // WRATH FOUNDRY",
      bgTint: "rgba(38, 12, 8, 0.50)",
      skyBg: "#1b0907",
      bldgCol: "#2b130f",
      accent1: "#ff6624",
      accent2: "#ffe36e",
      spotCols: ["rgba(255,102,36,0.09)", "rgba(255,227,110,0.07)", "rgba(255,30,90,0.06)"],
      weather: "embers",
      gravityMul: 1.0,
      frictionMul: 1.0,
      bossKind: "boss_mech",
      bossName: "暴怒之王 · 炼狱机甲领主",
      bossQuote: "「光会发火砸地板的铁罐头，轰穿正好。」",
    },
    {
      id: "cryo",
      sin: "怠惰 SLOTH",
      name: "怠惰 · 极寒全息冰库",
      enName: "F3 // SLOTH CRYO VAULT",
      bgTint: "rgba(6, 24, 38, 0.50)",
      skyBg: "#061524",
      bldgCol: "#0e283d",
      accent1: "#35e6ff",
      accent2: "#b8f7ff",
      spotCols: ["rgba(53,230,255,0.09)", "rgba(184,247,255,0.07)", "rgba(130,100,255,0.06)"],
      weather: "snow",
      gravityMul: 1.0,
      frictionMul: 0.42, // Slippery cyber-ice!
      bossKind: "boss_archon",
      bossName: "怠惰之王 · 极寒时间执政官",
      bossQuote: "「想让我躺平认输？用弹幕替你醒醒脑！」",
    },
    {
      id: "lust",
      sin: "色欲 LUST",
      name: "色欲 · 紫红迷幻魅影剧场",
      enName: "F4 // LUST CABARET",
      bgTint: "rgba(34, 6, 26, 0.46)",
      skyBg: "#160512",
      bldgCol: "#2b0a20",
      accent1: "#ff2a85",
      accent2: "#ffe08a",
      spotCols: ["rgba(255,42,133,0.09)", "rgba(255,133,200,0.08)", "rgba(255,224,138,0.06)"],
      weather: "petals",
      gravityMul: 1.0,
      frictionMul: 1.0,
      bossKind: "boss_lust",
      bossName: "色欲之王 · 飞天魅魔阿斯莫德",
      bossQuote: "「廉价的玫瑰分身把戏，看我一眼戳穿真身！」",
    },
    {
      id: "envy",
      sin: "嫉妒 ENVY",
      name: "嫉妒 · 翡翠故障镜廊",
      enName: "F5 // ENVY MIRROR HALL",
      bgTint: "rgba(4, 24, 16, 0.48)",
      skyBg: "#04140d",
      bldgCol: "#0a291b",
      accent1: "#22ff88",
      accent2: "#1cd8c2",
      spotCols: ["rgba(34,255,136,0.09)", "rgba(28,216,194,0.07)", "rgba(158,255,184,0.06)"],
      weather: "glitch",
      gravityMul: 1.0,
      frictionMul: 0.92,
      bossKind: "boss_envy",
      bossName: "嫉妒之王 · 镜面拟态影魔",
      bossQuote: "「招式抄得再像，你也只是我的赝品！」",
    },
    {
      id: "astral",
      sin: "贪婪 GREED",
      name: "贪婪 · 星渊黄金圣殿核心",
      enName: "F6 // GREED ASTRAL THRONE",
      bgTint: "rgba(20, 6, 36, 0.48)",
      skyBg: "#070316",
      bldgCol: "#1a0b38",
      accent1: "#b86bff",
      accent2: "#ffe36e",
      spotCols: ["rgba(184,107,255,0.09)", "rgba(255,227,110,0.09)", "rgba(53,230,255,0.07)"],
      weather: "stars",
      gravityMul: 0.76, // Low lunar gravity!
      frictionMul: 0.85,
      bossKind: "boss_dragon",
      bossName: "贪婪之王 · 星渊黄金巨龙",
      bossQuote: "「七罪王座只配刻一个名字——傲慢！」",
    },
  ];

  function getBiome(floorNum) {
    return BIOMES[(Math.max(1, floorNum) - 1) % BIOMES.length];
  }

  // Cross sections, bottom row first. Each cell spans 64 units and each rise is
  // 72, within the basic double jump. A dot is open air.
  // # deck, @ pressure switch, = powered bridge, ~ fragile floor, ^ lift,
  // < > belt, ! intermittent beam below the deck, + crystal, $ supply crate.
  const districts = [
    [
      ["后厨传菜口",  "....##.<<<.", ".###..#+...", ".....##@#.."],
      ["屋顶夜市",    "..##.......", "#+.###.....", "...####@..."],
      ["货运天井",    "......##...", "...##..###.", ".###....##.", "..###..+#..", "..#@###...."],
      ["末班货站",    "...####...##...", ".....##..#+....", "......##@##...."],
    ],
    [
      ["断电熔桥",    ".##.....##.", "##.=====.##", "#@.!###..$#"],
      ["回火风道",    "..<<...>>..", "##..#!#..##", ".+#...^.#@."],
      ["高炉检修井",  "##......###", ".##.....##.", "..##....#..", ".#!##...###", "##..##..##.",
                        "..##....@##", ".##.....##.", "..###...###", ".+..##..##."],
      ["炉渣输送线",  ".>>>..##..<<<..", "#...##..#!..##.", "#$..^..==..#@#."],
    ],
    [
      ["冰裂湖",      "##.~~~~~.##", "..##...##..", "#@.+###..#."],
      ["冷凝回廊",    ".##..>..##.", "##.~~.~~..#", "...#+#..#@#"],
      ["深冻竖井",    "..##...##..", ".##.~~~..##", "##..^##.##.", ".~~....~~..", "..+#.==..@#"],
      ["碎冰列车",    "##..~~~..~~~.##", "..##...##..##..", ".+..####.~~..@#"],
    ],
    [
      ["幕间飞廊",    ".##...##.##", "#..~#!..##.", "..@#.==..+$"],
      ["换景舞台",    "##..<<<..##", "..!#...##..", "#@..###..+#"],
      ["吊景塔",      "#..##...###", ".##...^#...", "...##.##.##", ".#..~..#!..", ".#@..==..+#"],
      ["追光长廊",    ".##..>>..##..##", "#..#!..~~..#!..", ".@#..==..#+..##"],
      ["谢幕暗道",    "#...##...##", ".##.~~.##..", "..+#..#!.@#"],
    ],
    [
      ["折光画廊",    "..##..#..##", ".#..##.~~..", "#@..^..#+#."],
      ["错位镜厅",    "##..><...##", ".#~..##.~#.", "..@#...#+#."],
      ["棱镜折返",    "..##....##.", "##..#!##..#", ".+$..^..#@."],
      ["镜中楼梯",    "##.......##", ".##..~.###.", "...#^##..#.", "..!....##..", "#@..===..+#"],
      ["双向回廊",    ".<<..##..##..>>", "#..~~..^...~~.#", "..+#.!###...#@."],
    ],
    [
      ["悬金长阶",    "##...##..#.", "..>>...##..", "#+..~~~..@#"],
      ["金库吊桥",    "##..~~~..##", "..##...##..", ".@..===..+#"],
      ["逆重力井",    ".##....###.", "...##..^..#", "##..~##.##.", ".#..#!..~..", "..+#...#@#."],
      ["黄金天秤",    "#..>>..<<..#..#", ".##..~~.~~..##.", "..@#..===..#+.."],
      ["王座侧廊",    "##....##..#", ".#..##..##.", "..@#..#!..+"],
    ],
  ];
  const RISE = 72;
  // Column (zero-based), level above the floor, encounter, and optional prize.
  // Each landmark sits on a specific landing, away from the north launch.
  const encounters = {
    断电熔桥: [9,2,"shield turret hopper kamikaze shield"],
    回火风道: [1,2,"kamikaze shield drone hopper kamikaze"],
    高炉检修井: [2,3,"kamikaze shield kamikaze turret drone"],
    炉渣输送线: [4,2,"shield hopper turret hopper kamikaze"],

    冰裂湖:   [6,1,"sniper mage drone turret sniper drone"],
    冷凝回廊: [3,2,"turret sniper mage drone hopper mage"],
    深冻竖井: [7,4,"mage drone sniper drone turret mage"],
    碎冰列车: [10,3,"sniper hopper drone turret sniper hopper"],

    幕间飞廊: [8,2,"lust_siren drone mage lust_siren kamikaze drone lust_siren"],
    换景舞台: [7,2,"lust_siren hopper turret lust_siren mage hopper kamikaze"],
    吊景塔:   [9,3,"lust_siren mage drone lust_siren mage drone lust_siren"],
    追光长廊: [13,1,"lust_siren sniper kamikaze lust_siren drone sniper kamikaze"],
    谢幕暗道: [1,2,"lust_siren hopper mage lust_siren kamikaze hopper lust_siren"],

    折光画廊: [9,1,"envy_shade sniper shield drone envy_shade sniper hopper","钥匙"],
    错位镜厅: [9,2,"envy_shade mage drone envy_shade shield mage envy_shade","宠蛋"],
    棱镜折返: [2,1,"envy_shade shield turret drone envy_shade sniper shield","钥匙"],
    镜中楼梯: [7,4,"envy_shade drone sniper mage envy_shade drone sniper","宠蛋"],
    双向回廊: [14,2,"envy_shade sniper hopper envy_shade drone sniper envy_shade","金币"],

    悬金长阶: [0,3,"mage shield drone sniper hopper shield drone"],
    金库吊桥: [8,2,"shield turret drone mage shield turret hopper"],
    逆重力井: [3,5,"drone mage sniper drone mage shield drone"],
    黄金天秤: [13,2,"sniper shield drone mage sniper drone shield"],
    王座侧廊: [9,2,"mage shield turret hopper mage drone shield"],
  };

  function addLandmark(r, sector) {
    const s=r.stage;
    const [column,level,formation,prize]=encounters[s.name];
    const x=80+column*64, y=s.ground-level*RISE;
    s.sector=sector;
    s.formation=formation.split(" ");
    const kind={reactor:"valve",cryo:"iceEgg",lust:"spotlight",envy:"mirrorBox",astral:"vault"}[sector];
    r.props.push({kind,x,y,prize,used:false,landmark:true});
    // Raised approaches meet the low ledges without covering the hazard
    // strips, mirror landings or central route to the next room.
    const steps={
      回火风道:["R",174,5,20], 冷凝回廊:["L",120,3,22],
      追光长廊:["L",242,6,18], 谢幕暗道:["R",150,6,16],
      双向回廊:["L",222,5,22], 镜中楼梯:["L",156,4,20],
      悬金长阶:["R",140,6,14], 黄金天秤:["L",228,6,18]
    }[s.name];
    if (steps) bank(s,...steps);
    // Recess a short solid shelter into the outer end of a balcony.
    // The inner grating stays open for ascent and drop-through.
    const shelf=sector==="cryo"
      ? r.platforms.find(p=>p.y===s.ground-RISE && p.w>=112 && (s.pad.x<s.width/2?p.x>s.width/2:p.x<s.width/2))
      : r.platforms.find(p=>p.y===y && x>=p.x && x<p.x+p.w);
    if (shelf && shelf.w>=112 && Math.abs(shelf.x+shelf.w/2-s.width/2)>126) {
      const right=shelf.x>s.width/2;
      const slab={...shelf,x:right?shelf.x+shelf.w-56:shelf.x,w:56,h:20,solid:true};
      shelf.w-=56;
      if (!right) shelf.x+=56;
      r.platforms.push(slab);
    }
  }

  // Stair runs are measured inward from either side. The same spans drive
  // drawing, doors, movement, pickups and the shortcut terminal.
  function bank(stage, side, reach, count, run) {
    stage.banks ??= [];
    for (let i=0; i<count; i++) {
      const end = reach-i*run, start = i === count-1 ? 0 : end-run;
      stage.banks.push({x:side==="L" ? start : stage.width-end, w:end-start, y:stage.ground-12*(i+1)});
    }
  }

  function streetY(stage,x) {
    return stage.banks?.find(p=>x>=p.x && x<p.x+p.w)?.y ?? stage.ground;
  }

  function buildCombatRoom(r, biome, design) {
    const [name, ...rows] = design;
    const width = rows[0].length * 64 + 96;
    const ground = 402 + (rows.length - 3) * RISE;
    r.stage = { name, width, ground, powered: false, bridges: [] };
    r.signText = name;
    const center = width/2;
    const north = ground - rows.length*RISE;
    // Layouts can be borrowed by later biomes. Change their markers only on F1.
    if (biome.id === "neon_bar") {
      for (let i=0;i<rows.length;i++) {
        if (name==="后厨传菜口" || name==="末班货站") rows[i]=rows[i].replace("@","#");
        if (name==="后厨传菜口" || name==="屋顶夜市") rows[i]=rows[i].replace("+","#");
      }
    }
    // North landings are permanent, including when an adjacent bridge is off.
    if (r.doors.U) {
      const top = rows.at(-1), c = Math.floor(top.length/2);
      rows[rows.length-1] = top.slice(0,c) + "#" + top.slice(c+1);
    }
    rows.forEach((row, i) => {
      const y = ground - RISE*(i+1);
      for (let a = 0, b; a < row.length; a = b) {
        const tile = row[a];
        const deck = "#@!+$".includes(tile);
        b = a+1;
        while (b < row.length && (deck ? "#@!+$".includes(row[b]) : tile === row[b])) b++;
        const x = 52 + a*64, w = (b-a)*64 - 8;
        if (deck) {
          r.platforms.push({ x, y, w, col: i%2 ? biome.accent1 : biome.accent2 });
          for (let j=a; j<b; j++) {
            const cx = 80 + 64*j;
            if (row[j] === "@") r.stage.pad = { x: cx, y };
            if (row[j] === "!") r.lasers.push({ x1:cx, y1:y+10, x2:cx, y2:y+RISE,
              period:3.4, duty:.27, phase:j*.68 });
            if (row[j] === "+") r.props.push({kind:"crystal", x:cx, y, state:"wisdom", used:false, hp:999});
            if (row[j] === "$") r.props.push({kind:"crate", x:cx, y, hp:18});
          }
        } else if (tile === "=") {
          r.stage.bridges.push({ x, y, w, col:biome.accent2 });
        } else if (tile === "~") {
          for (let j=a; j<b; j++) r.crumblers.push({x:52+64*j, y, w:56, state:"solid", timer:0});
        } else if (tile === ">" || tile === "<") {
          r.conveyors.push({ x, y, w, dir:tile === ">" ? 1 : -1, speed:80 });
        } else if (tile === "^") {
          r.movers.push({x, y, w, baseX:x, baseY:y+RISE/2, dx:0, dy:RISE/2,
            speed:1.8, phase:-Math.PI/2, col:"#ffe36e", prevX:x, prevY:y});
        }
      }
    });
    if (biome.id === "neon_bar" && (name === "货运天井" || name === "屋顶夜市")) {
      // The striped awning below the far balcony lets players bypass the central crossing.
      const low = r.platforms.filter(p => p.y === ground-RISE);
      const ledge = r.stage.pad.x > center ? low[0] : low.at(-1);
      r.stage.awning = { x: ledge.x+ledge.w/2, y:ledge.y };
    }
    if (biome.id === "neon_bar" && name === "后厨传菜口") {
      r.stage.kitchen = true;
      bank(r.stage, "L", 256, 6, 20);
      // Climb through the open left end, then shelter beneath the serving counter.
      const counter=r.platforms.find(p=>p.x===116 && p.y===258);
      r.platforms.push({x:180, y:counter.y, w:counter.w-64, col:counter.col, solid:true, h:22});
      counter.w=64;
      r.stage.shutter = {x:116, y:186, w:184};
      r.props.push({kind:"lever", x:278, y:258}, {kind:"meal", x:170, y:258, used:false});
    }
    if (biome.id === "neon_bar" && name === "末班货站") {
      bank(r.stage, "R", 228, 6, 18);
      const roof = r.platforms.find(p=>p.x===244 && p.y===ground-RISE);
      roof.solid = true;
      r.props.push({kind:"locker", x:436, y:ground, opened:false});
      r.stage.dock = {x:roof.x,y:roof.y,w:roof.w,h:14};
      // Only the west panel breaks. From the east the hold is always open.
      r.barricades.push({x:roof.x,y:roof.y+14,w:42,h:58,hp:32,maxHp:32,panel:true});
      r.pickups.push({kind:"coin", cargo:true, x:roof.x+116, y:ground-8, vx:0, vy:0});
      r.stage.bridges.push({x:492,y:258,w:136,col:biome.accent2});
    }
    if (biome.id === "neon_bar" && name === "货运天井") {
      r.stage.court = true;
      // Leave a grate at the inner lip for climbing up from the pit.
      for (const p of r.platforms.filter(p=>p.y===330)) {
        if (p.x < center) {
          r.platforms.push({x:p.x+116, y:p.y, w:p.w-116, col:p.col});
          p.w = 116;
        }
        p.solid = true;
        p.h = 22;
      }
      // Make both lips flush with the top stair. One running jump clears
      // the gap, or drop through the grate to find the cache below.
      Object.assign(r.platforms.find(p=>p.y===402 && p.x===244), {x:150,w:214});
      r.platforms.find(p=>p.y===402 && p.x===500).w = 150;
      bank(r.stage, "L", 304, 12, 14);
      bank(r.stage, "R", 304, 12, 14);
      r.barricades.push({x:316,y:ground-46,w:44,h:46,hp:32,maxHp:32,cache:true,loot:"key"});
      r.stage.bridges.push({x:364,y:402,w:136,col:biome.accent2});
    }
    if (name === "屋顶夜市") {
      if (biome.id === "neon_bar") r.props.push({kind:"eggStand", x:318, y:ground, cost:6, used:false});
      // Street stair and rooftop drop both land by the raised east door.
      r.stage.stairs = { x:576, run:20, rise:12, count:6 };
      r.stage.canopy = { x:264, y:300, w:278 };
      r.stage.coins = [{x:224,y:273}, {x:225,y:206}, {x:276,y:146}];
    }
    if (name === "高炉检修井") {
      // Keep the lift shaft free through all nine landings.
      r.stage.shaft = true;
      r.movers.push(freightLift(496, ground, north, 128));
    }
    if (biome.id === "astral") {
      // Two single-use jump refills form a diagonal route toward the high switch.
      const dir = Math.sign(r.stage.pad.x-center);
      r.stage.rings = [1,2].map(i => ({
        x:center+dir*(i*84-32), y:ground-22-i*96, used:false
      }));
    }
    // Low routes stay clear of both side entrances and the central exit.
    if (biome.id === "reactor" || biome.id === "cryo" || biome.id === "astral") {
      const kind = biome.id === "reactor" ? "lava" : "spikes";
      // Place pits under the crossing, leaving an alternate dry approach to the lift.
      for (const side of [-1,1]) {
        const span = width > 800 ? 104 : 72;
        const x = center + side*(width > 800 ? 218 : 168) - span/2;
        if (side === 1 && rows.length > 3) continue;
        r.hazards.push({x, w:span, kind});
      }
    }
    // One mirror pairs a low dead end with the opposite gallery, away from the exits.
    if (biome.id === "envy") {
      const balcony = r.platforms.filter(p => p.y === ground-2*RISE)
        .sort((a,b) => Math.abs(b.x+b.w/2-center) - Math.abs(a.x+a.w/2-center))[0];
      const x = balcony.x + balcony.w/2;
      const bottom = {x: x > center ? 133 : width-133, y:ground};
      const top = {x, y:balcony.y};
      r.props.push({kind:"mirror", ...bottom, to:top}, {kind:"mirror", ...top, to:bottom});
    }
    if ((biome.id === "neon_bar" && r.lesson !== "intro" && !r.stage.stairs && !r.stage.banks) || biome.id === "astral") {
      // The archway underneath the first balcony has breakable cover and a loot cache.
      const ledge = r.platforms.find(p => p.y === ground-RISE && p.w >= 94 &&
        Math.abs(p.x+p.w/2-center) > 98 && (!r.shortcut || p.x > center));
      if (ledge) {
        const x = ledge.x + ledge.w/2;
        if (!r.hazards.some(h=>x >= h.x-48 && x <= h.x+h.w+48)) {
          r.barricades.push({x:x-22,y:ground-46,w:44,h:46,hp:32,maxHp:32,cache:true});
        }
      }
    }
    if (r.shortcut) r.props.push({kind:"shortcut", x:104, y:streetY(r.stage,104), hp:999});
    if (biome.id === "reactor" && (r.lesson ? r.lesson==="twist" : r.routeStep===1))
      r.props.push({kind:"supply", x:center-84, y:ground, remaining:7, hp:999});
    if (encounters[name] && districts[BIOMES.indexOf(biome)].includes(design))
      addLandmark(r,biome.id);
    if (r.lesson && r.stage.sector) {
      // Give the first demonstration a safe landing, including a missed ring.
      if (r.lesson==="intro") {
        r.hazards.length=r.lasers.length=r.barricades.length=0;
        if (r.stage.rings) r.stage.rings.length=1;
      }
      if (r.lesson==="practice") {
        r.lasers.length=0;
        if (biome.id==="astral") r.hazards.length=r.barricades.length=0;
      }
      if (biome.id==="lust" && r.lesson==="twist") {
        const light=r.props.find(p=>p.kind==="spotlight");
        const other=r.platforms.find(p=>p.y===light.y && p.x<center && p.w>=90);
        light.stops=[light.x,other.x+other.w/2];
      }
      if (biome.id==="envy") {
        // A grounded portal must be flush with the stairs on either side.
        for (const p of r.props.filter(p=>p.kind==="mirror")) {
          if (p.y===ground) p.y=streetY(r.stage,p.x);
          if (p.to.y===ground) p.to.y=streetY(r.stage,p.to.x);
        }
      }
    }
    if (r.doors.U) r.stage.north = north;
  }

  function freightLift(cx, bottom, top, w=96) {
    const x = cx-w/2;
    return { lift:true, x, y:bottom, bottom, top, prevX:x, prevY:bottom,
      direction:-1, wait:0, w, col:"#69ffda" };
  }

  function keyOf(gx, gy) { return `${gx},${gy}`; }

  // Keep the teaching path independent from the shuffled district pool.
  // A named district layout preserves its landmark and entry direction.
  const firstRoutes = [
    null,
    {path:"RRRRR", spurs:"UDU", rooms:["雨夜小巷","后厨传菜口","末班货站","屋顶夜市"]},
    {path:"RRRUR", spurs:"U",   rooms:["断电熔桥","回火风道","高炉检修井","炉渣输送线"]},
    {path:"RRDRR", spurs:"UUD", rooms:["冰裂湖","冷凝回廊","深冻竖井","碎冰列车"]},
    {path:"RRRUR", spurs:"UDD", rooms:["幕间飞廊","换景舞台","吊景塔","追光长廊"]},
    {path:"RDRRR", spurs:"UDU", rooms:["折光画廊","错位镜厅","镜中楼梯","双向回廊"]},
    {path:"RRURR", spurs:"DDU", rooms:["悬金长阶","金库吊桥","逆重力井","黄金天秤"]},
  ];
  const syllabus = ["intro","practice","master","twist"];
  function matchesLesson(n,r) {
    return r.lesson == null || (r.type==="combat" && r.routeStep>=1 && r.routeStep<=4 &&
      syllabus[r.routeStep-1]===r.lesson && firstRoutes[n].rooms[r.routeStep-1]===r.stage?.name &&
      (n===1 || r.stage.sector===getBiome(n).id));
  }

  function generateFloor(floorNum, souvenirPool, { classic = false, guidedStart = false, firstPass = false, event = null, echo = false, showcase = false } = {}) {
    const lesson = guidedStart && firstPass && !classic && !showcase && !event ? firstRoutes[floorNum] : null;
    const branching = (floorNum <= 2 || !!lesson) && !classic;
    const biome = getBiome(floorNum);
    const targetRooms = Math.min(13, 11 + Math.floor(floorNum / 2));
    const rooms = new Map();

    function makeRoom(gx, gy, dist, skylineSeed = Math.floor(Math.random() * 1000)) {
      return {
        gx, gy, dist,
        key: keyOf(gx, gy),
        type: "combat",
        visited: false,
        cleared: false,
        doors: { L: null, R: null, U: null, D: null },
        platforms: [],
        movers: [],
        conveyors: [],
        crumblers: [],
        lasers: [],
        barricades: [],
        hazards: [],
        props: [],
        secretWall: null,
        shopItems: [],
        pedestals: [],
        pickups: [],
        enemies: [],
        spawned: false,
        challenge: null, // {active, wave, done}
        piano: null,     // {seq, step, showTimer, showIdx, solved, keys:[...]}
        signText: "SECTOR 01",
        skylineSeed,
      };
    }

    const start = makeRoom(0, 0, 0);
    start.type = "start"; start.visited = true; start.cleared = true;
    start.signText = `F${floorNum} // ${biome.name}`;
    rooms.set(start.key, start);

    const frontier = [start];
    const dirs = [
      { dx: 1, dy: 0, a: "R", b: "L" },
      { dx: -1, dy: 0, a: "L", b: "R" },
      { dx: 0, dy: -1, a: "U", b: "D" },
      { dx: 0, dy: 1, a: "D", b: "U" },
    ];

    let bossRoom;
    if (branching) {
      // Only connect explicit edges. Neighbouring branches must not bypass a fight.
      const pick = list => list[Math.floor(Math.random() * list.length)];
      const free = (base, d) => !rooms.has(keyOf(base.gx + d.dx, base.gy + d.dy));
      function attach(base, d, type, signText) {
        const r = makeRoom(base.gx + d.dx, base.gy + d.dy, base.dist + 1);
        rooms.set(r.key, r);
        base.doors[d.a] = r.key;
        r.doors[d.b] = base.key;
        r.type = type;
        r.cleared = type !== "combat" && type !== "boss";
        r.signText = signText;
        return r;
      }

      const route = [start];
      // Practice previews need the boss exit to continue along the same
      // axis as the sample. A reverse turn would overwrite the last room.
      // In a new adventure the bar has a single, walkable exit. Random
      // branches begin after the first fight. Saved maps keep their own doors.
      const guided = guidedStart && floorNum === 1 && !showcase;
      const axes = showcase ? [dirs[floorNum === 2 ? 2 : 0]]
        : [guided ? dirs[0] : pick(dirs.slice(0, 2)), pick(dirs.slice(2))];
      const direction = side => dirs.find(d=>d.a===side);
      const fights = lesson ? syllabus.length : pick([2, 3]);
      for (let n = 1; n <= fights; n++) {
        const room = attach(route.at(-1), lesson ? direction(lesson.path[n-1]) : guided && n===1 ? dirs[0] : pick(axes), "combat", "");
        room.routeStep = n;
        if (lesson) room.lesson = syllabus[n-1];
        route.push(room);
      }
      bossRoom = attach(route.at(-1), lesson ? direction(lesson.path[fights]) : pick(axes), "boss", "⚠ BOSS // " + biome.bossName);
      if (fights === 3) route[2].shortcut = { cost: 1, skipped: route[3].key };

      const labels = {
        shop: "补给商店", treasure: "霓虹宝库", challenge: "双波试炼", workshop: "改装工坊",
        shrine: "双神祭坛", arcade: "扭蛋俱乐部", piano: "霓虹音游房",
      };
      const events = ["challenge", "workshop", "shrine", "arcade", "piano"];
      const branches = lesson ? [] : ["shop", "treasure", events.includes(event) ? event : pick(events.slice(0, 2))];
      if (lesson) {
        const stops = ["treasure","shop",floorNum===1 ? "workshop" : "shrine"];
        const optional = ["piano","arcade","challenge"];
        [...lesson.spurs].forEach((side,i)=>{
          const d=direction(side), type=stops[i];
          const branch=attach(route[i+1],d,type,labels[type]);
          if (floorNum>=3) attach(branch,d,optional[i],labels[optional[i]]);
        });
        if (floorNum===2) {
          // Keep the optional freight loop entirely west of the free route.
          const shop=attach(start,dirs[1],"shop",labels.shop);
          const lift=attach(start,dirs[3],"freight","回程货梯");
          const bench=attach(shop,dirs[3],"workshop",labels.workshop);
          lift.doors.L=bench.key;
          bench.doors.R=lift.key;
        }
      }
      while (!lesson && branches.length < 5) branches.push(pick(events.filter(type => !branches.includes(type))));
      // Put the first two stops on different junctions. Tight bends may need a branch off a branch.
      const slots = bases => bases.flatMap(base => dirs.filter(d => free(base, d)).map(d => ({base, d})));
      const used = new Set();
      if (!lesson && floorNum === 2) {
        // A square with a single connection to the free route. The two unused
        // directions opposite the outgoing axes at start are always available.
        const squares = [];
        for (const base of route) for (const h of dirs.slice(0,2)) for (const v of dirs.slice(2)) {
          if (free(base,h) && free(base,v) && !rooms.has(keyOf(base.gx+h.dx,base.gy+v.dy)))
            squares.push({base,h,v});
        }
        const {base,h,v} = pick(squares);
        const workshop = branches.includes("workshop") ? "workshop" : "treasure";
        branches.splice(branches.indexOf(workshop),1);
        branches.splice(branches.indexOf("shop"),1);
        const up = v.a === "U";
        const across = attach(base,h,up ? "freight" : "shop",up ? "回程货梯" : labels.shop);
        const vertical = attach(base,v,up ? "shop" : "freight",up ? labels.shop : "回程货梯");
        const corner = attach(across,v,workshop,labels[workshop]);
        vertical.doors[h.a] = corner.key;
        corner.doors[h.b] = vertical.key;
        used.add(base);
      }
      for (const type of branches) {
        const open = slots(guided ? route.slice(1) : route);
        const fresh = open.filter(({base}) => !used.has(base));
        const {base, d} = pick(fresh.length ? fresh : open.length ? open : slots([...rooms.values()].filter(r => r !== bossRoom && (!guided || r !== start))));
        used.add(base);
        attach(base, d, type, labels[type]);
      }

      // Reserve a vacant side cell. Its two doors only appear when the crack opens.
      const cracks = [...rooms.values()].filter(r => r !== bossRoom && r !== start)
        .flatMap(r => dirs.slice(0, 2).filter(d => free(r, d)).map(d => ({r, d})));
      const preferred = cracks.filter(({r}) => r.type === "combat");
      const {r, d} = pick(preferred.length ? preferred : cracks);
      r.secretWall = { side: d.a, opened: false, target: keyOf(r.gx + d.dx, r.gy) };
      const hidden = makeRoom(r.gx + d.dx, r.gy, r.dist + 1);
      hidden.type = "secret";
      hidden.cleared = true;
      hidden.signText = "隐藏唱片库";
      rooms.set(hidden.key, hidden);
    } else {
      const parents = new Map();
      let guard = 0;
      while (rooms.size < targetRooms && guard < 300) {
        guard++;
        const base = frontier[Math.floor(Math.random() * frontier.length)];
        for (const d of [...dirs].sort(() => Math.random() - 0.5)) {
          if (rooms.size >= targetRooms) break;
          const nx = base.gx + d.dx, ny = base.gy + d.dy, nk = keyOf(nx, ny);
          if (rooms.has(nk)) continue;
          let nbCount = 0;
          for (const chk of dirs) if (rooms.has(keyOf(nx + chk.dx, ny + chk.dy))) nbCount++;
          if (nbCount > 1 && Math.random() < 0.72) continue;
          const nr = makeRoom(nx, ny, base.dist + 1);
          parents.set(nr, base);
          rooms.set(nk, nr); frontier.push(nr); break;
        }
      }

      // A very compact layout can fill the entire second ring before growing a third.
      if (!classic && frontier.every(room => room.dist < 3)) {
        const top = frontier.reduce((a, b) => a.gy < b.gy ? a : b);
        let base = top;
        while (base.dist < 3) {
          const next = makeRoom(base.gx, base.gy - 1, base.dist + 1);
          parents.set(next, base);
          rooms.set(next.key, next);
          base = next;
        }
      }

      for (const r of rooms.values()) {
        for (const d of dirs) {
          const nb = rooms.get(keyOf(r.gx + d.dx, r.gy + d.dy));
          if (nb) r.doors[d.a] = nb.key;
        }
      }

      const nonStart = [...rooms.values()].filter((r) => r.type !== "start");
      nonStart.sort((a, b) => b.dist - a.dist);

      bossRoom = nonStart[0];
      bossRoom.type = "boss";
      bossRoom.signText = `⚠ BOSS // ${biome.bossName}`;

      // Keep two fights on the original route. Side loops may reconnect within
      // each section but cannot jump over either of these rooms.
      const required = new Set();
      if (!classic) {
        for (let room = parents.get(bossRoom); room !== start; room = parents.get(room)) {
          if (room.dist <= 2) required.add(room);
        }
        const section = new Map([[start, 0]]);
        for (const [child, parent] of parents) {
          section.set(child, section.get(parent) + Number(required.has(child)));
        }
        for (const room of rooms.values()) {
          for (const d of dirs) {
            const other = rooms.get(room.doors[d.a]);
            if (!other || section.get(room) >= section.get(other)) continue;
            if (required.has(other) && section.get(other) === section.get(room) + 1) continue;
            room.doors[d.a] = other.doors[d.b] = null;
          }
        }
      }
      const pool = nonStart.slice(1).filter(room => !required.has(room));
      const specials = [
        ["treasure",  "NEON VAULT // CHEST",     true],
        ["shop",      "CYBER SHOP // 24H",       true],
        ["arcade",    "ARCADE // GACHA CLUB",    true],
        ["shrine",    "TEMPLE // WISDOM & FURY", true],
        ["piano",     "SYNTH STAGE // 霓虹音游房", true],
        ["challenge", "ARENA // 精英双波试炼房",   true],
      ];
      specials.forEach(([tp, lbl, clr], idx) => {
        if (pool[idx]) {
          pool[idx].type = tp;
          pool[idx].signText = lbl;
          pool[idx].cleared = clr;
        }
      });
    }

    // A single side entrance preserves the cost of every existing route.
    if (echo && floorNum >= 2 && !classic) {
      const bases = [...rooms.values()].filter(r => !["boss", "secret"].includes(r.type));
      for (const base of bases.sort((a, b) => a.dist - b.dist)) {
        const d = dirs.find(d => !rooms.has(keyOf(base.gx + d.dx, base.gy + d.dy)));
        if (!d) continue;
        const room = makeRoom(base.gx + d.dx, base.gy + d.dy, base.dist + 1, base.skylineSeed);
        room.type = "echo";
        room.signText = "回响室 · " + getBiome(floorNum - 1).sin.split(" ")[0];
        room.cleared = true;
        room.doors[d.b] = base.key;
        base.doors[d.a] = room.key;
        rooms.set(room.key, room);
        break;
      }
    }

    // Decode the floor seed as a permutation without advancing the loot RNG.
    // Keep the two tall rooms out of the initial encounter and F2 supply race.
    const order = [];
    const tall = floorNum === 1 ? "货运天井" : "高炉检修井";
    let seed = start.skylineSeed;
    for (const layouts of districts.slice(floorNum-1).concat(districts.slice(0, floorNum-1))) {
      const pool = layouts.slice();
      while (pool.length) {
        const choices = branching && !order.length ? pool.filter(d=>d[0]!==tall) : pool;
        const selected = choices[seed % choices.length];
        seed = Math.floor(seed / choices.length);
        order.push(selected);
        pool.splice(pool.indexOf(selected),1);
      }
    }
    if (showcase) {
      const name=typeof showcase==="string" ? showcase : floorNum===1 ? "屋顶夜市" : "高炉检修井";
      const index=order.findIndex(d=>d[0]===name);
      if (index>=0 && index<districts[floorNum-1].length) {
        const [featured]=order.splice(index,1);
        order.splice(floorNum===2 && name===tall ? 1 : 0,0,featured);
      }
    }
    if (lesson) {
      const layouts=lesson.rooms.map(name=>name==="雨夜小巷"
        ? [name,"..##...##..","....###....","....###...."]
        : districts[floorNum-1].find(d=>d[0]===name));
      order.splice(0,layouts.length,...layouts);
    }
    let combatIdx = 0;
    let secretPlaced = branching;

    for (const r of rooms.values()) {
      if (r.type === "start") {
        r.platforms = [
          { x: 88,  y: 184, w: 96, col: biome.accent2 },
          { x: 296, y: 184, w: 96, col: biome.accent1 },
        ];
        r.props.push({ kind: "jukebox", x: 74, y: FLOOR_Y, hp: 999 });
        const startCameo = floorNum === 3 ? "isk" : floorNum === 4 ? "luojiuyue" : "dzy";
        r.props.push({ kind: "cameo_npc", cameoId: startCameo, x: 148, y: FLOOR_Y, gifted: false, hp: 999 });
        r.props.push({ kind: "memory_term", x: 344, y: 184, used: false, fileId: `file_0${Math.min(7, floorNum + 1)}`, hp: 999 });
        r.props.push({ kind: "crate", x: 396, y: FLOOR_Y, hp: 18 });
        r.pickups.push({ kind: "egg", x: W * 0.5 + 46, y: FLOOR_Y - 12, vx: 0, vy: 0 });
      } else if (r.type === "freight") {
        r.movers.push(freightLift(W/2, FLOOR_Y, 108));
      } else if (r.type === "echo") {
        r.props.push({ kind: "echo", x: 132, y: FLOOR_Y, hp: 999, gift: "egg" },
          { kind: "echo", x: 348, y: FLOOR_Y, hp: 999, gift: ["heart", "bomb", "shield", "coins", "key"][floorNum - 2] });
      } else if (r.type === "secret") {
        const def = souvenirPool[Math.floor(Math.random() * souvenirPool.length)];
        r.pedestals.push({ x: W / 2, y: FLOOR_Y, def, bob: 0 });
        for (const x of [126, 164, 202, 278, 316, 354]) {
          r.pickups.push({ kind: "coin", x, y: FLOOR_Y - 14, vx: 0, vy: 0 });
        }
        r.props.push({ kind: "jukebox", x: 350, y: FLOOR_Y, hp: 999 });
      } else if (r.type === "workshop") {
        r.platforms = [{ x: 168, y: 148, w: 144, col: biome.accent2 }];
        for (const [x, item] of [[88, "fire_trail"], [176, "arc_bounce"], [342, "egg_pack"]]) {
          r.props.push({ kind: "workbench", x, y: FLOOR_Y, item, hp: 999 });
        }
      } else if (r.type === "treasure") {
        r.platforms = [{ x: 168, y: 176, w: 144, col: biome.accent2 }];
        r.props.push({ kind: "chest", x: r.doors.D ? 158 : W * 0.5, y: FLOOR_Y, locked: true, opened: false, hp: 999 });
        r.props.push({ kind: "memory_term", x: 374, y: FLOOR_Y, used: false, fileId: `file_0${floorNum + 1}`, hp: 999 });
        const def = souvenirPool[Math.floor(Math.random() * souvenirPool.length)];
        r.pedestals.push({ x: W * 0.5, y: 176, def, bob: 0 });
      } else if (r.type === "shop") {
        r.platforms = [
          { x: 74,  y: 166, w: 92, col: "#ffe36e" },
          { x: 314, y: 166, w: 92, col: "#ffe36e" },
        ];
        r.props.push({ kind: "jukebox", x: 120, y: 166, hp: 999 });
        const picks = [...souvenirPool].sort(() => Math.random() - 0.5).slice(0, 2);
        // Reserve the middle of the floor for the south door when present.
        r.shopItems = [
          { x: r.doors.D ? 116 : 146, y: FLOOR_Y, kind: "souvenir", def: picks[0], price: picks[0].price, label: picks[0].name, bought: false },
          { x: r.doors.D ? 180 : 214, y: FLOOR_Y, kind: "souvenir", def: picks[1], price: picks[1].price, label: picks[1].name, bought: false },
          { x: r.doors.D ? 300 : 282, y: FLOOR_Y, kind: "heart", price: 6, label: "红心+2", bought: false },
          { x: r.doors.D ? 356 : 348, y: FLOOR_Y, kind: "key", price: 7, label: "钥匙+1", bought: false },
          { x: 414, y: FLOOR_Y, kind: "bomb", price: 5, label: "炸弹+2", bought: false },
        ];
      } else if (r.type === "arcade") {
        r.platforms = [
          { x: 64,  y: 174, w: 96, col: biome.accent1 },
          { x: 320, y: 174, w: 96, col: biome.accent2 },
        ];
        r.props.push({ kind: "gacha", x: r.doors.D ? 164 : W * 0.5 - 32, y: FLOOR_Y, playsLeft: 5, cost: 5, hp: 999 });
        r.props.push({ kind: "jukebox", x: r.doors.D ? 304 : W * 0.5 + 48, y: FLOOR_Y, hp: 999 });
        r.props.push({ kind: "cameo_npc", cameoId: "luojiuyue", x: 368, y: FLOOR_Y, gifted: false, hp: 999 });
        r.props.push({ kind: "crate", x: 112, y: 174, hp: 18 });
        r.props.push({ kind: "crate", x: 368, y: 174, hp: 18 });
      } else if (r.type === "shrine") {
        r.platforms = [{ x: 168, y: 158, w: 144, col: "#ffe36e" }];
        r.props.push({ kind: "athena", x: 174, y: FLOOR_Y, used: false, hp: 999 });
        r.props.push({ kind: "ares", x: 310, y: FLOOR_Y, used: false, hp: 999 });
        r.props.push({ kind: "cameo_npc", cameoId: "isk", x: 392, y: FLOOR_Y, gifted: false, hp: 999 });
      } else if (r.type === "piano") {
        // Neon Abyss iconic 5-Key Musical Floor Piano Room!
        r.platforms = [
          { x: 66,  y: 162, w: 80, col: "#35e6ff" },
          { x: 334, y: 162, w: 80, col: "#ff1e97" },
        ];
        r.props.push({ kind: "waystone", x: 76, y: FLOOR_Y, hp: 999 });
        r.props.push({ kind: "cameo_npc", cameoId: "luojiuyue", x: 374, y: 162, gifted: false, hp: 999 });
        const keyCols = ["#35e6ff", "#7dffb3", "#ffe36e", "#ff9b42", "#ff1e97"];
        const labels = ["C", "D", "E", "G", "A"];
        const pKeys = keyCols.map((col, i) => ({
          idx: i, x: 122 + i * 48, w: 40, col, label: labels[i], lit: 0, cooldown: 0,
        }));
        const seq = [0, 2, 4, 3].map(() => Math.floor(Math.random() * 5));
        r.piano = { seq, step: 0, showTimer: 0.6, showIdx: 0, playingDemo: true, solved: false, keys: pKeys };
      } else if (r.type === "challenge") {
        // 2-Wave Elite Gauntlet Arena!
        r.platforms = [
          { x: 62,  y: 180, w: 96, col: "#ff1e97" },
          { x: 322, y: 180, w: 96, col: "#35e6ff" },
          { x: 180, y: 128, w: 120, col: "#ffe36e" },
        ];
        r.movers.push({ x: 196, y: 182, w: 88, baseX: 196, baseY: 182, dx: 52, dy: 0, speed: 1.5, phase: 0, col: "#ff1e97", prevX: 196, prevY: 182 });
        r.props.push({ kind: "challenge_term", x: r.doors.D ? 178 : W * 0.5, y: FLOOR_Y, hp: 999 });
        r.props.push({ kind: "barrel", x: 128, y: FLOOR_Y, hp: 15 });
        r.props.push({ kind: "barrel", x: 352, y: FLOOR_Y, hp: 15 });
        r.challenge = { active: false, wave: 0, done: false };
      } else if (r.type === "boss") {
        r.platforms = [
          { x: 56,  y: 182, w: 96, col: biome.accent1 },
          { x: 328, y: 182, w: 96, col: biome.accent1 },
          { x: 184, y: 132, w: 112, col: biome.accent2 },
        ];
        if (floorNum >= 2) {
          r.movers.push({ x: 196, y: 186, w: 88, baseX: 196, baseY: 186, dx: 66, dy: 0, speed: 1.4, phase: 0, col: "#ffe36e", prevX: 196, prevY: 186 });
        }
        r.props.push({ kind: "barrel", x: 112, y: FLOOR_Y, hp: 16 });
        r.props.push({ kind: "barrel", x: 368, y: FLOOR_Y, hp: 16 });
      } else {
        buildCombatRoom(r, biome, order[combatIdx++]);
        if (!secretPlaced) {
          if (!r.doors.R) { r.secretWall = { side: "R", opened: false }; secretPlaced = true; }
          else if (!r.doors.L) { r.secretWall = { side: "L", opened: false }; secretPlaced = true; }
        }
      }
      // Guarantee an easy neon step platform below every North Door (doors.U)!
      if (r.doors.U && !r.stage && r.type !== "freight") {
        const hasStep = r.platforms.some((p) => p.x <= W * 0.5 - 10 && p.x + p.w >= W * 0.5 + 10 && p.y >= 90 && p.y <= 138);
        if (!hasStep) {
          r.platforms.push({ x: W * 0.5 - 42, y: 108, w: 84, col: biome.accent2 });
        }
      }
    }

    return { floorNum, biome, rooms, startKey: start.key, bossKey: bossRoom.key };
  }

  // Interactive Hands-On Tutorial Stage (Floor 0)
  function generateTutorialFloor() {
    const biome = BIOMES[0];
    const rooms = new Map();
    const tut = {
      gx: 0, gy: 0, dist: 0, key: "0,0",
      type: "tutorial", visited: true, cleared: true,
      doors: { L: null, R: null, U: null, D: null },
      platforms: [], movers: [], conveyors: [], crumblers: [], lasers: [],
      barricades: [], hazards: [], props: [], secretWall: null,
      shopItems: [], pedestals: [], pickups: [], enemies: [], spawned: true,
      challenge: null, piano: null, signText: "操作练习",
      skylineSeed: 7,
    };
    rooms.set("0,0", tut);
    return { floorNum: 0, biome, rooms, startKey: "0,0", bossKey: "0,0" };
  }

  const stageNames = n => districts[n-1].map(d=>d[0]);
  return { BIOMES, stageNames, matchesLesson, getBiome, generateFloor, generateTutorialFloor, atNorthDoor, streetY };
})();
