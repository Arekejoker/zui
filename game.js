// 《罪》 · Six-floor campaign and practice mode

(() => {
  const CELL = 64, FOOT_Y = 58, WALL_L = 22, LEFT_LIMIT = WALL_L + 10;
  // The standing hero spans atlas rows 2..58, with row 58 on the floor.
  const STANDING_HEIGHT = FOOT_Y - 2 + 1;
  // First opaque row in each cameo cell. All three end on the last row.
  const cameoTop = { dzyNpc: 12, iskNpc: 12, luojiuyueNpc: 16 };
  // Legacy rooms, close-up encounters and the tutorial keep their original coordinates.
  let W = 480, H = 270, FLOOR_Y = 236, WALL_R = W - 22, RIGHT_LIMIT = WALL_R - 10;
  const view = { x:0, y:0, w:480, h:270, scale:2 };
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = false;
  const mmCanvas = document.getElementById("minimap");
  const mmCtx = mmCanvas.getContext("2d");
  mmCtx.imageSmoothingEnabled = false;

  const $ = (id) => document.getElementById(id);
  const elHpRow = $("hp-row"), elCoins = $("res-coins"), elKeys = $("res-keys"), elBombs = $("res-bombs"), elEggs = $("res-eggs");
  const elDashBar = $("dash-bar"), elSkillBar = $("skill-bar");
  const elWeaponBar = $("weapon-bar"), elSouvenirs = $("souvenirs");
  const elBossWrap = $("boss-bar-wrap"), elBossLabel = $("boss-label"), elBossFill = $("boss-bar-fill");
  const elToast = $("toast"), elToastTitle = $("toast-title"), elToastDesc = $("toast-desc");
  const elBossCutin = $("boss-cutin"), elCutinBossName = $("cutin-boss-name"), elCutinBossQuote = $("cutin-boss-quote");
  const elOverlay = $("overlay");
  const btnTraining = $("btn-start"), btnAdventure = $("btn-start-direct"), btnLight = $("opt-light"), btnGift = $("btn-gift");
  const btnHub = $("btn-hub"), btnOpenHub = $("btn-open-hub"), btnHubClose = $("btn-hub-close"), btnTouch = $("opt-touch");
  const btnF0 = $("btn-f0"), btnGuide = $("btn-guide"), btnGuideClose = $("btn-guide-close"), elGuideModal = $("guide-modal");
  const btnTutSkip = $("btn-tut-skip");
  const elVnBox = $("vn-box"), elVnImg = $("vn-img"), elVnSpeaker = $("vn-speaker"), elVnText = $("vn-text"), btnVnSkip = $("vn-skip"), elVnChoices = $("vn-choices"), elVnNext = $("vn-next");
  const elHubModal = $("hub-modal"), elHubCrys = $("hub-crys"), elHubContent = $("hub-content"), elArchCnt = $("arch-cnt");
  const tabUpg = $("tab-upg"), tabArch = $("tab-arch");
  const elRunCard = $("run-card-overlay"), elTouchControls = $("touch-controls");
  const elFeverPill = $("fever-pill"), elDraftModal = $("draft-modal"), elDraftCards = $("draft-cards"), elDraftTitle = $("draft-title"), elDraftKicker = $("draft-kicker");

  const { WEAPONS, SOUVENIRS, BY_ID, getStats, hoardBonus } = window.CyberArsenal;
  const { generateFloor, generateTutorialFloor, atNorthDoor, streetY } = window.CyberDungeon;
  const Story = window.PrideStory;
  const bossArt = window.PrideBossArt;
  let defeat = null;

  // ── WebGL2 Real-Time 2D Normal-Map Sprite Lit Shader (with auto-fallback) ─
  const NormalLitRenderer = (() => {
    const glCanvas = document.createElement("canvas");
    glCanvas.width = CELL; glCanvas.height = CELL;
    const gl = glCanvas.getContext("webgl2", { alpha: true, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) return { ready: false };
    let contextLost = false;
    glCanvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); contextLost = true; });
    const vsSrc = `#version 300 es
      in vec2 a_pos; out vec2 v_uv;
      void main() { v_uv = a_pos * 0.5 + 0.5; v_uv.y = 1.0 - v_uv.y; gl_Position = vec4(a_pos, 0.0, 1.0); }`;
    const fsSrc = `#version 300 es
      precision highp float; in vec2 v_uv; out vec4 outColor;
      uniform sampler2D u_albedo; uniform sampler2D u_normal;
      uniform vec4 u_rect; uniform vec2 u_spriteCenter; uniform float u_flipX;
      uniform int u_lightCount; uniform vec4 u_lightPosRad[8]; uniform vec3 u_lightCol[8];
      uniform float u_hurtFlash;
      void main() {
        vec2 uv = u_rect.xy + v_uv * u_rect.zw;
        vec4 alb = texture(u_albedo, uv);
        if (alb.a < 0.5) discard;
        vec3 nrm = texture(u_normal, uv).rgb * 2.0 - 1.0;
        if (u_flipX > 0.5) nrm.x = -nrm.x;
        float nlen = length(nrm);
        nrm = nlen > 0.001 ? (nrm / nlen) : vec3(0.0, 0.0, 1.0);
        vec2 fragWorld = u_spriteCenter + (v_uv - vec2(0.5)) * 64.0;
        vec3 lit = alb.rgb * vec3(0.78, 0.76, 0.90);
        for (int i = 0; i < 8; i++) {
          if (i >= u_lightCount) break;
          vec2 lpos = u_lightPosRad[i].xy; float rad = max(u_lightPosRad[i].z, 1.0); float inten = u_lightPosRad[i].w;
          vec3 d = vec3(lpos - fragWorld, 26.0);
          float att = clamp(1.0 - length(d.xy) / rad, 0.0, 1.0); att *= att;
          float ndotl = max(dot(nrm, normalize(vec3(d.x, -d.y, d.z))), 0.0);
          float stepped = floor(ndotl * 3.5 + 0.35) / 3.5;
          float rim = pow(max(1.0 - max(nrm.z, 0.0), 0.0001), 1.6) * 0.65;
          lit += alb.rgb * u_lightCol[i] * (stepped * 1.15 + rim) * att * inten + u_lightCol[i] * rim * 0.24 * att * inten;
        }
        outColor = vec4(clamp(mix(lit, vec3(1.0, 0.95, 1.0), u_hurtFlash), 0.0, 1.0), alb.a);
      }`;
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null; };
    const vs = mk(gl.VERTEX_SHADER, vsSrc), fs = mk(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return { ready: false };
    const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return { ready: false };
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const locPos = gl.getAttribLocation(prog, "a_pos");
    let texAlb = null, texNrm = null, atlasW = 512, atlasH = 384;
    const mkTex = (img, u) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); return t;
    };
    return {
      ready: true, canvas: glCanvas,
      upload(a, n) {
        if (contextLost || gl.isContextLost()) { contextLost = true; return; }
        atlasW = a.width; atlasH = a.height; texAlb = mkTex(a, 0); texNrm = mkTex(n, 1);
      },
      render(col, row, cx, cy, flipX, lights, hurtFlash) {
        if (contextLost || gl.isContextLost() || !texAlb || !texNrm) return false;
        gl.viewport(0, 0, CELL, CELL); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(locPos); gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texAlb); gl.uniform1i(gl.getUniformLocation(prog, "u_albedo"), 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texNrm); gl.uniform1i(gl.getUniformLocation(prog, "u_normal"), 1);
        gl.uniform4f(gl.getUniformLocation(prog, "u_rect"), (col * CELL) / atlasW, (row * CELL) / atlasH, CELL / atlasW, CELL / atlasH);
        gl.uniform2f(gl.getUniformLocation(prog, "u_spriteCenter"), cx, cy);
        gl.uniform1f(gl.getUniformLocation(prog, "u_flipX"), flipX ? 1.0 : 0.0);
        gl.uniform1f(gl.getUniformLocation(prog, "u_hurtFlash"), hurtFlash);
        const cnt = Math.min(8, lights.length); gl.uniform1i(gl.getUniformLocation(prog, "u_lightCount"), cnt);
        const pa = new Float32Array(32), ca = new Float32Array(24);
        for (let i = 0; i < cnt; i++) {
          pa[i*4] = lights[i].x; pa[i*4+1] = lights[i].y; pa[i*4+2] = lights[i].r; pa[i*4+3] = lights[i].intensity;
          ca[i*3] = lights[i].rgb[0]; ca[i*3+1] = lights[i].rgb[1]; ca[i*3+2] = lights[i].rgb[2];
        }
        gl.uniform4fv(gl.getUniformLocation(prog, "u_lightPosRad"), pa);
        gl.uniform3fv(gl.getUniformLocation(prog, "u_lightCol"), ca);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (gl.isContextLost()) { contextLost = true; return false; }
        return true;
      },
    };
  })();

  // ── Load All True-Pixel Sprite Sheets + Biome/Lounge Backdrops ──────────
  const IMGS = {
    atlas: new Image(), titleFront: new Image(), normal: new Image(),
    enemies: new Image(), enemies2: new Image(), bosses: new Image(), sins: new Image(),
    bossLust: new Image(), minionLust: new Image(),
    icons: new Image(), iconsExtra: new Image(),
    props: new Image(), shrines: new Image(), tiles: new Image(),
    biomeTiles: new Image(),
    dzyNpc: new Image(), iskNpc: new Image(), luojiuyueNpc: new Image(), dzyStory: new Image(),
    bg_arrivals: new Image(), bg_fallen: new Image(), bg_crossings: new Image(), bg_finales: new Image(),
    bg_prologue: new Image(), bg_neon_bar: new Image(), bg_district: new Image(), bg_reactor: new Image(),
    bg_cryo: new Image(), bg_lust: new Image(), bg_envy: new Image(), bg_astral: new Image(), bg_club: new Image(),
  };
  let titleScene, titleSince;
  let assetsLoaded = 0, assetsReady = false;
  const TOTAL_IMGS = Object.keys(IMGS).length;
  const failedAssets = new Map();
  function loadImg(k, src) {
    const img = IMGS[k];
    function ready() {
      assetsLoaded++;
      if (!failedAssets.size) $("load-detail").textContent = `${assetsLoaded} / ${TOTAL_IMGS}`;
      if (assetsLoaded !== TOTAL_IMGS) return;
      if (NormalLitRenderer.ready && IMGS.normal) {
        try {
          NormalLitRenderer.upload(IMGS.atlas, IMGS.normal);
        } catch {
          // Some local-file origins allow canvas drawing but block WebGL texture uploads.
          IMGS.normal = null;
          btnLight.checked = false; btnLight.disabled = true;
        }
      }
      titleScene = window.createTitleScene($("title-hero"), IMGS.titleFront);
      titleSince = performance.now();
      titleScene.idle(0);
      assetsReady = true;
      $("loading").hidden = true;
      buildWeaponBar();
    }
    img.onload = ready;
    img.onerror = () => {
      if (k.startsWith("bg_") || k === "normal") {
        IMGS[k] = null;
        if (k === "normal") { btnLight.checked = false; btnLight.disabled = true; }
        ready();
        return;
      }
      failedAssets.set(k, src);
      $("load-status").textContent = "游戏素材加载失败";
      $("load-detail").textContent = [...failedAssets.values()].map(path => path.split("/").pop()).join("、");
      $("btn-reload").hidden = false;
    };
    img.src = src;
  }

  $("btn-reload").onclick = () => {
    const retry = [...failedAssets];
    failedAssets.clear();
    $("load-status").textContent = "正在重试";
    $("btn-reload").hidden = true;
    for (const [key, src] of retry) loadImg(key, src);
  };
  loadImg("titleFront", "./assets/cyber01_walk_S_2x4.png");
  loadImg("atlas", "./assets/cyber01_side2_atlas.png");
  loadImg("normal", "./assets/cyber01_side2_atlas_normal.png");
  loadImg("enemies", "./assets/enemies_sheet.png");
  loadImg("enemies2", "./assets/enemies2_sheet.png");
  loadImg("bosses", "./assets/bosses_sheet.png");
  loadImg("sins", "./assets/sins_sheet.png");
  loadImg("bossLust", "./assets/boss_lust_succubus.png");
  loadImg("minionLust", "./assets/minion_lust_imp.png");
  loadImg("icons", "./assets/icons_sheet.png");
  loadImg("iconsExtra", "./assets/icons_extra.png");
  loadImg("props", "./assets/props_sheet.png");
  loadImg("shrines", "./assets/shrines_sheet.png");
  loadImg("tiles", "./assets/tiles_sheet.png");
  loadImg("biomeTiles", "./assets/biome_tiles.png");
  loadImg("dzyNpc", "./assets/dzy_npc.png");
  loadImg("iskNpc", "./assets/cameos/isk_npc.png");
  loadImg("luojiuyueNpc", "./assets/cameos/luojiuyue_npc.png");
  loadImg("dzyStory", "./assets/dzy_story_sheet.png");
  loadImg("bg_arrivals", "./assets/arrivals.webp");
  loadImg("bg_fallen", "./assets/fallen.webp");
  loadImg("bg_crossings", "./assets/crossings.webp");
  loadImg("bg_finales", "./assets/finales.webp");
  loadImg("bg_prologue", "./assets/prologue.webp");
  loadImg("bg_neon_bar", "./assets/bg_f1_neon.png");
  loadImg("bg_district", "./assets/bg_f1_district.png");
  loadImg("bg_reactor", "./assets/bg_f2_reactor.png");
  loadImg("bg_cryo", "./assets/bg_f3_cryo.png");
  loadImg("bg_lust", "./assets/bg_f4_lust.png");
  loadImg("bg_envy", "./assets/bg_f5_envy.png");
  loadImg("bg_astral", "./assets/bg_f4_astral.png");
  loadImg("bg_club", "./assets/bg_club.png");

  function drawIcon(targetCtx, sheetId, iconIdx, dx, dy, size = 24) {
    if (!assetsReady) return;
    const img = sheetId === 1 ? IMGS.iconsExtra : IMGS.icons;
    const c = iconIdx % 4, r = Math.floor(iconIdx / 4);
    targetCtx.imageSmoothingEnabled = false;
    targetCtx.drawImage(img, c * 24, r * 24, 24, 24, Math.round(dx), Math.round(dy), size, size);
  }
  function makeIconCanvas(sheetId, iconIdx, size = 18) {
    const cv = document.createElement("canvas"); cv.width = 24; cv.height = 24;
    cv.style.width = `${size}px`; cv.style.height = `${size}px`;
    const c2 = cv.getContext("2d"); c2.imageSmoothingEnabled = false;
    if (assetsReady) drawIcon(c2, sheetId, iconIdx, 0, 0, 24);
    return cv;
  }

  // ── World & Weather Particles ─────────────────────────────────────────────
  const JUMP_PADS = [
    { side: "L", x: LEFT_LIMIT, y: FLOOR_Y - 5, w: 22 },
    { side: "R", x: RIGHT_LIMIT - 22, y: FLOOR_Y - 5, w: 22 },
  ];
  function setBounds(stage) {
    W = stage?.width ?? 480;
    FLOOR_Y = stage?.ground ?? 236;
    H = stage ? FLOOR_Y + 48 : 270;
    WALL_R = W - 22;
    RIGHT_LIMIT = WALL_R - 10;
    view.w = stage ? 800 : 480;
    view.h = stage ? 450 : 270;
    view.scale = canvas.width / view.w;
    view.x = view.y = 0;
  }

  // Feet, doors, loot and projectile collisions share the stepped street.
  function groundAt(x) {
    if (curRoom?.stage?.banks) return streetY(curRoom.stage,x);
    const steps = curRoom?.stage?.stairs;
    if (!steps || x < steps.x) return FLOOR_Y;
    const level = Math.min(steps.count, 1 + Math.floor((x-steps.x)/steps.run));
    return FLOOR_Y - level*steps.rise;
  }

  let cameraLead = 0;
  function trackPlayer(dt = 0) {
    // Keep the pointer anchored to the same screen pixel as the view eases forward.
    const lead = reduceMotion ? 0 : Math.max(-52,Math.min(52,player.vx*.32));
    cameraLead = dt ? cameraLead + (lead-cameraLead)*(1-Math.exp(-dt*6)) : 0;
    // A vertical dead zone absorbs ordinary jump arcs. The camera moves on climbs.
    view.x = Math.round(Math.max(0, Math.min(W-view.w, player.x + cameraLead - view.w/2)));
    const top = Math.min(view.y, player.y - 146);
    view.y = Math.round(Math.max(0, Math.min(H-view.h, Math.max(top, player.y - 318))));
    mouse.x = mouse.u * view.w + view.x;
    mouse.y = mouse.v * view.h + view.y;
  }
  const screenX = x => Math.round((x - view.x) * view.scale);
  const screenY = y => Math.round((y - view.y) * view.scale);

  const weatherPts = Array.from({ length: 54 }, () => ({
    x: Math.random() * W, y: Math.random() * FLOOR_Y, len: 3 + Math.random() * 5, sp: 65 + Math.random() * 95, ph: Math.random() * 6.28,
  }));

  let useNormalLight = true, running = false, gameOver = false;
  let time = 0, score = 0, kills = 0, combo = 1, comboTimer = 0, runCrystals = 0;
  let shake = 0, hitstop = 0, toastTimer = 0, cutinTimer = 0, roomFade = 0;
  let floor = null, curRoom = null, floorPortal = null;
  let solidDecks = [], aimBlocked = false;
  let lastKillPos = { x: W * 0.5, y: FLOOR_Y - 24 };

  const keys = {}, mouse = { u:.7, v:.5, x: W * 0.7, y: H * 0.5, down: false };
  const pad = {active:false,index:null,buttons:0,nav:0,move:0,angle:0,fire:false,jump:false,drop:false};
  const touchState = { enabled: false, moveX: 0, drop: false, fire: false };
  let player = null;
  let bullets = [], enemyBullets = [], slashes = [], beams = [], lightnings = [], firePools = [], blackHoles = [];
  let bombs = [], bossBombs = [], shockwaves = [], cryoPillars = [], particles = [], shells = [], floatTexts = [], ghosts = [];
  let eggs = [], pets = [], saws = [], dzyDrones = [], trail = [], mmRoomRects = [];
  let combatClears = 0, draftOpen = false, draftChoices = [];

  function clearKeys() {
    for (const k in keys) keys[k] = false;
    mouse.down = false;
    resetPadActions();
    pressedTarget = null;
    clearCombatInput();
    touchState.moveX = 0; touchState.drop = false; touchState.fire = false;
    joyPid = null;
    joyKnob.style.transform = "";
    elTouchControls.querySelectorAll(".pressed").forEach(btn => btn.classList.remove("pressed"));
  }

  // ── 3-Choice Roguelite Draft Modal ────────────────────────────────────────
  const builds = [
    { item: "phantom", weapon: 2, name: "机动近战", hint: "来弹近身时挥刀弹反。冲刺或斩弹会强化下一刀。" },
    { item: "prism", weapon: 4, name: "弹射连锁 · 新手推荐", hint: "朝敌人开火，音符碰墙会反弹，还能击中附近的敌人。" },
    { item: "egg_pack", weapon: 0, name: "宠物协同", hint: "孵化伙伴，可打到平台后的敌人。留到清房孵化更强。" },
  ];
  const maxed = def => (player.souvenirs[def.id] || 0) >= def.max;
  let starterDraft = false;
  function openStarterDraft() {
    openDraft("第一层 · 选择出战装备", "穿过暴食街，击败领主，夺回第一枚印记", true);
  }
  function openDraft(title = "选择一件霓虹神装强化", kicker = "PRIDE ARSENAL // ROGUELITE DRAFT", starterBias = false) {
    if (!player || draftOpen) return;
    clearKeys();
    draftOpen = true;
    starterDraft = starterBias;
    const pool = SOUVENIRS.filter(def => !maxed(def));
    if (starterBias) {
      draftChoices = builds.map(build => BY_ID[build.item]);
    } else {
      draftChoices = [];
      while (pool.length && draftChoices.length < 3) {
        draftChoices.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      }
      // All items at cap: offer the usual duplicate payout.
      if (!draftChoices.length) draftChoices = [SOUVENIRS[0]];
    }
    elDraftTitle.textContent = title;
    elDraftKicker.textContent = kicker;
    elDraftCards.innerHTML = "";
    draftChoices.forEach((def, idx) => {
      const build = starterBias ? builds[idx] : null;
      const card = document.createElement("button");
      card.className = "draft-card";
      card.style.borderColor = def.col;
      const iconWrap = document.createElement("div");
      iconWrap.className = "draft-icon-wrap";
      iconWrap.style.borderColor = def.col;
      iconWrap.appendChild(makeIconCanvas(def.iconSheet, def.iconIdx, 42));
      const nm = document.createElement("div"); nm.className = "draft-name"; nm.style.color = def.col; nm.textContent = build ? build.name : def.name;
      const ds = document.createElement("div"); ds.className = "draft-desc"; ds.textContent = build ? build.hint : def.desc;
      const gear = document.createElement("div");
      gear.className = "draft-gear";
      gear.style.color = def.col;
      gear.textContent = build ? WEAPONS[build.weapon].name + " · " + def.name
        : maxed(def) ? "已满级 · 折换 6 金币" : def.scope + "  /  Lv." + ((player.souvenirs[def.id] || 0) + 1) + " / " + def.max;
      const pk = document.createElement("div"); pk.className = "draft-pick"; pk.style.color = def.col; pk.textContent = draftHint(idx);
      card.append(iconWrap, nm, gear, ds, pk);
      card.addEventListener("click", () => pickDraft(idx));
      elDraftCards.appendChild(card);
    });
    elDraftModal.classList.add("show");
    updateGuidance();
  }
  function pickDraft(idx) {
    if (!draftOpen || !draftChoices[idx]) return;
    const chosen = draftChoices[idx];
    draftOpen = false; draftChoices = [];
    elDraftModal.classList.remove("show");
    if (starterDraft) selectWeapon(builds[idx].weapon);
    grantSouvenir(chosen);
    if (starterDraft) elToast.classList.remove("show");
    if (floor.floorNum === 1 && curRoom.type === "start" && !Story.save.checkpoint) saveFloorEntry();
    updateGuidance();
  }

  // ── Visual Novel Dialogue Engine (with Branching Choices!) ────────────────
  let vnQueue = [], vnIdx = 0, vnShown = 0, vnTick = 0, vnActive = false, vnOnDone = null, vnChoices = null;
  let guideOpen = false, paused = false;

  function canPlay() {
    return running && !paused && !guideOpen && !hubOpen && !vnActive && !draftOpen && $("settings").hidden;
  }
  let tutState = null;

  function playDialogue(lines, onDone = null, choices = null) {
    if (!lines || lines.length === 0) { if (onDone) onDone(); return; }
    clearKeys();
    vnQueue = lines; vnIdx = 0; vnShown = 0; vnTick = 0; vnActive = true; vnOnDone = onDone; vnChoices = choices;
    elVnChoices.innerHTML = ""; elVnChoices.classList.remove("show");
    btnVnSkip.hidden = false;
    if (elVnNext) elVnNext.style.display = "block";
    renderVnLine();
    elVnBox.classList.add("show");
    updateGuidance();
  }
  function renderVnLine() {
    const cur = vnQueue[vnIdx];
    if (!cur) { closeDialogue(); return; }
    elVnSpeaker.textContent = cur.name;
    dialogueHints();
    elVnSpeaker.style.color = cur.col || "#ff1e97";
    elVnBox.style.borderColor = cur.col || "#ff1e97";
    const portrait = $("vn-boss");
    const useSprite = cur.speaker === "boss" && !cur.avatar;
    elVnImg.hidden = useSprite;
    portrait.hidden = !useSprite;
    elVnImg.parentElement.style.borderColor = cur.col || "#35e6ff";
    if (useSprite) {
      bossArt.portrait(portrait, IMGS, cur.bossKind);
      portrait.setAttribute("aria-label", cur.name);
    } else elVnImg.src = cur.avatar || (cur.speaker === "dzy" ? "./assets/dzy_avatar.png" : "./assets/cyber01_bust.png");
    elVnText.textContent = cur.text.slice(0, vnShown);
  }
  function showVnChoicesIfReady() {
    if (!vnChoices || vnIdx !== vnQueue.length - 1 || elVnChoices.classList.contains("show")) return false;
    elVnChoices.innerHTML = "";
    vnChoices.forEach((ch) => {
      const b = document.createElement("button");
      b.className = "vn-choice-btn";
      b.style.borderColor = ch.col || "#35e6ff";
      b.style.color = ch.col || "#fff";
      b.dataset.label=ch.label;
      b.dataset.number=elVnChoices.childElementCount+1;
      b.textContent=choiceHint(ch.label,b.dataset.number);
      if (ch.detail) {
        const detail = document.createElement("small");
        detail.textContent = ch.detail;
        b.appendChild(detail);
      }
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!vnActive || !vnChoices?.includes(ch)) return;
        applyStoryChoice(ch);
        vnChoices = null;
        elVnChoices.classList.remove("show");
        closeDialogue();
      });
      elVnChoices.appendChild(b);
    });
    elVnChoices.classList.add("show");
    btnVnSkip.hidden = true;
    if (elVnNext) elVnNext.style.display = "none";
    return true;
  }
  function applyStoryChoice(ch) {
    if (!player) return;
    CyberAudio.relic();
    if (player.choices.includes(ch.reward)) return;
    player.choices.push(ch.reward);
    if (!Story.save.marks.includes(ch.reward)) {
      Story.save.marks.push(ch.reward);
      Story.persist();
    }
    addAlignment(ch.effect, ch.amount);
    if (ch.reward === "f1_w") { player.keys += 1; player.shield = Math.min(player.maxShield, player.shield + 1); }
    else if (ch.reward === "f1_f") { player.coins += 20; player.hp = Math.min(player.maxHp, player.hp + 1); }
    else if (ch.reward === "f2_w") { player.shield = Math.min(player.maxShield, player.shield + 2); }
    else if (ch.reward === "f2_f") {
      player.bombs += 3; player.metaCritBonus = (player.metaCritBonus || 0) + 0.10;
      player.maxShield--;
      player.shield = Math.min(player.shield, player.maxShield);
    }
    else if (ch.reward === "f3_w") { player.shield = player.maxShield; }
    else if (ch.reward === "f3_f") { player.hp = player.maxHp; }
    else if (ch.reward === "f4_w") { player.coins += 25; player.shield = Math.min(player.maxShield, player.shield + 2); }
    else if (ch.reward === "f4_f") { player.bombs += 2; player.metaCritBonus = (player.metaCritBonus || 0) + 0.12; }
    else if (ch.reward === "f5_w") { player.shield = player.maxShield; }
    else if (ch.reward === "f5_f") { player.hp = player.maxHp; player.metaCritBonus = (player.metaCritBonus || 0) + 0.10; }
    showToast("✦ 剧情抉择已记录", ch.label);
    syncHud();
  }
  function advanceDialogue() {
    if (!vnActive) return;
    const cur = vnQueue[vnIdx];
    if (cur && vnShown < cur.text.length) {
      vnShown = cur.text.length; elVnText.textContent = cur.text;
      if (vnIdx === vnQueue.length - 1 && vnChoices) showVnChoicesIfReady();
      return;
    }
    if (vnIdx === vnQueue.length - 1 && vnChoices) {
      showVnChoicesIfReady();
      return; // Must pick a choice!
    }
    vnIdx++; vnShown = 0;
    if (vnIdx >= vnQueue.length) closeDialogue();
    else { CyberAudio.typeBlip(580); renderVnLine(); }
  }
  function closeDialogue() {
    if (vnActive && vnChoices?.length) {
      if (elVnChoices.classList.contains("show")) return;
      vnIdx = vnQueue.length - 1;
      vnShown = vnQueue[vnIdx].text.length;
      renderVnLine();
      elVnText.textContent = vnQueue[vnIdx].text;
      showVnChoicesIfReady();
      return;
    }
    vnActive = false; elVnBox.classList.remove("show"); elVnChoices.classList.remove("show");
    const cb = vnOnDone; vnOnDone = null;
    if (cb) cb();
    updateGuidance();
  }

  // Optional practice is isolated from the campaign, including companion kills
  // and pickups. The exit returns to the same adventure offered on the title.
  function startTutorial(destination = "practice") {
    clearKeys();
    resetGame(0, false);
    dzyDrones = [];
    floor = generateTutorialFloor();
    const label = { practice: "返回试玩", resume: "继续冒险", new: "开始冒险" }[destination];
    tutState = { destination, label, engaged: false };
    btnTutSkip.textContent = label;
    enterRoom(floor.startKey, null);
    player.x = touchState.enabled ? 110 : 64;
    player.y = FLOOR_Y;
    updateBiomeButtons();
    updateGuidance();
  }

  function stepTutorial() {
    if (!tutState.engaged && player.x >= 154) {
      tutState.engaged = true;
      for (const x of [270, 346]) {
        curRoom.enemies.push({ uid: enemyUid++, type: "drone", x, y: FLOOR_Y - 28, vx: 0, vy: 0,
          r: 14, hp: 32, maxHp: 32, cd: 0, flash: 0, chill: 0, stun: 0 });
      }
    }
    if (tutState.engaged && !curRoom.enemies.length && !floorPortal) {
      floorPortal = { x: W - 72, y: FLOOR_Y };
      CyberAudio.relic();
    }
  }

  function exitTutorial() {
    if (!canPlay() || !tutState) return;
    const destination = tutState.destination;
    clearKeys();
    if (destination === "practice") return resetGame(1, false);
    setMode(false);
    if (destination === "resume") return resumeFloor();
    if (Story.save.seenIntro) return beginRun(false);
    mainMenu();
    startAdventure();
  }

  // ── Dzy's Bar Permanent Hub Upgrades & Memory Archives Modal ──────────────
  let hubTab = "upg", hubOpen = false;
  function openHub(tab = "upg") {
    clearKeys();
    hubTab = tab; hubOpen = true;
    tabUpg.classList.toggle("active", tab === "upg");
    tabArch.classList.toggle("active", tab === "arch");
    $("tab-sins").classList.toggle("active", tab === "sins");
    $("tab-film").hidden=elOverlay.classList.contains("hidden");
    $("tab-film").classList.toggle("active",tab==="films");
    renderHubContent();
    elHubModal.classList.add("show");
  }
  function closeHub() {
    hubOpen = false; elHubModal.classList.remove("show");
    if (paused) renderPause();
  }
  const contracts = {
    wealth: ["财富契约", "每 10 枚金币让武器增伤 5%，最多 20%。受击损失 5 枚金币。终战加成不叠加。"],
    rematch: ["六罪再临", "六位领主生命增加 40%。通关额外奖励 60 结晶。"],
  };
  const echoGifts = { egg: "宠蛋 +1", heart: "红心 +2", bomb: "炸弹 +2", shield: "护盾 +2", coins: "金币 +12", key: "钥匙 +1" };

  function renderCollection(sv) {
    const endings = [
      [145, 0, "让智慧占上风，领先愤怒超过 25 点。"],
      [0, 145, "让愤怒占上风，领先智慧超过 25 点。"],
      [75, 70, "两项都至少 30 点，差距不超过 25 点。"],
    ].map(([w, f, hint]) => {
      const end = Story.getEnding(w, f), seen = sv.endings.includes(end.id);
      return `<article class="sin-card" style="--accent:${seen ? end.col : "#958ba8"}">
        <b>${seen ? end.title.split(" · ")[0] : "◇ 未解锁"}</b><p>${seen ? end.quote : hint}</p></article>`;
    });
    const marks = CyberDungeon.BIOMES.map((biome, i) => {
      const n = i + 1, cleared = sv.defeated.includes(n);
      const entries = Story.POST_BOSS_STORIES[n]?.choices.map(ch => {
        const seen = sv.marks.includes(ch.reward);
        return `<p><strong style="color:${ch.col}">${ch.effect === "wisdom" ? "智慧" : "愤怒"}</strong> · ${seen ? ch.detail : "待选择"}</p>`;
      }).join("");
      return `<article class="sin-card" style="--accent:${cleared ? biome.accent1 : "#958ba8"}">
        <b>F${n}　${biome.sin.split(" ")[0]}　${cleared ? "◆" : "◇"}</b>
        ${!cleared ? "<p>击败本层领主解锁</p>" : entries ? entries + `<p>已开启 F${n + 1} 回响室</p>` : "<p>已解锁财富契约与六罪再临。</p>"}</article>`;
    });
    const rules = Object.entries(contracts).map(([id, [name, info]]) =>
      `<article class="sin-card" style="--accent:#ffe36e"><b>${name}</b><p>${info}</p>
      <button class="mini-btn ${sv[id] ? "active" : ""}" data-rule="${id}" aria-pressed="${sv[id]}"
        ${sv.clears && !Story.practice ? "" : "disabled"}>${Story.practice ? "试玩不计进度" : !sv.clears ? "通关后解锁" : sv[id] ? "已启用 · 点击关闭" : "启用此规则"}</button></article>`);
    elHubContent.innerHTML = `
      <h3 class="sin-section">新冒险规则 · 续局沿用原设置　/　再临通关 ${sv.challengeWins} 次</h3>
      <div class="sin-grid">${rules.join("")}</div>
      <h3 class="sin-section">结局图鉴　${sv.endings.length} / 3</h3><div class="sin-grid">${endings.join("")}</div>
      <h3 class="sin-section">原罪印记　${sv.defeated.length} / 6</h3><div class="sin-grid">${marks.join("")}</div>`;
    for (const btn of elHubContent.querySelectorAll("[data-rule]")) {
      btn.onclick = () => {
        if (Story.practice || !sv.clears) return;
        const key = btn.dataset.rule;
        sv[key] = !sv[key];
        Story.persist();
        renderCollection(sv);
        refreshMenu();
      };
    }
  }

  function renderHubContent() {
    const sv = Story.save;
    if (elHubCrys) elHubCrys.textContent = String(sv.crystals);
    if (elArchCnt) elArchCnt.textContent = `${sv.archives.length}/${Story.ARCHIVE_FILES.length}`;
    if (hubTab === "films") return renderTheater(sv);
    if (hubTab === "sins") return renderCollection(sv);
    if (hubTab === "upg") {
      elHubContent.innerHTML = `<div class="upg-grid">${Story.UPGRADE_DEFS.map((u) => {
        const lv = sv.upgrades[u.id] || 0;
        const maxed = lv >= u.max;
        const cost = maxed ? 0 : u.costs[lv];
        return `<div class="upg-card" style="border-color:${u.col}66">
          <div>
            <div class="upg-name" style="color:${u.col}">${u.name} <span style="color:#fff">Lv.${lv}/${u.max}</span></div>
            <div class="upg-desc">${u.desc}</div>
          </div>
          <button class="upg-btn" data-upg="${u.id}" ${maxed || sv.crystals < cost ? "disabled" : ""}>
            ${maxed ? "✦ 已满级" : `升级 · ${cost} 💎`}
          </button>
        </div>`;
      }).join("")}</div>`;
      elHubContent.querySelectorAll("[data-upg]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const r = Story.buyUpgrade(btn.dataset.upg);
          if (r.ok) {
            CyberAudio.relic();
            showToast("💎 永久天赋强化！", r.msg);
            if (running && player) applyMetaUpgradeLive(btn.dataset.upg);
            renderHubContent(); syncHud();
          } else { CyberAudio.errorBuzz(); showToast("💎 结晶不足", r.msg); }
        });
      });
    } else {
      elHubContent.innerHTML = `<div class="arch-list">${Story.ARCHIVE_FILES.map((f) => {
        const unlocked = sv.archives.includes(f.id);
        return `<div class="arch-card${unlocked ? "" : " locked"}">
          <div class="arch-head">${f.code} · ${unlocked ? f.title : "🔒 [加密档案未解锁]"}</div>
          <div class="arch-body">${unlocked ? f.body : `解锁条件：${f.unlockHint}`}</div>
        </div>`;
      }).join("")}</div>`;
    }
  }
  function applyMetaUpgradeLive(id) {
    if (!player) return;
    if (id === "maxHp") { player.maxHp += 1; player.hp += 1; }
    else if (id === "crit") { player.metaCritBonus += 0.08; }
    else if (id === "coins") { player.coins += 15; }
    else if (id === "revive") { player.revivesLeft = 1; }
    else if (id === "dzyVip") { hookApi.spawnDzyDrone(); }
  }

  // ── Run Summary / Ending Card ────────────────────────────
  function routeSummary() {
    return Object.entries(player.exploration || {}).map(([n, names]) =>
      "F" + n + " · " + names.join(" → ")).join("\n");
  }

  function choiceSummary() {
    const totals = Story.choiceTotals(player.choices);
    const line = player.choices.map(id => id.endsWith("_w") ? "智" : "怒").join(" → ");
    return line ? line + "　智慧 " + totals.wisdom + " · 愤怒 " + totals.fury : "";
  }

  function showRunCard(isVictory, preview = null) {
    if (gameOver) return;
    CyberAudio.setMood("normal");
    CyberAudio.setBgm("club");
    running = false; gameOver = true;
    updateCombatDisplay();
    floorPortal = null;
    clearKeys();
    dismissDialogs();
    elBossWrap.style.display = "none";
    elBossCutin.classList.remove("show");
    const bonusCrys = isVictory ? (player.rematch ? 120 : 60) : Math.max(8, (floor ? floor.floorNum * 10 : 10) + Math.floor(kills / 3));
    runCrystals += bonusCrys;
    if (isVictory) Story.unlockArchive("file_07");

    const totals = preview || Story.choiceTotals(player.choices);
    const end = isVictory
      ? Story.getEnding(totals.wisdom, totals.fury)
      : {
          badge: `⚡ 行动中断 // FLOOR ${floor ? floor.floorNum : 1}`,
          title: "傲慢 · 暂退酒吧整备",
          col: "#ff9b42",
          quote: "「这次算你们运气好。稍作整备，再回来拆了这里。」",
          epilogue: `你在 ${floor ? floor.biome.name : "新东京"} 留下了华丽的弹幕轨迹，已将本局搜集的原罪结晶带回用于永久强化！`,
        };

    Story.recordRun(score, isVictory, bonusCrys, isVictory ? end.id : null, player.rematch);
    $("rc-badge").textContent = (Story.practice ? "自由试玩 · 不计入存档 ｜ " : "") + end.badge;
    $("rc-badge").style.color = end.col;
    $("rc-title").textContent = end.title;
    $("rc-quote").textContent = end.quote;
    $("rc-epilogue").textContent = Story.practice ? "本次试玩的奖励与纪录仅供体验，正式冒险进度已保留。" : end.epilogue;
    $("rc-choices").textContent = [choiceSummary(), routeSummary(), activeRules(player),
      isVictory && !Story.practice ? "酒吧 · 权柄与结局可查看图鉴、设置新冒险规则" : ""].filter(Boolean).join("\n");
    const retryHint = !isVictory && curRoom?.lesson ? lessonRetryHint(player.lastHit || "") : "";
    $("rc-combat").textContent = [!isVictory && player.lastHit ? "最后受伤 · " + player.lastHit : "", retryHint, pets.length ? petSummary() : ""].filter(Boolean).join(" ｜ ");
    $("rc-score").textContent = String(score);
    $("rc-kills").textContent = String(kills);
    $("rc-floor").textContent = `F${floor ? floor.floorNum : 1}`;
    $("rc-crys").textContent = `+${runCrystals}💎`;
    $("btn-rc-retry").textContent = Story.practice && curRoom?.dockTrial ? "重试货站"
      : Story.practice && curRoom?.lesson ? "重试本房" : "再来一局";
    elRunCard.dataset.result = isVictory ? "win" : "loss";
    elRunCard.classList.add("show");
    updateGuidance();
    syncHud();
    return end.id;
  }

  let bossWarning = false;
  function bossDanger(boss) {
    const arena = boss.arena?.warning > 0 ?
      (boss.bossKind === "boss_skull" ? "移到红线之间" : "跳上平台或冲刺泄压") :
      cryoPillars.some(p => p.warn > 0) ? "避开冰柱" : "";
    return [bossArt.cue(boss), arena].filter(Boolean).join(" · ");
  }

  function updateCombatDisplay() {
    const fighting = !!curRoom && !curRoom.cleared && ["boss", "combat", "challenge"].includes(curRoom.type);
    const duel = fighting && curRoom.type === "boss";
    const hud = $("hud");
    hud.classList.toggle("fighting", fighting);
    hud.classList.toggle("duel", duel);
    const boss = duel && curRoom.enemies.find(e => e.type === "boss");
    bossWarning = !!(running && boss && bossDanger(boss));
    hud.classList.toggle("warning", bossWarning);
    CyberAudio.setWarning(bossWarning);
    const enraged = duel && curRoom.enemies.some(e => e.type === "boss" && e.hp <= e.maxHp * 0.5);
    CyberAudio.setMood(!fighting || gameOver ? "normal" : enraged ? "rage" :
      (duel || (player.hp <= 2 && !player.shield)) ? "danger" : "normal");
  }

  function updateRoomBgm() {
    if (!curRoom || !floor) return;
    if (curRoom.type === "boss" && !curRoom.cleared) CyberAudio.setBgm("boss");
    else if (curRoom.type === "start" || isClubRoom()) CyberAudio.setBgm("club");
    else CyberAudio.setBgm(floor.biome.id);
  }

  function showToast(title, desc) {
    elToastTitle.textContent = title; elToastDesc.textContent = desc;
    elToast.classList.add("show"); toastTimer = 2.6;
  }
  function showBossCutin(name, quote) {
    bossArt.portrait($("cutin-art"), IMGS, floor.biome.bossKind);
    elCutinBossName.textContent = name;
    const sub = elBossCutin.querySelector(".ct-s");
    if (sub && quote) sub.textContent = quote;
    elBossCutin.classList.add("show"); cutinTimer = 1.9;
  }

  function buildWeaponBar() {
    elWeaponBar.innerHTML = "";
    WEAPONS.forEach((wp, idx) => {
      const btn = document.createElement("button");
      btn.title = wp.name;
      btn.className = "wp-slot" + (player && player.weaponIdx === idx ? " active" : "");
      btn.appendChild(makeIconCanvas(wp.iconSheet, wp.iconIdx, 18));
      const sp = document.createElement("span"); sp.textContent = pad.active ? "[LB] "+wp.name : `[${wp.key}] ${wp.name}`;
      btn.appendChild(sp);
      btn.addEventListener("click", () => { if (canPlay()) selectWeapon(idx); });
      elWeaponBar.appendChild(btn);
    });
  }
  function selectWeapon(idx) {
    if (!player) return;
    pendingShot = parryWindow = 0;
    player.poseTime = player.muzzleFlash = 0;
    player.weaponIdx = (idx + WEAPONS.length) % WEAPONS.length;
    buildWeaponBar();
    const wp = WEAPONS[player.weaponIdx];
    showToast(`${wp.name} · ${touchState.enabled ? "大招" : pad.active ? "[Y]" : "[R]"} ${wp.skillName}`, wp.desc);
  }

  const hookApi = {
    get player() { return player; },
    addEgg() { eggs.push({ x: player.x - player.facing * 14, y: player.y - 12 }); syncHud(); },
    hatchAllEggs() { while (eggs.length > 0) hatchOneEgg(); },
    dropEggAtLastKill() { spawnLootDrop(lastKillPos.x, lastKillPos.y, "egg"); },
    addSawblade() { saws.push({ angle: saws.length * 2.1, r: 34 }); },
    spawnFirePool(x, y, life, dps) { firePools.push({ x, y: Math.min(FLOOR_Y, y), w: 30, life, dps, tick: 0 }); },
    empClearBullets(rad, dmg) {
      particles.push({ x: player.x, y: player.y - 24, vx: 0, vy: 0, life: 0.24, maxLife: 0.24, ringRad: rad, col: "#35e6ff" });
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        if (Math.hypot(enemyBullets[i].x - player.x, enemyBullets[i].y - (player.y - 24)) <= rad) { burstParticles(enemyBullets[i].x, enemyBullets[i].y, "#35e6ff", 4, 70); enemyBullets.splice(i, 1); }
      }
      for (const e of curRoom.enemies) if (Math.hypot(e.x - player.x, e.y - (player.y - 24)) <= rad) hitEnemy(e, dmg, "#35e6ff", 0, 0, 0, true);
      spawnLootDrop(player.x - 10, player.y - 14, "coin"); spawnLootDrop(player.x + 10, player.y - 14, "coin");
    },
    floatText(x, y, txt, col) { addFloatText(x, y, txt, col); },
    spawnDzyDrone() {
      if (dzyDrones.length < 3) {
        dzyDrones.push({ x: player.x - 24, y: player.y - 38, angle: dzyDrones.length * 2.1, cd: 0.4, quipCd: 3.5 });
      }
    },
    spawnExtraBullet(x, y, a, dmg, col) {
      bullets.push({ x, y, vx: Math.cos(a) * 245, vy: Math.sin(a) * 245, r: 2.5, dmg, col, rgb: [0.8, 0.6, 1.0], pierce: 0, hitIds: new Set(), life: 0.85 });
    },
  };

  function runHook(name, arg) {
    if (!player) return;
    for (const [id, lvl] of Object.entries(player.souvenirs)) if (lvl > 0 && BY_ID[id] && BY_ID[id][name]) BY_ID[id][name](arg, lvl);
  }
  function grantSouvenir(def) {
    if (maxed(def)) {
      player.coins += 6;
      showToast(def.name + "已满级", "重复纪念品已折换为 6 金币");
      syncHud();
      return;
    }
    player.souvenirs[def.id] = (player.souvenirs[def.id] || 0) + 1;
    if (def.onAcquire) def.onAcquire(hookApi, player.souvenirs[def.id]);
    CyberAudio.pickup(); burstParticles(player.x, player.y - 24, def.col, 24, 150);
    showToast(`${def.name} Lv.${player.souvenirs[def.id]}`, def.desc);
    syncHud();
  }

  const hasMark = id => player.choices.includes(id);
  const hasPhantom = () => hasMark("f4_w") || hasMark("f4_f");
  const dashCooldown = () => hasMark("f2_w") ? 0.86 : 0.66;
  const phantomX = () => Math.min(WALL_R - 12, Math.max(WALL_L + 12, player.x - player.facing * 28));
  const markTimers = ["counterTime", "landingSlow", "phantomSleep", "phantomCd", "mirrorCd"];

  function stepMarks(dt) {
    for (const key of markTimers) if (player[key] > 0) player[key] = Math.max(0, player[key] - dt);
    if (hasMark("f4_f") && !player.phantomSleep && !player.phantomCd && curRoom.enemies.length) {
      fireCompanion(phantomX(), player.y - 34, 26, "#ff60b4");
      player.phantomCd = 0.8;
    }
  }

  // Called only for incoming shots near the hero. Each shot can trigger a single response.
  function interceptShot(b) {
    const d = Math.hypot(b.x - player.x, b.y - (player.y - 24));
    if (d > 28) return false;
    if (player.dashTimer > 0 && !player.dashClaimed && (hasMark("f2_w") || hasMark("f2_f"))) {
      player.dashClaimed = true;
      CyberAudio.counter();
      if (hasMark("f2_w")) {
        player.shield = Math.min(player.maxShield, player.shield + 1);
        syncHud();
      } else player.counterTime = 3;
      addFloatText(player.x, player.y - 46, hasMark("f2_w") ? "擦弹 · 回盾" : "擦弹 · 增伤", "#ff9b42");
      return true;
    }
    if (!player.phantomSleep && !player.phantomCd && hasMark("f4_w")) {
      player.phantomCd = 2;
      addFloatText(b.x, b.y, "幻影格挡", "#ff60b4");
      return true;
    }
    if (!player.mirrorCd && (hasMark("f5_w") || hasMark("f5_f"))) {
      player.mirrorCd = hasMark("f5_w") ? 3 : 1.5;
      CyberAudio.counter();
      fireCompanion(b.x, b.y, 35, "#25ff99");
      addFloatText(b.x, b.y, "反射", "#25ff99");
      return true;
    }
    return false;
  }

  function gluttony() {
    return Story.POST_BOSS_STORIES[1].choices.find(ch => player.choices.includes(ch.reward))?.reward;
  }

  function heal(amount, heart = false) {
    const power = gluttony();
    if (heart && power === "f1_f") {
      const points = amount + (player.halfHeart || 0);
      player.halfHeart = points % 2;
      amount = Math.floor(points / 2);
      player.feastTime = 5;
      addFloatText(player.x, player.y - 58, "吞噬 · 增伤 50%", "#ff7a65");
    }
    const restored = Math.min(amount, player.maxHp - player.hp);
    player.hp += restored;
    if (restored) addFloatText(player.x, player.y - 42, "+" + restored + " ♥", "#ff1e97");
    if (power === "f1_w" && amount > restored) {
      const overflow = amount - restored;
      const gained = Math.min(player.maxShield - player.shield, overflow);
      player.shield += gained;
      // At the shield cap, bank one hit so a full-health player can still contest the cache.
      if (gained < overflow) player.ward = true;
      addFloatText(player.x, player.y - 58, gained ? "统御 · 护盾 +" + gained : "统御 · 额外护盾", "#35e6ff");
    }
  }

  function itemPrice(item) {
    return item.price + (item.kind !== "souvenir" && gluttony() === "f1_w" ? 2 : 0);
  }

  function addAlignment(kind, amount) {
    if (kind === "wisdom") {
      player.wisdom = Math.min(100, player.wisdom + amount);
      player.fury = Math.max(0, player.fury - amount * 0.4);
      addFloatText(player.x, player.y - 48, `✦智慧 +${amount}%`, "#35e6ff");
      if (player.wisdom >= 100) {
        player.wisdom = 0;
        const gift = [BY_ID.gravity_boots, BY_ID.homing, BY_ID.prism, BY_ID.shield_burst][Math.floor(Math.random() * 4)];
        player.shield = Math.min(player.maxShield, player.shield + 2);
        grantSouvenir(gift); showToast("✦ 雅典娜智慧降临！", `护盾 +2 并赐予神装【${gift.name}】！`);
      }
    } else {
      player.fury = Math.min(100, player.fury + amount);
      player.wisdom = Math.max(0, player.wisdom - amount * 0.4);
      addFloatText(player.x, player.y - 48, `🔥愤怒 +${amount}%`, "#ff1e56");
      if (player.fury >= 100) {
        player.fury = 0; grantSouvenir(BY_ID.devil_pact);
        showToast("🔥 阿瑞斯狂怒降临！", "血契激活：强化主武器伤害与分裂弹！");
      }
    }
    syncHud();
  }

  function dismissDialogs() {
    $("settings").hidden = true;
    CyberAudio.setDucked(false);
    vnActive = draftOpen = guideOpen = hubOpen = paused = false;
    $("pause-modal").hidden = true;
    vnChoices = vnOnDone = null;
    for (const el of [elVnBox, elVnChoices, elDraftModal, elGuideModal, elHubModal]) {
      el.classList.remove("show");
    }
  }

  function resetGame(initialFloor = 1, showStoryIntro = false) {
    pad.angle=0; pad.hasAimed=false;
    setBounds(null);
    clearKeys();
    dismissDialogs();
    elBossWrap.style.display = "none";
    elBossCutin.classList.remove("show");
    elFeverPill.classList.remove("show");
    time = 0; score = 0; kills = 0; combo = 1; comboTimer = 0; runCrystals = 0; combatClears = 0;
    shake = 0; hitstop = 0; gameOver = false; floorPortal = null;
    elRunCard.classList.remove("show");
    bullets = []; enemyBullets = []; slashes = []; beams = []; lightnings = []; firePools = []; blackHoles = [];
    bombs = []; bossBombs = []; shockwaves = []; cryoPillars = []; particles = []; shells = []; floatTexts = []; ghosts = [];
    eggs = []; pets = []; saws = []; dzyDrones = []; trail = [];

    const upg = Story.save.upgrades;
    const baseHp = 6 + (upg.maxHp || 0);
    player = {
      x: W * 0.5, y: FLOOR_Y, vx: 0, vy: 0, facing: 1,
      onGround: true, jumpsLeft: 2, maxJumps: 2, canFly: false,
      coyote: 0, jumpBuf: 0, dropTimer: 0,
      dashCd: 0, dashTimer: 0, dashDir: 1,
      skillCd: 0, skillMaxCd: 7.0, overdriveTimer: 0,
      invuln: 0, hurtFlash: 0, fireCd: 0, muzzleFlash: 0,
      hp: baseHp, maxHp: baseHp, shield: 2, maxShield: 6,
      coins: 15 + (upg.coins || 0) * 15, keys: 1, bombs: 3,
      wisdom: 0, fury: 0, choices: [],
      wealth: !Story.practice && Story.save.wealth, rematch: !Story.practice && Story.save.rematch,
      usage: WEAPONS.map(() => 0), weaponIdx: 0, animTime: 0, animState: "idle", aimAngle: 0,
      souvenirs: {}, vampCounter: 0, jukeboxUsed: false,
      dzyCoffeeBuff: false, metaCritBonus: (upg.crit || 0) * 0.08,
      revivesLeft: upg.revive || 0,
    };
    if (upg.dzyVip) hookApi.spawnDzyDrone();
    if (initialFloor) startFloor(initialFloor, showStoryIntro);
    buildWeaponBar();
    syncHud();
  }

  // Floor-entry snapshots contain values only. Restore item callbacks from the catalog.
  function saveFloorEntry() {
    if (Story.practice) return;
    const { floorNum, startKey, bossKey, rooms } = floor;
    const data = { version: 1, floorNum, startKey, bossKey, rooms: [...rooms],
      player, eggs, pets, saws, dzyDrones, score, kills, combatClears, combo, comboTimer,
      runCrystals, time, upgrades: Story.save.upgrades, claimed: [] };
    Story.save.checkpoint = JSON.parse(JSON.stringify(data, (key, value) =>
      key === "def" ? value.id : value));
    Story.persist();
  }

  function readFloorEntry() {
    const cp = Story.save.checkpoint;
    if (!cp) return null;
    try {
      const data = structuredClone(cp);
      const { floorNum, player: hero } = data;
      if (data.version !== 1 || !Number.isInteger(floorNum) || floorNum < 1 || floorNum > 6 ||
          !WEAPONS[hero.weaponIdx] || !(hero.hp > 0) || !hero.souvenirs || !data.upgrades ||
          ![data.eggs, data.pets, data.saws, data.dzyDrones, data.claimed, hero.choices].every(Array.isArray)) return null;
      if (hero.choices.some(id => typeof id !== "string")) return null;
      if (hero.exploration != null && (typeof hero.exploration !== "object" ||
          Object.values(hero.exploration).some(route => !Array.isArray(route) ||
            route.some(name => typeof name !== "string")))) return null;
      if (Story.UPGRADE_DEFS.some(({id, max}) => !Number.isInteger(data.upgrades[id]) ||
          data.upgrades[id] < 0 || data.upgrades[id] > max)) return null;
      const rooms = new Map(data.rooms);
      if (rooms.get(data.startKey)?.type !== "start" || rooms.get(data.bossKey)?.type !== "boss") return null;
      for (const [key, room] of rooms) {
        if (room.key !== key || ![room.platforms, room.movers, room.conveyors, room.crumblers,
            room.lasers, room.barricades, room.hazards, room.props, room.pickups, room.enemies,
            room.shopItems, room.pedestals].every(Array.isArray)) return null;
        const stage = room.stage;
        if (!CyberDungeon.matchesLesson(floorNum,room)) return null;
        const alley = floorNum === 1 && room.lesson === "intro";
        if (alley && (floorNum !== 1 || room.routeStep !== 1 || stage?.name !== "雨夜小巷" ||
            stage.width !== 800 || stage.ground !== 402 || !room.doors.U || !room.doors.R)) return null;
        if (stage && (room.type !== "combat" || ![800,1056].includes(stage.width) ||
            ![402,546,834].includes(stage.ground) ||
            (stage.banks && (!Array.isArray(stage.banks) || stage.banks.some(p =>
              !Number.isFinite(p.x) || !(p.w > 0 && p.w <= stage.width) || !(p.y >= 186 && p.y <= stage.ground)))) ||
            (stage.dock && !room.platforms.some(p=>p.solid && p.x===stage.dock.x &&
              p.y===stage.dock.y && p.w===stage.dock.w && stage.dock.h===14)) ||
            (stage.shaft && (stage.ground !== 834 || !room.movers.some(m => m.lift))) ||
            (stage.stairs && (!stage.canopy || !Array.isArray(stage.coins) ||
              stage.stairs.run !== 20 || stage.stairs.count !== 6 || stage.stairs.rise !== 12 || stage.stairs.x !== 576)) || !Array.isArray(stage.bridges) ||
            (stage.rings && !Array.isArray(stage.rings)) ||
            (stage.shutter && (!stage.kitchen || stage.shutter.x !== 116 || stage.shutter.y !== 186 ||
              stage.shutter.w !== 184 || !room.props.some(p=>p.kind==="lever"))) ||
            (!alley && !stage.pad && !stage.shutter && !(stage.dock && room.props.some(p=>p.kind==="locker"))) ||
            (stage.pad && (!Number.isFinite(stage.pad.x) || !Number.isFinite(stage.pad.y))) ||
            (room.doors.U && stage.north !== 186))) return null;
        if (room.props.some(p => (p.kind === "eggStand" && p.cost!==6) ||
          (p.kind === "lever" && !stage?.shutter) || (p.kind === "locker" && !stage?.dock))) return null;
      if (room.props.some(p => p.kind === "mirror" &&
            (!Number.isFinite(p.to?.x) || !Number.isFinite(p.to?.y)))) return null;
        if (Object.values(room.doors).some(key => key && !rooms.has(key))) return null;
        if (room.shortcut && (rooms.get(room.shortcut.skipped)?.routeStep !== 3 ||
            room.shortcut.cost !== 1)) return null;
        if (room.secretWall?.target && rooms.get(room.secretWall.target)?.type !== "secret") return null;
        for (const item of [...room.shopItems, ...room.pedestals]) {
          if (item.def) {
            if (!BY_ID[item.def]) return null;
            item.def = BY_ID[item.def];
          }
        }
        for (const prop of room.props) {
          if (prop.kind === "memory_term" && data.claimed.includes(room.key)) prop.used = true;
        }
      }
      data.rooms = rooms;
      return data;
    } catch {
      return null;
    }
  }

  function resumeFloor() {
    const cp = readFloorEntry();
    if (!cp || Story.practice) return;
    CyberAudio.unlock();
    resetGame(0);
    ({ player, eggs, pets, saws, dzyDrones, score, kills, combatClears, combo, comboTimer, runCrystals, time } = cp);
    if (!Array.isArray(player.usage) || player.usage.length !== WEAPONS.length ||
        player.usage.some(v => !Number.isSafeInteger(v) || v < 0)) player.usage = WEAPONS.map(() => 0);
    if (hasMark("f2_f") && player.maxShield === 6) {
      player.maxShield = 5;
      player.shield = Math.min(player.shield, 5);
    }
    // Older checkpoints allowed unlimited stacks. Preserve the loadout within the current caps.
    for (const def of SOUVENIRS) {
      if (player.souvenirs[def.id] > def.max) player.souvenirs[def.id] = def.max;
    }
    saws.length = Math.min(saws.length, BY_ID.orbital_saw.max);
    player.maxJumps = 2 + (player.souvenirs.thruster || 0);
    player.jumpsLeft = Math.min(player.jumpsLeft, player.maxJumps);
    const { floorNum, startKey, bossKey, rooms } = cp;
    floor = { floorNum, startKey, bossKey, rooms, biome: CyberDungeon.getBiome(floorNum) };
    for (const { id } of Story.UPGRADE_DEFS) {
      for (let i = cp.upgrades[id]; i < Story.save.upgrades[id]; i++) applyMetaUpgradeLive(id);
    }
    tutState = null;
    elOverlay.classList.add("hidden");
    running = true;
    enterRoom(startKey, null);
    buildWeaponBar();
    updateBiomeButtons();
    showToast("已恢复正式冒险", `F${floorNum} · ${floor.biome.name} 起点`);
  }

  // Persist the receipt and the credit together so replaying a floor cannot farm crystals.
  function creditOnce(source, amount) {
    const cp = Story.save.checkpoint;
    if (cp?.claimed.includes(source)) return false;
    runCrystals += amount;
    if (cp) {
      cp.claimed.push(source);
      cp.runCrystals = runCrystals;
    }
    Story.addCrystals(amount);
    return true;
  }

  function updateBiomeButtons() {
    if (btnF0) btnF0.classList.toggle("active", Boolean(floor && floor.floorNum === 0));
    for (let i = 1; i <= 6; i++) {
      const b = $(`btn-f${i}`);
      if (b) b.classList.toggle("active", Boolean(floor && floor.floorNum > 0 && ((floor.floorNum - 1) % 6) + 1 === i));
    }
  }

  function startFloor(floorNum, triggerStory = true, options = {}) {
    tutState = null;
    floor = generateFloor(floorNum, SOUVENIRS, {
      firstPass: !Story.save.defeated.includes(floorNum),
      guidedStart: triggerStory && !Story.practice,
      echo: Story.save.defeated.includes(floorNum - 1) || options.event === "echo", ...options,
    });
    if (Story.practice && player.exploration) delete player.exploration[floorNum];
    player.jukeboxUsed = false;
    player.jumpBuf = player.dropTimer = 0;
    player.onGround = true;
    clearKeys();
    floorPortal = null;
    enterRoom(floor.startKey, null);
    updateBiomeButtons();
    Story.unlockArchive(`file_0${Math.min(7, floorNum + 1)}`);
    if (floorNum > 1 || !triggerStory) saveFloorEntry();
    elToast.classList.remove("show");
    if (triggerStory) {
      if (floorNum === 1) {
        openStarterDraft();
      } else if (Story.DIALOGUES[`f${floorNum}_enter`]) {
        playDialogue(Story.DIALOGUES[`f${floorNum}_enter`], () => {
          if (Story.stored && !Story.practice) showToast("第 " + floorNum + " 层起点已保存", "下次可从本层起点继续。");
        });
      }
    }
  }

  function enterRoom(roomKey, fromDir) {
    const target = floor.rooms.get(roomKey);
    if (!target) return;
    if (!target.visited && floor.floorNum <= 2 && floor.floorNum > 0) {
      const stops = { echo: "回响", shop: "商店", treasure: "宝库", workshop: "工坊", shrine: "神殿", secret: "密室",
        arcade: "街机", piano: "音游", challenge: "试炼", boss: "领主" };
      const name = target.routeStep ? "战" + target.routeStep : stops[target.type];
      if (name) {
        player.exploration ??= {};
        (player.exploration[floor.floorNum] ??= []).push(name);
      }
    }
    setBounds(target.stage);
    combatFX.reset();
    backDoor = { L:"R", R:"L", U:"D", D:"U" }[fromDir] || null;
    routeIdle = 0;
    clearCombatInput();
    curRoom = target; curRoom.visited = true; roomFade = 0.24; hitstop = 0;
    solidDecks = target.platforms.filter(p=>p.solid);
    // Old floor-entry snapshots contain the roof coordinates, but no circuit.
    const dock = target.stage?.dock;
    if (dock && !dock.circuit) {
      dock.circuit = {
        padX:dock.x+61, padY:dock.y,
        nodes:[{x:418,y:dock.y-17}, {x:572,y:FLOOR_Y-17}, {x:765,y:dock.y-17}],
        fired:0, delay:null,
      };
    }
    aimBlocked = false;
    $("hud").classList.toggle("training", curRoom.type === "tutorial");
    defeat = null;
    elToast.classList.remove("show");
    updateCombatDisplay();
    $("stage-wrap").style.setProperty("--sin", floor.biome.accent1);
    $("boss-cue").textContent = "";
    player.treasury = floor.floorNum === 6 && (curRoom.type === "boss" || curRoom.lesson==="twist");
    bullets = []; enemyBullets = []; slashes = []; beams = []; lightnings = []; firePools = []; blackHoles = [];
    bombs = []; bossBombs = []; shockwaves = []; cryoPillars = []; shells = []; floatTexts = []; floorPortal = null;

    if (fromDir === "L") { player.x = WALL_R - 36; player.y = groundAt(player.x); }
    else if (fromDir === "R") { player.x = WALL_L + 36; player.y = groundAt(player.x); }
    else if (fromDir === "U") { player.x = W * 0.5; player.y = FLOOR_Y; }
    else if (fromDir === "D") { player.x = W * 0.5; player.y = target.stage?.north ?? 104; }
    else {
      // Older floor snapshots may have a door directly under the spawn.
      player.x = floor.floorNum === 1 && curRoom.type === "start" && curRoom.doors.D ? 198 : W * 0.5;
      player.y = FLOOR_Y;
    }
    // On a phone, leave the thumb pad clear on the first approach from the bar.
    if (touchState.enabled && (isFirstFight() || target.dockTrial || target.lesson==="intro") && !target.spawned && fromDir === "R") {
      const x = Math.round(view.w*.24);
      if (!target.barricades.some(b => x > b.x-12 && x < b.x+b.w+12)) {
        player.x = x;
        player.y = groundAt(x);
      }
    }
    // Keep the well bottom visible when arriving at either upper street.
    if (target.stage?.court && (fromDir==="L" || fromDir==="R")) view.y=H-view.h;
    // Spawn safety: brief entry i-frames & avoid spawning inside floor lava/spike hazards!
    player.invuln = Math.max(player.invuln, 0.75);
    if (Math.abs(player.y - FLOOR_Y) < 8 && curRoom.hazards.some((hz) => player.x > hz.x - 6 && player.x < hz.x + hz.w + 6)) {
      player.x = WALL_L + 48;
    }
    player.vx = 0; player.vy = 0; player.dashTimer = 0;
    player.dropTimer = 0; player.onGround = true; player.jumpsLeft = player.maxJumps;
    particles = []; ghosts = [];
    for (const pet of [...pets, ...dzyDrones]) { pet.x = player.x; pet.y = player.y - 28; }
    trackPlayer();
    trail = Array.from({ length: 60 }, () => ({ x: player.x, y: player.y - 12 }));

    // Restore Floor Portal if returning to an already-cleared Boss room (prevents soft-lock!)
    if (curRoom.type === "boss" && curRoom.cleared && floor.floorNum < 6) {
      floorPortal = { x: W * 0.5, y: FLOOR_Y };
    }

    if (curRoom.type === "piano" && curRoom.piano && !curRoom.piano.solved) {
      curRoom.piano.playingDemo = true;
      curRoom.piano.showIdx = 0;
      curRoom.piano.showTimer = 0.45;
      curRoom.piano.step = 0;
      showToast("🎹 霓虹音游踩键房！", "记住地板亮灯顺序，跳上去按顺序踩亮 4 个音符键拿大奖！");
    } else if (curRoom.type === "challenge" && curRoom.challenge && !curRoom.challenge.done && !curRoom.challenge.active) {
      showToast("可选试炼 · 连胜两波获得双倍奖励", "靠近试炼终端启动，也可以直接离开。");
    }

    if (curRoom.props.some(p => p.kind === "supply" && !p.used)) {
      showToast(touchState.enabled ? "争夺红心 · 7 秒内靠近点补给" : "争夺红心 · 7 秒内靠近"+actionHint(), "先拿红心，超时后敌人会吞食补给，生命 +35。");
    } else if (curRoom.type === "secret") {
      showToast("隐藏唱片库", "收集金币与纪念品，从原路返回。");
    }
    if (!curRoom.spawned && (curRoom.type === "combat" || curRoom.type === "boss")) {
      curRoom.spawned = true;
      spawnRoomEnemies(curRoom);
      if (curRoom.type === "boss" && Story.DIALOGUES[floor.biome.bossKind]) {
        playDialogue(Story.DIALOGUES[floor.biome.bossKind], () => {
          // A skipped introduction must not obscure the first telegraph.
          elBossCutin.classList.remove("show");
          elToast.classList.remove("show");
          cutinTimer = toastTimer = 0;
        });
        if (screenChapters("in"+floor.floorNum)) {
          elBossCutin.classList.remove("show");
          cutinTimer=0;
        }
      }
    }
    nextDoor = routeToBoss();
    updateGuidance();
    updateRoomBgm();
    drawMinimap(); syncHud();
  }

  const SIN_ROSTERS = {
    neon_bar: { pool: ["drone", "hopper", "turret", "drone"], filter: "" },
    reactor:  { pool: ["kamikaze", "shield", "hopper", "kamikaze"], filter: "sepia(0.95) hue-rotate(-32deg) saturate(3.1) brightness(1.06)" },
    cryo:     { pool: ["sniper", "mage", "turret", "sniper"], filter: "sepia(0.85) hue-rotate(155deg) saturate(2.6) brightness(1.16)" },
    lust:     { pool: ["lust_siren", "mage", "kamikaze", "lust_siren"], filter: "sepia(0.9) hue-rotate(290deg) saturate(3.0) brightness(1.08)" },
    envy:     { pool: ["envy_shade", "sniper", "shield", "envy_shade"], filter: "sepia(0.95) hue-rotate(82deg) saturate(2.9) brightness(1.08)" },
    astral:   { pool: ["mage", "shield", "sniper", "drone"], filter: "sepia(1) hue-rotate(8deg) saturate(3.2) brightness(1.14)" },
  };

  // Starting health by role. Room layout and waves still decide who appears.
  const vitality = {
    kamikaze: [36, 7], drone: [62, 13], hopper: [122, 23], turret: [213, 35],
    sniper: [112, 22], shield: [224, 34], lust_siren: [135, 26],
    envy_shade: [146, 28], mage: [126, 24],
  };
  const bossHealth = [2650, 3600, 4650, 5600, 6650, 13300];
  const bossPressure = [68, 84, 101, 116, 130, 142];
  let enemyUid = 1;
  // Lock the line before firing. The second wave adds one delayed pursuer.
  function spawnAlleyWave(room) {
    const side = player.x < view.x + view.w/2 ? 1 : -1;
    const post = room.reinforced ? player.x + side * Math.min(260, view.w*.42) : 414;
    const spawn = (type,x,r,cd) => {
      const hp = vitality[type][0];
      room.enemies.push({uid:enemyUid++, type, x, y:FLOOR_Y-r, r, hp, maxHp:hp, cd,
        sinId:floor.biome.id, vx:0, vy:0, flash:0, chill:0, stun:0, aimWarn:0, aimA:0});
    };
    spawn("sniper",post,14,1.65);
    if (room.reinforced) {
      spawn("hopper",player.x+side*150,13,2.2);
      addFloatText(post,FLOOR_Y-58,"最后一波","#ffdb83");
    }
  }

  // First-clear encounters use a short opening line and a staggered follow-up.
  // Keep upper guards on the shaft and a single real siren among the doubles.
  function lessonLineup(room) {
    const pairs = {
      reactor:[["shield"],["hopper","turret"],["kamikaze","shield","kamikaze","turret"]],
      cryo:[["sniper"],["sniper","hopper"]],
      lust:[["lust_siren"],["lust_siren","hopper"],["lust_siren","drone","mage"],["lust_siren","sniper","drone","hopper"]],
      envy:[["sniper"],["sniper","shield"],["envy_shade","sniper","drone"],["envy_shade","sniper","drone","hopper"]],
      astral:[["drone"],["drone","turret"]]
    };
    return pairs[room.stage.sector][room.routeStep-1] || room.stage.formation.slice(0,room.routeStep+1);
  }

  function spawnRoomEnemies(room, waveOverride = null) {
    const f = floor.floorNum;
    const b = floor.biome;
    const sinCfg = SIN_ROSTERS[b.id] || SIN_ROSTERS.neon_bar;
    if (room.type === "boss") {
      CyberAudio.bossSpawn();
      showBossCutin(`${b.bossName} MK-${f}`, b.bossQuote);
      room.enemies.push({
        uid: enemyUid++, type: "boss", bossKind: b.bossKind, sinId: b.id,
        x: W * 0.5, y: 82, vx: 58, vy: 0, r: 28,
        hp: bossHealth[f-1], maxHp: bossHealth[f-1], resilience: bossPressure[f-1], cd: f <= 2 ? 0.95 : 1.2, phase: 0, spin: 0,
        laserWarn: 0, laserAngle: 1.57, flash: 0, chill: 0, stun: 0,
      });
      const boss = room.enemies[0];
      boss.openingGuard = f >= 3;
      if (player.rematch) boss.hp = boss.maxHp = Math.round(boss.maxHp * 1.4);
      if (f === 5) boss.copy = favoriteWeapon();
      if (f === 6) {
        // The original side platforms can be bought back as a pair.
        room.lockedPlatforms = room.platforms.filter(p => p.y === 182);
        room.platforms = room.platforms.filter(p => p.y !== 182);
        room.props.push({ kind: "repair", x: 240, y: FLOOR_Y, hp: 999 });
        const copies = hasMark("f5_f") ? 2 : hasMark("f5_w") ? 1 : 0;
        for (let i = 0; i < copies; i++) {
          room.enemies.push({ uid: enemyUid++, type: "envy_shade", sinId: "envy", mirror: true,
            x: i ? W - 66 : 66, y: FLOOR_Y - 16, vx: 0, vy: 0, r: 15, facing: i ? -1 : 1,
            hp: 148, maxHp: 148, cd: 1.6, dashCd: 2, flash: 0, chill: 0, stun: 0 });
        }
      }
      const escortType = b.id === "lust" ? "lust_siren" : b.id === "envy" ? "envy_shade" : b.id === "reactor" ? "kamikaze" : "drone";
      for (const sx of [96, W - 96]) {
        const isNativeSin = escortType === "lust_siren" || escortType === "envy_shade";
        room.enemies.push({
          uid: enemyUid++, type: escortType, sinId: b.id,
          sinFilter: isNativeSin ? "" : sinCfg.filter,
          x: sx, y: escortType === "envy_shade" ? FLOOR_Y - 16 : 74,
          vx: 0, vy: 0, r: 14, facing: sx > W * 0.5 ? -1 : 1,
          hp: 36 + f * 11, maxHp: 36 + f * 11, cd: 1.3, dashCd: 1.8, flash: 0, chill: 0, stun: 0,
        });
      }
      return;
    }

    const stage = room.stage;
    if (f===1 && room.lesson === "intro") return spawnAlleyWave(room);
    const practice = f===1 && room.lesson === "practice";
    const lesson = stage?.sector && room.lesson;
    const lineup = lesson && lessonLineup(room);
    const roster = practice ? ["sniper","drone"] : stage?.formation || (!stage || b.id !== "neon_bar" ? sinCfg.pool
      : stage.kitchen ? ["drone","turret","hopper","turret"]
      : stage.canopy ? ["hopper","hopper","drone","drone"]
      : stage.court ? ["drone","drone","turret","turret"]
      : sinCfg.pool);
    const perches = room.stage ? room.platforms.filter(p => p.y >= FLOOR_Y-216 &&
        Math.abs(p.x+p.w/2-player.x) > 80 && (!stage.pad || Math.abs(p.x+p.w/2-stage.pad.x) > 32) &&
        !(p.y === room.stage.awning?.y && p.x+p.w/2 === room.stage.awning.x)) : room.platforms;
    if (stage?.sector) {
      // Keep firing positions clear of the new interactables and distribute
      // stationary enemies across ledges instead of stacking them.
      const posts=perches.filter(p=>!room.props.some(o=>o.y===p.y && Math.abs(o.x-p.x-p.w/2)<40));
      const separated=[];
      const gap=p=>Math.min(Math.hypot(p.x+p.w/2-player.x,p.y-player.y),
        ...separated.map(q=>Math.hypot(p.x+p.w/2-q.x-q.w/2,p.y-q.y)));
      while (posts.length) {
        const p=posts.sort((a,b)=>gap(b)-gap(a)).shift();
        separated.push(p);
      }
      if (separated.length) perches.splice(0,perches.length,...separated);
    }
    let perchIndex = 0;
    const count = lineup ? lineup.length : practice ? 2 : waveOverride ? (4 + waveOverride * 2) : Math.min(7, 3 + Math.min(4, f));
    for (let i = 0; i < count; i++) {
      const kind = lineup ? lineup[i] : roster[(i + room.dist) % roster.length];
      let side = i % 2 === 0 ? WALL_L + 58 + Math.random() * 84 : WALL_R - 58 - Math.random() * 84;
      if (room.stage && Math.abs(side-player.x) < 146) side += side < W/2 ? 135 : -135;
      if (room.stage && (isFirstFight() || room.dockTrial) && touchState.enabled && player.x < W/3)
        side = Math.max(side,player.x+146);
      const p = perches.length ? perches[(room.stage ? perchIndex : i) % perches.length] : room.platforms[i % room.platforms.length];
      if (kind === "turret" || kind === "sniper" || kind === "mage") perchIndex++;
      const [initial, growth] = vitality[kind] || vitality.mage;
      const hp = Math.round((initial + growth * (f-1)) * (waveOverride ? 1.25 : 1));
      const base = { uid: enemyUid++, hp, maxHp: hp, sinId: b.id, sinFilter: (kind === "lust_siren" || kind === "envy_shade") ? "" : sinCfg.filter, vx: 0, vy: 0, flash: 0, chill: 0, stun: 0 };
      if (kind === "drone") room.enemies.push({ ...base, type: "drone", x: side, y: 46 + Math.random() * 76, r: 14, cd: 1.0 + Math.random() });
      else if (kind === "hopper") room.enemies.push({ ...base, type: "hopper", x: side, y: FLOOR_Y - 14, r: 13, cd: 0.8 + Math.random() });
      else if (kind === "turret") room.enemies.push({ ...base, type: "turret", x: p ? p.x + p.w * 0.5 : side, y: p ? p.y - 16 : FLOOR_Y - 16, r: 16, cd: 1.4 });
      else if (kind === "kamikaze") room.enemies.push({ ...base, type: "kamikaze", x: side, y: 56 + Math.random() * 68, r: 13, cd: 0 });
      else if (kind === "sniper") room.enemies.push({ ...base, type: "sniper", x: p ? p.x + p.w * 0.5 : side, y: p ? p.y - 18 : FLOOR_Y - 18, r: 14, cd: 1.8, aimWarn: 0, aimA: 0 });
      else if (kind === "shield") room.enemies.push({ ...base, type: "shield", x: side, y: FLOOR_Y - 16, r: 15, facing: side > W * 0.5 ? -1 : 1, cd: 1.5 });
      else if (kind === "lust_siren") room.enemies.push({ ...base, type: "lust_siren", x: side, y: 48 + Math.random() * 76, r: 15, cd: 1.2 + Math.random() * 0.7 });
      else if (kind === "envy_shade") room.enemies.push({ ...base, type: "envy_shade", x: side, y: FLOOR_Y - 16, r: 15, facing: side > W * 0.5 ? -1 : 1, cd: 1.2 + Math.random() * 0.6, dashCd: 1.6 + Math.random() * 0.8 });
      else room.enemies.push({ ...base, type: "mage", x: p ? p.x + p.w * 0.5 : side, y: p ? p.y - 22 : 90, r: 15, cd: 1.5, tpCd: 3.2 });
    }
    if (room.stage) {
      for (const e of room.enemies) {
        if (["drone","lust_siren","kamikaze"].includes(e.type)) e.y += FLOOR_Y - 316;
        if (e.type === "hopper") {
          if (room.stage.dock && e.x > room.stage.dock.x-16 && e.x < room.stage.dock.x+room.stage.dock.w)
            e.x = room.stage.dock.x + room.stage.dock.w + 44;
          e.y = groundAt(e.x)-14;
        }
      }
    }
    if (stage?.sector) {
      // Stagger the two lines. Leave a safe approach from either entrance
      // and keep the first few seconds of flight away from the control.
      const ground=room.enemies.filter(e=>["hopper","shield","envy_shade"].includes(e.type));
      const air=room.enemies.filter(e=>["drone","kamikaze","lust_siren"].includes(e.type));
      for (const line of [ground,air]) line.forEach((e,i)=>{
        const t=(i+1)/(line.length+1);
        e.x=Math.round(W*(player.x>W/2 ? 1-t : t));
        if (Math.abs(e.x-player.x)<150) e.x=player.x+(e.x>player.x?150:-150);
        if (line===ground) {
          e.y=groundAt(e.x)-(e.type==="hopper"?14:16);
          e.facing=Math.sign(player.x-e.x)||1;
        } else {
          e.y=FLOOR_Y-274+(i%3)*54;
        }
        e.cd+=i*.14;
      });
    }
    if (stage?.dock) {
      // Two firing lanes. Keep the west approach open and the roof switch visible.
      const guard = room.enemies.find(e => e.type === "turret");
      if (guard) { guard.x=376; guard.y=stage.dock.y-16; }
      const runner = room.enemies.find(e => e.type === "hopper");
      if (runner && Math.abs(player.x-565)>145) { runner.x=565; runner.y=FLOOR_Y-14; }
    }
    // Crossfire above the kitchen belt. The well has a guard on each lip.
    if (stage?.kitchen || stage?.court) {
      const posts = stage.kitchen ? [[566,186],[480,258]] : [[177,330],[628,330]];
      room.enemies.filter(e=>e.type==="turret").forEach((e,i)=>{
        e.x=posts[i][0]; e.y=posts[i][1]-16; e.cd+=i*.85;
      });
    }
    if (room.stage?.shaft) {
      // Upper sentries wait for the player to reach the middle landing.
      let upper = 0;
      for (const e of room.enemies) if (e.type === "kamikaze" && upper < 2) {
        e.y = 254 + upper*84;
        e.x = upper++ ? 632 : 164;
        e.waitAbove = true;
      }
    }
    const elite = f <= 2 ? room.enemies.find(e => e.type === (f === 1 ? "drone" : "shield")) :
      room.enemies.find(e => ["mage", "sniper", "lust_siren", "envy_shade", "turret"].includes(e.type));
    if (practice) {
      const sniper = room.enemies.find(e => e.type === "sniper");
      sniper.x = 480;
      sniper.y = 258 - sniper.r;
      return;
    }
    if (lesson) {
      if (f===4) room.enemies.find(e=>e.type==="lust_siren").x=stage.width*.34;
      if (room.routeStep<=2) {
        for (const e of room.enemies) e.stun = room.routeStep===1 ? 1.2 : .45;
      }
      if (f===3 && room.lesson==="intro") {
        // The first shot crosses the wall before it melts, even from the far door.
        const sniper=room.enemies[0];
        sniper.x=560; sniper.y=244; sniper.stun=0; sniper.cd=1.65;
      }
      if (f===4 || f===5 || room.routeStep<=2) return;
    }
    if (elite) {
      elite.elite = f === 1 ? "饕餮领舞者" : f === 2 ? "熔炉重卫" : "精英 · " + enemyName(elite);
      elite.hp = elite.maxHp = Math.round((500 + (f-1)*140) * (waveOverride ? 1.25 : 1));
      elite.resilience = 62 + 7*(f-1);
      elite.cd = 1.45;
    }
  }

  // A short, visible second group keeps wide rooms from ending on the first
  // burst. Spawn on the open side of the camera, never across a blind drop.
  function callReinforcements() {
    if (!curRoom.stage || curRoom.type !== "combat" || curRoom.reinforced) return;
    curRoom.reinforced = true;
    const f = floor.floorNum;
    if (f===1 && curRoom.lesson === "intro") return spawnAlleyWave(curRoom);
    const practice = curRoom.lesson === "practice" || curRoom.lesson === "intro";
    const side = player.x < view.x + view.w/2 ? 1 : -1;
    const captain = ["hopper","drone","mage","lust_siren","envy_shade","drone"][f-1];
    const ground = captain === "hopper" || captain === "envy_shade";
    const types = [ground && FLOOR_Y > view.y + view.h ? "drone" : captain, "drone", "drone"];
    if (practice) types.pop();
    if (curRoom.lesson==="intro") types.pop();
    for (const [i,type] of types.entries()) {
      const x = Math.round(player.x + side * [248,167,328][i]);
      let y = type === "hopper" || type === "envy_shade" ? groundAt(x)-16 :
        Math.min(groundAt(x)-64, Math.max(view.y+70,player.y-[124,78,172][i]));
      for (const deck of solidDecks) {
        if (x>deck.x-16 && x<deck.x+deck.w+16 && y>deck.y-16 && y<deck.y+(deck.h??14)+16)
          y = deck.y-20;
      }
      const hp = practice ? vitality[type][0] + (f-1)*vitality[type][1] : i ? 45 + 8*f : 470 + 145*(f-1);
      const e = { uid:enemyUid++, type, x,y, hp,maxHp:hp, vx:0,vy:0,r:14, facing:-side,
        sinId:floor.biome.id, flash:0,chill:0,stun:.45,cd:1.2+i*.35,dashCd:1.8,tpCd:3.2 };
      if (!i && !practice) {
        e.elite = "增援 · " + enemyName(e);
        e.resilience = 59 + 6*(f-1);
      }
      curRoom.enemies.push(e);
      burstParticles(x,y,"#ffbf65",10,82);
    }
    addFloatText(curRoom.enemies[0].x,curRoom.enemies[0].y-40,"最后一波","#ffdb83");
  }

  const petKinds = [
    { kind: "shooter", name: "霓虹浮游炮", col: "#35e6ff", desc: "自动发射追踪激光", bonus: "追踪弹伤害 +50%" },
    { kind: "shield",  name: "光盾卫士",   col: "#ff1e97", desc: "环绕并拦截敌方弹幕", bonus: "拦截半径从 12 提升至 18" },
    { kind: "dragon",  name: "烈焰小龙",   col: "#ff7a33", desc: "喷吐高爆火球！", bonus: "火球直击伤害 +50%" },
    { kind: "cat",     name: "赛博招财猫", col: "#ffe36e", desc: "自动捡金币并额外产金！", bonus: "金币额外收益从 1 提升至 2" },
    { kind: "healer",  name: "治愈精灵",   col: "#7dffb3", desc: "每过 2 房掉落红心", bonus: "每清一间普通战斗房掉落红心" },
  ];
  function nextPet() {
    return petKinds.find(p => p.kind === eggs[0]?.reroll) || petKinds[pets.length % petKinds.length];
  }

  const paths = { volley: "追击 · 每 1.5 秒加发追踪弹", guard: "守护 · 每 2 间战斗房回 1 盾" };
  function petActions() {
    const box = $("pet-actions");
    box.replaceChildren();
    const add = (name, text, action) => {
      const button = document.createElement("button");
      button.className = "mini-btn";
      button.dataset.pet = name;
      button.textContent = text;
      button.onclick = () => {
        if (!paused || !box.contains(button)) return;
        action();
        syncHud();
        renderPause();
      };
      box.appendChild(button);
    };
    if (eggs.length && !eggs[0].reroll) {
      add("reroll", "免费重抽下一枚 · 限一次", () => {
        const choices = petKinds.filter(p => p !== nextPet());
        eggs[0].reroll = choices[Math.floor(Math.random() * choices.length)].kind;
      });
    }
    const lead = pets[0];
    if (lead && lead.bond >= 2 && !lead.path) {
      for (const [id, name] of Object.entries(paths)) {
        add(id, name, () => { lead.path = id; lead.pathTimer = 0; CyberAudio.relic(); });
      }
    }
  }

  function trainCompanion() {
    const lead = pets[0];
    if (!lead) return;
    if (!lead.path && (lead.bond || 0) < 2) {
      lead.bond = Math.min(2, (lead.bond || 0) + 1);
      if (lead.bond === 2) syncHud();
    } else if (lead.path === "guard" && ++lead.pathTimer >= 2) {
      lead.pathTimer = 0;
      player.shield = Math.min(player.maxShield, player.shield + 1);
      addFloatText(player.x, player.y - 47, "守护 · +1 盾", "#7dffb3");
      syncHud();
    }
  }

  function petSummary() {
    const evolved = pets.filter(pet => pet.evolved).length;
    return (pets[0]?.path ? paths[pets[0].path].split(" · ")[0] + "  ·  " : "") + "伙伴 " + pets.length + "  ·  强化 " + evolved + "  ·  直击伤害 " + (player.petDamage || 0) + "  ·  拦截 " + (player.petBlocks || 0);
  }

  function hatchOneEgg(evolved = false) {
    if (!eggs.length) return;
    const pick = nextPet();
    const eg = eggs.shift();
    pets.push({ ...pick, evolved, angle: pets.length * 1.9, x: eg.x, y: eg.y, cd: 0.4, roomsCount: 0 });
    CyberAudio.pickup(); burstParticles(eg.x, eg.y, pick.col, 20, 130);
    showToast((evolved ? "★ 强化孵化 · " : "🥚 即时孵化 · ") + pick.name,
      evolved ? pick.bonus : pick.desc);
    syncHud();
  }

  function burstParticles(x, y, col, count = 12, speed = 110) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, sp = (0.25 + Math.random() * 0.85) * speed;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.16 + Math.random() * 0.28, maxLife: 0.44, size: Math.random() < 0.35 ? 3 : 2, col });
    }
  }
  function addFloatText(x, y, text, col = "#fff", crit = false) {
    floatTexts.push({ x, y, text, col, crit, life: .72, vy: crit ? -44 : -26 });
  }
  function spawnLootDrop(x, y, guaranteed = null) {
    const kind = guaranteed || (Math.random() < 0.54 ? "coin" : Math.random() < 0.28 ? "heart" : Math.random() < 0.46 ? "egg" : Math.random() < 0.56 ? "bomb" : "key");
    const drop={ kind, x, y: y - 6, vx: (Math.random() - 0.5) * 92, vy: -125 - Math.random() * 55 };
    curRoom.pickups.push(drop);
    return drop;
  }

  // ── 6 Weapons + 6 [R] Active Skills ───────────────────────────────────────
  function spawnBulletHelper(x, y, a, speed, dmg, col, extra = {}) {
    const b = {
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      r: extra.r || 2.5, dmg, col,
      rgb: col === "#35e6ff" ? [0.22, 0.92, 1.0] : col === "#ffe36e" ? [1.0, 0.88, 0.4] : [1.0, 0.14, 0.62],
      pierce: extra.pierce || 0, hitIds: new Set(), life: extra.life || 1.5, ...extra,
    };
    if (curRoom.stage && !extra.life) b.life = Math.max(b.life, Math.hypot(W, H) / speed);
    runHook("onBulletSpawn", b);
    bullets.push(b);
  }

  function fireCompanion(x, y, damage, color, petShot = false) {
    const target = curRoom.enemies.find(e => e.hp > 0);
    if (!target) return;
    spawnBulletHelper(x, y, Math.atan2(target.y - y, target.x - x), 245, damage, color, { homing: 1, petShot, r: 3 });
  }

  // One precise return per swing. The rest of the nearby volley is still cut.
  function parryShot(b) {
    const dx=b.x-player.x, dy=b.y-(player.y-24);
    const speed=Math.hypot(b.vx,b.vy);
    if (!(parryWindow > 0 && speed > 0 && dx*dx+dy*dy <= 32*32 && dx*b.vx+dy*b.vy < 0)) return false;
    parryWindow = 0;
    const angle=Math.atan2(-b.vy,-b.vx);
    spawnBulletHelper(b.x,b.y,angle,Math.max(350,speed*1.65),18,"#8afff2",
      {r:4,life:1.35,reflected:true});
    player.bladeCharge=1.2;
    combatFX.hit(b.x,b.y,"#8afff2",true,Math.sign(-b.vx));
    CyberAudio.counter();
    addFloatText(player.x,player.y-55,"弹反","#8afff2");
    hitstop=Math.max(hitstop,.038);
    return true;
  }

  function fireActiveWeapon() {
    player.poseTime = .4;
    if (floor.floorNum && !curRoom.cleared) player.usage[player.weaponIdx]++;
    const wp = WEAPONS[player.weaponIdx], st = getStats(player, wp);
    const gx = player.x + player.facing * 6, gy = player.y - 24, a0 = player.aimAngle;
    const shotCtx = { extraBullets: 0, backShot: 0 };
    runHook("onFire", shotCtx);
    // Split shots share a growing damage budget, starting with the native pellet count.
    const count = wp.pellets || 1, extra = shotCtx.extraBullets;
    const budget = count + [0, 0.32, 0.55, 0.72, 0.85][Math.min(extra, 4)];
    const shotDmg = Math.max(1, Math.round(st.baseDmg * budget / (count + extra)));
    const sliced = [];
    const charged = wp.kind === "melee" && player.bladeCharge > 0;
    if (charged) player.bladeCharge = 0;
    const angles = shotCtx.backShot > 0 ? [a0, a0 + Math.PI] : [a0];

    for (const baseA of angles) {
      if (wp.kind === "melee") {
        slashes.push({ x: gx, y: gy, angle: baseA, radius: charged ? 62 : 46, life: 0.16, maxLife: 0.16, col: wp.col });
        shake = Math.max(shake, 3.0); CyberAudio.slash();
        // A target sliced at close range cannot also take every wave in this swing.
        if (baseA === a0) {
          parryWindow = .085;
          let cut = false;
          for (let i = enemyBullets.length - 1; i >= 0; i--) {
            const shot=enemyBullets[i];
            if (Math.hypot(shot.x-gx,shot.y-gy)>50) continue;
            if (!parryShot(shot)) {
              burstParticles(shot.x,shot.y,"#7dffb3",6,95);
              cut = true;
            }
            enemyBullets.splice(i,1);
            player.bladeCharge=1.2;
          }
          if (cut && parryWindow>0) addFloatText(gx,gy-24,"斩弹","#7dffb3");
          for (const e of curRoom.enemies) if (Math.hypot(e.x - gx, e.y - gy) <= (charged ? 62 : 46) + e.r) {
            sliced.push(e.uid);
            hitEnemy(e, st.baseDmg * (charged ? 1.45 : 1), wp.col, player.souvenirs.nova || 0, player.souvenirs.cryo || 0, player.souvenirs.chain_lightning || 0, true);
          }
          for (const p of curRoom.props) if (Math.hypot(p.x - gx, (p.y - 12) - gy) <= 48) hitProp(p, st.baseDmg);
          for (const br of curRoom.barricades) if (Math.hypot(br.x + br.w / 2 - gx, br.y + br.h / 2 - gy) <= 50) damageBarricade(br, st.baseDmg);
        }
        const nW = 1 + shotCtx.extraBullets;
        for (let i = 0; i < nW; i++) {
          const a = baseA + (i - (nW - 1) / 2) * 0.16;
          spawnBulletHelper(gx + Math.cos(a) * 14, gy + Math.sin(a) * 14, a, 275, Math.round(shotDmg * (charged ? 1.1 : 0.65)), "#7dffb3", { r: charged ? 7 : 4.5, pierce: 2, life: charged ? 1.25 : 0.85, hitIds: new Set(sliced) });
        }
      } else if (wp.kind === "blackhole") {
        const orb = { x: gx + Math.cos(baseA) * 12, y: gy + Math.sin(baseA) * 12,
          vx: Math.cos(baseA) * st.bulletSpeed, vy: Math.sin(baseA) * st.bulletSpeed,
          life: 2.6, dmg: st.baseDmg, tick: 0, r: 10, pull: 110 + extra * 18 };
        runHook("onBulletSpawn", orb);
        blackHoles.push(orb);
        shake = Math.max(shake, 3.8); CyberAudio.shootSingularity();
      } else if (wp.kind === "shotgun") {
        const pellets = (wp.pellets || 5) + shotCtx.extraBullets;
        for (let i = 0; i < pellets; i++) {
          const a = baseA + (i - (pellets - 1) / 2) * (wp.spread / Math.max(1, pellets - 1)) + (Math.random() - 0.5) * 0.05;
          spawnBulletHelper(gx + Math.cos(a) * 10, gy + Math.sin(a) * 10, a, st.bulletSpeed * (0.9 + Math.random() * 0.2), shotDmg, i % 2 ? "#ffe36e" : "#ff9b42", { r: 3.0, life: 0.65 });
        }
        player.vx -= Math.cos(baseA) * 55; player.muzzleFlash = 0.09; shake = Math.max(shake, 4.0); CyberAudio.shootShotgun();
      } else if (wp.kind === "guitar") {
        const total = 1 + shotCtx.extraBullets;
        for (let i = 0; i < total; i++) {
          const a = baseA + (i - (total - 1) / 2) * 0.16;
          spawnBulletHelper(gx + Math.cos(a) * 10, gy + Math.sin(a) * 10, a, st.bulletSpeed, shotDmg, i % 2 ? "#ff1e97" : "#ffe36e", { r: 4.2, pierce: wp.pierce, bouncesLeft: 2, isNote: true, chain: 1 });
        }
        player.muzzleFlash = 0.07; shake = Math.max(shake, 2.0); CyberAudio.shootGuitar();
      } else {
        const total = 1 + shotCtx.extraBullets;
        const step = Math.min(0.14, 0.34 / Math.max(1, (total - 1) * 0.5 + 1));
        for (let i = 0; i < total; i++) {
          const a = baseA + (i - (total - 1) / 2) * step + (Math.random() - 0.5) * wp.spread;
          const col = wp.kind === "railgun" ? "#ff1e97" : (i % 2 ? "#ff1e97" : "#35e6ff");
          spawnBulletHelper(gx + Math.cos(a) * 10, gy + Math.sin(a) * 10, a, st.bulletSpeed, shotDmg, col, { r: wp.kind === "railgun" ? 3.5 : 2.5, pierce: wp.pierce, isRail: wp.kind === "railgun" });
        }
        player.muzzleFlash = 0.07; shake = Math.max(shake, wp.kind === "railgun" ? 4.2 : 1.7);
        if (wp.kind === "railgun") CyberAudio.shootRail(); else CyberAudio.shootSmg();
        shells.push({ x: gx, y: gy, vx: -player.facing * (35 + Math.random() * 35), vy: -55 - Math.random() * 25, life: 0.9 });
      }
    }
  }

  function triggerWeaponSkill() {
    if (!running || !player || player.skillCd > 0) return;
    const wp = WEAPONS[player.weaponIdx], st = getStats(player, wp);
    player.skillMaxCd = wp.skillCd; player.skillCd = wp.skillCd;
    showToast(`⚡ ${touchState.enabled ? "大招" : pad.active ? "[Y]" : "[R]"} ${wp.skillName}!`, wp.skillDesc); shake = Math.max(shake, 7.5); CyberAudio.skillUlt();
    if (wp.id === "smg") { player.overdriveTimer = 3.2; CyberAudio.pickup(); burstParticles(player.x, player.y - 24, "#35e6ff", 24, 150); }
    else if (wp.id === "railgun") {
      const gx = player.x, gy = player.y - 24, a = player.aimAngle;
      beams.push({ x1: gx, y1: gy, x2: gx + Math.cos(a) * 520, y2: gy + Math.sin(a) * 520, col: "#35e6ff", life: 0.28, maxLife: 0.28, width: 12 });
      CyberAudio.explode();
      for (const e of curRoom.enemies) {
        const dx = e.x - gx, dy = e.y - gy;
        if (dx * Math.cos(a) + dy * Math.sin(a) > 0 && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) < e.r + 16) hitEnemy(e, st.baseDmg * 3, "#35e6ff", 1, 0, 1, true);
      }
    } else if (wp.id === "katana") {
      enemyBullets = []; CyberAudio.dash();
      for (const e of curRoom.enemies) { slashes.push({ x: e.x, y: e.y, angle: Math.random() * 6, radius: 34, life: 0.22, maxLife: 0.22, col: "#7dffb3" }); hitEnemy(e, tutState ? 68 : st.baseDmg * 1.25, "#7dffb3", 0, 0, 0, true); }
    } else if (wp.id === "shotgun") {
      CyberAudio.explode();
      for (let i = 0; i < 14; i++) spawnBulletHelper(player.x, player.y - 24, (i / 14) * Math.PI * 2, 260, st.baseDmg * 2, "#ff9b42", { r: 3.5, nova: 1, bouncesLeft: 1 });
    } else if (wp.id === "guitar") {
      CyberAudio.explode(); enemyBullets = [];
      particles.push({ x: player.x, y: player.y - 24, vx: 0, vy: 0, life: 0.30, maxLife: 0.30, ringRad: 220, col: "#ffe36e" });
      for (const e of curRoom.enemies) { e.stun = e.type === "boss" ? 0.3 : 2.0; hitEnemy(e, st.baseDmg * 2, "#ffe36e", 0, 0, 1, true); }
    } else if (wp.id === "blackhole") {
      if (blackHoles.length === 0) blackHoles.push({ ...(pad.active ? padPoint() : {x:mouse.x,y:mouse.y}), vx: 0, vy: 0, life: 0.05, dmg: st.baseDmg, tick: 0, r: 12 });
      for (const bh of blackHoles) explodeAt(bh.x, bh.y, 92, bh.dmg * 4, "#b86bff");
      blackHoles = [];
    }
  }

  function throwBomb() {
    if (!running || !player || player.bombs <= 0) return;
    player.bombs--; syncHud();
    const wall = curRoom.secretWall;
    if (wall?.target && !wall.opened && curRoom.cleared) {
      const wx = wall.side === "L" ? WALL_L : WALL_R;
      if (Math.abs(player.x - wx) < 64) {
        bombs.push({ x: wx + (wall.side === "L" ? 10 : -10), y: groundAt(wx) - 6, vx: 0, vy: 0, fuse: 0.5 });
        CyberAudio.jump(false);
        return;
      }
    }
    const a = player.aimAngle;
    bombs.push({ x: player.x, y: player.y - 24, vx: Math.cos(a) * 185, vy: Math.sin(a) * 155 - 70, fuse: 1.1 });
    CyberAudio.jump(false);
  }

  // Test the entire frame segment, including fast projectiles that cross the
  // thin roof between two updates. The floor and wall share the same bounds.
  function crossesRect(rect, x0, y0, x1, y1) {
    if (!rect) return false;
    const left = rect.x, right = left+rect.w, top = rect.y, bottom = top+(rect.h ?? 14);
    if (Math.max(y0,y1)<top || Math.min(y0,y1)>bottom ||
        Math.max(x0,x1)<left || Math.min(x0,x1)>right) return false;
    if (x0===x1 || y0===y1) return true;
    const a=(left-x0)/(x1-x0), b=(right-x0)/(x1-x0);
    const c=(top-y0)/(y1-y0), d=(bottom-y0)/(y1-y0);
    return Math.max(0,Math.min(a,b),Math.min(c,d)) <= Math.min(1,Math.max(a,b),Math.max(c,d));
  }

  function blockingDeck(x0,y0,x1,y1) {
    for (const deck of solidDecks) if (crossesRect(deck,x0,y0,x1,y1)) return deck;
  }

  // Auto aim should prefer targets on the same side of solid cover. If
  // everyone is hidden keep facing the nearest one and suggest moving.
  function touchTarget() {
    let best, nearest=Infinity, fallback, nearestAny=Infinity;
    const x=player.x, y=player.y-24;
    // Pushing against the striped panel is an explicit choice to open the tunnel.
    if (curRoom.stage?.dock && touchState.moveX) {
      const panel=curRoom.barricades.find(b=>b.panel && y>=b.y && y<=b.y+b.h);
      if (panel) {
        const dx=panel.x+panel.w/2-x;
        if (Math.abs(dx)<=panel.w/2+32 && Math.sign(dx)===touchState.moveX) {
          aimBlocked=false;
          return {x:x+dx,y};
        }
      }
    }
    for (const e of curRoom.enemies) {
      const d=Math.hypot(e.x-x,e.y-y);
      if (d < nearestAny) { fallback=e; nearestAny=d; }
      if (d >= nearest || blockingDeck(x,y,e.x,e.y)) continue;
      if (curRoom.barricades.some(br=>br.panel && crossesRect(br,x,y,e.x,e.y))) continue;
      best=e;
      nearest=d;
    }
    aimBlocked = !best && !!fallback;
    return best || fallback;
  }

  // A roof crossing arms the line once. Unlike a bomb, each pulse leaves
  // the player, loot, and the alternate tunnel entrance untouched.
  function stepDock(c,dt) {
    if (curRoom.cleared || c.fired===c.nodes.length) return;
    if (c.delay===null) {
      if (!player.onGround || player.y!==c.padY || Math.abs(player.x-c.padX)>32) return;
      c.delay=.16;
      CyberAudio.counter();
    }
    c.delay-=dt;
    if (c.delay>0) return;
    const {x,y}=c.nodes[c.fired++];
    c.delay+=.21;
    const radius=102;
    enemyBullets=enemyBullets.filter(b=>Math.hypot(b.x-x,b.y-y)>radius);
    for (const e of curRoom.enemies) {
      if (e.hp<=0 || Math.hypot(e.x-x,e.y-y)>radius+e.r) continue;
      hitEnemy(e,58,"#ffb348",0,0,0,true,Math.sign(e.x-x));
      e.stun=Math.max(e.stun||0,.52);
    }
    combatFX.burst(x,y,71,"#ff853b",3);
    burstParticles(x,y,"#ffcd62",18,166);
    particles.push({x,y,vx:0,vy:0,life:.23,maxLife:.23,ringRad:radius,col:"#ffb348"});
    CyberAudio.explode(c.fired===c.nodes.length ? 3 : 2);
    shake=Math.max(shake,4+c.fired);
  }

  function damageBarricade(br, dmg) {
    if (br.hp <= 0) return;
    br.hp -= dmg;
    burstParticles(br.x + br.w / 2, br.y + br.h / 2, "#35e6ff", 6, 80);
    if (br.hp <= 0) {
      CyberAudio.explode();
      combatFX.burst(br.x+br.w/2, br.y+br.h/2, 28, "#69e7ff");
      burstParticles(br.x + br.w / 2, br.y + br.h / 2, "#ffe36e", 16, 120);
      if (br.loot==="key") spawnLootDrop(br.x + br.w/2, br.y, "key").cacheKey=true;
      else if (br.cache) spawnLootDrop(br.x + br.w/2, br.y, "coin");
      else if (!br.panel && Math.random() < 0.6) spawnLootDrop(br.x + br.w / 2, br.y + br.h / 2, "coin");
      curRoom.barricades = curRoom.barricades.filter((item) => item !== br);
    }
  }

  function revealSecret(room) {
    const wall = room.secretWall;
    const secret = floor.rooms.get(wall.target);
    if (wall.opened || secret?.type !== "secret") return;
    wall.opened = true;
    room.doors[wall.side] = secret.key;
    secret.doors[wall.side === "L" ? "R" : "L"] = room.key;
    drawMinimap();
    CyberAudio.pickup();
    showToast("隐藏唱片库已开启", room.cleared ? "走进裂墙后的门领取奖励。" : "清房后走进裂墙后的门领取奖励。");
  }

  function explodeAt(x, y, rad = 60, dmg = 88, col = "#ff1e97") {
    shake = Math.max(shake, 8.5); hitstop = 0.04; CyberAudio.explode(2);
    combatFX.burst(x, y, Math.min(72, rad*.88), col, 3);
    burstParticles(x, y, col, 26, 175); burstParticles(x, y, "#ffe36e", 14, 130);
    particles.push({ x, y, vx: 0, vy: 0, life: 0.22, maxLife: 0.22, ringRad: rad, col });
    if (curRoom.secretWall && !curRoom.secretWall.opened) {
      const wx = curRoom.secretWall.side === "L" ? WALL_L : WALL_R;
      if (curRoom.secretWall.target) {
        if (Math.hypot(x - wx, y - (groundAt(wx) - 20)) < rad + 18) revealSecret(curRoom);
      } else if (Math.abs(x - wx) < rad + 18) {
        curRoom.secretWall.opened = true; CyberAudio.pickup();
        showToast("💎 发现隐藏密室！", "炸开裂纹墙，爆出秘藏金币与免费纪念品！");
        const dropX = curRoom.secretWall.side === "L" ? WALL_L + 38 : WALL_R - 38;
        for (let k = 0; k < 6; k++) spawnLootDrop(dropX, FLOOR_Y - 14, "coin");
        curRoom.pedestals.push({ x: dropX, y: FLOOR_Y, def: SOUVENIRS[Math.floor(Math.random() * SOUVENIRS.length)], bob: 0 });
      }
    }
    for (const e of curRoom.enemies) if (Math.hypot(e.x - x, e.y - y) <= rad + e.r) hitEnemy(e, dmg, "#ffe36e", 0, 0, 0, true);
    for (const br of [...curRoom.barricades]) if (Math.hypot(br.x + br.w / 2 - x, br.y + br.h / 2 - y) <= rad + 18) damageBarricade(br, 999);
    for (const p of [...curRoom.props]) {
      if (p.hp <= 0) continue;
      if (Math.hypot(p.x - x, (p.y - 12) - y) <= rad + 14) {
        if (p.kind === "chest" && p.locked && !p.opened) openChest(p, true);
        else hitProp(p, 999);
      }
    }
  }

  function hitProp(p, dmg) {
    if (p.kind === "crystal" && !p.used) {
      p.used = true; p.state = "fury"; burstParticles(p.x, p.y - 12, "#ff1e56", 18, 120); addAlignment("fury", 35); return;
    }
    if (p.kind !== "crate" && p.kind !== "barrel") return;
    p.hp -= dmg; burstParticles(p.x, p.y - 12, p.kind === "barrel" ? "#ff1e97" : "#35e6ff", 6, 75);
    if (p.hp <= 0) {
      if (p.kind === "barrel") explodeAt(p.x, p.y - 14, 66, 98, "#ff1e97");
      else { CyberAudio.hit(); burstParticles(p.x, p.y - 12, "#8a649c", 14, 100); if (Math.random() < 0.80) spawnLootDrop(p.x, p.y - 8); }
      curRoom.props = curRoom.props.filter((item) => item !== p);
    }
  }

  function openChest(chest, viaBomb = false) {
    if (chest.opened) return;
    if (chest.locked && !viaBomb) {
      if (player.keys <= 0) { showToast("🔒 需要 1 把金钥匙", pad.active ? "或按 B 扔炸弹直接炸开！" : "或按 G 扔炸弹直接炸开！"); return; }
      player.keys--;
    }
    chest.opened = true; chest.locked = false; CyberAudio.pickup();
    burstParticles(chest.x, chest.y - 16, "#ffe36e", 26, 150);
    for (let i = 0; i < 4; i++) spawnLootDrop(chest.x, chest.y - 12, "coin");
    spawnLootDrop(chest.x, chest.y - 14, "egg");
    curRoom.pedestals.push({ x: chest.x, y: chest.y - 26, def: SOUVENIRS[Math.floor(Math.random() * SOUVENIRS.length)], bob: 0 });
    showToast("🔓 霓虹宝箱开启！", "爆出金币、宠蛋与纪念品！"); syncHud();
  }

  // Limit early burst during the first arena warning or the F3–F6 opening attack.
  function arenaGuard(e) {
    return (e.arena?.first && e.arena.warning > 0) ||
      (e.type === "boss" && e.openingGuard && !e.opened);
  }
  // Integrate diminishing returns over recent raw damage, so splitting a
  // hit between companions, arcs and direct hits cannot bypass resilience.
  // Normal attacks below the threshold are unaffected. There is no invulnerability.
  function takeHit(e, damage) {
    if (e.hp <= 0) return 0;
    let dealt = arenaGuard(e) ? Math.max(1, Math.round(damage * 0.25)) : damage;
    if (e.resilience) {
      const k = e.resilience;
      const before = e.pressure || 0;
      e.pressure = before + dealt;
      const effective = x => x <= k ? x : k * (1 + (Math.pow(x/k, .14)-1) / .14);
      const value = effective(e.pressure) - effective(before) + (e.fraction || 0);
      dealt = Math.max(1, Math.round(value));
      e.fraction = Math.max(-.5, value-dealt);
    }
    const prev = e.hp;
    e.hp -= dealt;
    if (e.type === "boss" && e.hp > 0) {
      const segment = e.maxHp / 5;
      const crossed = Math.ceil(prev / segment) - Math.ceil(e.hp / segment);
      // No recurring timer or invulnerability on the boss. Damage crossing
      // a marked segment is rewarded once, even on a multi-hit attack.
      if (crossed > 0) restoreShield("破势", crossed);
    }
    e.flash = 0.11;
    return dealt;
  }

  function hitEnemy(e, dmg, col, novaLvl = 0, cryoLvl = 0, chainLvl = 0, bypassShield = false, bulletVx = 0) {
    if (e.hp <= 0) return;
    if (e.type === "shield" && e.aim == null && !bypassShield && bulletVx !== 0 && Math.sign(bulletVx) === -e.facing) {
      CyberAudio.bounce();
      if (e.sinId === "envy") {
        // F5 Envy Mirror Shield reflects an emerald shard back at PRIDE!
        const a = Math.atan2((player.y - 24) - e.y, player.x - e.x);
        enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x + e.facing * 14, y: e.y - 2, vx: Math.cos(a) * 165, vy: Math.sin(a) * 165, r: 3.5, col: "#25ff99" });
        burstParticles(e.x + e.facing * 12, e.y, "#25ff99", 8, 100);
        addFloatText(e.x, e.y - 20, "镜盾反弹!", "#25ff99");
      } else {
        burstParticles(e.x + e.facing * 12, e.y, "#35e6ff", 6, 90);
        addFloatText(e.x, e.y - 20, "BLOCKED!", "#35e6ff");
      }
      return;
    }
    const st = getStats(player, WEAPONS[player.weaponIdx]);
    const feverCrit = combo >= 10 ? 0.15 : 0;
    const isCrit = Math.random() < Math.min(0.95, st.critChance + feverCrit);
    const finalDmg = Math.round(dmg * (isCrit ? 1.85 : 1.0) * (cryoLvl > 0 && e.chill > 0 ? 1.25 : 1.0));
    const dealt = takeHit(e, finalDmg);
    const dir = Math.sign(bulletVx || e.x - player.x || 1);
    combatFX.hit(e.x - dir*e.r*.45, e.y, col, isCrit, dir);
    // Keep the target under the cursor during the first aiming lesson.
    if (!tutState && e.type !== "boss") {
      const kbDir = bulletVx !== 0 ? Math.sign(bulletVx) : Math.sign(e.x - player.x || 1);
      const impulse = e.elite ? 22 : (bypassShield ? 82 : 54);
      e.kbx = Math.max(-130, Math.min(130, (e.kbx || 0) + kbDir * impulse));
    }
    if (cryoLvl > 0) e.chill = Math.max(e.chill, 1.8 + cryoLvl * 0.6);
    if (isCrit) { CyberAudio.crit(); shake = Math.max(shake, 2.2); } else CyberAudio.hit();
    addFloatText(e.x + (Math.random() - 0.5) * 10, e.y - e.r - 4, isCrit ? `⚡${dealt}!` : `${dealt}`, isCrit ? "#ffe36e" : cryoLvl > 0 ? "#6be8ff" : col, isCrit);
    if (novaLvl > 0) {
      const rad = 30 + novaLvl * 14;
      if (e.hp > 0) combatFX.burst(e.x, e.y, Math.min(31,rad*.56), "#ff1e97");
      particles.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.16, maxLife: 0.16, ringRad: rad, col: "#ff1e97" });
      for (const oe of curRoom.enemies) if (oe !== e && Math.hypot(oe.x - e.x, oe.y - e.y) <= rad + oe.r) { takeHit(oe, Math.min(8 + novaLvl * 5, Math.ceil(finalDmg * .6))); }
    }
    if (chainLvl > 0) {
      let jumps = 0;
      for (const oe of curRoom.enemies) {
        if (oe !== e && jumps < 1 + chainLvl && Math.hypot(oe.x - e.x, oe.y - e.y) < 120) {
          jumps++; takeHit(oe, Math.ceil(finalDmg * 0.36));
          combatFX.hit(oe.x, oe.y, "#5ceeff");
          lightnings.push({ x1: e.x, y1: e.y, x2: oe.x, y2: oe.y, life: 0.14, col: "#5ceeff" });
        }
      }
    }
  }

  const enemyNames = {
    drone: "浮游机", hopper: "跳跃兽", turret: "炮台", shield: "重盾兵", sniper: "狙击手",
    mage: "瞬移法师", kamikaze: "自爆球", lust_siren: "魅惑蝶机", lust_clone: "魅影分身", envy_shade: "影魔",
  };
  function enemyName(e) {
    return e.elite || (e.type === "boss" ? floor.biome.bossName : enemyNames[e.type]) || "敌人";
  }
  function damagePlayer(amount, source) {
    if (tutState || player.invuln > 0 || gameOver) return;
    player.lastHit = source;
    if (player.wealth && player.coins > 0 && !player.ward) {
      const lost = Math.min(5, player.coins);
      player.coins -= lost;
      addFloatText(player.x, player.y - 60, "契约 −" + lost + " 金币", "#ffe36e");
    }
    player.invuln = curRoom?.type === "boss" ? 1.45 : 1.1; player.hurtFlash = 0.22; shake = Math.max(shake, 6.5); hitstop = 0.05; combo = 1;
    const blocked = player.ward || player.shield > 0;
    player.impactColor = blocked ? "#35e6ff" : "#ff285c";
    if (blocked) CyberAudio.shield(); else CyberAudio.hurt();
    burstParticles(player.x, player.y - 24, player.impactColor, 18, 130);
    runHook("onPlayerHurt", hookApi);
    if (player.ward) {
      player.ward = false;
      addFloatText(player.x, player.y - 46, "统御 · 格挡", "#35e6ff");
    } else if (player.shield > 0) { player.shield -= 1; addFloatText(player.x, player.y - 46, "SHIELD!", "#35e6ff"); }
    else { player.hp -= amount; addFloatText(player.x, player.y - 46, `-${amount}`, "#ff1e97"); }
    syncHud();
    if (player.hp <= 0) {
      if (player.revivesLeft > 0) {
        player.revivesLeft--;
        player.hp = player.maxHp;
        player.shield = Math.min(player.maxShield, player.shield + 2);
        player.invuln = 2.4;
        hookApi.empClearBullets(260, 80);
        CyberAudio.relic();
        showToast("⚡ 不屈频率 · 满血复活！", "「这点程度就想让我退场？太天真了。」——傲慢");
        syncHud(); return;
      }
      // Resolve lethal damage at the end of the step so a simultaneous final kill wins.
    }
  }

  // ── Interactions [E] ──────────────────────────────────────────────────────
  function shortcutAvailable() {
    const shortcut = curRoom.shortcut;
    return shortcut && curRoom.cleared && !floor.rooms.get(shortcut.skipped).cleared && !floor.rooms.get(floor.bossKey).visited;
  }

  const roomNames = {
    freight: "回程货梯", start: "起点", combat: "战斗室", boss: "领主室", workshop: "工坊", echo: "回响室",
    shop: "商店", treasure: "宝库", arcade: "街机厅", challenge: "试炼", piano: "音游室",
    shrine: "神殿", secret: "密室",
  };
  // Follow actual free door connections, even after detours or a minimap warp.
  let nextDoor = null, backDoor = null, routeIdle = 0;
  function routeToBoss() {
    const queue = [{ room: curRoom }], seen = new Set([curRoom.key]);
    for (const { room, first } of queue) {
      if (room.key === floor.bossKey) return first;
      for (const [side, key] of Object.entries(room.doors)) {
        if (!key || seen.has(key)) continue;
        seen.add(key);
        queue.push({ room: floor.rooms.get(key), first: first || side });
      }
    }
    return null;
  }

  function coinTrade(cost) {
    const before=Math.round(100*hoardBonus(player));
    const after=Math.round(100*hoardBonus({treasury:true,coins:player.coins-cost}));
    return "持币增伤 "+before+"%→"+after+"%";
  }

  function repairPreview() {
    if (player.coins<12) return "需 12 金币 · 可直接战斗";
    const shield=Math.min(2,player.maxShield-player.shield);
    return "12 金币修双台" + (shield ? " 盾+"+shield : "") + " · "+coinTrade(12);
  }

  function propAction(p) {
    switch (p.kind) {
      case "cameo_npc": {
        const name = (Story.CAMEOS[p.cameoId] || Story.CAMEOS.dzy).name;
        if (openingExit() && !p.gifted && p.cameoId === "dzy") return ["对话", "与 Dzy 对话 · 护盾 +1"];
        return ["对话", p.gifted ? "再和 " + name + " 聊聊" : "与 " + name + " 对话"];
      }
      case "memory_term": return !p.used && ["解密", "解密黑胶 · 结晶 +15"];
      case "jukebox": return ["点歌", player.jukeboxUsed ? "点歌" : "点歌 · 护盾 +1"];
      case "shortcut": return shortcutAvailable() && ["捷径", "直达领主 · 1 把钥匙"];
      case "valve": return !p.used && (curRoom.cleared ? ["回收","回收余热 · 护盾 +1"] : ["泄压","清弹定身 3 秒 · 放弃战后护盾"]);
      case "iceEgg": return !p.used && curRoom.stage.powered && ["解冻","解冻宠蛋 · 6 金币"];
      case "mirrorBox": return !p.used && (p.ready ? ["开箱","领取镜匣 · "+p.prize] : ["查看","镜匣已锁 · 先穿绿镜"]);
      case "vault": return !p.used && (curRoom.stage.rings.every(r=>r.used)
        ? ["领取", player.shield<player.maxShield ? "金库已开 · 免费护盾 +1" : "护盾已满 · 金币 +3"]
        : ["购买",player.treasury && player.coins>=4 && player.shield<player.maxShield ?
          "4 金币补盾 · "+coinTrade(4) : "护盾 +1 · 4 金币，点亮全部金环免费"]);
      case "mirror": return ["穿镜", p.to.y < p.y ? "穿镜到对面高台" : "穿镜返回地面"];
      case "supply": return !p.used && ["补给", "领取红心补给"];
      case "repair": return !p.used && !curRoom.cleared && ["修复", repairPreview()];
      case "echo": return !curRoom.gift && ["领取", "免费二选一 · " + echoGifts[p.gift]];
      case "workbench": return !curRoom.benchChoice && ["改装", "免费选一件 · " + (maxed(BY_ID[p.item]) ? "折换 6 金币" :
        ({ fire_trail:"冲刺和空中跳留火", arc_bounce:"撞墙弹射两次", egg_pack:"获得两枚宠蛋" }[p.item] || BY_ID[p.item].name))];
      case "challenge_term": return curRoom.challenge && !curRoom.challenge.active && !curRoom.challenge.done && ["试炼", "可选试炼 · 开启后锁门两波"];
      case "lever": return curRoom.stage.powered ? ["开帘","打开传菜窗 · 收起挡板"] : ["拉闸","放下防火帘 · 展开挡板"];
      case "meal": return !p.used && !curRoom.stage.powered && ["取餐",player.hp < player.maxHp ? "热汤 · 恢复 2 生命" : "热汤 · 满血时增加 1 护盾"];
      case "locker": return !p.opened && ["开柜",player.keys
        ? "1 把钥匙 · " + (maxed(BY_ID.arc_bounce) ? "6 金币" : "电弧弹射") + "＋接通桥面"
        : "缺 1 把钥匙 · 可稍后回来"];
      case "eggStand": return !p.used && curRoom.cleared && ["购买","宠蛋 ×1 · " + p.cost + " 金币"];
      case "chest": return !p.opened && ["开箱", player.keys ? "开箱 · 1 把钥匙" : "缺钥匙，可用炸弹炸开"];
      case "crystal": return !p.used && ["触碰", "触碰水晶 · 智慧 +35"];
      case "gacha": return p.playsLeft > 0 && ["扭蛋", "扭蛋 · " + p.cost + " 金币 · 剩 " + p.playsLeft + " 次"];
      case "athena":
      case "ares": {
        if (curRoom.offering) return null;
        const wise = p.kind === "athena", def = BY_ID[wise ? "chain_lightning" : "devil_pact"];
        return ["献祭", (wise ? "用 1 把钥匙换" : "用 1 点生命换") + (maxed(def) ? "6 金币" : def.name)];
      }
    }
  }

  // The keyboard, on-screen prompt and touch button resolve exactly the same action.
  // Exits take priority so entering a door cannot spend resources.
  function interactionTarget() {
    const distance = p => Math.hypot(player.x - p.x, player.y - p.y);
    if (floorPortal && tutState && distance(floorPortal) < 46)
      return { target: floorPortal, verb: "进入", text: tutState.label };
    if (floorPortal && floor.floorNum < 6 && distance(floorPortal) < 34)
      return { target: floorPortal, verb: "进入", text: "进入第 " + (floor.floorNum + 1) + " 层" };
    if (curRoom.cleared) {
      const side = curRoom.doors.U && atNorthDoor(player.x, player.y, curRoom.stage) ? "U"
        : !floorPortal && curRoom.doors.D && Math.hypot(player.x - W / 2, player.y - FLOOR_Y) < 36 ? "D" : null;
      if (side) {
        const target = floor.rooms.get(curRoom.doors[side]);
        return { target, side, verb: "进门", text: doorRole(side) + " " + arrows[side] + " 进入" + roomNames[target.type] };
      }
    }
    if (curRoom.piano && !curRoom.piano.solved && Math.hypot(player.x - 76, player.y - FLOOR_Y) < 38)
      return { target: curRoom.piano, verb: "重听", text: "重听旋律" };
    let nearest = Infinity, action = null;
    for (const p of curRoom.props) {
      const d = distance(p);
      if (d > 38 || d >= nearest) continue;
      const spec = propAction(p);
      if (!spec) continue;
      nearest = d;
      action = { target: p, verb: spec[0], text: spec[1] };
    }
    for (const item of curRoom.shopItems) {
      const d = distance(item);
      if (item.bought || d > 28 || d >= nearest) continue;
      nearest = d;
      const label = item.kind === "heart" && gluttony() === "f1_f" ? "生命+1 · 增伤" : item.label;
      const cost = itemPrice(item);
      const text = item.def && maxed(item.def) ? label + "已满级" :
        (player.coins < cost ? "金币不足 · " : "购买") + label + " · " + cost + " 金币 · 持有 " + player.coins;
      action = { target: item, verb: "购买", text, shop: true };
    }
    return action;
  }

  const prompt = $("action-prompt"), promptText = $("action-text");
  const touchFire = elTouchControls.querySelector('[data-act="fire"]');
  const touchAction = elTouchControls.querySelector('[data-act="interact"]');
  const goal = $("goal"), goalTitle = $("goal-title"), goalText = $("goal-text");
  let activeAction = null, pressedTarget = null;
  prompt.onpointerdown = () => { pressedTarget = activeAction?.target; };
  prompt.onclick = e => {
    const target = e.detail ? pressedTarget : activeAction?.target;
    prompt.blur();
    if (target && (touchState.enabled || !e.detail)) tryInteract(target);
    pressedTarget = null;
  };

  function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }

  const actionHint = () => pad.active ? "按 RB" : "按 E";
  const jumpHint = () => pad.active ? "按 A" : "按空格";
  function walkHint(left) {
    if (pad.active) return left ? "左摇杆向左" : "左摇杆向右";
    return left ? "按住 A" : "按住 D";
  }
  function fireHint(melee,touch) {
    if (pad.active) return melee ? "靠近后按住 RT" : "右摇杆瞄准，按住 RT";
    if (touch) return melee ? "靠近后按住挥刀" : "按住连射，自动瞄准";
    return melee ? "靠近后按住左键" : "瞄准敌人，按住左键";
  }

  function showGoal(title, text) {
    setText(goalTitle, title);
    setText(goalText, text);
  }

  function tutorialGoal(touch) {
    const lesson = !tutState.engaged ? "move" : floorPortal ? "interact" : "fire";
    if (elTouchControls.dataset.lesson !== lesson) elTouchControls.dataset.lesson = lesson;
    if (lesson === "move")
      return showGoal("操作练习 1/3 · 移动", touch ? "向右推左下角摇杆，走到绿旗" : walkHint(false)+" 走到绿旗");
    if (lesson === "fire") {
      const melee = WEAPONS[player.weaponIdx].kind === "melee";
      const attack = touch ? "按住「连射」自动瞄准" : pad.active ? "右摇杆对准靶机，按住 RT" : "对准靶机，按住鼠标左键";
      return showGoal("操作练习 2/3 · 击毁靶机 ×" + curRoom.enemies.length,
        melee ? (pad.active ? "按 LB 换回远程武器" : "按 1 换回远程武器") : attack);
    }
    const enter = touch ? "点「进入」" : actionHint();
    showGoal("操作练习 3/3 · " + tutState.label, activeAction ?
      enter + (touch ? "，也可以点传送门上方的提示" : " 进入传送门") : "走到右侧传送门旁，" + enter);
  }

  function isFirstFight() {
    return floor?.floorNum === 1 && curRoom?.routeStep === 1 && (!Story.practice || curRoom.lesson==="intro");
  }

  const firstDoor = $("first-door");
  function openingExit() {
    if (Story.practice || floor?.floorNum !== 1 || curRoom?.type !== "start" || !nextDoor) return null;
    const room = floor.rooms.get(curRoom.doors[nextDoor]);
    return room?.type === "combat" && !room.cleared ? room : null;
  }
  firstDoor.onclick = () => {
    const target = openingExit();
    if (!canPlay() || !target) return;
    firstDoor.blur();
    clearKeys();
    enterRoom(target.key, nextDoor);
  };

  function onAwning() {
    const awning = curRoom.stage?.awning;
    return awning && player.onGround && player.y === awning.y && Math.abs(player.x-awning.x) <= 32;
  }

  function switchHint() {
    if (curRoom.stage.shaft) return "启动货梯";
    if (floor.biome.id === "lust") return "清弹定身";
    if (floor.biome.id === "cryo") return "冻结断桥";
    if (curRoom.lasers.length) return "关闭激光";
    if (curRoom.hazards.length) return "封住陷阱";
    if (curRoom.stage.bridges.length) return "搭起捷径";
    if (curRoom.crumblers.length) return "固定断桥";
    return "领金币";
  }

  function powerStage() {
    const r = curRoom, stage = r.stage;
    const effect = switchHint();
    stage.powered = true;
    if (floor.biome.id === "lust") {
      enemyBullets = [];
      for (const e of r.enemies) e.stun = 2.5;
      particles.push({ x:stage.pad.x, y:stage.pad.y, life:.4, maxLife:.4, ringRad:360, col:"#ff6aaa" });
    }
    r.platforms.push(...stage.bridges);
    for (const p of r.crumblers)
      r.platforms.push({x:p.x, y:p.y, w:p.w, col:floor.biome.accent2});
    r.crumblers = [];
    r.lasers = [];
    stage.covers = r.hazards;
    r.hazards = [];
    if (stage.canopy) {
      heal(1);
      player.coins += stage.coins.length;
      stage.coins.length = 0;
      drawMinimap();
    } else player.coins += 3;
    if (stage.shaft) {
      const lift = r.movers.find(m => m.lift);
      lift.y = lift.prevY = stage.pad.y;
      lift.wait = 2;
    }
    CyberAudio.relic();
    burstParticles(stage.pad.x, stage.pad.y-5, "#ffe36e", 16, 70);
    addFloatText(player.x, player.y-56, stage.canopy ? "补给已取 · 雨棚展开" : (effect === "领金币" ? "" : effect + " · ") + "金币 +3", "#ffe36e");
    syncHud();
  }

  function landmark() {
    return curRoom.stage?.sector && curRoom.props.find(p=>p.landmark && !p.used);
  }

  function landmarkHint(p) {
    const side=p.x<W/2?"左":"右";
    switch (p.kind) {
      case "valve": return curRoom.cleared ? side+"侧余热可换护盾" : side+"侧阀门可定身敌人，留到战后换盾";
      case "iceEgg": return curRoom.stage.powered ? side+"侧冻蛋可花 6 金币解冻" : "先踩碎"+side+"侧薄冰救蛋，踩踏板会封冻";
      case "spotlight": return side+"侧追光站 1 秒，得金币和无敌";
      case "mirrorBox": return p.ready ? side+"侧镜匣已解锁" : "穿绿镜解锁"+side+"侧镜匣";
      case "vault": return curRoom.stage.rings.every(r=>r.used) ? side+"侧金库可免费领取" : "点亮全部金环，"+side+"侧金库免单";
    }
  }

  function takeLandmark(p) {
    let reward;
    if (p.kind==="valve" && !curRoom.cleared) {
      curRoom.heat=null;
      if (curRoom.lesson) curRoom.pulseIn=5;
      enemyBullets=[]; shockwaves=[];
      for (const e of curRoom.enemies) e.stun=Math.max(e.stun,3);
      reward="泄压 · 敌人定身 3 秒";
    } else if (p.kind==="mirrorBox") {
      if (!p.ready) return showToast("镜匣上锁","从任一侧穿镜即可解锁。");
      if (p.prize==="钥匙") {player.keys++;reward="钥匙 +1";}
      else if (p.prize==="宠蛋") {hookApi.addEgg();reward="宠蛋 +1";}
      else {player.coins+=5;reward="金币 +5";}
    } else if (p.kind==="spotlight") {
      player.invuln=Math.max(player.invuln,4);
      player.coins+=3;
      reward="无敌 4 秒 · 金币 +3";
    } else if (p.kind==="iceEgg") {
      const cost=curRoom.stage.powered?6:0;
      if (player.coins<cost) return showToast("解冻需要 6 金币","可以从暂停菜单返回这里。");
      player.coins-=cost;
      hookApi.addEgg();
      reward="宠蛋 +1";
    } else {
      const free=p.kind==="vault" && curRoom.stage.rings.every(r=>r.used);
      const cost=p.kind==="vault" && !free ? 4 : 0;
      if (player.shield>=player.maxShield) {
        if (!free) return showToast("护盾已满","补给会留在这里。");
        player.coins+=3; reward="金币 +3";
      } else {
        if (player.coins<cost) return showToast("金币不足","点亮全部金环即可免单。");
        player.coins-=cost; player.shield++; reward="护盾 +1";
      }
    }
    p.used=true;
    CyberAudio.pickup();
    addFloatText(player.x,player.y-54,reward,"#ffe36e");
    burstParticles(p.x,p.y-16,"#ffe36e",14,65);
    syncHud(); drawMinimap(); updateGuidance();
  }

  function lessonRetryHint(hit) {
    if (hit.includes("过热")) return "在橙区冲刺泄压，或跳到高台";
    if (hit.includes("冰柱")) return "先离开竖线，再用冰墙挡弹";
    if (hit.includes("地刺") || hit.includes("熔岩")) return "可踩金色踏板封住地面陷阱";
    if (hit.includes("嫉妒 · ")) return "绿线锁定后穿镜换位";
    if (hit.includes("弹幕")) {
      if (floor.floorNum===1) return "等子弹靠近再起跳";
      if (floor.floorNum===4) return "追光中站稳一秒可获得无敌";
      if (floor.floorNum===6) return "点亮全部金环，免费补盾";
    }
    return "";
  }

  function bossPreview() {
    switch (floor.floorNum) {
      case 1: return "半血后站在竖线之间";
      case 2: return "橙区冲刺泄压，也能跳上平台";
      case 3: return "避开冰柱，成墙后挡弹";
      case 4: return "有地面倒影的才是真身";
      case 5: return "影魔将复制" + WEAPONS[favoriteWeapon()].name;
      case 6: return "持币增伤或花 12 金币修双台";
    }
  }

  function lessonCue(touch) {
    const r=curRoom, s=r.stage, intro=r.lesson==="intro";
    if (s.sector==="reactor" && r.heat)
      return (intro ? "演示 · " : "") + (touch ? "橙区点冲刺泄压，或跳离" : pad.active ? "橙区按 LT 泄压，或跳离" : "橙区按 Shift 泄压，或跳离");
    if (s.sector==="cryo" && cryoPillars.length) {
      if (cryoPillars.some(p=>p.cover>0)) return "贴近地面，躲到蓝墙后挡弹";
      return intro ? "演示 · 冰柱落下后变成掩体" : "先离开蓝色竖线，等冰柱变成墙";
    }
    if (s.sector==="lust" && r.enemies.some(e=>e.type==="lust_siren")) {
      if (r.lesson==="master") return "看倒影找真身 · 追光里站稳 1 秒可无敌";
      if (r.lesson==="twist") return "追光会换位 · 攻击有倒影的真身";
      return intro ? "看她脚下的粉色倒影，锁定真身" : "没有倒影的是幻象 · 攻击有倒影的目标";
    }
    if (s.sector==="envy") {
      const copying=r.enemies.find(e=>e.copyAngle!=null);
      if (copying) return "避开复制攻击 · "+WEAPONS[copying.copy].name;
      if (landmark() && !landmark().ready) return intro ?
        (touch ? "靠近绿镜点「穿镜」，解锁镜匣" : "靠近绿镜"+actionHint()+" 换位，解锁镜匣") :
        "穿绿镜换位避开射线，出镜短暂无敌";
    }
    if (s.sector==="astral") {
      const left=s.rings.filter(ring=>!ring.used).length;
      if (left && intro) return "跳进金环恢复空跳 · 落地可重试";
      if (r.lesson==="twist") return "持币增伤 +" + Math.round(100*hoardBonus(player)) + "% · 每 10 枚加 5%，上限 20%";
      if (left && landmark()) return "还剩 "+left+" 道金环 · 全亮免费补盾，也可花 4 金币";
    }
    return "";
  }

  function stepLesson(dt) {
    const r=curRoom, s=r.stage;
    if (s.sector==="lust" && r.lesson==="twist") {
      const light=landmark();
      if (!light?.stops || light.hold>0 || (player.onGround && player.y===light.y && Math.abs(player.x-light.x)<=26)) return;
      light.moveIn=(light.moveIn ?? 4)-dt;
      if (light.moveIn<=0) {
        // Both posts are permanent platforms in 追光长廊. Never move mid-claim.
        light.x=light.x===light.stops[0] ? light.stops[1] : light.stops[0];
        light.moveIn=4;
        burstParticles(light.x,light.y-8,"#ff93be",12,32);
      }
      return;
    }
    if (s.sector!=="reactor" && s.sector!=="cryo") return;
    const demo=r.lesson==="intro";
    const heat=r.heat;
    if (heat) {
      const zone=heat.zones[0];
      const inside=player.x>=zone.x && player.x<=zone.x+zone.w && player.y>zone.y;
      if (inside && player.dashTimer>0) {
        r.heat=null;
        addFloatText(player.x,player.y-48,"泄压成功","#90ffbd");
        return;
      }
      if (heat.warning>0) heat.warning-=dt;
      else {
        if (inside && !demo) damagePlayer(1,"暴怒 · 地板过热");
        if ((heat.active-=dt)<=0) r.heat=null;
      }
      return;
    }
    if (demo && r.demonstrated) return;
    r.pulseIn=(r.pulseIn ?? (demo ? .35 : 1.2))-dt;
    if (r.pulseIn>0 || player.y<FLOOR_Y-148 || view.y+view.h<FLOOR_Y) return;
    r.pulseIn=4.2;
    r.demonstrated=true;
    if (s.sector==="reactor") {
      const width=r.lesson==="twist" ? 202 : 132;
      const x=Math.max(WALL_L,Math.min(WALL_R-width,player.x-width/2));
      r.heat={zones:[{x,y:FLOOR_Y-32,w:width,h:32}],warning:1.1,active:1.1,color:"#ff9b42"};
    } else {
      const x=Math.max(WALL_L+45,Math.min(WALL_R-45,player.x+(demo ? 84 : 0)));
      cryoPillars.push({x,warn:1.05,active:.42,demo});
    }
  }

  function drawLessonReflections() {
    const r=curRoom;
    for (const e of r.enemies) {
      if (e.type!=="lust_siren" || outsideView(e)) continue;
      const x=Math.round(e.x), y=Math.round(e.y);
      // A double is visual only. It never attracts auto-aim or locks an exit.
      if (r.lesson!=="intro") {
        const twin=Math.round(view.x+view.w-(x-view.x));

        ctx.save();
        ctx.globalAlpha=Math.min(.88,Math.max(0,(Math.abs(twin-x)-48)/60));
        ctx.drawImage(IMGS.minionLust,0,0,128,128,twin-32,y-32,64,64);
        ctx.restore();
      }
      // Use the nearest visible landing in the tower if the floor is off screen.
      let base=groundAt(x);
      if (base>view.y+view.h-12) {
        const deck=r.platforms.find(p=>p.x<=x && p.x+p.w>=x && p.y>y+30 && p.y<view.y+view.h-8);
        base=deck?.y ?? Math.round(view.y+view.h-18);
      }
      ctx.save();
      // Project above the floor lip so opaque masonry and the thumb controls
      // do not swallow the identifying mark.
      if (touchState.enabled && (x-view.x<view.w*.18 || x-view.x>view.w*.78))
        base=Math.min(base,view.y+view.h*.55);
      ctx.translate(x,Math.max(y+48,base-2));
      ctx.scale(1,-1);
      ctx.globalAlpha=.8;
      ctx.drawImage(IMGS.minionLust,0,0,128,128,-27,2,54,21);
      ctx.fillStyle="#ff76b9"; ctx.fillRect(-23,0,46,2);
      ctx.fillStyle="#fff2d4"; ctx.fillRect(-3,-3,6,3);ctx.fillRect(-1,-6,2,3);
      ctx.restore();
    }
  }

  function roomGoal(touch) {
    const wave = curRoom.stage && curRoom.type === "combat" && !curRoom.cleared ? (curRoom.reinforced ? " · 2/2" : " · 1/2") + " · 剩 " + curRoom.enemies.length : "";
    const firstClear = isFirstFight() && curRoom.cleared;
    const title = firstClear ? "首战完成" : (Story.practice ? "试玩 · " : "") + "F" + floor.floorNum + " · " + (curRoom.stage?.name || roomNames[curRoom.type] || "探索") + wave;
    if (openingExit()) {
      const walk = { R: touch ? "摇杆向右" : walkHint(false), L: touch ? "摇杆向左" : walkHint(true) }[nextDoor];
      return showGoal("F1 · 暴食街 ｜ 击败暴食领主", walk ?
        walk + " 走进" + (nextDoor === "R" ? "右" : "左") + (pad.active ? "门" : "门，或点「进入首战」") : pad.active ? "跟随绿色箭头进入首战" : "点击「进入首战」开始战斗");
    }
    if (floorPortal) {
      const route = guideRoute(touch);
      const count = curRoom.pedestals.length;
      return showGoal("本层完成 ｜ " + route.name, route.text + (count ? " · 战利品可选 ×" + count : ""));
    }
    if (!curRoom.cleared) {
      if (curRoom.type === "challenge")
        return showGoal(title + " · 第 " + curRoom.challenge.wave + "/2 波", "剩 " + curRoom.enemies.length + " 名敌人 · 清完两波开门");
      if (onAwning()) return showGoal(title, touch ? "招牌弹跳 · 点跳跃直上屋顶" : "招牌弹跳 · 按空格直上屋顶");
      const circuit = curRoom.stage?.dock?.circuit;
      if (circuit?.delay!=null && circuit.fired<circuit.nodes.length)
        return showGoal(title,"连锁爆破 · 清除沿途弹幕");
      if (circuit && circuit.delay===null && (!isFirstFight() || player.usage.some(Boolean)) &&
          player.x < circuit.padX+130 && player.y>=circuit.padY-106 && !curRoom.reinforced &&
          curRoom.enemies.some(e=>!outsideView(e))) {
        const jump = touch ? "点跳跃" : jumpHint();
        const label = isFirstFight() ? "首战 · 清完两波开门" : title;
        if (player.x<145 && player.onGround) return showGoal(label,"向右走，靠近条纹侧板后"+jump);
        if (player.y===circuit.padY && player.onGround)
          return showGoal(label,(player.x>circuit.padX ? "← 向左" : "向右 →")+" 踩黄板引爆");
        if (player.x>circuit.padX && player.y>circuit.padY)
          return showGoal(label,"货台下能挡弹 · 从右侧绕出");
        return showGoal(label,curRoom.barricades.some(b=>b.panel)
          ? "向右"+jump+"踩黄板，或打穿侧板" : "登上货台踩黄板，可引爆三段电路");
      }
      if (isFirstFight()) {
        const melee = WEAPONS[player.weaponIdx].kind === "melee";
        const attack = fireHint(melee,touch);
        const waveTitle = "首战 · " + (curRoom.reinforced ? "最后一波" : "第一波") + " · 剩 " + curRoom.enemies.length + " 名敌人";
        if (curRoom.enemies.length && curRoom.enemies.every(outsideView))
          return showGoal(waveTitle, "跟随红箭头找敌人，消灭两波开门");
        if (touch && aimBlocked) return showGoal(waveTitle, "前方有掩体 · 跳起或绕到另一侧");
        if (curRoom.lesson === "intro") {
          const warning = curRoom.enemies.some(e => e.aimWarn) || enemyBullets.some(b => (player.x-b.x)*b.vx > 0);
          const cue = warning ? (touch ? "子弹靠近时点跳跃" : "子弹靠近时"+jumpHint()) :
            curRoom.enemies.some(e => e.type === "hopper") ? "先避开跳怪" : "清完两波开门";
          return showGoal("首战 · 雨夜小巷 · " + (curRoom.reinforced ? "2/2" : "1/2"), attack + " · " + cue);
        }
        if (!curRoom.reinforced) return showGoal(waveTitle, attack + " · 清完两波开门");
        return showGoal(waveTitle, player.skillCd <= 0 ?
          (touch ? "点「大招」消灭最后一波" : pad.active ? "按 Y 放大招，消灭最后一波" : "按 R 放大招，消灭最后一波") :
          (touch ? (melee ? "冲刺后挥刀 · 迎弹反击" : "点冲刺躲弹，按住连射") : pad.active ? "LT 冲刺躲弹，按住 RT 攻击" : "Shift 冲刺躲弹，按住左键攻击"));
      }
      if (curRoom.stage && !curRoom.stage.shaft && curRoom.enemies.length && curRoom.enemies.every(outsideView))
        return showGoal(title, "跟随红箭头找敌人，消灭后开门");
      if (touch && aimBlocked && solidDecks.length)
        return showGoal(title, curRoom.stage.dock ? "货台挡住了目标 · 跳上台面或绕到另一侧"
          : curRoom.stage.kitchen ? "餐台挡住了目标 · 从左边跳上窗口" : "目标在掩体后 · 换到另一层再攻击");
      if (curRoom.dockTrial && WEAPONS[player.weaponIdx].kind==="melee")
        return showGoal(title,touch ? "近身点挥刀弹反 · 冲刺强化下一刀" : pad.active ? "近身按 RT 弹反 · LT 冲刺强化下一刀" : "近身点左键弹反 · 冲刺强化下一刀");
      if (curRoom.stage?.dock && curRoom.barricades.some(b=>b.panel))
        return showGoal(title, "消灭敌人开门 · 跳上货台，或击碎黄黑侧板穿行");
      if (curRoom.stage?.court && curRoom.barricades.some(b=>b.cache))
        return showGoal(title, curRoom.barricades.some(b=>b.loot==="key")
          ? "清除两侧守卫 · 井底有钥匙，条纹招牌可弹回" : "消灭敌人开门 · 井底有金币箱");
      if (curRoom.stage?.shutter)
        return showGoal(title, curRoom.stage.powered ? "挡板拦住上方和右侧来弹 · 开帘可取餐" : "消灭敌人开门 · 左侧窗口拉闸挡弹");
      if (curRoom.stage?.kitchen && !curRoom.stage.powered)
        return showGoal(title, "消灭敌人开门 · 传送带向左，金色踏板展开上层走道");
      if (curRoom.stage?.canopy && !curRoom.stage.powered)
        return showGoal(title, "消灭敌人开门 · 上屋顶拿补给可展开雨棚挡弹");
      const cue = curRoom.lesson && curRoom.stage?.sector && lessonCue(touch);
      if (cue) return showGoal(title,cue);
      if (curRoom.stage?.shaft) {
        const valve=landmark();
        if (valve && Math.hypot(player.x-valve.x,player.y-valve.y)<150)
          return showGoal(title,"清敌开门 · "+landmarkHint(valve));
        if (curRoom.stage.powered && Math.abs(player.y-curRoom.stage.pad.y)<8 && player.x>560)
          return showGoal(title, "← 货梯已启动 · 跳上货梯可前往顶层");
        if (curRoom.enemies.every(e => e.waitAbove))
          return showGoal(title, "↑ 沿两侧检修台往上跳，清理上层敌人");
        if (curRoom.enemies.every(e => e.y > view.y + view.h))
          return showGoal(title, touch ? "↓ 按下落前往底层清敌" : pad.active ? "↓ 左摇杆下拉，前往底层清敌" : "↓ 按 S 穿过平台，前往底层清敌");
        if (!curRoom.stage.powered)
          return showGoal(title, "上下两层都有敌人 · 中层金色踏板启动货梯");
      }
      const feature=landmark();
      if (feature && !activeAction) {
        const pad=curRoom.stage.pad;
        if (feature.kind!=="iceEgg" && !curRoom.stage.powered && Math.hypot(player.x-pad.x,player.y-pad.y)<120)
          return showGoal(title,"清敌开门 · 踩金色踏板"+switchHint());
        return showGoal(title,"清敌开门 · "+landmarkHint(feature));
      }
      if (curRoom.stage?.rings?.some(r => !r.used && Math.hypot(player.x-r.x, player.y-22-r.y)<105))
        return showGoal(title, "穿过金环恢复空中跳跃 · 消灭敌人开门");
      const attack = fireHint(WEAPONS[player.weaponIdx].kind==="melee",touch);
      if (curRoom.stage?.pad && !curRoom.stage.powered)
        return showGoal(title, "消灭敌人开门 · 可踩金色踏板" + switchHint());
      return showGoal(title, attack + "，消灭敌人开门");
    }
    const route = guideRoute(touch);
    if (!route) return showGoal(title, "走近人物或物品查看操作");
    if (curRoom.lesson === "twist" && curRoom.cleared)
      return showGoal("战前整备 ｜ " + route.name, route.text + " · " + bossPreview());
    if (firstClear && curRoom.lesson === "intro" && floor.rooms.get(curRoom.doors.U)?.pedestals.length)
      return showGoal(title + " ｜ " + route.name, route.text + " · ↑ 宝库可免费领奖");
    const optional = { workshop:!curRoom.benchChoice && "改装", echo:!curRoom.gift && "补给",
      piano:!curRoom.piano?.solved && "演奏", shrine:!curRoom.offering && "献祭", shop:"购物",
      treasure:curRoom.pedestals.length && "领奖", arcade:"抽奖", challenge:!curRoom.challenge?.done && "试炼" }[curRoom.type];
    showGoal(title + " ｜ " + route.name, route.text + (optional && !activeAction?.side ? " · " + optional + "可选" : ""));
  }

  const arrows = { L:"←", R:"→", U:"↑", D:"↓" };
  function doorRole(side) {
    return side === nextDoor ? "主路" : side === backDoor ? "↩ 返回" : "支路";
  }

  // Point at the next reachable action, even if the destination is off camera.
  function guideRoute(touch) {
    if (tutState || (!curRoom.cleared && !floorPortal)) return null;
    const enter = touch ? "点「进门」" : actionHint()+" 进门";
    const jump = touch ? "点跳跃" : jumpHint();
    const drop = touch ? "摇杆下拉" : pad.active ? "左摇杆下拉" : "按住 S";
    const cx = W/2, dx = cx - player.x, centered = Math.abs(dx) <= 32;
    const walk = dx > 0 ? "向右 →" : "← 向左";
    if (floorPortal) {
      const n = floor.floorNum+1;
      const ready = Math.hypot(dx,player.y-FLOOR_Y)<34;
      return {name:"进入第 " + n + " 层 · " + CyberDungeon.getBiome(n).sin.split(" ")[0],
        text: ready ? (touch ? "点「进入」" : actionHint()+" 进入") : centered ? drop + "到传送门" : walk + " 走到传送门",
        control:ready ? "interact" : "move", x:cx, y:FLOOR_Y, mark:"传送门"};
    }
    if (!nextDoor) return null;
    const side = nextDoor, target = floor.rooms.get(curRoom.doors[side]);
    const destination = target.type === "boss" ? floor.biome.sin.split(" ")[0]+"领主"
      : target.lesson ? target.stage.name : roomNames[target.type];
    const name = "主路 " + arrows[side] + " " + destination;
    const stage = curRoom.stage, north = stage?.north ?? 108;
    const step = (text, control, x, y, mark) => ({name, text, control, x, y, mark});
    const onDeck = solidDecks.some(p => player.x >= p.x-7 && player.x <= p.x+p.w+7 && Math.abs(player.y-p.y)<2);
    const onCrate = curRoom.barricades.some(b => b.cache && player.y === b.y && Math.abs(player.x-b.x-b.w/2) <= b.w/2+7);
    const down = onDeck || onCrate ? "走到平台边缘跳下" : drop + "回到地面";
    const destX = side === "L" ? WALL_L : side === "R" ? WALL_R : cx;
    const block = curRoom.barricades.find(b => player.onGround && player.y > b.y+4 && player.y-38 < b.y+b.h &&
      Math.abs(b.x+b.w/2-player.x)<80 && (destX-player.x)*(b.x+b.w/2-player.x)>0 && Math.abs(destX-player.x)>32);
    if (block?.panel) return step((touch ? (WEAPONS[player.weaponIdx].kind==="melee" ? "贴近侧板按住挥刀" : "面向侧板，按住连射") : pad.active ? "瞄准条纹侧板，按住 RT" : "瞄准条纹侧板，按住左键"), "fire", block.x+block.w/2, block.y+24, "侧板");
    if (block) return step(jump + "越过路障，或击碎它", "jump", block.x+block.w/2, block.y, "路障");
    if (side === "L" || side === "R") {
      const x = destX;
      const dir = side === "L" ? "左" : "右";
      const high = player.y < groundAt(player.x)-28;
      const text = high ? down + "，再向" + dir + "走" : (touch ? "摇杆向" + dir : walkHint(side==="L")) + " 走进" + dir + "门";
      return step(text, "move", x, groundAt(x), dir+"门");
    }
    const upper = side === "U";
    if (upper ? atNorthDoor(player.x,player.y,stage) : Math.hypot(dx,player.y-FLOOR_Y)<36)
      return step(enter, "interact", cx, upper ? north : FLOOR_Y, "进门");
    if (!upper) return step(centered ? down : walk + " 走到中央下门", "move", cx, FLOOR_Y, "下门");
    if (curRoom.type === "freight")
      return step(centered ? "站稳等货梯升到顶" : walk + " 站上中央货梯", centered ? "" : "move", cx, curRoom.movers[0].y, "货梯");
    if (!centered && atNorthDoor(cx,player.y,stage))
      return step(walk + " 靠近上门", "move", cx, north, "上门");
    if (!centered) return step(walk + (stage ? " 走到中央绿箭头" : " 走到上门正下方"), "move", cx, FLOOR_Y, "起跳点");
    if (stage && player.onGround && player.y !== FLOOR_Y && player.y > north+100)
      return step(down + "，踩绿箭头起跳", "move", cx, FLOOR_Y, "起跳点");
    if (player.onGround) return step(jump + (stage ? " 跳向上门" : "，到最高处再跳一次"), "jump", cx, north, "上门");
    if (!stage && player.jumpsLeft > 0)
      return step(player.vy < -95 ? "等到最高处再跳一次" : "现在再" + jump, "jump", cx, north, "上门");
    return step("对准上门，靠近后" + enter, "", cx, north, "上门");
  }

  function updateGuidance() {
    const playing = canPlay() && !!curRoom;
    activeAction = playing ? interactionTarget() : null;
    const showEntrance = playing && !pad.active && !!openingExit();
    firstDoor.toggleAttribute("hidden", !showEntrance);
    if (showEntrance && firstDoor.dataset.side !== nextDoor) {
      firstDoor.dataset.side = nextDoor;
      setText(firstDoor.lastElementChild, {L:"←", R:"→", U:"↑", D:"↓"}[nextDoor]);
    }
    const firstFight = playing && isFirstFight() && !curRoom.cleared;
    elTouchControls.classList.toggle("first-fight", !!firstFight);
    // Keep the left thumb from hiding the new arrival at the edge of a wide room.
    const underStick = playing && touchState.enabled && player.x - view.x < view.w*.22 && player.y - view.y > view.h*.68;
    elTouchControls.classList.toggle("over-hero", !!underStick);
    elTouchControls.classList.toggle("under-buttons", !!(playing && touchState.enabled && player.x-view.x > view.w*.72 && player.y-view.y > view.h*.58));
    const assist = playing && routeIdle >= 6 && !tutState && !showEntrance && guideRoute(touchState.enabled);
    const control = assist?.control || "";
    if (elTouchControls.dataset.guide !== control) elTouchControls.dataset.guide = control;
    const hideGoal = !playing || (curRoom.type === "boss" && !curRoom.cleared);
    if (goal.hidden !== hideGoal) goal.hidden = hideGoal;
    if (!hideGoal) {
      if (tutState) tutorialGoal(touchState.enabled);
      else roomGoal(touchState.enabled);
    }
    const a = activeAction;
    const detour = !!(a?.side && a.side !== nextDoor);
    prompt.classList.toggle("detour", detour);
    touchAction.classList.toggle("detour", detour);
    const unavailable = !a;
    if (prompt.hidden !== unavailable) prompt.hidden = unavailable;
    if (!playing) return;
    const blade = !tutState && WEAPONS[player.weaponIdx].kind === "melee";
    setText(touchFire,blade ? "挥刀 · 按住连斩" : "按住连射 · 自动瞄准");
    if (touchAction.disabled !== unavailable) touchAction.disabled = unavailable;
    setText(touchAction, detour ? (a.side === backDoor ? "返回" : "支路") : a?.verb || "交互");
    if (!a) return;
    const t = a.target;
    const x = a.side ? W / 2 : t === curRoom.piano ? 76 : t.x;
    const y = a.side === "U" ? 92 : a.side ? FLOOR_Y : t.y ?? FLOOR_Y;
    // Keep the bubble above the character, away from the touch controls at the edges.
    const edge = touchState.enabled && (x-view.x > view.w*.7 || x-view.x < view.w*.2);
    const top = a.side === "U" ? (curRoom.stage ? curRoom.stage.north - 67 : 61) : edge ? Math.min(y-68,view.y+view.h*.42) : y-68;
    const pos = [x, top, view.x, view.y, view.w].join("/");
    if (prompt.dataset.pos !== pos) {
      prompt.dataset.pos = pos;
      prompt.style.left = "clamp( min(100px, 24%), " + ((x-view.x) * 100 / view.w) + "%, max(100% - 100px, 76%))";
      prompt.style.top = (Math.max(20, (top-view.y) * 100 / view.h)) + "%";
    }
    setText(promptText, a.text);
  }

  function tryInteract(expected) {
    if (!canPlay()) return;
    const action = interactionTarget();
    if (expected && action?.target !== expected) return;
    if (!action) {
      if (curRoom.cleared) showToast("先靠近人物、物品或上下门", "左右门直接走入即可。");
      return;
    }
    routeIdle = 0;
    if (action.target === floorPortal && tutState) return exitTutorial();
    if (action.target === floorPortal) {
      const from=floor.floorNum;
      startFloor(from+1,true); // Save the new floor before showing the journey.
      screenChapters("road"+from);
      return;
    }
    if (action.side) { enterRoom(action.target.key, action.side); return; }
    if (action.target === curRoom.piano) {
      curRoom.piano.playingDemo = true; curRoom.piano.showIdx = 0; curRoom.piano.showTimer = 0.2; curRoom.piano.step = 0;
      showToast("重播旋律", "按亮灯顺序跳到四个琴键上。"); return;
    }
    if (!action.shop) {
      const p = action.target;
      if (p.landmark) return takeLandmark(p);
      if (p.kind === "shortcut") {
        if (player.keys < curRoom.shortcut.cost) {
          showToast("捷径需要 1 把钥匙", "沿普通战斗门继续，无需付费。");
          return;
        }
        player.keys -= curRoom.shortcut.cost;
        player.exploration[floor.floorNum].push("捷径");
        enterRoom(floor.bossKey, null);
        return;
      }
      if (p.kind === "mirror") {
        const box=landmark();
        if (box?.kind==="mirrorBox" && !box.ready) {
          box.ready=true;
          addFloatText(p.to.x,p.to.y-52,"镜匣已开锁 · "+box.prize,"#71ffce");
          drawMinimap();
        }
        burstParticles(p.x,p.y-30,"#71ffce",12,72);
        player.x = p.to.x; player.y = p.to.y;
        player.vx = player.vy = player.dashTimer = player.dropTimer = 0;
        player.onGround = true;
        player.invuln = Math.max(curRoom.lesson ? .9 : .35, player.invuln);
        trackPlayer();
        CyberAudio.dash();
        updateGuidance();
        return;
      }
      if (p.kind === "supply") {
        p.used = true;
        heal(2, true);
        CyberAudio.pickup();
        syncHud();
        return;
      }
      if (p.kind === "repair") {
        if (player.coins < 12) { showToast("修复需要 12 金币", "保留金币也能提高伤害。"); return; }
        player.coins -= 12;
        player.shield = Math.min(player.maxShield, player.shield + 2);
        curRoom.platforms.push(...curRoom.lockedPlatforms);
        p.used = true;
        CyberAudio.relic();
        syncHud();
        return;
      }
      if (p.kind === "echo") {
        curRoom.gift = p.gift;
        if (p.gift === "egg") hookApi.addEgg();
        if (p.gift === "heart") heal(2, true);
        if (p.gift === "bomb") player.bombs += 2;
        if (p.gift === "shield") player.shield = Math.min(player.maxShield, player.shield + 2);
        if (p.gift === "coins") player.coins += 12;
        if (p.gift === "key") player.keys++;
        CyberAudio.relic();
        syncHud();
        return;
      }
      if (p.kind === "workbench") {
        curRoom.benchChoice = p.item;
        grantSouvenir(BY_ID[p.item]);
        return;
      }
      if (p.kind === "challenge_term") {
        curRoom.challenge.active = true; curRoom.challenge.wave = 1; curRoom.cleared = false;
        CyberAudio.bossSpawn(); spawnRoomEnemies(curRoom, 1);
        showToast("⚔️ 精英试炼启动！WAVE 1 / 2", "门已锁定！清完两波精英赢双倍纪念品！");
        drawMinimap(); return;
      }
      if (p.kind === "lever") {
        const stage=curRoom.stage;
        stage.powered = !stage.powered;
        if (stage.powered) curRoom.platforms.push(stage.shutter);
        else curRoom.platforms = curRoom.platforms.filter(deck=>deck!==stage.shutter);
        CyberAudio.counter();
        drawMinimap(); updateGuidance();
        return;
      }
      if (p.kind === "meal") {
        if (player.hp < player.maxHp) heal(2);
        else if (player.shield < player.maxShield) {
          player.shield++;
          addFloatText(player.x,player.y-46,"护盾 +1","#61ebff");
        } else {
          showToast("生命和护盾已满","热汤留在窗口，可以稍后再取。");
          return;
        }
        p.used=true;
        CyberAudio.pickup();
        syncHud(); drawMinimap();
        return;
      }
      if (p.kind === "locker") {
        if (!player.keys) {
          showToast("寄存柜需要 1 把钥匙","可在商店买钥匙，清房后从暂停菜单返回。");
          return;
        }
        player.keys--;
        p.opened=true;
        curRoom.stage.powered=true;
        curRoom.platforms.push(...curRoom.stage.bridges);
        grantSouvenir(BY_ID.arc_bounce);
        drawMinimap();
        return;
      }
      if (p.kind === "eggStand") {
        if (player.coins < p.cost) {
          showToast("还差 " + (p.cost-player.coins) + " 金币","清房后可以从暂停菜单回来购买。");
          return;
        }
        p.used=true;
        player.coins-=p.cost;
        hookApi.addEgg();
        CyberAudio.pickup();
        addFloatText(player.x,player.y-48,"宠蛋 +1","#7dffb3");
        drawMinimap();
        return;
      }
      if (p.kind === "chest") { openChest(p, false); return; }
      if (p.kind === "crystal") { p.used = true; burstParticles(p.x, p.y - 12, "#35e6ff", 18, 120); CyberAudio.pickup(); addAlignment("wisdom", 35); return; }
      if (p.kind === "gacha") {
        if (player.coins < p.cost) { showToast("🪙 金币不足", `扭蛋需要 ${p.cost} 金币`); return; }
        player.coins -= p.cost; p.playsLeft--; shake = Math.max(shake, 4.0); CyberAudio.pickup(); burstParticles(p.x, p.y - 28, "#ff1e97", 22, 145);
        const roll = Math.random();
        if (roll < 0.38) { const def = SOUVENIRS[Math.floor(Math.random() * SOUVENIRS.length)]; curRoom.pedestals.push({ x: p.x + (Math.random() - 0.5) * 32, y: FLOOR_Y, def, bob: 0 }); showToast("🎉 JACKPOT!! 扭出稀有纪念品！", `抽到【${def.name}】！`); }
        else if (roll < 0.70) { spawnLootDrop(p.x, p.y - 24, "egg"); spawnLootDrop(p.x, p.y - 24, "coin"); showToast("🥚 扭出赛博宠蛋 + 金币！", `剩余次数：${p.playsLeft}`); }
        else { spawnLootDrop(p.x, p.y - 24, "key"); spawnLootDrop(p.x, p.y - 24, "bomb"); spawnLootDrop(p.x, p.y - 24, "heart"); showToast("🎁 扭出补给大礼包！", `剩余 ${p.playsLeft} 次`); }
        syncHud(); return;
      }
      if (p.kind === "athena" || p.kind === "ares") {
        if (p.kind === "athena") {
          if (!player.keys) { showToast("缺少钥匙", "雅典娜需要 1 把钥匙，仍可选择另一座祭坛。"); return; }
          player.keys--;
          player.shield = Math.min(player.maxShield, player.shield + 2);
        } else {
          if (player.hp <= 1) { showToast("生命不足", "献祭后至少需要保留 1 点生命。"); return; }
          player.hp--;
        }
        curRoom.offering = p.kind;
        grantSouvenir(BY_ID[p.kind === "athena" ? "chain_lightning" : "devil_pact"]);
        return;
      }
      if (p.kind === "cameo_npc") {
        const cm = Story.CAMEOS[p.cameoId] || Story.CAMEOS.dzy;
        CyberAudio.pickup();
        let line = cm.repeat;
        if (!p.gifted) {
          p.gifted = true;
          line = cm.greet;
          burstParticles(p.x, p.y - 26, cm.col, 16, 100);
          if (cm.id === "dzy") {
            player.dzyCoffeeBuff = true;
            player.shield = Math.min(player.maxShield, player.shield + 1);
          } else if (cm.id === "isk") {
            addAlignment("wisdom", 25);
            player.coins += 10;
          } else if (cm.id === "luojiuyue") {
            hookApi.addEgg();
            heal(2);
          }
        }
        playDialogue([{ speaker: cm.id, name: cm.name, col: cm.col, avatar: cm.avatar, text: line }]);
        syncHud(); return;
      }
      if (p.kind === "memory_term") {
        p.used = true;
        CyberAudio.relic();
        if (!creditOnce(curRoom.key, 15)) return;
        const unlocked = Story.unlockArchive(p.fileId || "file_02");
        burstParticles(p.x, p.y - 24, "#b86bff", 20, 120);
        showToast("💿 记忆黑胶终端已解密！", unlocked ? `解锁【${unlocked.title}】 +15💎 原罪结晶！` : "数据同步完成：+15💎 原罪结晶！");
        syncHud(); return;
      }
      if (p.kind === "jukebox") {
        burstParticles(p.x, p.y - 24, "#35e6ff", 18, 120); CyberAudio.jukebox();
        if (!player.jukeboxUsed) { player.jukeboxUsed = true; player.shield = Math.min(player.maxShield, player.shield + 1); showToast("🎵 PRIDE × DZY 点唱机！", "获得 +1 霓虹护盾！正在循环霓虹合成波 ♪"); syncHud(); }
        else showToast("🎵 PRIDE // NIGHTWAVE", "♪ 傲慢专属赛博电音正在播放 ♪");
        return;
      }
    } else {
      const item = action.target;
      if (item.def && maxed(item.def)) { showToast(item.def.name + "已满级", "无需购买，未扣金币"); return; }
      const price = itemPrice(item);
      if (player.coins < price) { showToast("🪙 金币不足", `需要 ${price} 金币`); return; }
      player.coins -= price; item.bought = true;
      if (item.kind === "souvenir") grantSouvenir(item.def);
      else if (item.kind === "heart") { heal(2, true); CyberAudio.pickup(); }
      else if (item.kind === "key") { player.keys += 1; CyberAudio.pickup(); showToast("🔑 金钥匙 +1", "去开宝箱！"); }
      else if (item.kind === "bomb") { player.bombs += 2; CyberAudio.pickup(); showToast("💣 霓虹炸弹 +2", pad.active ? "按 B 投掷！" : "按 G 投掷！"); }
      syncHud(); return;
    }
  }

  // ── HUD & Minimap ─────────────────────────────────────────────────────────
  function syncHud() {
    if (!player) return;
    let html = "";
    for (let i = 0; i < player.maxHp; i++) html += `<span class="heart${i < player.hp ? "" : " empty"}">♥</span>`;
    for (let i = 0; i < player.shield; i++) html += `<span class="shield">◆</span>`;
    if (player.ward) html += '<span class="shield" title="统御额外护盾">◇</span>';
    elHpRow.innerHTML = html;
    elCoins.textContent = String(player.coins); elKeys.textContent = String(player.keys);
    elBombs.textContent = String(player.bombs); elEggs.textContent = String(eggs.length);
    $("btn-pause").textContent = pets[0]?.bond >= 2 && !pets[0].path ? "Ⅱ 暂停 · 伙伴进化" : "Ⅱ 暂停";
    $("btn-hatch").disabled = !eggs.length;
    $("btn-hatch").title = eggs.length ? "[H] 孵化" + nextPet().name + " · 清战斗房可强化孵化" : "暂无宠蛋";

    elSouvenirs.innerHTML = "";
    for (const def of SOUVENIRS) {
      const c = player.souvenirs[def.id] || 0;
      if (c > 0) {
        const chip = document.createElement("div"); chip.className = "souvenir-chip"; chip.style.borderColor = def.col;
        chip.title = def.scope + " · " + c + "/" + def.max + " · " + def.desc;
        chip.appendChild(makeIconCanvas(def.iconSheet, def.iconIdx, 16));
        const txt = document.createElement("span"); txt.innerHTML = `${def.name} <span class="cnt">x${c}</span>`;
        const desc = document.createElement("div");
        desc.className = "gear-desc";
        desc.textContent = def.desc;
        txt.appendChild(desc);
        chip.appendChild(txt); elSouvenirs.appendChild(chip);
      }
    }
  }

  // Labels are derived from live room state. A visit never consumes a reward.
  function leftBehind(r) {
    if (!r?.visited || !r.cleared || !r.stage) return "";
    for (const p of r.props) {
      if (p.landmark && !p.used) {
        if (p.kind==="valve") return "余热护盾";
        if (p.kind==="iceEgg") return r.stage.powered?"冻蛋 · 6 金币":"踩冰救蛋";
        if (p.kind==="spotlight") return "追光 · 3 金币";
        if (p.kind==="mirrorBox") return (p.ready?"镜匣 · ":"穿镜 · ")+p.prize;
        if (p.kind==="vault") return r.stage.rings.every(o=>o.used)?"金库免单":"全亮免单";
      }
      if (p.kind === "locker" && !p.opened) return "寄存柜 · 1 钥匙";
      if (p.kind === "meal" && !p.used) return r.stage.powered ? "开帘取餐" : "热汤";
      if (p.kind === "eggStand" && !p.used) return "宠蛋 · " + p.cost + " 金币";
    }
    if (r.barricades.some(b=>b.loot==="key") || r.pickups.some(p=>p.cacheKey)) return "井底钥匙";
    if (r.stage.canopy && !r.stage.powered) return "屋顶补给";
    return "";
  }

  function renderReturns() {
    const list=$("pause-returns");
    list.replaceChildren();
    if (!curRoom.cleared) return;
    for (const r of floor.rooms.values()) {
      const reward=leftBehind(r);
      if (r===curRoom || !reward) continue;
      const button=document.createElement("button");
      button.className="mini-btn gold";
      button.textContent="返回"+r.stage.name+" · "+reward;
      button.onclick=()=>{
        if (!paused || !curRoom.cleared || floor.rooms.get(r.key)!==r || !leftBehind(r)) return;
        setPaused(false);
        enterRoom(r.key,null);
        CyberAudio.dash();
      };
      list.appendChild(button);
    }
  }

  function drawMinimap() {
    mmCtx.fillStyle = "#080512"; mmCtx.fillRect(0, 0, mmCanvas.width, mmCanvas.height);
    if (!floor || !curRoom) return;
    const rw = 13, rh = 9, gap = 3;
    const cx = mmCanvas.width / 2 - rw / 2, cy = mmCanvas.height / 2 - rh / 2;
    mmRoomRects = [];
    for (const r of floor.rooms.values()) {
      const adjV = Object.values(r.doors).some((dk) => dk && floor.rooms.get(dk).visited);
      if (!r.visited && !adjV) continue;
      const rx = Math.round(cx + (r.gx - curRoom.gx) * (rw + gap));
      const ry = Math.round(cy + (r.gy - curRoom.gy) * (rh + gap));
      if (rx < -rw || rx > mmCanvas.width || ry < -rh || ry > mmCanvas.height) continue;
      mmCtx.fillStyle = "#3f3860";
      if (r.doors.R) mmCtx.fillRect(rx + rw, ry + 4, gap, 1);
      if (r.doors.D) mmCtx.fillRect(rx + 6, ry + rh, 1, gap);
      const cols = { freight:"#287e72", echo: "#167768", workshop: "#673ba0", secret: "#895725", start: "#2a6e66", treasure: "#b89024", shop: "#2a699e", arcade: "#9928a8", shrine: "#268f9e", piano: "#3d8f5c", challenge: "#b54a24", boss: "#a8185e", combat: r.cleared ? "#443a73" : "#2b2447" };
      mmCtx.fillStyle = r.visited ? (cols[r.type] || "#2b2447") : "#1b162e";
      mmCtx.fillRect(rx, ry, rw, rh);
      mmCtx.strokeStyle = r === curRoom ? "#35e6ff" : curRoom.cleared && !floorPortal && r.key === curRoom.doors[nextDoor] ? "#7cffde" : (r.visited ? "#868ab8" : "#3a3554");
      mmCtx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
      if (r.type === "workshop" || r.type === "secret" || r.type === "echo") {
        mmCtx.fillStyle = r.type === "secret" ? "#ffe36e" : "#e9a2ff";
        mmCtx.fillRect(rx + 4, ry + 4, 5, 1); mmCtx.fillRect(rx + 6, ry + 2, 1, 5);
      } else if (r.type === "boss") { mmCtx.fillStyle = "#ff1e97"; mmCtx.fillRect(rx + 5, ry + 3, 3, 3); }
      else if (r.type === "piano") { mmCtx.fillStyle = "#7dffb3"; mmCtx.fillRect(rx + 5, ry + 3, 3, 3); }
      else if (r.type === "challenge") { mmCtx.fillStyle = "#ff9b42"; mmCtx.fillRect(rx + 5, ry + 3, 3, 3); }
      else if (r.type === "arcade") { mmCtx.fillStyle = "#ff78e6"; mmCtx.fillRect(rx + 5, ry + 3, 3, 3); }
      else if (r.type === "shrine") { mmCtx.fillStyle = "#35e6ff"; mmCtx.fillRect(rx + 5, ry + 3, 3, 3); }
      else if (r.type === "shop" || r.type === "treasure") { mmCtx.fillStyle = "#ffe36e"; mmCtx.fillRect(rx + 5, ry + 3, 3, 3); }
      if (leftBehind(r)) {
        mmCtx.fillStyle="#ffe36e";
        mmCtx.fillRect(rx+4,ry+4,5,3);
        mmCtx.fillRect(rx+5,ry+2,3,1);
        mmCtx.fillStyle="#45263b"; mmCtx.fillRect(rx+6,ry+4,1,2);
      }
      if (r.visited) mmRoomRects.push({ x: rx, y: ry, w: rw, h: rh, key: r.key });
    }
  }

  mmCanvas.addEventListener("click", (e) => {
    if (!canPlay()) return;
    if (!curRoom.cleared) { showToast("🔒 战斗中无法传送", "清完当前房间即可点击小地图瞬移！"); return; }
    const point = localPoint(mmCanvas, e.clientX, e.clientY);
    const mx = point.x * mmCanvas.width, my = point.y * mmCanvas.height;
    for (const r of mmRoomRects) {
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h && r.key !== curRoom.key) {
        CyberAudio.dash(); enterRoom(r.key, null); showToast("⚡ 传送石瞬移", `抵达 ${curRoom.signText}`); return;
      }
    }
  });

  // ── Input & Quick-Warp Buttons ────────────────────────────────────────────
  // Standard gamepad layout. Never manufacture keyboard events: a held trigger
  // and a one-shot interaction must remain independent across input devices.
  function resetPadActions() {
    pad.move=0;
    pad.fire=pad.jump=pad.drop=false;
    pad.waitNeutral=true;
  }

  function refreshInputLabels() {
    const touch=touchState.enabled;
    prologue.input(pad.active,touch);
    $("dash-label").textContent=pad.active ? "冲刺 LT" : touch ? "冲刺" : "冲刺 Shift";
    $("skill-label").textContent=pad.active ? "大招 Y" : touch ? "大招" : "大招 R";
    $("action-key").textContent=pad.active ? "RB" : touch ? "点按" : "E";
    $("hatch-key").textContent=pad.active ? "X" : "H";
    $("btn-pause").textContent=pad.active ? "暂停 Start" : "Ⅱ 暂停";
    btnGuideClose.textContent=btnHubClose.textContent=pad.active ? "关闭 [B]" : "关闭 [ESC]";
    $("close-settings").textContent=pad.active ? "返回 [B]" : "返回 [Esc]";
    if (vnActive) dialogueHints();
    elDraftCards.querySelectorAll(".draft-pick").forEach((el,i)=>{
      el.textContent=draftHint(i);
    });
    for (const el of elVnChoices.children) {
      el.firstChild.textContent=choiceHint(el.dataset.label,el.dataset.number);
    }
    if (player) buildWeaponBar();
  }

  function draftHint(i) {
    return pad.active ? "A 确认装备" : touchState.enabled ? "立即装备" : "["+(i+1)+"] 立即装备";
  }
  function choiceHint(label,n) {
    return pad.active ? label : touchState.enabled ? label : "["+n+"] "+label;
  }
  function dialogueHints() {
    elVnNext.textContent=pad.active ? "按 A 继续 ▸" : touchState.enabled ? "轻点对话框继续 ▸" : "按 E 或点击继续 ▸";
    btnVnSkip.textContent=pad.active ? "跳过 [B]" : touchState.enabled ? "跳过" : "跳过 [Esc]";
  }
  function setPadMode(on) {
    if (pad.active===on) return;
    clearKeys();
    pad.active=on;
    document.body.classList.toggle("gamepad",on);
    if (on) { pad.angle=player?.aimAngle ?? 0; pad.hasAimed=false; }
    else markPadItem(null);
    setTouchControls(prefs.touch);
  }
  function markPadItem(item) {
    if (pad.item===item) return;
    pad.item?.classList.remove("pad-selected");
    pad.item=item;
    if (!item) return;
    item.classList.add("pad-selected");
    item.scrollIntoView({block:"nearest",inline:"nearest"});
  }
  function padMenu() {
    if (!$("settings").hidden) return $("settings");
    if (hubOpen) return elHubModal;
    if (guideOpen) return elGuideModal;
    if (!$("replace-modal").hidden) return $("replace-modal");
    if (!elOverlay.classList.contains("hidden")) return $("menu-modes").hidden ? elOverlay : $("menu-modes");
    if (elRunCard.classList.contains("show")) return elRunCard;
    if (paused) return $("pause-modal");
    if (draftOpen) return elDraftCards;
    if (vnActive) return elVnChoices.classList.contains("show") ? elVnChoices : elVnBox;
    return null;
  }
  function navigatePad(root,pressed,dx,dy) {
    if (root===elVnBox) {
      markPadItem(null);
      if (pressed(1)) closeDialogue();
      else if (pressed(0)) advanceDialogue();
      return;
    }
    if (pressed(1) || pressed(9)) {
      if (root===$("settings")) return closeSettings();
      if (hubOpen) return closeHub();
      if (guideOpen) return btnGuideClose.click();
      if (root===$("replace-modal")) return $("btn-cancel").click();
      if (paused) return setPaused(false);
      if (root===$("menu-modes")) return showModes(false);
      if (root===elRunCard) return mainMenu();
    }
    if (root===elGuideModal) {
      if (dy) $("btn-guide-close").closest(".hub-panel")?.scrollBy(0,dy*95);
      if (pressed(0)) btnGuideClose.click();
      return;
    }
    const changed=root!==pad.root || !pad.item?.isConnected || pad.item?.disabled;
    if (!changed && !dx && !dy && !pressed(0)) return;
    const items=[...root.querySelectorAll("button,summary,select,input")].filter(el=>!el.disabled && el.getClientRects().length);
    if (!items.length) return markPadItem(null);
    let item=changed ? (root===$("pause-modal") ? $("btn-resume") : items[0]) : pad.item;
    if (!items.includes(item)) item=items[0];
    if (dx && item.type==="range") {
      if (dx>0) item.stepUp(); else item.stepDown();
      item.dispatchEvent(new Event("input",{bubbles:true}));
    } else if (dx && item===roomPicker) {
      const end=item.options.length-1;
      item.selectedIndex=item.selectedIndex===0 ? (dx>0 ? 1 : end) : 1+(item.selectedIndex-1+dx+end)%end;
    } else if (dx || dy) {
      item=items[(items.indexOf(item)+(dy||dx)+items.length)%items.length];
    }
    markPadItem(item);
    if (!pressed(0)) return;
    if (item===roomPicker) {
      if (item.selectedIndex) item.dispatchEvent(new Event("change"));
    } else item.click();
  }

  function aimPad() {
    player.aimAngle=pad.angle;
    player.facing=Math.cos(pad.angle)<0 ? -1 : 1;
  }
  function padPoint() {
    const x=player.x, y=player.y-24, dx=Math.cos(pad.angle), dy=Math.sin(pad.angle);
    const rx=(view.x+(dx<0 ? 8 : view.w-8)-x)/dx;
    const ry=(view.y+(dy<0 ? 8 : view.h-8)-y)/dy;
    const distance=Math.max(0,Math.min(130,dx ? rx : Infinity,dy ? ry : Infinity));
    return {x:x+distance*dx,y:y+distance*dy};
  }

  function pollGamepad() {
    if (!navigator.getGamepads || !assetsReady || document.hidden || pad.blurred || pad.unavailable) return;
    let devices;
    try { devices=navigator.getGamepads(); }
    catch { pad.unavailable=true; return; } // e.g. an iframe with gamepad access disabled
    const valid=p=>p?.connected && p.mapping==="standard" && p.axes.length>=4 && p.buttons.length>=16;
    let device=devices[pad.index];
    if (!valid(device)) {
      if (pad.index!==null) {
        const pause=pad.active && canPlay();
        setPadMode(false);
        pad.index=null; pad.buttons=0; pad.nav=0;
        if (pause) setPaused(true);
        return;
      }
      device=Array.from(devices).find(valid);
      if (!device) return;
      pad.index=device.index;
    }
    const [lx,ly,rx,ry]=device.axes;
    let bits=0;
    for (let i=0;i<16;i++) {
      const b=device.buttons[i];
      if ((i===6 || i===7) ? b.value>.32 || b.pressed : b.pressed) bits|=1<<i;
    }
    if (pad.refocused) {
      // Ignore controls already held while the game was in the background.
      if (bits || Math.hypot(lx,ly)>.2 || Math.hypot(rx,ry)>.22) return;
      pad.refocused=false;
    }
    const edges=bits & ~pad.buttons;
    pad.buttons=bits;
    const held=i=>!!(bits & (1<<i)), pressed=i=>!!(edges & (1<<i));
    const stick=Math.hypot(rx,ry)>.22, movement=Math.abs(lx)>.2 || Math.abs(ly)>.55;
    const engaged=stick || movement;
    const newMotion=engaged && !pad.engaged;
    pad.engaged=engaged;
    if (!pad.active) {
      if (!(edges || newMotion || pad.justConnected)) return;
      pad.justConnected=false;
      setPadMode(true);
      pad.waitNeutral=false;
    }
    const nav=Math.abs(ly)>.58 ? (ly<0 ? 12 : 13) : Math.abs(lx)>.58 ? (lx<0 ? 14 : 15) : 0;
    const direction=nav && !pad.nav ? nav : 0;
    pad.nav=nav;
    const move=i=>Number(pressed(i) || direction===i);
    if (prologue.active) {
      if (pressed(1) || pressed(9)) prologue.finish();
      else if (pressed(0)) prologue.toggle();
      return;
    }
    if (elOverlay.inert) return;
    const root=padMenu();
    if (root) {
      navigatePad(root,pressed,move(15)-move(14),move(13)-move(12));
      pad.root=root;
      return;
    }
    markPadItem(null);
    pad.root=null;
    if (!canPlay()) return;
    if (pressed(9)) return setPaused(true);
    if (pad.waitNeutral) {
      if (bits || movement) return;
      pad.waitNeutral=false;
    }
    if (stick) pad.angle=Math.atan2(ry,rx);
    pad.move=Number(held(15))-Number(held(14)) || (Math.abs(lx)>.2 ? Math.sign(lx)*(Math.min(1,Math.abs(lx))-.2)/.8 : 0);
    pad.drop=held(13) || ly>.65;
    pad.jump=held(0);
    pad.fire=held(7);
    if (!stick && !pad.fire && pad.move && !pad.hasAimed) pad.angle=pad.move<0 ? Math.PI : 0;
    if (stick) pad.hasAimed=true;
    aimPad();
    if (pressed(0) && !pad.drop) player.jumpBuf=.14;
    if (pressed(6)) tryDash();
    if (pressed(4)) selectWeapon(player.weaponIdx+1);
    if (pressed(7)) pendingShot=.1;
    if (pressed(3)) triggerWeaponSkill();
    if (pressed(1)) throwBomb();
    if (pressed(2)) hatchOneEgg();
    if (pressed(5)) tryInteract();
  }


  window.addEventListener("gamepadconnected",e=>{
    if (e.gamepad.mapping==="standard" && pad.index===null) pad.justConnected=true;
  });
  window.addEventListener("pointerdown",()=>setPadMode(false),true);
  window.addEventListener("keydown",e=>{if (!e.repeat) setPadMode(false);},true);
  function updateMousePos(e) {
    if (pad.active && (e.type!=="mousemove" || e.movementX || e.movementY)) setPadMode(false);
    const point = localPoint(canvas, e.clientX, e.clientY);
    mouse.u = point.x;
    mouse.v = point.y;
    mouse.x = view.x + mouse.u * view.w;
    mouse.y = view.y + mouse.v * view.h;
  }
  canvas.addEventListener("mousemove", updateMousePos);
  // Side buttons can arrive while left is held. Never move the crosshair or
  // clear fire on their release. Prevent browser back/forward over the stage.
  const sideButton=e=>e.button===3 || e.button===4;
  for (const type of ["mousedown","mouseup","auxclick"]) {
    $("stage-wrap").addEventListener(type,e=>{
      if (!sideButton(e) || !running) return;
      e.preventDefault();
      if (type==="mousedown" && canPlay()) {
        CyberAudio.unlock();
        tryInteract();
      }
    },true);
  }
  canvas.addEventListener("mousedown", (e) => {
    if (sideButton(e)) return;
    if (!canPlay()) return;
    updateMousePos(e); CyberAudio.unlock();
    if (e.button === 2) tryDash();
    else if (e.button === 1) { e.preventDefault(); throwBomb(); }
    else if (e.button === 0) { mouse.down = true; pendingShot = .10; }
  });
  window.addEventListener("mouseup", (e) => { if (e.button === 0) mouse.down = false; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => { if (!canPlay()) return; e.preventDefault(); setPadMode(false); selectWeapon(player.weaponIdx + (e.deltaY > 0 ? 1 : -1)); }, { passive: false });

  // Button edges survive a short tap between frames or the tail of a cooldown.
  // Do not queue actions across pauses, changes of room, or a lost focus.
  let pendingShot=0, pendingDash=0, parryWindow=0;
  function clearCombatInput() {
    pendingShot=pendingDash=parryWindow=0;
  }
  function tryDash() {
    if (!canPlay() || !player) return;
    if (player.dashCd>0) {
      if (player.dashCd<=.10) pendingDash=.10;
      return;
    }
    pendingDash=0;
    const mv = ((keys["KeyD"] || keys["ArrowRight"] ? 1 : 0) - (keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0)) || touchState.moveX || Math.sign(pad.move);
    player.dashDir = mv !== 0 ? mv : player.facing;
    if (WEAPONS[player.weaponIdx].kind === "melee") player.bladeCharge = 1.2;
    player.dashClaimed = false;
    player.dashTimer = 0.14; player.dashCd = dashCooldown(); player.invuln = Math.max(player.invuln, 0.24); player.vy = 0;
    shake = Math.max(shake, 2.5); CyberAudio.dash(); burstParticles(player.x, player.y - 22, "#35e6ff", 14, 120);
    runHook("onDashOrAirJump", hookApi);
  }

  window.addEventListener("keydown", (e) => {
    if (prologue.active) {
      if (e.code==="Tab") {
        e.preventDefault();
        (document.activeElement===$("film-pause") ? $("film-skip") : $("film-pause")).focus();
      } else if (e.code==="Escape" || e.code==="Space") {
        e.preventDefault();
        if (e.repeat) return;
        if (e.code==="Escape" || e.target===$("film-skip")) prologue.finish();
        else prologue.toggle();
      }
      return;
    }
    if (elOverlay.inert) return;
    if (!$("settings").hidden) {
      if (e.code === "Escape" && !e.repeat) closeSettings();
      if (e.code === "Tab") {
        const first = $("close-settings"), last = $("reset-settings");
        if (document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
      return;
    }
    if (paused && e.target===roomPicker && e.code!=="Escape") return;
    if ((e.target === prompt || e.target === firstDoor) && ["Space", "Enter"].includes(e.code)) return;
    if (e.code === "Space" && !vnActive && !canPlay() && e.target.closest?.("button, summary")) return;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    if (e.code === "Escape") {
      if (e.repeat) return;
      if (!$("replace-modal").hidden) { $("replace-modal").hidden = true; return; }
      if (guideOpen) { guideOpen = false; elGuideModal.classList.remove("show"); return; }
      if (hubOpen) { closeHub(); return; }
      if (!elOverlay.classList.contains("hidden") && !$("menu-modes").hidden) { showModes(false); return; }
      if (vnActive) { closeDialogue(); return; }
      if (running && !draftOpen) setPaused(!paused);
      return;
    }
    if (guideOpen || paused || hubOpen || !running) return;
    if (draftOpen) {
      if (e.repeat) return;
      if (e.code === "Digit1") pickDraft(0);
      else if (e.code === "Digit2") pickDraft(1);
      else if (e.code === "Digit3") pickDraft(2);
      return;
    }
    if (vnActive) {
      if (e.repeat) return;
      if (elVnChoices.classList.contains("show") && ["Digit1", "Digit2"].includes(e.code)) {
        elVnChoices.children[Number(e.code.slice(-1)) - 1]?.click();
        return;
      }
      if (e.code === "Space" || e.code === "Enter" || e.code === "KeyE") advanceDialogue();
      return;
    }
    // Auto-repeat after a modal or a focus loss is not a new press.
    if (e.repeat && !keys[e.code]) return;
    keys[e.code] = true;
    CyberAudio.unlock();
    if (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp") {
      if (keys["KeyS"] || keys["ArrowDown"]) player.dropTimer = 0.22; else player.jumpBuf = 0.14;
    }
    if (e.code === "KeyS" || e.code === "ArrowDown") player.dropTimer = 0.22;
    if (!e.repeat && (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyK")) tryDash();
    if (e.code.startsWith("Digit")) { const n = parseInt(e.code.slice(5), 10); if (n >= 1 && n <= WEAPONS.length) selectWeapon(n - 1); }
    if (e.code === "KeyQ") selectWeapon(player.weaponIdx + 1);
    if (e.code === "KeyR" || e.code === "KeyF") triggerWeaponSkill();
    if (e.code === "KeyG") throwBomb();
    if (e.code === "KeyH" && !e.repeat) hatchOneEgg();
    if (e.code === "KeyE" && !e.repeat) tryInteract();
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });

  elVnBox.addEventListener("click", (e) => { if (e.target !== btnVnSkip) advanceDialogue(); });
  btnVnSkip.addEventListener("click", (e) => { e.stopPropagation(); closeDialogue(); });

  function setPaused(on) {
    if (!running || (on && !canPlay())) return;
    clearKeys();
    paused = on;
    $("pause-modal").hidden = !on;
    updateGuidance();
    CyberAudio.setDucked(on);
    if (on) {
      $("equipment").open = false;
      $("pause-modal").querySelector(".session-panel").scrollTop = 0;
      renderPause();
    }
  }

  function renderPause() {
    const wp = WEAPONS[player.weaponIdx], stats = getStats(player, wp);
    renderReturns();
    $("pause-stats").textContent = `得分 ${score}　击杀 ${kills}　连击 ×${combo}　结晶 ${Story.save.crystals}`;
    $("gear-summary").textContent = wp.name + "　/　纪念品 " + Object.keys(player.souvenirs).length + " 种";
    $("gear-weapon").textContent = `战斗充能　智慧 ${Math.round(player.wisdom)}%　愤怒 ${Math.round(player.fury)}%
基础伤害 ${stats.baseDmg}　暴击 ${Math.round(stats.critChance*100)}%　攻击间隔 ${stats.fireInterval.toFixed(2)} 秒
${wp.skillName} · ${wp.skillDesc}`;
    $("pause-location").textContent = floor.floorNum ? "F" + floor.floorNum + " · " + floor.biome.name : "实战教学";
    const route = !tutState && guideRoute(touchState.enabled);
    $("pause-route").textContent = route ? route.name + "　" + route.text : tutState ? "完成练习后返回酒吧" : "清除敌人后开门";
    const next = nextPet(), lead = pets[0];
    const marks = Object.entries(Story.POST_BOSS_STORIES).map(([n, post]) => {
      const mark = post.choices.find(ch => player.choices.includes(ch.reward));
      return mark ? "F" + n + " · " + mark.detail : "";
    });
    const history = routeSummary();
    $("pause-choices").textContent = [activeRules(player), history && "前两层足迹\n" + history, choiceSummary(), ...marks,
      player.halfHeart ? "已积累半颗红心" : ""].filter(Boolean).join("\n");
    $("pause-pets").textContent = [pets.length ? petSummary() : "",
      lead && (lead.name + " · " + (paths[lead.path] || "随队清房 " + (lead.bond || 0) + "/2 · 可进化一次")),
      eggs.length ? "下一枚 · " + next.name + (pad.active ? "。按 X" : "。按 H 或点宠蛋")+"立即孵化，清战斗房自动强化孵化一枚，" + next.bonus + "。" : ""].filter(Boolean).join("\n");
    petActions();
    $("pause-save").textContent = Story.practice ? "自由试玩 · 本局不会写入正式进度"
      : !floor.floorNum ? "进入第一层并选择初始装备后开始自动保存"
      : `回到主菜单或刷新后，将从 F${floor.floorNum} 起点恢复。本层已领取的结晶会保留。`;
  }

  function autoPause() {
    clearKeys();
    if (canPlay()) setPaused(true);
  }

  function setMode(practice) {
    Story.setPractice(practice);
    $("stage-wrap").classList.toggle("practice", practice);
    $("hub-mode").textContent = practice ? "自由试玩 · 天赋和奖励仅本次有效" : "永久强化与记忆档案";
    $("btn-rc-hub").textContent = practice ? "试玩天赋" : "天赋 / 权柄 / 结局";
  }

  function activeRules(subject) {
    return Object.entries(contracts).filter(([key]) => subject[key]).map(([, [name]]) => name).join(" · ");
  }

  const btnContinue = $("btn-continue");
  function showModes(open, focus = true) {
    $("menu-home").hidden = $("ov-title").hidden = open;
    $("menu-modes").hidden = !open;
    if (focus) (open ? $("mode-list").firstElementChild : $("menu-more")).focus();
  }
  $("menu-more").onclick = () => showModes(true);
  $("menu-back").onclick = () => showModes(false);

  function refreshMenu() {
    const cp = readFloorEntry();
    btnContinue.hidden = !cp;
    if (cp) btnContinue.lastElementChild.textContent = "第 " + cp.floorNum + " 层 · " + CyberDungeon.getBiome(cp.floorNum).sin.split(" ")[0];
    const primary = cp ? btnContinue : btnAdventure;
    // Keep one physical button per action, including its keyboard and confirmation behavior.
    $("menu-primary").replaceChildren(primary);
    $("mode-list").replaceChildren(...[btnTraining, btnAdventure, $("btn-dock-trial"), $("btn-practice")].filter(btn => btn !== primary));
    btnAdventure.firstElementChild.textContent = cp ? "新冒险" : "开始冒险";
    btnAdventure.lastElementChild.textContent = "第一层 · 暴食街";
    const rules = activeRules(Story.save);
    $("menu-note").textContent = !Story.stored ? "本机无法存档，关闭页面后进度会丢失。"
      : Story.save.checkpoint && !cp ? "本局存档无法恢复，可保留天赋重新开始。"
      : rules ? "新局 · " + rules : "";
  }

  function mainMenu() {
    clearKeys();
    dismissDialogs();
    running = gameOver = false;
    setBounds(null);
    combatFX.reset();
    player = floor = curRoom = floorPortal = tutState = null;
    updateCombatDisplay();
    updateGuidance();
    defeat = null;
    elRunCard.classList.remove("show");
    elBossCutin.classList.remove("show");
    elBossWrap.style.display = "none";
    elToast.classList.remove("show");
    setMode(false);
    titleSince = performance.now();
    titleScene.idle(0);
    elOverlay.classList.remove("hidden");
    showModes(false, false);
    CyberAudio.setBgm("club");
    CyberAudio.setMood("normal");
    refreshMenu();
  }

  function leaveTitle(start) {
    if (elOverlay.inert || !assetsReady) return;
    if (handheld && portrait.matches && landscapeMode === null) enterLandscape();
    CyberAudio.unlock();
    if (reduceMotion) return start();
    elOverlay.inert = true;
    elOverlay.classList.add("departing");
    const clicked = performance.now();
    let landed = false;
    function rise(now) {
      const elapsed = now - clicked;
      titleScene.rise(elapsed);
      if (!landed && elapsed >= 525) {
        landed = true;
        CyberAudio.footstep();
      }
      if (elapsed < 920) return requestAnimationFrame(rise);
      elOverlay.classList.remove("departing");
      elOverlay.inert = false;
      start();
    }
    requestAnimationFrame(rise);
  }

  const chapters=window.PrideFilms.catalog;
  // The original game state (dialogue, reward choice or result) already exists
  // behind the film. No replay, skip or callback is allowed to settle it again.
  function screenChapters(...ids) {
    if (Story.practice || prologue.active) return false;
    const queue=ids.map(id=>chapters.find(f=>f.id===id))
      .filter(f=>f && !Story.save.films.includes(f.id));
    if (!queue.length) return false;
    Story.save.films.push(...queue.map(f=>f.id));
    Story.persist();
    if (!prefs.films) return false;
    markPadItem(null);
    pad.root=null;
    const next=()=>{
      clearKeys();
      if (queue.length) prologue.play(next,queue.shift());
    };
    prologue.input(pad.active,touchState.enabled);
    next();
    return true;
  }

  function renderTheater(save) {
    // Older profiles predate the theater. Only unlock what progress proves.
    const known=f=>save.films.includes(f.id) || (f.kind==="ending" ? save.endings.includes(f.id)
      : f.kind==="road" ? save.archives.includes("file_0"+(f.i+3))
      : save.defeated.includes(f.i+1));
    const all=[{id:"intro",title:"弑王之夜",color:"#ff80ac",kind:"intro",duration:33},...chapters];
    const types={intro:"序章",in:"登场",out:"落幕",road:"旅途",ending:"终章"};
    const cards=all.map(f=>{
      const open=f.id==="intro" || known(f);
      const floorTag=f.kind==="intro" || f.kind==="ending" ? "" : "F"+(f.i+1)+" · ";
      return '<button type="button" style="--accent:'+(open?f.color:"#847e99")+'" '+
        (open?'data-film="'+f.id+'"':'disabled')+'><span>'+floorTag+types[f.kind]+
        (open?'　'+Math.round(f.duration)+' 秒':'')+'</span><b>'+(open?'▷ '+f.title:'尚未解锁')+'</b></button>';
    });
    elHubContent.innerHTML='<h3 class="sin-section">剧情回看　'+(1+chapters.filter(known).length)+
      ' / 21　·　正式冒险解锁，回看不改变存档</h3><div class="film-list">'+cards.join("")+'</div>';
    for (const button of elHubContent.querySelectorAll("[data-film]")) {
      button.onclick=()=>{
        if (button.dataset.film==="intro") return playPrologue(false);
        const f=chapters.find(item=>item.id===button.dataset.film);
        if (!f || !known(f) || prologue.active) return;
        clearKeys();
        CyberAudio.unlock();
        prologue.input(pad.active,touchState.enabled);
        prologue.play(()=>button.focus({preventScroll:true}),f);
      };
    }
  }

  // Title replays never write to the campaign. Remember a complete viewing
  // until the player actually asks for a new run.
  let watchedPrologue=false;
  function launchAdventure() {
    if (!Story.save.seenIntro) {
      Story.save.seenIntro=true;
      Story.persist();
    }
    leaveTitle(()=>beginRun(false));
  }
  function playPrologue(launch) {
    if (!assetsReady || elOverlay.inert) return;
    if (handheld && portrait.matches && landscapeMode===null) enterLandscape();
    CyberAudio.unlock();
    clearKeys();
    markPadItem(null);
    elOverlay.inert=true;
    elOverlay.classList.add("remembering");
    prologue.input(pad.active,touchState.enabled);
    prologue.play(completed=>{
      if (completed) watchedPrologue=true;
      elOverlay.classList.remove("remembering");
      elOverlay.inert=false;
      titleSince=performance.now();
      if (launch) launchAdventure();
      else elHubContent.querySelector('[data-film="intro"]').focus({preventScroll:true});
    });
  }
  $("menu-film").onclick=()=>{
    if (!assetsReady || elOverlay.inert) return;
    if (handheld && portrait.matches && landscapeMode===null) enterLandscape();
    openHub("films");
    elHubContent.querySelector('[data-film="intro"]').focus();
  };
  $("tab-film").onclick=()=>openHub("films");
  function startAdventure() {
    if (!Story.save.seenIntro && !watchedPrologue) return playPrologue(true);
    launchAdventure();
  }
  function requestAdventure() {
    if (!Story.save.checkpoint) return startAdventure();
    $("replace-modal").hidden = false;
    $("btn-cancel").focus();
  }

  function beginRun(practice, initialFloor = 1) {
    setMode(practice);
    if (!practice && Story.save.checkpoint) {
      Story.save.checkpoint = null;
      Story.persist();
    }
    CyberAudio.unlock();
    elOverlay.classList.add("hidden");
    running = true;
    resetGame(initialFloor, !practice);
  }

  window.addEventListener("blur",()=>{ pad.blurred=true; autoPause(); });
  window.addEventListener("focus",()=>{ pad.blurred=false; pad.refocused=pad.index!==null; });
  document.addEventListener("visibilitychange", () => { if (document.hidden) autoPause(); });
  $("btn-hatch").onclick = () => { if (canPlay()) hatchOneEgg(); };
  $("btn-pause").onclick = () => setPaused(true);
  $("btn-resume").onclick = () => setPaused(false);
  $("btn-menu").onclick = $("btn-rc-menu").onclick = mainMenu;
  btnContinue.onclick = () => leaveTitle(resumeFloor);
  $("btn-practice").onclick = () => leaveTitle(() => beginRun(true));
  function startDockTrial() {
    beginRun(true,null);
    startFloor(1,false,{showcase:"末班货站"});
    const station=floor.rooms.get(curRoom.doors.R);
    station.dockTrial=true;
    selectWeapon(2);
    enterRoom(station.key,"R");
    showToast(touchState.enabled ? "近身来弹 · 点挥刀弹反" : pad.active ? "近身来弹 · 按 RT 弹反" : "近身来弹 · 点左键弹反","");
  }
  $("btn-dock-trial").onclick = () => leaveTitle(startDockTrial);
  $("btn-replace").onclick = () => {
    $("replace-modal").hidden = true;
    startAdventure();
  };
  $("btn-cancel").onclick = () => { $("replace-modal").hidden = true; };
  btnTraining.onclick = () => leaveTitle(() => {
    const destination = readFloorEntry() ? "resume" : "new";
    setMode(true);
    elOverlay.classList.add("hidden");
    running = true;
    startTutorial(destination);
  });
  btnAdventure.onclick = requestAdventure;
  function practiceAction(action) {
    if (!Story.practice) return;
    if (paused) setPaused(false);
    if (canPlay()) action();
  }
  btnF0.onclick = () => practiceAction(startTutorial);
  btnTutSkip.onclick = exitTutorial;
  function openGuide() {
    clearKeys();
    guideOpen = true;
    elGuideModal.classList.add("show");
  }
  btnGuide.onclick = () => { if (paused || canPlay()) openGuide(); };
  refreshMenu();
  if (btnGuideClose) btnGuideClose.addEventListener("click", () => { guideOpen = false; elGuideModal.classList.remove("show"); });
  btnOpenHub.addEventListener("click", () => { CyberAudio.unlock(); openHub("upg"); });
  btnHub.onclick = () => { if (paused || canPlay()) openHub("upg"); };
  btnHubClose.addEventListener("click", closeHub);
  tabUpg.addEventListener("click", () => openHub("upg"));
  tabArch.addEventListener("click", () => openHub("arch"));
  $("btn-rc-retry").onclick = () => {
    if (Story.practice && curRoom?.dockTrial) return startDockTrial();
    if (Story.practice && curRoom?.lesson) {
      const n=floor.floorNum, step=curRoom.routeStep, weapon=player.weaponIdx;
      beginRun(true,null);
      selectWeapon(weapon);
      startLessonTrial(n,step);
      return;
    }
    beginRun(Story.practice);
  };
  $("tab-sins").onclick = () => openHub("sins");
  $("btn-rc-hub").addEventListener("click", () => openHub(elRunCard.dataset.result === "win" ? "sins" : "upg"));

  // Keep device preferences independent from the campaign and practice snapshots.
  const preferenceKey = "pride_options_v1";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const combatFX = createCombatFX(reduceMotion);
  const defaults = { music: 65, sfx: 80, shake: reduceMotion ? 0 : 55, flash: reduceMotion ? 0 : 65,
    light: true, films:true, touch: ("ontouchstart" in window || navigator.maxTouchPoints > 0) && window.innerWidth <= 1080 };
  const prefs = { ...defaults };
  const prologue = createPrologue($("prologue"), IMGS, reduceMotion, prefs, ms=>titleScene.idle(ms));
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) || "{}");
    for (const [key, value] of Object.entries(defaults)) {
      const v = saved?.[key];
      if (typeof v === typeof value && (typeof v === "boolean" || (Number.isFinite(v) && v >= 0 && v <= 100))) prefs[key] = v;
    }
  } catch { /* Local preferences are optional. */ }

  function syncPreferences(store) {
    for (const [key, value] of Object.entries(prefs)) {
      const control = $("opt-" + key);
      if (control.type === "checkbox") control.checked = value && !control.disabled;
      else {
        control.value = value;
        control.nextElementSibling.textContent = value + "%";
      }
    }
    useNormalLight = prefs.light && !btnLight.disabled;
    setTouchControls(prefs.touch);
    CyberAudio.setVolumes(prefs.music / 100, prefs.sfx / 100);
    if (store) {
      try { localStorage.setItem(preferenceKey, JSON.stringify(prefs)); }
      catch { $("options-note").textContent = "本机存储不可用，设置仅本次生效。"; }
    }
  }

  function openSettings() {
    CyberAudio.unlock();
    $("settings").hidden = false;
    $("close-settings").focus();
  }
  function closeSettings() {
    $("settings").hidden = true;
    $(paused ? "pause-settings" : "menu-settings").focus();
  }
  $("menu-settings").onclick = $("pause-settings").onclick = openSettings;
  $("close-settings").onclick = closeSettings;
  $("reset-settings").onclick = () => { Object.assign(prefs, defaults); syncPreferences(true); };
  for (const key of Object.keys(defaults)) {
    const input = $("opt-" + key);
    input.oninput = () => {
      prefs[key] = input.type === "checkbox" ? input.checked : Number(input.value);
      syncPreferences(true);
    };
    if (key === "sfx") input.onchange = () => CyberAudio.counter();
  }
  syncPreferences(false);
  for (const [id, n, showcase] of [
    ["btn-f-market", 1, true], ["btn-f-shaft", 2, true], ["btn-f-kitchen", 1, "后厨传菜口"],
    ["btn-f-dock", 1, "末班货站"], ["btn-f-court", 1, "货运天井"]
  ]) {
    $(id).onclick = () => practiceAction(() => {
      startFloor(n, false, {showcase});
      const side = n === 1 ? "R" : "U";
      const target = [...floor.rooms.values()].find(r => r.routeStep === n);
      enterRoom(target.key, side);
    });
  }
  function startLessonTrial(n,step=1) {
    startFloor(n,false,{firstPass:true,guidedStart:true,echo:n>1});
    const rooms=[...floor.rooms.values()];
    const room=rooms.find(r=>r.routeStep===step);
    const prev=step===1 ? floor.rooms.get(floor.startKey) : rooms.find(r=>r.routeStep===step-1);
    enterRoom(room.key,Object.keys(prev.doors).find(side=>prev.doors[side]===room.key));
  }

  const roomPicker=$("btn-f-room");
  const lessonGroup=document.createElement("optgroup");
  lessonGroup.label="首通路线 · 从第一战开始";
  for (let n=1;n<=6;n++) {
    lessonGroup.appendChild(new Option("F"+n+" "+CyberDungeon.getBiome(n).sin.split(" ")[0]+" · 首通路线",n+"/lesson"));
  }
  roomPicker.appendChild(lessonGroup);
  for (let n=1;n<=6;n++) {
    const group=document.createElement("optgroup");
    group.label="F"+n+" · "+CyberDungeon.getBiome(n).name.split(" · ")[0];
    for (const name of CyberDungeon.stageNames(n)) group.appendChild(new Option(name,n+"/"+name));
    roomPicker.appendChild(group);
  }
  roomPicker.onchange=()=>{
    if (!roomPicker.value) return;
    const [n,name]=roomPicker.value.split("/");
    roomPicker.value="";
    roomPicker.blur();
    practiceAction(()=>{
      if (name==="lesson") return startLessonTrial(Number(n));
      startFloor(Number(n),false,{showcase:name});
      const target=[...floor.rooms.values()].find(r=>r.stage?.name===name);
      enterRoom(target.key,target.stage.shaft?"U":target.doors.L?"R":target.doors.R?"L":"U");
    });
  };
  btnGift.onclick = () => practiceAction(() => grantSouvenir(SOUVENIRS[Math.floor(Math.random() * SOUVENIRS.length)]));
  for (let f = 1; f <= 6; f++) {
    const btn = $(`btn-f${f}`);
    if (btn) btn.addEventListener("click", () => {
      practiceAction(() => startFloor(f, false));
    });
  }

  // ── Mobile / Tablet Virtual Joystick & Multi-Touch Controls ───────────────
  function setTouchControls(on) {
    on=on && !pad.active;
    touchState.enabled = on;
    elTouchControls.classList.toggle("active", on);
    btnTouch.checked = on;
    refreshInputLabels();
  }
  const joyBase = $("joy-base"), joyKnob = $("joy-knob");
  let joyPid = null;
  // A locked portrait browser gets the same landscape scene as a rotated phone.
  // Never rotate twice if the browser subsequently changes the viewport itself.
  const portrait = matchMedia("(orientation: portrait)");
  const handheld = navigator.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches;
  let landscapeMode = null; // false means the player explicitly left landscape mode
  let rotated = false;
  const fullscreen = () => document.fullscreenElement === document.documentElement;

  function syncDisplay() {
    const turn = landscapeMode === true && portrait.matches;
    if (rotated !== turn) {
      rotated = turn;
      document.body.classList.toggle("rotated", rotated);
      clearKeys();
    }
    const portraitTip = portrait.matches && !rotated;
    const leave = rotated || fullscreen();
    const label = leave ? (rotated ? "退出横屏" : "退出全屏") : portrait.matches ? "横屏游玩" : "全屏";
    const available = leave || portrait.matches || (handheld && document.fullscreenEnabled);
    $("menu-display").hidden = !available || portraitTip;
    $("pause-display").hidden = !available;
    $("menu-display").textContent = $("pause-display").textContent = label;
  }

  async function enterLandscape() {
    landscapeMode = true;
    syncDisplay();
    try {
      if (!fullscreen() && document.fullscreenEnabled) await document.documentElement.requestFullscreen();
      if (landscapeMode && fullscreen()) await screen.orientation?.lock?.("landscape");
    } catch { /* Some in-app browsers allow neither fullscreen nor locking. */ }
    syncDisplay();
  }

  function exitLandscape() {
    landscapeMode = false;
    if (fullscreen()) {
      try { screen.orientation?.unlock?.(); } catch { /* No native lock. */ }
      document.exitFullscreen().catch(syncDisplay);
    }
    syncDisplay();
  }

  $("rotate-play").onclick = enterLandscape;
  $("menu-display").onclick = $("pause-display").onclick = () => {
    if (fullscreen() || rotated) exitLandscape();
    else enterLandscape();
  };
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) landscapeMode = false;
    syncDisplay();
  });
  window.addEventListener("resize", syncDisplay);
  portrait.addEventListener("change", () => { clearKeys(); syncDisplay(); });
  syncDisplay();

  // Normalize hits in the unrotated element's coordinate space.
  function localPoint(element, clientX, clientY) {
    const r = element.getBoundingClientRect();
    const x = (clientX - r.left) / r.width, y = (clientY - r.top) / r.height;
    return rotated ? { x:y, y:1-x } : { x, y };
  }

  function updateJoy(clientX, clientY) {
    const point = localPoint(joyBase, clientX, clientY);
    const dx = (point.x - .5) * joyBase.offsetWidth, dy = (point.y - .5) * joyBase.offsetHeight;
    const maxR = joyBase.offsetWidth * 0.36;
    const dist = Math.hypot(dx, dy) || 1;
    const clamped = Math.min(dist, maxR);
    const nx = (dx / dist) * (clamped / maxR), ny = (dy / dist) * (clamped / maxR);
    joyKnob.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
    touchState.moveX = Math.abs(nx) > 0.2 ? Math.sign(nx) : 0;
    touchState.drop = ny > 0.65;
    if (touchState.drop && player) player.dropTimer = 0.22;
  }
  joyBase.addEventListener("pointerdown", (e) => { if (!canPlay()) return; CyberAudio.unlock(); joyPid = e.pointerId; joyBase.setPointerCapture(e.pointerId); updateJoy(e.clientX, e.clientY); });
  joyBase.addEventListener("pointermove", (e) => { if (e.pointerId === joyPid) updateJoy(e.clientX, e.clientY); });
  const resetJoy = (e) => { if (e.pointerId === joyPid) { joyPid = null; touchState.moveX = 0; touchState.drop = false; joyKnob.style.transform = ""; } };
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) joyBase.addEventListener(type, resetJoy);

  elTouchControls.querySelectorAll(".t-btn").forEach((btn) => {
    const act = btn.dataset.act;
    btn.addEventListener("pointerdown", (e) => {
      if (!canPlay()) return;
      e.preventDefault(); CyberAudio.unlock(); btn.classList.add("pressed");
      if (act === "jump") { player.jumpBuf = 0.16; keys["Space"] = true; }
      else if (act === "dash") tryDash();
      else if (act === "skill") triggerWeaponSkill();
      else if (act === "bomb") throwBomb();
      else if (act === "interact") tryInteract();
      else if (act === "weapon") selectWeapon(player.weaponIdx + 1);
      else if (act === "fire") { touchState.fire = true; pendingShot = .10; }
    });
    const rel = (event) => {
      btn.classList.remove("pressed");
      if (act === "jump") keys["Space"] = false;
      else if (act === "fire") {
        touchState.fire = false;
        if (event.type === "pointercancel") pendingShot=0;
      }
    };
    btn.addEventListener("pointerup", rel); btn.addEventListener("pointercancel", rel); btn.addEventListener("pointerleave", rel);
  });

  // ── Main Update Loop (Dynamic Platforms, Conveyors, Lasers, Piano, 4 Bosses) ─
  const fanAngles = [-0.32, -0.16, 0, 0.16, 0.32];

  function stepElite(e, dt) {
    e.cd -= dt;
    if (e.cd > 0.75) {
      if (e.type === "shield") {
        e.facing = Math.sign(player.x - e.x) || e.facing;
        e.x += e.facing * 38 * dt;
      } else {
        const goal = player.x < view.x+view.w/2 ? view.x+155 : view.x+view.w-155;
        e.x += (goal - e.x) * dt;
        e.y += ((curRoom.stage ? Math.min(groundAt(e.x)-72,view.y+152) : 80) - e.y) * dt;
      }
      return;
    }
    // Hold the displayed direction until the attack has fired.
    if (e.aim == null) {
      e.aim = Math.atan2(player.y - 24 - e.y, player.x - e.x);
      e.kbx = 0;
    }
    if (e.cd > 0) return;
    if (e.type === "drone") {
      for (const off of fanAngles) {
        const a = e.aim + off;
        enemyBullets.push({ source: e.elite + " · 扇形齐射", x: e.x, y: e.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, r: 3.5, col: "#ff75c5" });
      }
    } else {
      shockwaves.push({ source: e.elite + " · 震地", x: e.x, y: FLOOR_Y, vx: e.facing * 158, h: 22, life: 2.8 });
    }
    e.cd = 2.6;
    e.aim = null;
  }

  // Warning and damage share one set of rectangles. Removing the boss ends the pattern.
  function favoriteWeapon() {
    const counts = player.usage;
    const best = Math.max(...counts);
    return counts[player.weaponIdx] === best ? player.weaponIdx : counts.indexOf(best);
  }

  // Keep the tell and the emitted spread aligned for all six weapon families.
  const copySpread={katana:[-.22,0,.22],shotgun:[-.66,-.44,-.22,0,.22,.44,.66],guitar:[-.65,.65]};
  function castCopy(e, angle) {
    const weapon = WEAPONS[e.copy];
    const emit = (offset, speed, r, extra = {}) => {
      enemyBullets.push({ source: "嫉妒 · " + weapon.name, x: e.x, y: e.y, r, col: "#25ff99",
        vx: Math.cos(angle + offset) * speed, vy: Math.sin(angle + offset) * speed, ...extra });
    };
    switch (weapon.id) {
      case "smg":
        for (const speed of [110, 145, 180, 215]) emit(0, speed, 3);
        break;
      case "railgun": emit(0, 295, 6); break;
      case "katana":
        for (const off of copySpread.katana) emit(off, 185, 5);
        e.vx = Math.sign(player.x - e.x || 1) * 140;
        break;
      case "shotgun":
        for (const off of copySpread.shotgun) emit(off, 142, 3);
        break;
      case "guitar":
        for (const off of copySpread.guitar) emit(off, 145, 4, { rebound: true });
        break;
      case "blackhole": emit(0, 78, 8, { homingPlayer: true, gravity: true }); break;
    }
  }

  function stepArena(e, dt) {
    const feast = e.bossKind === "boss_skull";
    if (!feast && e.bossKind !== "boss_mech") return;
    if (!e.arena || e.arena.remaining <= 0) {
      CyberAudio.warning(false);
      const left = e.arena ? !e.arena.left : player.x < W / 2;
      const center = Math.max(WALL_L + 83, Math.min(WALL_R - 83, player.x));
      const zones = feast
        ? [-70, 0, 70].map(offset => ({ x: center + offset - 13, y: 12, w: 26, h: FLOOR_Y - 12 }))
        : [{ x: left ? WALL_L : W / 2, y: FLOOR_Y - 32, w: W / 2 - WALL_L, h: 32 }];
      e.arena = { first: !e.arena, left, zones, label: feast ? "暴食 · 落拍" : "暴怒 · 地板过热",
        color: feast ? "#ff60b4" : "#ff9b42", remaining: feast ? 3.5 : 4.2, warning: 1.1, active: feast ? 0.22 : 1.75 };
    }
    const arena = e.arena;
    arena.remaining -= dt;
    if (!feast && arena.active > 0 && player.dashTimer > 0 && player.y >= FLOOR_Y - 32 &&
        (player.x < W / 2) === arena.left) {
      arena.active = arena.warning = 0;
      addFloatText(player.x, player.y - 52, "泄压成功", "#7dffb3");
      return;
    }
    if (arena.warning > 0) { arena.warning -= dt; return; }
    if (arena.active <= 0) return;
    arena.active -= dt;
    for (const z of arena.zones) {
      if (player.x >= z.x && player.x <= z.x + z.w && player.y > z.y && player.y - 32 < z.y + z.h) {
        damagePlayer(1, arena.label);
      }
    }
  }

  function restoreShield(label, amount) {
    const gain = Math.min(amount, player.maxShield - player.shield);
    if (gain <= 0) return;
    player.shield += gain;
    addFloatText(player.x, player.y-50, label + " +" + gain + " 盾", "#7bfff5");
    syncHud();
  }

  function recordKill(e) {
    if (e.elite && curRoom.type === "combat") restoreShield("精英击破", 1);
    kills++; combo = Math.min(18, combo + 1); comboTimer = 3.2;
    score += (e.type === "boss" ? 2500 : e.type === "lust_clone" ? 80 : 130) * combo; lastKillPos = { x: e.x, y: e.y };
    shake = Math.max(shake, e.type === "boss" ? 12 : 4); hitstop = e.type === "boss" ? 0.08 : 0.02;
    const pCol = e.sinId === "envy" ? "#25ff99" : e.sinId === "lust" ? "#ff388c" : e.sinId === "astral" ? "#ffe36e" : "#ff1e97";
    const weight = combatFX.defeat(e, pCol, combo >= 10, view);
    CyberAudio.explode(weight);
    if (e.type === "kamikaze") {
      explodeAt(e.x, e.y, 46, 36, e.sinId === "lust" ? "#ff388c" : "#ff6624");
      if (e.sinId === "reactor") {
        firePools.push({ x: e.x, y: FLOOR_Y, w: 42, life: 2.8, dps: 12, tick: 0.35, hostile: true });
      } else if (e.sinId === "lust") {
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a) * 102, vy: Math.sin(a) * 102, r: 3.2, col: "#ff4da6" }); }
      }
    } else {
      burstParticles(e.x, e.y, pCol, e.type === "boss" ? 48 : 18, 150); burstParticles(e.x, e.y, "#35e6ff", 14, 130);
    }
    runHook("onKill", hookApi);
    if (e.type !== "lust_clone" && Math.random() < 0.72) spawnLootDrop(e.x, e.y, "coin");
    if (e.sinId === "astral" && e.type !== "boss") spawnLootDrop(e.x + 8, e.y, "coin");
    if (combo === 6 || combo === 12) {
      const q = Story.PRIDE_QUIPS.combo[Math.floor(Math.random() * Story.PRIDE_QUIPS.combo.length)];
      addFloatText(player.x, player.y - 54, `「${q}」`, "#ff7ac6");
    }
  }

  function finishBoss(boss) {
    defeat = { kind: floor.biome.bossKind, x: boss.x, y: boss.y, age: 0 };
    CyberAudio.victory();
    curRoom.enemies = [];
    curRoom.cleared = true;
    enemyBullets = []; bossBombs = []; shockwaves = []; cryoPillars = []; firePools = [];
    elBossWrap.style.display = "none";
    elBossCutin.classList.remove("show");
    drawMinimap();
    updateRoomBgm();
    if (!Story.save.defeated.includes(floor.floorNum)) Story.save.defeated.push(floor.floorNum);
    const credited = creditOnce("boss", 25);
    if (floor.floorNum < 6 && eggs.length) hatchOneEgg(true);
    if (floor.floorNum === 6) {
      const ending=showRunCard(true);
      screenChapters("out6",ending);
      return;
    }
    player.hp = Math.min(player.maxHp, player.hp + 2);
    for (let k = 0; k < 6; k++) spawnLootDrop(boss.x, boss.y, "coin");
    spawnLootDrop(boss.x, boss.y, "egg");
    const picks = [...SOUVENIRS].sort(() => Math.random() - 0.5).slice(0, 2);
    picks.forEach((def, i) => curRoom.pedestals.push({ x: W / 2 + (i ? 52 : -52), y: FLOOR_Y, def, bob: i }));
    const post = Story.POST_BOSS_STORIES[floor.floorNum];
    playDialogue(post.lines, () => {
      floorPortal = { x: W / 2, y: FLOOR_Y };
      showToast(credited ? "原罪领主击破！+25💎 原罪结晶" : "原罪领主击破 · 本层结晶已领取", `靠近中央传送门，${touchState.enabled ? "点「进入」" : actionHint()}前往第 ${floor.floorNum + 1} 层。`);
    }, post.choices);
    screenChapters("out"+floor.floorNum);
    syncHud();
  }

  function update(dt) {
    pollGamepad();
    if (prologue.active) return;
    step(dt);
    if (canPlay()) {
      const waiting = curRoom.cleared && !tutState && player.onGround && Math.abs(player.vx)<1 &&
        !mouse.down && !pad.fire && !touchState.fire && !draftOpen && !openingExit();
      routeIdle = waiting ? routeIdle + dt : 0;
    }
    updateCombatDisplay();
    updateGuidance();
    const warning = $("storage-warning");
    const hideWarning = Story.stored || Story.practice;
    if (warning.hidden !== hideWarning) warning.hidden = hideWarning;
    if (running && player && player.hp <= 0) {
      // A last-hit EMP can kill the final boss after the normal enemy loop.
      const boss = floor.floorNum === 6 && curRoom.enemies.find(e => e.type === "boss" && e.hp <= 0);
      if (boss) {
        recordKill(boss);
        finishBoss(boss);
      } else showRunCard(false);
    }
  }

  function step(dt) {
    if (paused || hubOpen || draftOpen || guideOpen) return;
    combatFX.tick(dt);
    if (defeat && (defeat.age += dt) >= 0.64) defeat = null;
    if (!vnActive && !gameOver) time += dt;
    if (toastTimer > 0 && (toastTimer -= dt) <= 0) elToast.classList.remove("show");
    if (cutinTimer > 0 && (cutinTimer -= dt) <= 0) elBossCutin.classList.remove("show");
    if (roomFade > 0) roomFade = Math.max(0, roomFade - dt);
    if (shake > 0) shake = Math.max(0, shake - dt * 26);

    const weather = floor ? floor.biome.weather : "rain";
    for (const r of weatherPts) {
      if (weather === "embers") {
        r.y -= r.sp * 0.55 * dt; r.x += Math.sin(time * 3 + r.ph) * 18 * dt;
        if (r.y < 0) { r.y = FLOOR_Y; r.x = Math.random() * W; }
      } else if (weather === "snow") {
        r.y += r.sp * 0.35 * dt; r.x += Math.sin(time * 2 + r.ph) * 16 * dt;
        if (r.y > FLOOR_Y) { r.y = -4; r.x = Math.random() * W; }
      } else if (weather === "petals") {
        r.y += r.sp * 0.28 * dt; r.x += Math.sin(time * 2.6 + r.ph) * 28 * dt - 8 * dt;
        if (r.y > FLOOR_Y) { r.y = -4; r.x = Math.random() * W; }
      } else if (weather === "glitch") {
        r.y += r.sp * 0.95 * dt;
        if (r.y > FLOOR_Y) { r.y = -10; r.x = Math.random() * W; }
      } else if (weather === "stars") {
        r.x -= 8 * dt; if (r.x < 0) r.x = W;
      } else {
        r.y += r.sp * dt; r.x -= 20 * dt;
        if (r.y > FLOOR_Y) { r.y = -6; r.x = Math.random() * (W + 40); }
      }
    }

    if (vnActive) {
      const cur = vnQueue[vnIdx];
      if (cur && vnShown < cur.text.length) {
        vnTick += dt * 36;
        while (vnTick >= 1 && vnShown < cur.text.length) {
          vnTick -= 1; vnShown++;
          if (vnShown % 3 === 0) CyberAudio.typeBlip(cur.speaker === "dzy" ? 540 : cur.speaker === "boss" ? 360 : 720);
        }
        elVnText.textContent = cur.text.slice(0, vnShown);
      } else if (cur && vnShown >= cur.text.length && vnIdx === vnQueue.length - 1 && vnChoices) {
        showVnChoicesIfReady();
      }
      return;
    }
    if (!running || !player || !curRoom) return;
    if (hitstop > 0) { hitstop -= dt; return; }

    const biome = floor.biome;
    stepMarks(dt);
    if (curRoom.lesson && !curRoom.cleared && curRoom.stage?.sector) stepLesson(dt);
    for (const e of curRoom.enemies) if (e.pressure) e.pressure *= Math.exp(-dt);
    const wp = WEAPONS[player.weaponIdx], st = getStats(player, wp);
    const inFever = combo >= 10;
    if (elFeverPill) elFeverPill.classList.toggle("show", inFever);
    if (inFever && Math.random() < 0.45) {
      particles.push({ x: player.x + (Math.random() - 0.5) * 18, y: player.y - 6 - Math.random() * 34, vx: (Math.random() - 0.5) * 20, vy: -35 - Math.random() * 25, life: 0.25, maxLife: 0.25, size: 2, col: Math.random() < 0.5 ? "#ff1e97" : "#35e6ff" });
    }
    if (player.feastTime > 0) player.feastTime = Math.max(0, player.feastTime - dt);
    const cache = floor.floorNum === 2 && curRoom.props.find(p => p.kind === "supply" && !p.used);
    if (cache && !curRoom.cleared && (cache.remaining -= dt) <= 0) {
      const thief = curRoom.enemies.find(e => e.hp > 0);
      if (thief) {
        cache.used = true;
        thief.hp += 35;
        thief.maxHp += 35;
        addFloatText(thief.x, thief.y - 20, "夺走补给 · +35", "#ff7a65");
      }
    }
    player.dashCd = Math.max(0, player.dashCd - dt);
    if (pendingDash>0 && !player.dashCd) tryDash();
    pendingDash=Math.max(0,pendingDash-dt);
    player.skillCd = Math.max(0, player.skillCd - dt);
    player.overdriveTimer = Math.max(0, player.overdriveTimer - dt);
    player.invuln = Math.max(0, player.invuln - dt);
    player.hurtFlash = Math.max(0, player.hurtFlash - dt);
    player.fireCd = Math.max(0, player.fireCd - dt);
    player.poseTime = Math.max(0, (player.poseTime || 0) - dt);
    player.muzzleFlash = Math.max(0, player.muzzleFlash - dt);
    player.dropTimer = pad.drop || touchState.drop || keys.KeyS || keys.ArrowDown ? .22 : Math.max(0, player.dropTimer - dt);
    player.jumpBuf = Math.max(0, player.jumpBuf - dt);
    elDashBar.style.width = `${Math.round((1 - player.dashCd / dashCooldown()) * 100)}%`;
    elSkillBar.style.width = `${Math.round((1 - player.skillCd / Math.max(1, player.skillMaxCd)) * 100)}%`;
    if (comboTimer > 0 && (comboTimer -= dt) <= 0) { combo = 1; }

    // 1. Update Moving Platforms & Crumbling Hologram Bridges!
    for (const m of curRoom.movers) {
      m.prevX = m.x; m.prevY = m.y;
      if (m.lift) {
        if (curRoom.stage && !curRoom.stage.powered) continue;
        if (m.wait > 0) { m.wait -= dt; continue; }
        const speed = curRoom.stage ? 155 : 78;
        m.y += m.direction * speed * dt;
        if (m.y <= m.top || m.y >= m.bottom) {
          m.y = m.direction < 0 ? m.top : m.bottom;
          m.direction *= -1;
          m.wait = 1.3;
        }
        continue;
      }
      m.x = m.baseX + Math.sin(time * m.speed + m.phase) * m.dx;
      m.y = m.baseY + Math.sin(time * m.speed + m.phase) * m.dy;
    }
    const feature=landmark();
    for (const cr of curRoom.crumblers) {
      if (cr.state === "shaking") {
        cr.timer -= dt;
        if (cr.timer <= 0) {
          cr.state = "gone"; cr.timer = 2.2;
          burstParticles(cr.x + cr.w / 2, cr.y, "#35e6ff", 10, 75);
          if (feature?.kind==="iceEgg" && feature.y===cr.y && feature.x===cr.x+cr.w/2)
            takeLandmark(feature);
        }
      } else if (cr.state === "gone") {
        cr.timer -= dt;
        if (cr.timer <= 0) cr.state = "solid";
      }
    }

    const wasGrounded = player.onGround;
    // 2. Player Movement (Keyboard + Mobile Virtual Joystick + Biome Ice/Low-G!)
    const kbMv = (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0) - (keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0);
    const mv = kbMv || pad.move || touchState.moveX;
    if (player.dashTimer > 0) {
      player.dashTimer -= dt; player.vx = player.dashDir * 340; player.vy = 0;
      if (Math.random() < 0.75) ghosts.push({ x: player.x, y: player.y, facing: player.facing, life: 0.18 });
    } else {
      const accel = (player.onGround ? 1400 * biome.frictionMul : 900);
      const tvx = mv * st.moveSpeed * (curRoom.stage ? 1.25 : 1);
      player.vx = player.vx < tvx ? Math.min(tvx, player.vx + accel * dt) : Math.max(tvx, player.vx - accel * dt);
      if (player.canFly && (pad.jump || keys["Space"] || keys["KeyW"] || keys["ArrowUp"]) && !player.onGround && player.vy > -110) {
        player.vy = Math.max(-130, player.vy - 520 * dt);
        if (Math.random() < 0.45) burstParticles(player.x, player.y - 2, "#8ce8ff", 2, 45);
      } else {
        player.vy = Math.min(360, player.vy + 640 * biome.gravityMul * dt);
      }
    }

    if (player.onGround) { player.coyote = 0.10; player.jumpsLeft = player.maxJumps; }
    else player.coyote = Math.max(0, player.coyote - dt);
    if (player.jumpBuf > 0 && (player.coyote > 0 || player.jumpsLeft > 0)) {
      const isAir = player.coyote <= 0;
      const launch = curRoom.stage?.north && curRoom.cleared && Math.abs(player.x-W/2) <= 32 &&
        player.onGround && player.y === FLOOR_Y;
      player.vy = launch ? -Math.sqrt(1280*biome.gravityMul*(FLOOR_Y-curRoom.stage.north+24))
        : onAwning() ? -Math.sqrt(1280*(player.y-curRoom.stage.pad.y+22))
        : curRoom.stage ? (isAir ? -260 : -320) : (isAir ? -238 : -258);
      player.onGround = false; player.coyote = 0; player.jumpBuf = 0;
      player.jumpsLeft = Math.max(0, player.jumpsLeft - 1);
      CyberAudio.jump(isAir); burstParticles(player.x, player.y - 2, isAir ? "#35e6ff" : "#e7e4f0", isAir ? 12 : 7, 85);
      if (isAir) runHook("onDashOrAirJump", hookApi);
    }

    const prevX = player.x, prevY = player.y, prevFloor = groundAt(player.x);
    player.x += player.vx * dt; player.y += player.vy * dt;

    if (floor.floorNum === 5 && player.dashTimer <= 0) {
      for (const b of enemyBullets) {
        if (b.gravity && Math.hypot(b.x - player.x, b.y - player.y + 24) < 72) {
          player.x += (b.x - player.x) * 0.8 * dt;
        }
      }
    }

    if (curRoom.stage && player.y < 63) {
      player.y = 63;
      player.vy = Math.max(0, player.vy);
    }
    const street = groundAt(player.x);
    if (prevY === prevFloor && wasGrounded && player.vy >= 0 && prevFloor !== street) player.y = street;
    // Door transitions
    if (curRoom.cleared && Math.abs(player.y - street) < 28) {
      if (curRoom.doors.L && player.x <= LEFT_LIMIT && mv < 0) { enterRoom(curRoom.doors.L, "L"); return; }
      if (curRoom.doors.R && player.x >= RIGHT_LIMIT && mv > 0) { enterRoom(curRoom.doors.R, "R"); return; }
    }
    player.x = Math.max(LEFT_LIMIT, Math.min(RIGHT_LIMIT, player.x));

    // Solid slabs catch feet, heads and side contact even during a drop command.
    const dock = curRoom.stage?.dock;
    let onSlab = false;
    for (const deck of solidDecks) {
      const bottom = deck.y + (deck.h ?? 14);
      if (player.x <= deck.x-7 || player.x >= deck.x+deck.w+7 ||
          player.y < deck.y || player.y-38 >= bottom) continue;
      if (prevY <= deck.y && player.vy >= 0) {
        player.y = deck.y; player.vy = 0; onSlab = true;
      } else if (prevY-38 >= bottom) {
        player.y = bottom+38; player.vy = 0;
      } else {
        player.x = prevX < deck.x ? deck.x-7 : deck.x+deck.w+7;
        player.vx = 0;
      }
    }
    // Only broad cache lids can be stood on. Approach from above beats side contact.
    for (const br of curRoom.barricades) {
      if (br.cache && prevY <= br.y+1 && player.y >= br.y && player.x > br.x-7 && player.x < br.x+br.w+7) {
        player.y = br.y;
        player.vy = 0;
      }
    }
    // Destructible Barricades horizontal pushback
    for (const br of curRoom.barricades) {
      if (player.y > br.y + 4 && player.y - 38 < br.y + br.h && player.x + 8 > br.x && player.x - 8 < br.x + br.w) {
        if (player.x < br.x + br.w / 2) player.x = br.x - 8; else player.x = br.x + br.w + 8;
      }
    }

    // Collide Static Platforms + Moving Platforms + Conveyors + Crumblers!
    player.onGround = onSlab || curRoom.barricades.some(br => br.cache && player.y === br.y && player.x > br.x-7 && player.x < br.x+br.w+7);
    if (!player.onGround && player.vy >= 0 && player.dropTimer <= 0) {
      for (const p of curRoom.platforms) {
        if (!p.solid && player.x >= p.x - 6 && player.x <= p.x + p.w + 6 && prevY <= p.y + 4 && player.y >= p.y) {
          player.y = p.y; player.vy = 0; player.onGround = true; break;
        }
      }
      if (!player.onGround) {
        for (const m of curRoom.movers) {
          if (player.x >= m.x - 6 && player.x <= m.x + m.w + 6 && prevY <= m.prevY + 6 &&
              (player.y >= m.y - 2 || (wasGrounded && prevY === m.prevY))) {
            player.y = m.y; player.vy = 0; player.onGround = true;
            player.x = Math.max(LEFT_LIMIT, Math.min(RIGHT_LIMIT, player.x + (m.x - m.prevX)));
            break;
          }
        }
      }
      if (!player.onGround) {
        for (const cv of curRoom.conveyors) {
          if (player.x >= cv.x - 6 && player.x <= cv.x + cv.w + 6 && prevY <= cv.y + 4 && player.y >= cv.y) {
            player.y = cv.y; player.vy = 0; player.onGround = true;
            player.x = Math.max(LEFT_LIMIT, Math.min(RIGHT_LIMIT, player.x + cv.dir * cv.speed * dt));
            break;
          }
        }
      }
      if (!player.onGround) {
        for (const cr of curRoom.crumblers) {
          if (cr.state !== "gone" && player.x >= cr.x - 6 && player.x <= cr.x + cr.w + 6 && prevY <= cr.y + 4 && player.y >= cr.y) {
            player.y = cr.y; player.vy = 0; player.onGround = true;
            if (cr.state === "solid") { cr.state = "shaking"; cr.timer = 0.65; }
            break;
          }
        }
      }
    }
    if (player.y >= street) { player.y = street; player.vy = 0; player.onGround = true; }

    if (!wasGrounded && player.onGround && hasMark("f3_w")) player.landingSlow = 0.4;

    // Floor Lava & Spike Hazards
    if (player.onGround && Math.abs(player.y - FLOOR_Y) < 4 && player.dashTimer <= 0) {
      for (const hz of curRoom.hazards) {
        if (player.x > hz.x + 2 && player.x < hz.x + hz.w - 2) {
          damagePlayer(1, hz.kind === "lava" ? "熔岩" : "地刺");
          player.vy = -180; // bounce out of lava/spikes!
        }
      }
    }

    // Timed Security Laser Grids (dash through with i-frames!)
    if (player.dashTimer <= 0) {
      for (const ls of curRoom.lasers) {
        const cyc = ((time + ls.phase) % ls.period) / ls.period;
        if (cyc < ls.duty) {
          // Point-to-segment distance to player torso
          const px = player.x, py = player.y - 22;
          const dx = ls.x2 - ls.x1, dy = ls.y2 - ls.y1, len2 = Math.max(1, dx * dx + dy * dy);
          const t = Math.max(0, Math.min(1, ((px - ls.x1) * dx + (py - ls.y1) * dy) / len2));
          if (Math.hypot(px - (ls.x1 + t * dx), py - (ls.y1 + t * dy)) < 10) damagePlayer(1, "激光栅栏");
        }
      }
    }

    // 🎹 Piano Room Mini-Game Logic!
    if (curRoom.piano) {
      const pn = curRoom.piano;
      for (const k of pn.keys) { k.lit = Math.max(0, k.lit - dt); k.cooldown = Math.max(0, k.cooldown - dt); }
      if (pn.playingDemo && !pn.solved) {
        pn.showTimer -= dt;
        if (pn.showTimer <= 0) {
          if (pn.showIdx < pn.seq.length) {
            const ki = pn.seq[pn.showIdx];
            pn.keys[ki].lit = 0.45;
            CyberAudio.pianoNote(ki);
            pn.showIdx++; pn.showTimer = 0.55;
          } else {
            pn.playingDemo = false;
          }
        }
      }
      // Detect landing (jump-stomp!) on a piano key so walking past keys never causes unfair MISS!
      const landedOnFloor = prevY < FLOOR_Y - 1 && player.y >= FLOOR_Y;
      if (landedOnFloor) {
        for (const k of pn.keys) {
          if (player.x >= k.x && player.x <= k.x + k.w && k.cooldown <= 0) {
            k.cooldown = 0.55; k.lit = 0.45;
            CyberAudio.pianoNote(k.idx);
            burstParticles(k.x + k.w / 2, FLOOR_Y - 4, k.col, 8, 80);
            if (!pn.solved && !pn.playingDemo) {
              if (k.idx === pn.seq[pn.step]) {
                pn.step++;
                addFloatText(k.x + k.w / 2, FLOOR_Y - 26, `♪ ${pn.step}/${pn.seq.length}`, k.col);
                if (pn.step >= pn.seq.length) {
                  pn.solved = true;
                  CyberAudio.pickup();
                  burstParticles(W * 0.5, FLOOR_Y - 30, "#ffe36e", 34, 165);
                  const def = SOUVENIRS[Math.floor(Math.random() * SOUVENIRS.length)];
                  curRoom.pedestals.push({ x: W * 0.5, y: FLOOR_Y - 24, def, bob: 0 });
                  for (let c = 0; c < 6; c++) spawnLootDrop(W * 0.5, FLOOR_Y - 20, "coin");
                  showToast("🎹 完美演奏 JACKPOT!!", `解锁免费纪念品【${def.name}】+ 6 金币！`);
                }
              } else {
                pn.step = 0; CyberAudio.errorBuzz();
                addFloatText(k.x + k.w / 2, FLOOR_Y - 26, "MISS! 重试", "#ff1e56");
                pn.playingDemo = true; pn.showIdx = 0; pn.showTimer = 0.7;
              }
            }
          }
        }
      }
    }

    if (tutState) stepTutorial();

    if (!curRoom.stage && !tutState) for (const pad of JUMP_PADS) {
      if (curRoom.cleared && curRoom.doors[pad.side]) continue;
      if (player.x >= pad.x && player.x <= pad.x + pad.w && Math.abs(player.y - FLOOR_Y) < 6 && player.vy >= 0) {
        player.vy = -335; player.onGround = false; player.jumpsLeft = player.maxJumps;
        CyberAudio.jump(true); burstParticles(pad.x + pad.w * 0.5, FLOOR_Y - 2, "#35e6ff", 14, 110);
      }
    }

    if (curRoom.stage) {
      trackPlayer(dt);
      if (dock) stepDock(dock.circuit,dt);
      for (const ring of curRoom.stage.rings || []) {
        if (ring.used || player.onGround || Math.hypot(player.x-ring.x, player.y-22-ring.y) > 22) continue;
        ring.used = true;
        player.jumpsLeft = player.maxJumps;
        burstParticles(ring.x, ring.y, "#ffe36e", 12, 72);
        const unlocked=feature?.kind==="vault" && curRoom.stage.rings.every(r=>r.used);
        addFloatText(ring.x, ring.y-24, unlocked?"回跳恢复 · 金库免单":"空中跳跃恢复", "#ffe36e");
        CyberAudio.pickup();
      }
      if (feature?.kind==="spotlight") {
        const lit=player.onGround && player.y===feature.y && Math.abs(player.x-feature.x)<=26;
        feature.hold=lit ? (feature.hold||0)+dt : 0;
        if (feature.hold>=1) takeLandmark(feature);
      }
      const coins = curRoom.stage.coins;
      if (coins) for (let i=coins.length-1; i>=0; i--) {
        const c = coins[i];
        if (Math.hypot(player.x-c.x,player.y-24-c.y)>22) continue;
        coins.splice(i,1);
        player.coins++; CyberAudio.bounce(); syncHud();
        addFloatText(c.x,c.y-10,"+1","#ffe36e");
      }
      const pad = curRoom.stage.pad;
      if (pad && !curRoom.stage.powered && player.onGround && player.y === pad.y && Math.abs(player.x-pad.x) <= 24)
        powerStage();
    }

    if (trail.length === 0 || Math.hypot(player.x - trail[0].x, (player.y - 12) - trail[0].y) > 2.5) {
      trail.unshift({ x: player.x, y: player.y - 12 }); if (trail.length > 90) trail.pop();
    }
    for (let i = 0; i < eggs.length; i++) {
      const pt = trail[Math.min(trail.length - 1, (i + 1) * 7)] || { x: player.x, y: player.y - 12 };
      eggs[i].x += (pt.x - eggs[i].x) * Math.min(1, dt * 11); eggs[i].y += (pt.y - eggs[i].y) * Math.min(1, dt * 11);
    }

    if (pad.active) aimPad();
    else if (touchState.enabled && curRoom.enemies.length > 0) {
      const best = touchTarget();
      player.aimAngle = Math.atan2(best.y - (player.y - 24), best.x - player.x);
      player.facing = best.x >= player.x ? 1 : -1;
    } else if (touchState.enabled) {
      // Keep the last direction when the thumb lifts in an empty room.
      if (touchState.moveX) player.facing = touchState.moveX;
      player.aimAngle = player.facing === 1 ? 0 : Math.PI;
    } else {
      player.aimAngle = Math.atan2(mouse.y - (player.y - 24), mouse.x - player.x);
      player.facing = mouse.x >= player.x ? 1 : -1;
    }
    if (!player.onGround) {
      player.animState = "jump";
      player.animTime = player.vy < -140 ? 1 : player.vy < -40 ? 2 : player.vy < 45 ? 3.5 : player.vy < 140 ? 5 : 6;
    } else if (Math.abs(player.vx) > 14) {
      player.animState = "run"; player.animTime += dt * (11 + Math.abs(player.vx) * 0.03);
    } else {
      player.animState = "idle"; player.animTime += dt * 7;
    }

    if ((mouse.down || pad.fire || touchState.fire || pendingShot>0) && player.fireCd <= 0) {
      pendingShot=0;
      player.fireCd = st.fireInterval * (inFever ? 0.72 : 1.0);
      fireActiveWeapon();
    }
    pendingShot=Math.max(0,pendingShot-dt);

    if (player.bladeCharge > 0) player.bladeCharge = Math.max(0, player.bladeCharge - dt);

    // Orbital Saws, Fire Pools, Black Holes, Pets
    for (const s of saws) {
      s.angle += dt * 5.8;
      s.tick = (s.tick ?? 0.1) - dt;
      if (s.tick > 1e-8) continue;
      s.tick += 0.1;
      const sx = player.x + Math.cos(s.angle) * s.r, sy = player.y - 24 + Math.sin(s.angle) * s.r;
      for (const e of curRoom.enemies) if (Math.hypot(e.x - sx, e.y - sy) < e.r + 10) hitEnemy(e, 20, "#ff4287", 0, 0, 0, true);
    }
    for (let i = firePools.length - 1; i >= 0; i--) {
      const fp = firePools[i]; fp.life -= dt; fp.tick -= dt;
      if (fp.tick <= 0) {
        fp.tick = 0.25;
        if (fp.hostile) {
          if (Math.abs(player.x - fp.x) < fp.w * 0.5 && Math.abs(player.y - fp.y) < 18) damagePlayer(1, "自爆球余焰");
        } else {
          for (const e of curRoom.enemies) if (Math.abs(e.x - fp.x) < fp.w * 0.65 && Math.abs(e.y - fp.y) < 26) hitEnemy(e, Math.round(fp.dps * 0.35), "#ff6633", 0, 0, 0, true);
        }
      }
      if (fp.life <= 0) firePools.splice(i, 1);
    }
    for (let i = blackHoles.length - 1; i >= 0; i--) {
      const bh = blackHoles[i]; bh.life -= dt; bh.tick -= dt;
      if (bh.homing) {
        const target = curRoom.enemies.reduce((best, e) =>
          !best || Math.hypot(e.x - bh.x, e.y - bh.y) < Math.hypot(best.x - bh.x, best.y - bh.y) ? e : best, null);
        if (target) {
          const angle = Math.atan2(target.y - bh.y, target.x - bh.x);
          const force = bh.homing === 1 ? 160 : 210;
          bh.vx += Math.cos(angle) * force * dt;
          bh.vy += Math.sin(angle) * force * dt;
        }
      }
      const decay = Math.pow(0.96, dt * 60);
      const travel = (1 - decay) / (0.04 * 60);
      for (const [axis, velocity, lo, hi] of [["x", "vx", WALL_L + 16, WALL_R - 16], ["y", "vy", 24, FLOOR_Y - 16]]) {
        const pos = bh[axis] + bh[velocity] * travel;
        bh[axis] = Math.max(lo, Math.min(hi, pos));
        bh[velocity] *= decay;
        if (bh[axis] !== pos && bh.bouncesLeft > 0) {
          bh.bouncesLeft--;
          bh[velocity] *= -1;
          bh.dmg = Math.round(bh.dmg * 1.2);
        }
      }
      for (let k = enemyBullets.length - 1; k >= 0; k--) if (Math.hypot(enemyBullets[k].x - bh.x, enemyBullets[k].y - bh.y) < 58) enemyBullets.splice(k, 1);
      for (const e of curRoom.enemies) {
        const d = Math.hypot(bh.x - e.x, bh.y - e.y);
        if (d < bh.pull && e.type !== "boss") { e.x += ((bh.x - e.x) / Math.max(1, d)) * 95 * dt; e.y += ((bh.y - e.y) / Math.max(1, d)) * 95 * dt; }
        if (bh.tick <= 0 && d < 36 + bh.r) hitEnemy(e, Math.round(bh.dmg * 0.45), "#b86bff", bh.nova, bh.cryo, bh.chain, true);
      }
      if (bh.tick <= 0) bh.tick += 0.22;
      if (bh.life <= 0) { explodeAt(bh.x, bh.y, 64, bh.dmg * 2, "#b86bff"); blackHoles.splice(i, 1); }
    }
    for (const pet of pets) {
      pet.angle += dt * (pet.kind === "shield" ? 3.8 : 2.6);
      const rad = pet.kind === "shield" ? 30 : 25;
      pet.x += ((player.x + Math.cos(pet.angle) * rad) - pet.x) * Math.min(1, dt * 10);
      pet.y += ((player.y - 28 + Math.sin(pet.angle * 1.3) * 14) - pet.y) * Math.min(1, dt * 10);
      if (pet.path === "volley" && (pet.pathTimer -= dt) <= 0 && curRoom.enemies.length) {
        pet.pathTimer = 1.5;
        fireCompanion(pet.x, pet.y, 22, "#ffe36e", true);
      }
      if (pet.kind === "shield") {
        for (let k = enemyBullets.length - 1; k >= 0; k--) if (Math.hypot(enemyBullets[k].x - pet.x, enemyBullets[k].y - pet.y) < (pet.evolved ? 18 : 12)) { player.petBlocks = (player.petBlocks || 0) + 1; burstParticles(enemyBullets[k].x, enemyBullets[k].y, pet.col, 6, 80); enemyBullets.splice(k, 1); }
      } else if (pet.kind === "shooter" || pet.kind === "dragon") {
        pet.cd -= dt;
        if (pet.cd <= 0 && curRoom.enemies.length > 0) {
          let best = curRoom.enemies[0], bd = 1e9;
          for (const e of curRoom.enemies) { const d = Math.hypot(e.x - pet.x, e.y - pet.y); if (d < bd) { bd = d; best = e; } }
          pet.cd = pet.kind === "dragon" ? 0.82 : 0.48;
          spawnBulletHelper(pet.x, pet.y, Math.atan2(best.y - pet.y, best.x - pet.x), 240, (pet.kind === "dragon" ? 19 : 13) * (pet.evolved ? 1.5 : 1), pet.col, { petShot: true, r: pet.kind === "dragon" ? 3.5 : 2.5, nova: pet.kind === "dragon" ? 1 : 0, homing: 1 });
        }
      }
    }

    // Cyber Support Drones
    for (const dr of dzyDrones) {
      dr.angle += dt * 2.4;
      const tx = player.x - player.facing * 22 + Math.cos(dr.angle) * 14;
      const ty = player.y - 42 + Math.sin(dr.angle * 1.4) * 7;
      dr.x += (tx - dr.x) * Math.min(1, dt * 8);
      dr.y += (ty - dr.y) * Math.min(1, dt * 8);
      dr.cd -= dt;
      if (dr.cd <= 0 && curRoom.enemies.length > 0) {
        let best = curRoom.enemies[0], bd = 1e9;
        for (const e of curRoom.enemies) { const d = Math.hypot(e.x - dr.x, e.y - dr.y); if (d < bd) { bd = d; best = e; } }
        dr.cd = 0.48;
        spawnBulletHelper(dr.x, dr.y, Math.atan2(best.y - dr.y, best.x - dr.x), 290, 11, "#35e6ff", { r: 2.6, homing: 1 });
      }
    }

    // Pickups, Pedestals, Bombs
    for (let i = curRoom.pickups.length - 1; i >= 0; i--) {
      const pk = curRoom.pickups[i];
      pk.vy = Math.min(280, pk.vy + 460 * dt);
      pk.x = Math.max(WALL_L + 8, Math.min(WALL_R - 8, pk.x + pk.vx * dt)); pk.y += pk.vy * dt;
      if (pk.y >= groundAt(pk.x) - 6) { pk.y = groundAt(pk.x) - 6; pk.vy = -pk.vy * 0.3; pk.vx *= 0.72; }
      const d = Math.hypot(player.x - pk.x, (player.y - 20) - pk.y);
      const hasCat = pets.some((pt) => pt.kind === "cat"), magR = st.magnetRadius + (hasCat ? 90 : 0);
      if (d < magR && !(pk.cargo && crossesRect(dock,pk.x,pk.y,player.x,player.y-20))) { const pull = (1 - d / magR) * 240 + 90; pk.x += ((player.x - pk.x) / Math.max(1, d)) * pull * dt; pk.y += (((player.y - 20) - pk.y) / Math.max(1, d)) * pull * dt; }
      if (d < 16) {
        if (pk.kind === "coin") {
          const bonus = pets.some(pt => pt.kind === "cat" && pt.evolved) ? 2 : Number(hasCat);
          const v = Math.round(2 * st.coinBonus) + bonus;
          player.coins += v;
          addFloatText(pk.x, pk.y - 8, `+${v}🪙`, "#ffe36e");
        }
        else if (pk.kind === "heart") heal(1, true);
        else if (pk.kind === "key") { player.keys++; addFloatText(pk.x, pk.y - 8, "+1 🔑", "#ffe36e"); }
        else if (pk.kind === "bomb") { player.bombs++; addFloatText(pk.x, pk.y - 8, "+1 💣", "#ff7ac6"); }
        else if (pk.kind === "egg") { hookApi.addEgg(); addFloatText(pk.x, pk.y - 8, "+1 🥚", "#7dffb3"); }
        CyberAudio.bounce(); curRoom.pickups.splice(i, 1); syncHud();
        if (pk.cacheKey) drawMinimap();
      }
    }
    for (let i = curRoom.pedestals.length - 1; i >= 0; i--) {
      const ped = curRoom.pedestals[i]; ped.bob += dt * 4;
      if (Math.hypot(player.x - ped.x, player.y - ped.y) < 22) {
        if (ped.illusion) {
          player.phantomSleep = 5;
          addFloatText(ped.x, ped.y - 44, "幻影沉睡 5 秒", "#ff60b4");
        } else grantSouvenir(ped.def);
        curRoom.pedestals.splice(i, 1);
      }
    }
    for (let i = bombs.length - 1; i >= 0; i--) {
      const bm = bombs[i]; bm.fuse -= dt; bm.vy += 480 * dt; bm.x += bm.vx * dt; bm.y += bm.vy * dt;
      if (bm.x < WALL_L + 6 || bm.x > WALL_R - 6) { bm.vx = -bm.vx * 0.55; bm.x = Math.max(WALL_L + 6, Math.min(WALL_R - 6, bm.x)); }
      if (bm.y >= groundAt(bm.x) - 6) { bm.y = groundAt(bm.x) - 6; bm.vy = -bm.vy * 0.42; bm.vx *= 0.72; }
      if (bm.fuse <= 0) { explodeAt(bm.x, bm.y, 70, 110, "#ffe36e"); bombs.splice(i, 1); }
    }

    // Player Bullets (collide with Barricades, Props, Enemies)
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i]; b.life -= dt;
      if (b.homing > 0 && curRoom.enemies.length > 0) {
        let best = null, bd = 215;
        for (const e of curRoom.enemies) { if (b.hitIds.has(e.uid)) continue; const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < bd) { bd = d; best = e; } }
        if (best) {
          const des = Math.atan2(best.y - b.y, best.x - b.x), cur = Math.atan2(b.vy, b.vx);
          let df = des - cur; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
          const sp = Math.hypot(b.vx, b.vy), na = cur + Math.max(-1, Math.min(1, df)) * Math.min(Math.abs(df), dt * (b.homing === 1 ? 6.8 : 8.4));
          b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
        }
      }
      const x0=b.x, y0=b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      let hitWall = false;
      const deck = !b.petShot && blockingDeck(x0,y0,b.x,b.y);
      if (deck) {
        if (y0<deck.y || y0>deck.y+(deck.h ?? 14)) b.vy *= -1;
        else b.vx *= -1;
        b.x=x0; b.y=y0; hitWall=true;
      }
      if (b.x < WALL_L || b.x > WALL_R) { b.vx = -b.vx; b.x = Math.max(WALL_L, Math.min(WALL_R, b.x)); hitWall = true; }
      if (b.y < 14 || b.y > groundAt(b.x)) { b.vy = -b.vy; b.y = Math.max(14, Math.min(groundAt(b.x), b.y)); hitWall = true; }
      if (hitWall) {
        if ((b.bouncesLeft || 0) > 0) { b.bouncesLeft--; b.hitIds.clear(); b.dmg = Math.round(b.dmg * 1.10); CyberAudio.bounce(); burstParticles(b.x, b.y, b.col, 4, 65); }
        else { burstParticles(b.x, b.y, b.col, 5, 60); bullets.splice(i, 1); continue; }
      }
      let consumed = false;
      for (const br of curRoom.barricades) {
        if (b.x >= br.x && b.x <= br.x + br.w && b.y >= br.y && b.y <= br.y + br.h) {
          damageBarricade(br, b.dmg);
          if (!b.isRail) { consumed = true; break; }
        }
      }
      if (consumed) { bullets.splice(i, 1); continue; }
      for (const p of curRoom.props) {
        if ((p.kind === "crate" || p.kind === "barrel" || (p.kind === "crystal" && !p.used)) && Math.hypot(b.x - p.x, b.y - (p.y - 12)) < 14 + b.r) {
          hitProp(p, b.dmg); if (b.pierce <= 0) { consumed = true; break; }
        }
      }
      if (consumed) { bullets.splice(i, 1); continue; }
      for (const e of curRoom.enemies) {
        if (b.hitIds.has(e.uid)) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) <= e.r + b.r) {
          b.hitIds.add(e.uid);
          const before = e.hp;
          hitEnemy(e, b.dmg, b.col, b.nova || 0, b.cryo || 0, b.chain || 0, b.isRail || b.isNote || b.petShot || b.reflected, b.vx);
          if (b.petShot) player.petDamage = (player.petDamage || 0) + Math.max(0, before - Math.max(0, e.hp));
          burstParticles(b.x, b.y, b.col, 6, 85);
          if (b.pierce > 0) b.pierce--; else { consumed = true; break; }
        }
      }
      if (consumed || b.life <= 0) bullets.splice(i, 1);
    }

    // Enemies + 6 Distinct Seven-Deadly-Sins Biome Squads & Boss AIs!
    let activeBoss = null;
    for (let i = curRoom.enemies.length - 1; i >= 0; i--) {
      const e = curRoom.enemies[i];
      e.flash = Math.max(0, e.flash - dt); e.chill = Math.max(0, e.chill - dt); e.stun = Math.max(0, (e.stun || 0) - dt);
      if (e.kbx && Math.abs(e.kbx) > 1 && !(e.elite && e.aim != null)) {
        e.x = Math.max(WALL_L + 14, Math.min(WALL_R - 14, e.x + e.kbx * dt));
        e.kbx *= Math.pow(0.015, dt);
      }
      const spdMul = e.stun > 0 ? 0.0 : (e.chill > 0 ? 0.5 : 1.0);

      if (e.hp <= 0) {
        recordKill(e);
        if (e.type === "boss") {
          finishBoss(e);
          return;
        }
        curRoom.enemies.splice(i, 1);
        if (!curRoom.enemies.length) callReinforcements();
        syncHud(); continue;
      }

      if (e.waitAbove) {
        if (e.y < view.y+62) continue;
        e.waitAbove = false;
      }
      if (curRoom.stage && e.stun > 0) continue;
      if (curRoom.stage && outsideView(e)) {
        // Mobile enemies keep approaching. Ranged attacks get a fresh warning on return.
        e.cd = Math.max(e.cd, e.elite || e.type === "sniper" ? .9 : .5);
        if (e.elite) e.aim = null;
        if (e.type === "sniper") e.aimWarn = 0;
        if (e.type === "envy_shade" && e.copyAngle!=null) {
          e.copyAngle=null; e.copyCd=1.2;
        }
        if (e.type === "mage") e.tpCd = Math.max(e.tpCd, .5);
      }
      const dx = player.x - e.x, dy = (player.y - 24) - e.y, dist = Math.max(1, Math.hypot(dx, dy));
      if (e.elite && (e.type === "drone" || e.type === "shield")) {
        stepElite(e, dt * spdMul);
      } else if (e.type === "drone" && tutState) {
        // Practice targets wait for the player instead of chasing or firing.
        e.y = FLOOR_Y - 28 + Math.sin(time * 2 + i) * 3;
      } else if (e.type === "drone") {
        const dir = dist > 96 ? 1 : -0.35;
        e.vx += ((dx / dist) * 58 * dir * spdMul - e.vx) * dt * 3;
        e.vy += ((dy / dist) * 48 * dir * spdMul + Math.sin(time * 4 + i) * 18 - e.vy) * dt * 3;
        e.x = Math.max(WALL_L + 16, Math.min(WALL_R - 16, e.x + e.vx * dt));
        e.y = Math.max(28, Math.min(groundAt(e.x) - 28, e.y + e.vy * dt));
        if ((e.cd -= dt * spdMul) <= 0) {
          e.cd = e.sinId === "astral" ? 1.35 : 1.65;
          const a = Math.atan2(dy, dx);
          if (e.sinId === "astral") {
            for (const off of [-0.14, 0.14]) enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a + off) * 128, vy: Math.sin(a + off) * 128, r: 3.2, col: "#ffe36e" });
          } else {
            enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a) * 116, vy: Math.sin(a) * 116, r: 3, col: e.sinId === "cryo" ? "#6ceeff" : "#ff5c9e" });
          }
        }
      } else if (e.type === "hopper") {
        const wasAir = e.y < groundAt(e.x) - 15;
        e.vy += 520 * dt; e.x = Math.max(WALL_L + 14, Math.min(WALL_R - 14, e.x + e.vx * dt * spdMul)); e.y += e.vy * dt;
        if (e.y >= groundAt(e.x) - 13) {
          e.y = groundAt(e.x) - 13; e.vy = 0; e.vx *= 0.8;
          if (wasAir && e.sinId === "reactor") {
            // F2 Wrath Hopper emits twin molten ground sparks on landing!
            enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: groundAt(e.x) - 6, vx: -118, vy: 0, r: 3.2, col: "#ff7a29" });
            enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: groundAt(e.x) - 6, vx: 118, vy: 0, r: 3.2, col: "#ff7a29" });
          }
          if ((e.cd -= dt * spdMul) <= 0) { e.cd = e.sinId === "reactor" ? 0.72 : 0.88; e.vy = -220; e.vx = Math.sign(dx || 1) * (e.sinId === "reactor" ? 122 : 105); }
        }
      } else if (e.type === "turret") {
        if ((e.cd -= dt * spdMul) <= 0) {
          e.cd = 1.9; const a0 = Math.atan2(dy, dx);
          const offs = e.sinId === "cryo" ? [-0.36, -0.12, 0.12, 0.36] : [-0.24, 0, 0.24];
          const bCol = e.sinId === "cryo" ? "#6ceeff" : "#ffe36e";
          for (const off of offs) enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a0 + off) * 124, vy: Math.sin(a0 + off) * 124, r: 3, col: bCol });
        }
      } else if (e.type === "kamikaze") {
        const kSpd = e.sinId === "reactor" ? 98 : 86;
        e.x += (dx / dist) * kSpd * spdMul * dt; e.y += (dy / dist) * kSpd * spdMul * dt;
        if (dist < 24) { e.hp = 0; damagePlayer(1, "自爆球引爆"); }
      } else if (e.type === "sniper") {
        e.cd -= dt * spdMul; e.aimWarn = (e.cd <= 0.85 && e.cd > 0) ? 1 : 0;
        // Match the muzzle offset and stop tracking when the warning turns solid.
        if (e.aimWarn && (!curRoom.lesson || e.cd > .55))
          e.aimA = Math.atan2(curRoom.lesson ? dy+4 : dy, dx);
        if (e.cd <= 0) {
          e.cd = 2.4;
          const sCol = e.sinId === "envy" ? "#25ff99" : e.sinId === "cryo" ? "#6ceeff" : e.sinId === "astral" ? "#ffe36e" : "#ff1e56";
          enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y - 4, vx: Math.cos(e.aimA) * 235, vy: Math.sin(e.aimA) * 235, r: 3.5, col: sCol });
          if (e.sinId === "envy") {
            // F5 Envy Sniper fires a tight twin emerald burst!
            enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x - Math.cos(e.aimA) * 12, y: e.y - 4 - Math.sin(e.aimA) * 12, vx: Math.cos(e.aimA) * 210, vy: Math.sin(e.aimA) * 210, r: 3.2, col: "#7dffb3" });
          }
        }
      } else if (e.type === "shield") {
        e.facing = dx >= 0 ? 1 : -1;
        const mSpd = e.sinId === "reactor" ? 48 : 36;
        e.x = Math.max(WALL_L + 16, Math.min(WALL_R - 16, e.x + e.facing * mSpd * spdMul * dt));
        if ((e.cd -= dt * spdMul) <= 0) {
          e.cd = 1.75;
          const shCol = e.sinId === "reactor" ? "#ff7a29" : e.sinId === "envy" ? "#25ff99" : e.sinId === "astral" ? "#ffe36e" : "#35e6ff";
          enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x + e.facing * 12, y: e.y - 2, vx: e.facing * 134, vy: 0, r: 3.5, col: shCol });
          if (e.sinId === "astral") enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x + e.facing * 12, y: e.y - 10, vx: e.facing * 124, vy: -22, r: 3.2, col: "#b86bff" });
        }
      } else if (e.type === "mage") {
        if ((e.tpCd -= dt * spdMul) <= 0 && curRoom.platforms.length > 0) {
          e.tpCd = 3.4; const p = curRoom.platforms[Math.floor(Math.random() * curRoom.platforms.length)];
          if (e.sinId === "lust") {
            // F4 Lust Mage leaves a 4-way rose decoy ring on teleport!
            for (let k = 0; k < 4; k++) { const a = k * Math.PI * 0.5 + 0.4; enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95, r: 3.2, col: "#ff4da6" }); }
          }
          burstParticles(e.x, e.y, e.sinId === "cryo" ? "#6ceeff" : "#b86bff", 10, 90);
          e.x = p.x + p.w * 0.5; e.y = p.y - 22;
          burstParticles(e.x, e.y, "#35e6ff", 10, 90);
        }
        if ((e.cd -= dt * spdMul) <= 0) {
          e.cd = 1.75; const a = Math.atan2(dy, dx);
          if (e.sinId === "astral") {
            for (let k = 0; k < 4; k++) { const ka = a + k * Math.PI * 0.5; enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(ka) * 108, vy: Math.sin(ka) * 108, r: 3.5, col: "#ffe36e" }); }
          } else {
            const mCol = e.sinId === "cryo" ? "#6ceeff" : e.sinId === "lust" ? "#ff4da6" : "#b86bff";
            enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a) * 96, vy: Math.sin(a) * 96, r: 3.5, col: mCol, homingPlayer: true });
          }
        }
      } else if (e.type === "lust_siren" || e.type === "lust_clone") {
        // F4 Lust Siren Drone & Asmodeus Phantom Clone: sinuous hover + homing crimson-pink heart bolts!
        const isClone = e.type === "lust_clone";
        const targetX = player.x + Math.sin(time * 2.2 + e.uid) * 115;
        const targetY = (curRoom.stage ? Math.max(98, player.y - 210) : 58) + Math.cos(time * 3.1 + e.uid) * 32;
        e.x = Math.max(WALL_L + 18, Math.min(WALL_R - 18, e.x + (targetX - e.x) * dt * (isClone ? 2.4 : 1.7) * spdMul));
        e.y = Math.max(30, Math.min(FLOOR_Y - 36, e.y + (targetY - e.y) * dt * 2.2 * spdMul));
        if ((e.cd -= dt * spdMul) <= 0) {
          e.cd = isClone ? 1.45 : 1.55;
          const a = Math.atan2(dy, dx);
          for (const off of isClone ? [0] : [-0.22, 0.22]) {
            enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a + off) * 102, vy: Math.sin(a + off) * 102, r: 3.6, col: "#ff4da6", homingPlayer: !isClone });
          }
        }
      } else if (e.type === "envy_shade") {
        if (curRoom.lesson==="twist" && floor.floorNum===5 && !outsideView(e)) {
          e.copyCd=(e.copyCd ?? 1.5)-dt*spdMul;
          if (e.copyCd<=.95 && e.copyAngle==null) {
            e.copy=favoriteWeapon();
            e.copyAngle=Math.atan2(dy,dx);
          }
          if (e.copyAngle!=null) {
            if (e.copyCd<=0) {
              castCopy(e,e.copyAngle);
              e.copyAngle=null; e.copyCd=3.8; e.cd=1.45;
            }
            continue;
          }
        }
        // F5 Envy Mirror Shade: swift shadow-dash toward PRIDE + emerald katana crescent wave!
        e.facing = dx >= 0 ? 1 : -1;
        e.dashCd = (e.dashCd || 1.4) - dt * spdMul;
        if (e.dashCd <= 0) {
          e.dashCd = 2.0;
          e.vx = e.facing * 230;
          burstParticles(e.x, e.y, "#25ff99", 10, 95);
        }
        e.vx *= Math.pow(0.08, dt);
        const walk = Math.abs(e.vx) < 35 ? e.facing * 52 : 0;
        e.x = Math.max(WALL_L + 16, Math.min(WALL_R - 16, e.x + (e.vx + walk) * dt * spdMul));
        e.y = groundAt(e.x) - 16;
        if ((e.cd -= dt * spdMul) <= 0) {
          e.cd = 1.5;
          const a = Math.atan2(dy, dx);
          for (const off of [-0.14, 0, 0.14]) {
            enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x + e.facing * 10, y: e.y - 6, vx: Math.cos(a + off) * 145, vy: Math.sin(a + off) * 145, r: 3.6, col: "#25ff99" });
          }
        }
      } else if (e.type === "boss") {
        activeBoss = e;
        const raged = e.hp <= e.maxHp * 0.5;
        if (raged && !e.enragedNotified) {
          e.enragedNotified = true;
          CyberAudio.phase();
          shake = Math.max(shake, 8);
          particles.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.35, maxLife: 0.35, ringRad: 120, col: biome.accent1 });
          const pq = Story.PRIDE_QUIPS.phase2[Math.floor(Math.random() * Story.PRIDE_QUIPS.phase2.length)];
          if (e.bossKind === "boss_skull") showToast("暴食 · 躲进竖线间隙", "粉色竖线即将落下，移入空隙。");
          else if (e.bossKind === "boss_mech") showToast("暴怒 · 冲刺泄压或跳上平台", "冲刺进入橙色区域泄压，也可跳上平台。");
          else showToast("⚠ 原罪领主二阶段暴走！", `傲慢：「${pq}」`);
        }
        if (raged) stepArena(e, dt);
        e.spin += dt * (raged ? 3.2 : 2.1) * spdMul;
        if (e.bossKind === "boss_dragon") {
          e.x = W * 0.5 + Math.sin(time * 1.4) * 145;
          e.y = 84 + Math.sin(time * 2.8) * 34;
        } else if (e.bossKind === "boss_archon") {
          e.y = 78 + Math.sin(time * 2.4) * 18;
        } else if (e.bossKind === "boss_lust") {
          e.x = W * 0.5 + Math.cos(time * 1.55) * 138;
          e.y = 78 + Math.sin(time * 3.1) * 26;
        } else if (e.bossKind === "boss_envy") {
          e.x += e.vx * (raged ? 1.55 : 1.15) * dt * spdMul;
          e.y = 92 + Math.sin(time * 3.4) * 24;
          if (e.x < WALL_L + 58 || e.x > WALL_R - 58) e.vx = -e.vx;
        } else {
          e.x += e.vx * (raged ? 1.35 : 1.0) * dt * spdMul;
          e.y = (e.bossKind === "boss_mech" ? 102 : 76) + Math.sin(time * 2.1) * 20;
          if (e.x < WALL_L + 64 || e.x > WALL_R - 64) e.vx = -e.vx;
        }
        // The opening floor attack is driven by the arena. Chilling the boss still slows movement.
        e.release = Math.max(0, (e.release || 0) - dt);
        const opening = !e.opened;
        e.cd -= dt * (opening ? 1 : spdMul);
        if (e.cd <= 0.75 && !e.cued) {
          e.cued = true;
          CyberAudio.warning(e.phase === 1);
          // Choose lanes once. The actual projectiles inherit the displayed origins and trajectories.
          if (e.bossKind === "boss_dragon" && e.phase === 0) {
            e.rain = Array.from({length: raged ? 7 : 5}, () => ({
              x: WALL_L + 36 + Math.random() * (WALL_R - WALL_L - 72), y: 18,
              vx: (Math.random() - 0.5) * 34, vy: 118 + Math.random() * 44,
            }));
          }
        }
        if (e.bossKind === "boss_envy" && e.phase === 0 && e.cd <= 0.9 && e.copyAngle == null) {
          e.copyAngle = Math.atan2(dy, dx);
        }
        const warning = e.phase === 1 && e.cd > 0 && e.cd <= 0.75;
        if (warning && (!e.laserWarn || e.cd > 0.36)) {
          // A locked beam must not drift sideways with the caster.
          e.laserX = e.x;
          e.laserY = e.y;
          e.laserAngle = Math.atan2(player.y - 24 - e.y, player.x - e.x);
        }
        e.laserWarn = warning;
        if (e.cd <= 0) {
          e.opened = true;
          e.cued = false; e.release = 0.22;
          e.phase = (e.phase + 1) % 3;
          if (e.bossKind === "boss_archon" && e.phase === 0) {
            const pts = [[100, 74], [W - 100, 74], [W * 0.5, 68], [W * 0.5, 118]];
            const pt = pts[Math.floor(Math.random() * pts.length)];
            burstParticles(e.x, e.y, "#35e6ff", 16, 120); e.x = pt[0]; e.y = pt[1];
          }
          if (e.phase === 0) {
            e.cd = raged ? 1.65 : 2.25;
            if (e.bossKind === "boss_dragon") {
              // F6 Greed Signature: Twin Counter-Rotating Gold & Violet Treasury Spiral!
              const n = raged ? 12 : 8;
              for (let k = 0; k < n; k++) {
                const a1 = e.spin + (k / n) * Math.PI * 2;
                const a2 = -e.spin * 1.3 + (k / n) * Math.PI * 2;
                enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a1) * 105, vy: Math.sin(a1) * 105, r: 3.6, col: "#b86bff" });
                enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a2) * 86, vy: Math.sin(a2) * 86, r: 3.2, col: "#ffe36e" });
              }
            } else if (e.bossKind === "boss_lust") {
              // F4 Lust Signature: Twin Rose-Heart Velvet Arc Barrage!
              const a0 = Math.atan2(dy, dx);
              const n = raged ? 9 : 7;
              for (let k = 0; k < n; k++) {
                const off = (k - (n - 1) / 2) * 0.22;
                enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a0 + off) * 116, vy: Math.sin(a0 + off) * 116, r: 3.8, col: k % 2 ? "#ffd1dc" : "#ff388c" });
              }
            } else if (e.bossKind === "boss_envy") {
              // F5 Envy Signature: Mimics PRIDE's Katana — 5-way Emerald Crescent Fan + Mirror Dash!
              const a0 = Math.atan2(dy, dx);
              const n = raged ? 7 : 5;
              for (let k = 0; k < n; k++) {
                const off = (k - (n - 1) / 2) * 0.17;
                enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a0 + off) * 155, vy: Math.sin(a0 + off) * 155, r: 4.0, col: "#25ff99" });
              }
              e.vx = Math.sign(dx || 1) * 140;
            } else {
              const n = raged ? 14 : 10, col = e.bossKind === "boss_mech" ? "#ff9b42" : e.bossKind === "boss_archon" ? "#35e6ff" : "#ff1e97";
              for (let k = 0; k < n; k++) { const a = e.spin + (k / n) * Math.PI * 2; enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a) * 108, vy: Math.sin(a) * 108, r: 3.5, col }); }
            }
          } else if (e.phase === 1) {
            e.cd = raged ? 1.85 : 2.4;
            if (e.bossKind === "boss_skull") {
              // F1 Gluttony Signature: 3 Bouncing Neon Feast Bombs!
              for (const bvx of [-110, 0, 110]) {
                bossBombs.push({ x: e.x, y: e.y + 10, vx: bvx + (Math.random() - 0.5) * 30, vy: -95, fuse: 1.55, col: "#ff1e97" });
              }
            } else if (e.bossKind === "boss_mech") {
              // F2 Wrath Signature: Dual Ground Lava Shockwave + Homing Missiles!
              shake = Math.max(shake, 6);
              shockwaves.push({ x: e.x, y: FLOOR_Y, vx: -165, w: 18, h: 18, life: 2.2, col: "#ff6624" });
              shockwaves.push({ x: e.x, y: FLOOR_Y, vx: 165, w: 18, h: 18, life: 2.2, col: "#ff6624" });
              const a0 = Math.atan2(dy, dx);
              for (const off of [-0.26, 0, 0.26]) enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a0 + off) * 118, vy: Math.sin(a0 + off) * 118, r: 3.5, col: "#ffe36e", homingPlayer: true });
            } else if (e.bossKind === "boss_archon") {
              // F3 Sloth Signature: 3 Vertical Cryo Laser Pillars!
              const xs = [player.x, WALL_L + 74 + Math.random() * 110, WALL_R - 74 - Math.random() * 110];
              for (const px of xs) cryoPillars.push({ x: Math.max(WALL_L + 24, Math.min(WALL_R - 24, px)), warn: 0.72, active: 0.52 });
            } else if (e.bossKind === "boss_lust") {
              // F4 Lust Signature: Summon Velvet Mirror Clone (up to 2) + Charm Heart Ring!
              const cloneCount = curRoom.enemies.filter((x) => x.type === "lust_clone").length;
              if (cloneCount < (raged ? 2 : 1)) {
                curRoom.enemies.push({
                  uid: enemyUid++, type: "lust_clone", sinId: "lust", sinFilter: "",
                  x: W - e.x, y: e.y, vx: 0, vy: 0, r: 16, hp: 55, maxHp: 55, cd: 1.1, flash: 0, chill: 0, stun: 0,
                });
                addFloatText(W - e.x, e.y - 24, "魅影分身!", "#ff4da6");
                burstParticles(W - e.x, e.y, "#ff4da6", 16, 110);
              }
              for (let k = 0; k < 8; k++) {
                const a = e.spin + (k / 8) * Math.PI * 2;
                enemyBullets.push({ source: enemyName(e) + " · 弹幕", x: e.x, y: e.y, vx: Math.cos(a) * 98, vy: Math.sin(a) * 98, r: 3.4, col: "#ff4da6", homingPlayer: k % 2 === 0 });
              }
            } else if (e.bossKind === "boss_envy") {
              castCopy(e, e.copyAngle ?? Math.atan2(dy, dx));
              e.copyAngle = null;
            } else if (e.bossKind === "boss_dragon") {
              // F6 Greed Signature: Golden Treasury Meteor Rain from above!
              for (const lane of e.rain) {
                enemyBullets.push({ ...lane, source: "贪婪 · 流星雨", r: 4.5, col: "#ffe36e" });
              }
              e.rain = null;
            }
          } else {
            e.cd = 2.1;
            const a = e.laserAngle, x1 = e.laserX, y1 = e.laserY;
            beams.push({ x1, y1, x2: x1 + Math.cos(a) * 420, y2: y1 + Math.sin(a) * 420, col: biome.accent1, life: 0.25, maxLife: 0.25, width: 9 });
            const pdx = player.x - x1, pdy = (player.y - 24) - y1;
            const along = pdx * Math.cos(a) + pdy * Math.sin(a);
            if (along > 0 && along <= 420 && Math.abs(-pdx * Math.sin(a) + pdy * Math.cos(a)) < 14) damagePlayer(1, enemyName(e) + " · 激光");
          }
        }
      }
      if (e.type==="shield" || e.type==="envy_shade") e.y=groundAt(e.x)-16;
      if (solidDecks.length && (e.type==="hopper" || e.type==="drone")) {
        for (const deck of solidDecks) {
          const h=deck.h ?? 14;
          if (e.x>deck.x-e.r && e.x<deck.x+deck.w+e.r &&
              e.y>deck.y-e.r && e.y<deck.y+h+e.r) {
            e.y = e.y<deck.y+h/2 ? deck.y-e.r : deck.y+h+e.r;
            e.vy=0;
          }
        }
        for (const br of curRoom.barricades) if (br.panel && e.y+e.r>br.y &&
            e.x>br.x-e.r && e.x<br.x+br.w+e.r) {
          e.x=e.x<br.x+br.w/2 ? br.x-e.r : br.x+br.w+e.r;
          e.vx=0;
        }
      }
      const parrying = player.poseTime > .24 && WEAPONS[player.weaponIdx].kind === "melee";
      if (!parrying && Math.hypot(player.x - e.x, (player.y - 24) - e.y) < e.r + 10) damagePlayer(1, enemyName(e) + " · 碰撞");
    }

    if (activeBoss) {
      elBossWrap.style.display = "block";
      const health = Math.max(0, Math.ceil(activeBoss.hp / activeBoss.maxHp * 100));
      const phase = activeBoss.enragedNotified ? "狂暴" : "Ⅰ";
      const name = biome.bossName.split(" · ").at(-1);
      const guard = arenaGuard(activeBoss);
      const perk = player.treasury ? "　持币 +" + Math.round(hoardBonus(player)*100) + "%" : "";
      const label = name + "　" + phase + "　" + health + "%" + perk;
      if (elBossLabel.textContent !== label) elBossLabel.textContent = label;
      const cue = $("boss-cue");
      const text = [bossDanger(activeBoss), guard && "减伤 75%"].filter(Boolean).join(" · ");
      if (cue.textContent !== text) cue.textContent = text;
      elBossFill.style.filter = guard ? "saturate(0.35)" : "";
      elBossFill.style.width = health + "%";
    } else elBossWrap.style.display = "none";

    // Room Clear + Challenge Wave 2 Progression!
    if (!curRoom.cleared && curRoom.enemies.length === 0) {
      if (curRoom.type === "challenge" && curRoom.challenge && curRoom.challenge.active && curRoom.challenge.wave === 1) {
        curRoom.challenge.wave = 2;
        CyberAudio.bossSpawn(); spawnRoomEnemies(curRoom, 2);
        showToast("⚔️ WAVE 2 / 2 精英狂潮！", "顶住最后一波，双倍神装在等你！");
      } else {
        curRoom.cleared = true; CyberAudio.pickup(); drawMinimap();
        if (hasPhantom() && (curRoom.type === "combat" || curRoom.type === "challenge")) {
          // Keep illusion pickups out of breakable cover and clear of mirror entrances.
          const side = player.x < W / 2 ? 1 : -1;
          const x = curRoom.stage ? W/2 + side*78 : W/2 + side*125;
          curRoom.pedestals.push({ x, y: FLOOR_Y, def: BY_ID.prism, bob: 0, illusion: true });
        }
        if (curRoom.type === "challenge" && curRoom.challenge && curRoom.challenge.active) {
          curRoom.challenge.active = false; curRoom.challenge.done = true;
          if (eggs.length) hatchOneEgg(true);
          const picks = [...SOUVENIRS].sort(() => Math.random() - 0.5).slice(0, 2);
          curRoom.pedestals.push({ x: W * 0.5 - 48, y: FLOOR_Y, def: picks[0], bob: 0 });
          curRoom.pedestals.push({ x: W * 0.5 + 48, y: FLOOR_Y, def: picks[1], bob: 1 });
          for (let c = 0; c < 6; c++) spawnLootDrop(W * 0.5, FLOOR_Y - 16, "coin");
          spawnLootDrop(W * 0.5, FLOOR_Y - 18, "egg");
          showToast("🏆 精英试炼通关！", "双倍纪念品 + 金币 + 宠蛋已掉落！");
        } else if (curRoom.type === "combat") {
          if (curRoom.lesson) {
            enemyBullets.length = cryoPillars.length = 0;
            curRoom.heat = null;
          }
          combatClears++;
          trainCompanion();
          spawnLootDrop(W * 0.5 - 18, FLOOR_Y - 12, "coin");
          spawnLootDrop(W * 0.5 + 18, FLOOR_Y - 12, Math.random() < 0.5 ? "egg" : "key");
          for (const pt of pets) if (pt.kind === "healer" && ++pt.roomsCount >= (pt.evolved ? 1 : 2)) { pt.roomsCount = 0; spawnLootDrop(player.x, player.y - 20, "heart"); }
          const hatched = eggs.length > 0;
          if (hatched) hatchOneEgg(true);
          if (combatClears % 2 === 0) {
            openDraft("清房奖励三选一：火力继续叠加！", `SECTOR CLEAR #${combatClears} // ROGUELITE DRAFT`, false);
          } else {
            if (!hatched) showToast("战斗结束 · 绿门已开", "沿绿色主路前往领主，其他房间可选。");
          }
        }
      }
    }

    // Resolve damage after traversal. EMP and revival may remove every remaining shot.
    const slowField = !player.onGround && hasMark("f3_w");
    let shotHit = false;
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const b = enemyBullets[i];
      const shotDt = slowField && Math.hypot(b.x - player.x, b.y - player.y + 24) < 90 ? dt * 0.55 : dt;
      if (b.homingPlayer) {
        const des = Math.atan2((player.y - 24) - b.y, player.x - b.x), cur = Math.atan2(b.vy, b.vx);
        let df = des - cur; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
        const sp = Math.hypot(b.vx, b.vy), na = cur + Math.max(-1, Math.min(1, df)) * Math.min(Math.abs(df), shotDt * 2.2);
        b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
      }
      const previousX = b.x, previousY = b.y;
      b.x += b.vx * shotDt; b.y += b.vy * shotDt;
      if (blockingDeck(previousX,previousY,b.x,b.y)) {
        burstParticles(b.x,b.y,"#72e6ee",3,30);
        enemyBullets.splice(i,1);
        continue;
      }
      const roof = curRoom.stage?.canopy || curRoom.stage?.shutter;
      if (curRoom.stage?.shutter && curRoom.stage.powered && previousX >= roof.x+roof.w &&
          crossesRect({x:roof.x+roof.w-5,y:roof.y,w:5,h:72},previousX,previousY,b.x,b.y)) {
        burstParticles(b.x,b.y,"#7cffde",4,35);
        enemyBullets.splice(i,1);
        continue;
      }
      if (roof && curRoom.stage.powered && previousY < roof.y && b.y >= roof.y) {
        const x = previousX+(b.x-previousX)*(roof.y-previousY)/(b.y-previousY);
        if (x>=roof.x && x<=roof.x+roof.w) {
          burstParticles(x,roof.y,"#7cffde",4,35);
          enemyBullets.splice(i,1);
          continue;
        }
      }
      if (b.rebound && (b.x < WALL_L || b.x > WALL_R)) {
        b.x = Math.max(WALL_L, Math.min(WALL_R, b.x));
        b.vx *= -1;
        b.rebound = false;
      }
      let hitBr = false;
      for (const br of curRoom.barricades) {
        if (b.x >= br.x && b.x <= br.x + br.w && b.y >= br.y && b.y <= br.y + br.h) { damageBarricade(br, 6); hitBr = true; break; }
      }
      if (hitBr || b.x < WALL_L || b.x > WALL_R || b.y < 10 || b.y > groundAt(b.x)) { enemyBullets.splice(i, 1); continue; }
      if (parryWindow>0 && parryShot(b)) { enemyBullets.splice(i,1); continue; }
      const cover=cryoPillars.find(cp => cp.cover>0 && b.y>=FLOOR_Y-84 && Math.abs(b.x-cp.x)<=12);
      if (cover && curRoom.lesson && !cover.blocked) {
        cover.blocked=true;
        addFloatText(cover.x,FLOOR_Y-112,"挡住了","#99f5ff");
        burstParticles(b.x,b.y,"#99f5ff",5,48);
      }
      if (cover || interceptShot(b)) { enemyBullets.splice(i, 1); continue; }
      if (Math.hypot(player.x - b.x, (player.y - 24) - b.y) < b.r + 8) { enemyBullets.splice(i, 1); shotHit ||= b.source || "敌方弹幕"; }
    }
    parryWindow = Math.max(0,parryWindow-dt);
    if (shotHit) damagePlayer(1, shotHit);

    // Boss Signature Projectiles: F1 Bouncing Disco Bombs, F2 Ground Lava Shockwaves, F3 Cryo Laser Pillars
    for (let i = bossBombs.length - 1; i >= 0; i--) {
      const bb = bossBombs[i]; bb.fuse -= dt; bb.vy += 420 * dt; bb.x += bb.vx * dt; bb.y += bb.vy * dt;
      if (bb.x < WALL_L + 8 || bb.x > WALL_R - 8) { bb.vx = -bb.vx * 0.75; bb.x = Math.max(WALL_L + 8, Math.min(WALL_R - 8, bb.x)); }
      if (bb.y >= FLOOR_Y - 7) { bb.y = FLOOR_Y - 7; bb.vy = -Math.abs(bb.vy) * 0.72; CyberAudio.bounce(); }
      if (bb.fuse <= 0) {
        combatFX.burst(bb.x, bb.y, 34, bb.col);
        CyberAudio.explode(); burstParticles(bb.x, bb.y, bb.col, 18, 130);
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; enemyBullets.push({ source: "暴食 · 跳弹碎片", x: bb.x, y: bb.y, vx: Math.cos(a) * 105, vy: Math.sin(a) * 105, r: 3.2, col: "#ffe36e" }); }
        if (Math.hypot(player.x - bb.x, (player.y - 20) - bb.y) < 34) damagePlayer(1, "暴食 · 跳弹爆炸");
        bossBombs.splice(i, 1);
      }
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i]; sw.life -= dt; sw.x += sw.vx * dt;
      if (Math.abs(player.x - sw.x) < 12 && player.y > groundAt(sw.x) - sw.h) damagePlayer(1, sw.source || "暴怒 · 熔岩冲击波");
      if (sw.life <= 0 || sw.x < WALL_L || sw.x > WALL_R) shockwaves.splice(i, 1);
    }
    for (let i = cryoPillars.length - 1; i >= 0; i--) {
      const cp = cryoPillars[i];
      if (cp.cover > 0) {
        cp.cover -= dt;
        if (cp.cover <= 0) cryoPillars.splice(i, 1);
      } else if (cp.warn > 0) cp.warn -= dt;
      else {
        cp.active -= dt;
        if (!cp.demo && Math.abs(player.x - cp.x) < 12) damagePlayer(1, "怠惰 · 冰柱");
        if (cp.active <= 0) cp.cover = 2.4;
      }
    }

    for (let i = slashes.length - 1; i >= 0; i--) if ((slashes[i].life -= dt) <= 0) slashes.splice(i, 1);
    for (let i = beams.length - 1; i >= 0; i--) if ((beams[i].life -= dt) <= 0) beams.splice(i, 1);
    for (let i = lightnings.length - 1; i >= 0; i--) if ((lightnings[i].life -= dt) <= 0) lightnings.splice(i, 1);
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.ringRad) p.vy += 180 * dt; if (p.life <= 0) particles.splice(i, 1); }
    for (let i = shells.length - 1; i >= 0; i--) { const s = shells[i]; s.life -= dt; s.vy += 380 * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.y >= FLOOR_Y - 1) { s.y = FLOOR_Y - 1; s.vy = -s.vy * 0.4; s.vx *= 0.6; } if (s.life <= 0) shells.splice(i, 1); }
    for (let i = ghosts.length - 1; i >= 0; i--) if ((ghosts[i].life -= dt) <= 0) ghosts.splice(i, 1);
    for (let i = floatTexts.length - 1; i >= 0; i--) { floatTexts[i].life -= dt; floatTexts[i].y += floatTexts[i].vy * dt; if (floatTexts[i].life <= 0) floatTexts.splice(i, 1); }
  }

  // ── Rendering ─────────────────────────────────────────────────────────────
  function getBiomeRow(b) {
    return b.id === "reactor" ? 1 : b.id === "cryo" ? 2 : b.id === "lust" ? 3 : b.id === "envy" ? 4 : b.id === "astral" ? 5 : 0;
  }

  function isClubRoom() {
    if (!curRoom) return false;
    return curRoom.type === "shop" || curRoom.type === "arcade" || curRoom.type === "piano" || curRoom.type === "secret";
  }

  function collectLights() {
    const b = floor ? floor.biome : window.CyberDungeon.BIOMES[0];
    let lights;
    if (isClubRoom()) {
      lights = [
        { x: W * 0.5, y: 42, r: 220, intensity: 1.0, rgb: [1.0, 0.25, 0.72] },
        { x: 110, y: 120, r: 175, intensity: 0.85, rgb: [1.0, 0.82, 0.35] },
        { x: W - 110, y: 120, r: 175, intensity: 0.85, rgb: [0.28, 0.94, 1.0] },
      ];
    } else if (b.id === "reactor") {
      lights = [
        { x: W * 0.5, y: 120, r: 240, intensity: 1.25, rgb: [1.0, 0.45, 0.14] },
        { x: 96, y: 210, r: 175, intensity: 0.9, rgb: [1.0, 0.78, 0.26] },
        { x: W - 96, y: 210, r: 175, intensity: 0.9, rgb: [1.0, 0.24, 0.18] },
      ];
    } else if (b.id === "cryo") {
      lights = [
        { x: W * 0.5, y: 60, r: 245, intensity: 1.05, rgb: [0.32, 0.95, 1.0] },
        { x: 100, y: 150, r: 180, intensity: 0.82, rgb: [0.78, 0.98, 1.0] },
        { x: W - 100, y: 150, r: 180, intensity: 0.82, rgb: [0.54, 0.52, 1.0] },
      ];
    } else if (b.id === "lust") {
      lights = [
        { x: W * 0.5, y: 64, r: 240, intensity: 1.15, rgb: [1.0, 0.22, 0.56] },
        { x: 104, y: 162, r: 185, intensity: 0.88, rgb: [1.0, 0.78, 0.44] },
        { x: W - 104, y: 162, r: 185, intensity: 0.88, rgb: [0.95, 0.28, 0.78] },
      ];
    } else if (b.id === "envy") {
      lights = [
        { x: W * 0.5, y: 80, r: 245, intensity: 1.12, rgb: [0.16, 1.0, 0.58] },
        { x: 100, y: 156, r: 180, intensity: 0.85, rgb: [0.22, 0.96, 0.92] },
        { x: W - 100, y: 156, r: 180, intensity: 0.85, rgb: [0.55, 1.0, 0.45] },
      ];
    } else if (b.id === "astral") {
      lights = [
        { x: W * 0.5, y: 106, r: 240, intensity: 1.15, rgb: [1.0, 0.86, 0.42] },
        { x: 96, y: 168, r: 175, intensity: 0.9, rgb: [0.76, 0.38, 1.0] },
        { x: W - 96, y: 168, r: 175, intensity: 0.9, rgb: [0.30, 0.92, 1.0] },
      ];
    } else {
      lights = [
        { x: W * 0.5, y: 44, r: 215, intensity: 0.95, rgb: [0.22, 0.92, 1.0] },
        { x: 96, y: 120, r: 165, intensity: 0.78, rgb: [1.0, 0.14, 0.62] },
        { x: W - 96, y: 120, r: 165, intensity: 0.78, rgb: [0.22, 0.92, 1.0] },
      ];
    }
    if (usesRoomArt()) {
      for (const x of [35,W-35])
        lights.push({x, y:groundAt(x)-108, r:155, intensity:1.25, rgb:[1,.64,.31]});
    }
    if (player && player.muzzleFlash > 0) lights.push({ x: player.x + Math.cos(player.aimAngle) * 16, y: player.y - 24 + Math.sin(player.aimAngle) * 16, r: 105, intensity: 1.85, rgb: [0.35, 0.95, 1.0] });
    for (let i = 0; i < bullets.length && lights.length < 7; i++) {
      const bl = bullets[i]; if (!player || Math.hypot(bl.x - player.x, bl.y - (player.y - 24)) < 130) lights.push({ x: bl.x, y: bl.y, r: 85, intensity: 1.1, rgb: bl.rgb });
    }
    if (slashes.length > 0 && lights.length < 8) lights.push({ x: slashes[0].x, y: slashes[0].y, r: 115, intensity: 1.6, rgb: [0.49, 1.0, 0.70] });
    return lights;
  }

  function outsideView({x,y}) {
    return x < view.x || x > view.x+view.w || y < view.y || y > view.y+view.h;
  }

  function drawRouteMarkers() {
    function marker(target, color) {
      const x = Math.max(view.x+18, Math.min(view.x+view.w-18, target.x));
      const edge = touchState.enabled && (x-view.x < view.w*.23 || x-view.x > view.w*.7);
      const y = Math.max(view.y+76, Math.min(view.y+(edge ? view.h*.46 : view.h-40), target.y));
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(Math.atan2(target.y-y,target.x-x));
      ctx.fillStyle = color;
      ctx.strokeStyle = "#100e24";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(9,0); ctx.lineTo(-5,7); ctx.lineTo(-2,0); ctx.lineTo(-5,-7);
      ctx.closePath(); ctx.stroke(); ctx.fill();
      ctx.restore();
    }
    const stage = curRoom.stage;
    const route = guideRoute(touchState.enabled);
    if (route) {
      const point = {x:route.x, y:route.y-24};
      if (outsideView(point)) marker(point,"#7cffde");
      if (nextDoor === "U" && route.y === FLOOR_Y && !outsideView(route)) {
        // The down door can occupy the same spot. Draw the launch strip last.
        ctx.fillStyle = "#7cffde";
        ctx.fillRect(route.x-32, route.y-3, 64, 3);
        drawPillLabel("起跳点 ↑", route.x, route.y-18, "#7cffde");
      }
    }
    const feature=landmark();
    if (stage.pad && (!feature || stage.shaft) && !curRoom.cleared && !stage.powered && (outsideView(stage.pad) || stage.pad.y < view.y+63))
      marker(stage.pad, "#ffda54");
    if (feature && outsideView(feature) && (curRoom.cleared || !stage.shaft)) marker(feature,"#ffe36e");
    for (const e of curRoom.enemies) if (outsideView(e)) marker(e, "#ff577a");
  }

  function drawMarket(stage) {
    const {canopy, pad, powered} = stage;
    // Noodle stand: warm shop windows behind the cool, walkable eaves.
    ctx.fillStyle="#100d20"; ctx.fillRect(258,195,292,87);
    for (let x=268; x<540; x+=23) {
      ctx.fillStyle="#763642"; ctx.fillRect(x,203,19,45);
      ctx.fillStyle="#db6a4e"; ctx.fillRect(x+2,207,15,34);
      ctx.fillStyle="#ffaf62"; ctx.fillRect(x+3,212,13,22);
      ctx.fillStyle="#612b47"; ctx.fillRect(x+8,203,2,41); ctx.fillRect(x,224,19,3);
    }
    if (IMGS.bg_district) {
      ctx.drawImage(IMGS.bg_district,82,1190,850,216,266,201,271,55);
      ctx.fillStyle="#24112555";ctx.fillRect(266,201,271,55);
    }
    for (let x=236; x<562; x+=12) {
      ctx.fillStyle="#39233f"; ctx.fillRect(x,196,11,12);
      ctx.fillStyle="#913957"; ctx.fillRect(x+1,203,10,4);
    }
    for (const x of [272,531]) {
      ctx.fillStyle="#311836"; ctx.fillRect(x,244,9,FLOOR_Y-244);
      ctx.fillStyle="#884050"; ctx.fillRect(x,244,2,FLOOR_Y-244);
    }
    ctx.fillStyle="#100e24"; ctx.fillRect(341,202,123,49);
    ctx.strokeStyle="#f55985"; ctx.strokeRect(345,206,115,41);
    ctx.fillStyle="#ffd595"; ctx.font="bold 22px sans-serif"; ctx.textAlign="center";
    ctx.fillText("夜  市",402,235);
    for (const x of [252,553]) StreetArt.lantern(ctx,x,236);
    const w = powered ? canopy.w : 18;
    for (let j=0;j<w;j+=16) {
      ctx.fillStyle=j%32 ? "#952950" : "#d18169";
      ctx.fillRect(canopy.x+j,canopy.y,Math.min(16,w-j),10);
      ctx.fillRect(canopy.x+j+2,canopy.y+10,Math.min(12,w-j-2),4);
    }
    ctx.fillStyle=powered ? "#74f7c1" : "#ff69af";
    ctx.fillRect(canopy.x,canopy.y,w,3);
    for (const c of stage.coins) {
      const y = c.y+Math.round(Math.sin(time*4+c.x)*2);
      ctx.fillStyle="#522a29"; ctx.fillRect(c.x-6,y-8,12,16);
      ctx.fillStyle="#ffcb4d"; ctx.fillRect(c.x-5,y-6,10,12);
      ctx.fillStyle="#fff5a2"; ctx.fillRect(c.x-3,y-5,3,9);
      ctx.fillStyle="#ae562a"; ctx.fillRect(c.x+1,y-3,2,7);
    }
    const x = pad.x-17, y = pad.y-26;
    ctx.fillStyle="#120d21"; ctx.fillRect(x-2,y-2,38,28);
    ctx.fillStyle=powered ? "#37565a" : "#cf3052"; ctx.fillRect(x,y,34,24);
    ctx.fillStyle=powered ? "#74f7c1" : "#ffda54";
    ctx.fillRect(x-2,y-(powered ? 9 : 1),38,5);
    ctx.fillStyle="#fff2dc"; ctx.fillRect(x+10,y+11,14,4); ctx.fillRect(x+15,y+6,4,14);
  }

  function drawFreightShaft(m) {
    const lit = !curRoom.stage || curRoom.stage.powered;
    const signal = lit ? "#61ffcf" : "#ff8a37";
    const cx = m.x+m.w/2;
    ctx.save();
    ctx.fillStyle="#090716e0"; ctx.fillRect(m.x-8,0,m.w+16,m.bottom);
    for (let y=m.top-70; y<m.bottom; y+=36) {
      ctx.fillStyle="#382732"; ctx.fillRect(m.x,y,m.w,3);
      ctx.fillStyle="#1e1827"; ctx.fillRect(m.x+5,y+3,m.w-10,8);
    }
    for (const x of [m.x-4,m.x+m.w-3]) {
      ctx.fillStyle="#614040"; ctx.fillRect(x,0,7,m.bottom);
      ctx.fillStyle="#ce8f69"; ctx.fillRect(x,0,2,m.bottom);
      for (let y=m.top; y<m.bottom; y+=48) {
        ctx.fillStyle="#211a2e"; ctx.fillRect(x-3,y,13,13);
        ctx.fillStyle=signal; ctx.fillRect(x,y+4,7,4);
      }
    }
    for (const x of [cx-32,cx+30]) {
      ctx.fillStyle="#89644d"; ctx.fillRect(x,0,2,m.y);
      ctx.fillStyle="#382332"; ctx.fillRect(x+2,0,2,m.y);
    }
    ctx.fillStyle=signal;
    for (let i=0;i<3;i++) for (let j=0;j<7;j++) {
      const y=m.y-38+i*10+(m.direction===1 ? -j : j);
      ctx.fillRect(cx-j-1,y,3,2); ctx.fillRect(cx+j-1,y,3,2);
    }
    if (curRoom.stage) {
      // Wall stencils double as landmarks when backtracking down the shaft.
      ctx.font="bold 24px monospace"; ctx.textAlign="center";
      for (let n=0; n<3; n++) {
        const y=m.bottom-91-216*n;
        ctx.fillStyle="#170e17e8"; ctx.fillRect(49,y-25,61,36);
        ctx.fillStyle="#ba7052"; ctx.fillText("0"+(n+1),80,y);
        ctx.fillStyle="#6e4841"; ctx.fillRect(51,y+5,57,3);
      }
      const {x,y}=curRoom.stage.pad;
      ctx.fillStyle="#180e17"; ctx.fillRect(x-36,y-77,182,77);
      for (let i=0; i<5; i++) {
        ctx.fillStyle=lit ? "#195c57" : "#713a28"; ctx.fillRect(x-30+i*34,y-69,30,45);
        ctx.fillStyle=lit ? "#47b298" : "#ff9952"; ctx.fillRect(x-29+i*34,y-66,28,4);
      }
      ctx.fillStyle="#170e17"; ctx.fillRect(x+28,y-50,100,30);
      ctx.fillStyle=signal; ctx.font="bold 14px sans-serif";
      ctx.fillText(lit ? "← 货梯运行" : "货梯电源",x+78,y-30);
    }
    ctx.restore();
  }

  function drawSwitch(pad, powered) {
    const light = powered ? "#74f7c1" : "#ffda54";
    const y = pad.y - (powered ? 3 : 7);
    ctx.fillStyle = "#191326"; ctx.fillRect(pad.x-24, y-2, 48, 10);
    ctx.fillStyle = light; ctx.fillRect(pad.x-21, y, 42, 4);
    if (!powered) {
      const h = y-22 + Math.round(Math.sin(time*4)*3);
      ctx.fillStyle = "#191326"; ctx.fillRect(pad.x-10,h-7,20,16);
      ctx.fillStyle = light;
      for (let i=0; i<4; i++) {
        ctx.fillRect(pad.x-8+i*2,h+i*2-3,4,3);
        ctx.fillRect(pad.x+4-i*2,h+i*2-3,4,3);
      }
    }
  }

  function usesRoomArt() {
    return curRoom?.stage && (floor.biome.id === "neon_bar" || !!curRoom.stage.sector);
  }

  function drawStage() {
    const {pad, powered, bridges, covers, north, awning} = curRoom.stage;
    const accent = floor.biome.accent2;
    // Give long shelves a load-bearing structure. Keep the supports behind the
    // playable plane, distinct from the bright, one-way landing surfaces.
    ctx.save();
    if (curRoom.stage.canopy) drawMarket(curRoom.stage);
    const street=usesRoomArt();
    if (street) StreetArt.terrain(ctx,curRoom,groundAt,drawFreightShaft,reduceMotion ? 0 : time,view.x);
    const circuit=curRoom.stage.dock?.circuit;
    if (circuit && !curRoom.cleared && circuit.delay===null)
      drawPillLabel("踩下引爆 ↓",circuit.padX,circuit.padY-49,"#ffdb71");

    for (const p of street ? [] : curRoom.platforms) {
      const x = p.x, y = p.y + 10;
      const height = Math.min(36, p.w/4);
      ctx.fillStyle = "#0d0b20db";
      ctx.beginPath();
      ctx.moveTo(x+3,y); ctx.lineTo(x+p.w-3,y);
      ctx.lineTo(x+p.w-height,y+height); ctx.lineTo(x+height,y+height);
      ctx.fill();
      ctx.fillStyle = accent + "30";
      for (let j = 5; j < height-3; j+=6)
        ctx.fillRect(x+j+5, y+j, p.w-10-j*2, 2);
      ctx.fillStyle = accent + "80";
      ctx.fillRect(x+height, y+height-3, 6, 2);
      ctx.fillRect(x+p.w-height-6, y+height-3, 6, 2);
      if (floor.biome.id === "cryo") {
        for (let j=9; j<p.w-4; j+=14) {
          const length = 7 + (x+j*3)%19;
          ctx.fillStyle = "#7eceff85";
          ctx.fillRect(x+j-2,y+4,5,length*.6);
          ctx.fillRect(x+j,y+4,2,length);
        }
      } else if (floor.biome.id === "reactor") {
        for (let j=17; j<p.w-10; j+=12) {
          ctx.fillStyle = "#ff67136b";
          ctx.fillRect(x+j,y+5,4,8);
        }
      } else if (floor.biome.id === "lust") {
        for (let j=0; j<p.w; j+=24) {
          const w = Math.min(p.w-j,24);
          ctx.fillStyle = "#7b164a";
          ctx.fillRect(x+j,y+3,w,10);
          ctx.fillStyle = "#ca376c";
          ctx.fillRect(x+j+2,y+10,w-4,6);
          ctx.fillStyle = "#ffc688";
          ctx.fillRect(x+j+w/2-1,y+16,2,5);
        }
      }
      if (p.w < 105 || p.y > 200) continue;
      for (const anchor of [x+13,x+p.w-15]) {
        ctx.fillStyle = "#0b0b1f99";
        ctx.fillRect(anchor, 0, 3, p.y);
        ctx.fillStyle = "#9185b966";
        for (let j = p.y-8; j > 0; j-=12) ctx.fillRect(anchor-1,j,5,4);
      }
    }
    for (const m of curRoom.movers) {
      if (m.lift) continue;
      for (const x of [m.baseX+6,m.baseX+m.w-9]) {
        ctx.fillStyle = "#15152b";
        ctx.fillRect(x, m.baseY-m.dy, 4, 2*m.dy);
        ctx.fillStyle = "#ffe36e99";
        ctx.fillRect(x+1, m.baseY-m.dy, 1, 2*m.dy);
      }
    }
    if (awning) StreetArt.spring(ctx,awning,time);
    if (!powered && pad) {
      ctx.strokeStyle = "#ffde7288"; ctx.setLineDash([5,5]);
      for (const b of bridges) ctx.strokeRect(b.x,b.y,b.w,8);
      ctx.setLineDash([]);
    }
    for (const h of covers || []) {
      ctx.fillStyle = "#211d37"; ctx.fillRect(h.x,FLOOR_Y-2,h.w,8);
      ctx.fillStyle = "#6df3e4"; ctx.fillRect(h.x,FLOOR_Y-2,h.w,2);
    }
    if (pad && !curRoom.stage.canopy) drawSwitch(pad, powered);
    if (north && curRoom.cleared && nextDoor === "U") {
      ctx.fillStyle = "#7cffde";
      ctx.fillRect(W/2-32, FLOOR_Y-3, 64, 3);
      for (let i=0; i<3; i++) {
        const y = FLOOR_Y-12-i*15;
        ctx.globalAlpha = reduceMotion || !prefs.flash ? .85 : .62 + Math.sin(time*6-i)*.35;
        for (let j=0; j<6; j++) {
          ctx.fillRect(W/2-3-j*2, y+j, 3, 2);
          ctx.fillRect(W/2+j*2, y+j, 3, 2);
        }
      }
    }
    ctx.restore();
  }

  function drawRoomArchitecture() {
    const b = floor ? floor.biome : window.CyberDungeon.BIOMES[0];
    const bRow = getBiomeRow(b);
    const club = isClubRoom();
    const street = usesRoomArt();
    const interior = street && (curRoom.lesson === "intro" || curRoom.stage.banks || curRoom.stage.sector);
    ctx.fillStyle = b.skyBg; ctx.fillRect(0, 0, W, H);

    // Indoor walls share the terrain canvas and its world transform.
    if (assetsReady && !interior) {
      const bgImg = (club && IMGS.bg_club) || IMGS["bg_" + b.id] || IMGS.bg_neon_bar || IMGS.bg_club;
      const pxNorm = player ? ((player.x / W) - 0.5) : 0;
      const pyNorm = player ? ((player.y / H) - 0.8) : 0;
      const shiftX = Math.round(-16 - pxNorm * 24);
      const shiftY = Math.round(-6 - pyNorm * 8);
      const flipBg = curRoom && curRoom.type === "combat" && (curRoom.skylineSeed % 2 === 1);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, renderShakeX * 2, renderShakeY * 2);
      ctx.imageSmoothingEnabled = true;
      if (flipBg) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      if (bgImg) {
        // Track the shaft with a slower background scroll. Leave the furnace
        // base below the camera while the player is on an upper landing.
        const travel = curRoom?.stage?.shaft ? 0.62*view.scale : 0;
        ctx.drawImage(bgImg, shiftX*2, shiftY*2-view.y*travel, 1024, 576+(H-view.h)*travel);
      }
      ctx.restore();
      ctx.imageSmoothingEnabled = false;

      // Atmospheric Contrast & Readability Veil (keeps foreground sprites & bullets razor sharp!)
      const isAction = curRoom && (curRoom.type === "combat" || curRoom.type === "boss" || curRoom.type === "challenge");
      const grad = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
      grad.addColorStop(0.0, isAction ? "rgba(6, 4, 16, 0.42)" : "rgba(6, 4, 16, 0.26)");
      grad.addColorStop(0.55, isAction ? "rgba(8, 5, 20, 0.24)" : "rgba(8, 5, 20, 0.12)");
      grad.addColorStop(1.0, isAction ? "rgba(8, 5, 20, 0.36)" : "rgba(8, 5, 20, 0.22)");
      ctx.fillStyle = grad;
      ctx.fillRect(WALL_L, 0, WALL_R - WALL_L, FLOOR_Y);
      if (curRoom?.stage) {
        ctx.fillStyle = "rgba(5,5,21,.34)";
        ctx.fillRect(0, 0, W, H);
      }
    }

    // 2. Biome-Specific Animated Environmental Atmosphere & Volumetric Lighting!
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    if (club) {
      // Dancing disco-ball light flecks & warm club neon haze
      const p1 = 0.5 + 0.5 * Math.sin(time * 3.2);
      for (let i = 0; i < 12; i++) {
        const dx = WALL_L + 36 + ((Math.sin(time * 0.9 + i * 1.7) * 0.5 + 0.5) * (WALL_R - WALL_L - 72));
        const dy = 48 + ((Math.cos(time * 0.7 + i * 2.1) * 0.5 + 0.5) * 168);
        ctx.fillStyle = i % 3 === 0 ? "rgba(255,30,151,0.18)" : i % 3 === 1 ? "rgba(53,230,255,0.18)" : "rgba(255,227,110,0.18)";
        ctx.fillRect(Math.round(dx), Math.round(dy), 3, 3);
      }
      ctx.fillStyle = `rgba(255, 46, 151, ${0.04 + p1 * 0.03})`;
      ctx.beginPath(); ctx.moveTo(W * 0.5 - 14, 0); ctx.lineTo(W * 0.5 + 14, 0); ctx.lineTo(W * 0.5 + 96, FLOOR_Y); ctx.lineTo(W * 0.5 - 96, FLOOR_Y); ctx.closePath(); ctx.fill();
    } else if (!interior && b.id === "reactor") {
      // Pulsing central plasma reactor core glow + furnace floor heat bloom
      const p = 0.5 + 0.5 * Math.sin(time * 4.5);
      const rg = ctx.createRadialGradient(W * 0.5, 128, 6, W * 0.5, 128, 128);
      rg.addColorStop(0, `rgba(255, 198, 68, ${0.14 + p * 0.08})`);
      rg.addColorStop(0.5, `rgba(255, 86, 24, ${0.08 + p * 0.05})`);
      rg.addColorStop(1, "rgba(255, 40, 10, 0)");
      ctx.fillStyle = rg; ctx.fillRect(WALL_L, 0, WALL_R - WALL_L, FLOOR_Y);
    } else if (!interior && b.id === "cryo") {
      // Shimmering aurora shafts & icy frost mist
      const p = 0.5 + 0.5 * Math.sin(time * 2.2);
      [W*.27, W*.5, W*.73].forEach((lx, idx) => {
        ctx.fillStyle = idx === 1 ? `rgba(140, 245, 255, ${0.05 + p * 0.04})` : `rgba(110, 120, 255, ${0.04 + (1 - p) * 0.03})`;
        ctx.beginPath(); ctx.moveTo(lx - 10, 0); ctx.lineTo(lx + 10, 0); ctx.lineTo(lx + 58, FLOOR_Y); ctx.lineTo(lx - 58, FLOOR_Y); ctx.closePath(); ctx.fill();
      });
    } else if (!interior && b.id === "lust") {
      // Crimson velvet theater spotlights & rose-gold shimmer
      const p = 0.5 + 0.5 * Math.sin(time * 2.6);
      [W*.25, W*.5, W*.75].forEach((lx, idx) => {
        ctx.fillStyle = idx === 1 ? `rgba(255, 56, 140, ${0.06 + p * 0.04})` : `rgba(255, 200, 110, ${0.04 + (1 - p) * 0.03})`;
        ctx.beginPath(); ctx.moveTo(lx - 12, 0); ctx.lineTo(lx + 12, 0); ctx.lineTo(lx + 68, FLOOR_Y); ctx.lineTo(lx - 68, FLOOR_Y); ctx.closePath(); ctx.fill();
      });
    } else if (!interior && b.id === "envy") {
      // Emerald mirror prism shafts & scanning data lines
      const p = 0.5 + 0.5 * Math.sin(time * 3.4);
      [W*.26, W*.5, W*.74].forEach((lx, idx) => {
        ctx.fillStyle = idx === 1 ? `rgba(37, 255, 153, ${0.05 + p * 0.04})` : `rgba(53, 230, 255, ${0.04 + (1 - p) * 0.03})`;
        ctx.beginPath(); ctx.moveTo(lx - 8, 0); ctx.lineTo(lx + 8, 0); ctx.lineTo(lx + 44, FLOOR_Y); ctx.lineTo(lx - 44, FLOOR_Y); ctx.closePath(); ctx.fill();
      });
    } else if (!interior && b.id === "astral") {
      // Rotating sacred astrolabe glow pulse & cosmic shimmer
      const p = 0.5 + 0.5 * Math.sin(time * 2.8);
      ctx.strokeStyle = `rgba(255, 227, 110, ${0.16 + p * 0.1})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(W * 0.5, 112, 46 + p * 3, time * 0.5, time * 0.5 + Math.PI * 1.4); ctx.stroke();
      ctx.strokeStyle = `rgba(184, 107, 255, ${0.14 + (1 - p) * 0.08})`;
      ctx.beginPath(); ctx.arc(W * 0.5, 112, 58, -time * 0.4, -time * 0.4 + Math.PI * 1.2); ctx.stroke();
    } else if (!interior) {
      // F1 Neon Street volumetric ceiling neon cones
      [W*.23, W*.5, W*.77].forEach((lx, idx) => {
        ctx.fillStyle = b.spotCols[idx % b.spotCols.length];
        ctx.beginPath(); ctx.moveTo(lx - 8, 0); ctx.lineTo(lx + 8, 0); ctx.lineTo(lx + 58, FLOOR_Y); ctx.lineTo(lx - 58, FLOOR_Y); ctx.closePath(); ctx.fill();
      });
    }
    if (curRoom && curRoom.type === "shrine") {
      ctx.fillStyle = "rgba(120, 238, 255, 0.09)";
      ctx.beginPath(); ctx.moveTo(W * 0.5 - 24, 0); ctx.lineTo(W * 0.5 + 24, 0); ctx.lineTo(W * 0.5 + 78, FLOOR_Y); ctx.lineTo(W * 0.5 - 78, FLOOR_Y); ctx.closePath(); ctx.fill();
    }
    if (curRoom && curRoom.type === "boss" && !curRoom.cleared) {
      const bp = 0.5 + 0.5 * Math.sin(time * 6);
      ctx.fillStyle = `rgba(255, 30, 90, ${0.03 + bp * 0.04})`;
      ctx.fillRect(WALL_L, 0, WALL_R - WALL_L, 28);
    }
    ctx.restore();

    // 3. Biome Weather Particles (Rain / Embers / Snow / Rose Petals / Emerald Glitch / Gold Stardust)
    for (const r of interior ? [] : weatherPts) {
      if (club) {
        ctx.fillStyle = "rgba(255, 227, 110, 0.24)"; ctx.fillRect(Math.round(r.x), Math.round(r.y), 1, 1);
      } else if (b.weather === "embers") {
        ctx.fillStyle = r.len > 5 ? "rgba(255,227,110,0.85)" : "rgba(255,102,36,0.75)";
        ctx.fillRect(Math.round(r.x), Math.round(r.y), 2, 2);
      } else if (b.weather === "snow") {
        ctx.fillStyle = "rgba(218,252,255,0.68)"; ctx.fillRect(Math.round(r.x), Math.round(r.y), 2, 2);
      } else if (b.weather === "petals") {
        ctx.fillStyle = r.len > 5 ? "rgba(255,80,155,0.78)" : "rgba(255,195,220,0.68)";
        ctx.fillRect(Math.round(r.x), Math.round(r.y), 3, 2);
      } else if (b.weather === "glitch") {
        ctx.fillStyle = r.len > 5 ? "rgba(37,255,153,0.48)" : "rgba(125,255,190,0.28)";
        ctx.fillRect(Math.round(r.x), Math.round(r.y), 1, Math.round(r.len + 3));
      } else if (b.weather === "stars") {
        ctx.fillStyle = r.len > 5 ? "rgba(255,227,110,0.55)" : "rgba(196,136,255,0.52)";
        ctx.fillRect(Math.round(r.x), Math.round(r.y), 2, 1);
      } else {
        ctx.fillStyle = "rgba(120,224,255,0.24)"; ctx.fillRect(Math.round(r.x), Math.round(r.y), 1, Math.round(r.len));
      }
    }

    // 4. Biome-Specific True-Pixel Floor & Side Walls (biome_tiles.png!)
    if (assetsReady && !street) {
      const tySrc = bRow * 32;
      // Floor deck starting cleanly at FLOOR_Y
      for (let tx = 0; tx < W; tx += 32) {
        ctx.drawImage(IMGS.biomeTiles, 0, tySrc, 32, 32, tx, FLOOR_Y, 32, 32);
        ctx.drawImage(IMGS.biomeTiles, 0, tySrc, 32, 32, tx, FLOOR_Y + 32, 32, 32);
      }
      // Subtle biome wet/ice/lava floor surface glint
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = b.id === "reactor" ? "rgba(255,102,36,0.22)" : b.id === "cryo" ? "rgba(184,248,255,0.22)" : b.id === "astral" ? "rgba(255,227,110,0.22)" : "rgba(53,230,255,0.20)";
      ctx.fillRect(WALL_L, FLOOR_Y, WALL_R - WALL_L, 2);
      ctx.restore();

      // Left & right biome pillar walls (using biomeTiles Col 1)
      for (let wy = 0; wy < FLOOR_Y; wy += 32) {
        ctx.drawImage(IMGS.biomeTiles, 32, tySrc, 22, 32, 0, wy, WALL_L, 32);
        ctx.drawImage(IMGS.biomeTiles, 42, tySrc, 22, 32, WALL_R, wy, W - WALL_R, 32);
      }
    }

    if (!curRoom) return;
    for (const m of curRoom.movers) if (m.lift && !curRoom.stage?.sector) drawFreightShaft(m);
    if (curRoom.stage) drawStage();

    if (curRoom.type === "secret") {
      // Illuminated record grooves and a pair of level meters frame the vault reward.
      ctx.save();
      ctx.translate(W / 2, 109);
      ctx.fillStyle = "#0e0924ed";
      ctx.beginPath(); ctx.arc(0, 0, 41, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = ["#ffc04f", "#563265", "#8b4381", "#553966", "#53529b", "#6eeaff"][i];
        ctx.lineWidth = i === 0 ? 2 : 1;
        ctx.beginPath(); ctx.arc(0, 0, 40 - i * 5, 0, Math.PI * 2); ctx.stroke();
      }
      for (const side of [-1, 1]) {
        const a = time * 1.3 + side * Math.PI / 2;
        ctx.strokeStyle = "#fff6d9"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 34, a, a + 0.5); ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const levels = 3 + Math.round(2 * Math.sin(i * 0.9 + time * 3) + Math.cos(time * 4 + i));
          for (let j = 0; j <= levels; j++) {
            ctx.fillStyle = j === levels ? "#ffe36e" : side === 1 ? "#ff55b7" : "#35e6ff";
            ctx.fillRect(side * (53 + i * 6) - 2, 10 - j * 4, 4, 2);
          }
        }
      }
      ctx.fillStyle = "#ffe36e";
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#270f36"; ctx.fillRect(-2, -2, 4, 4);
      ctx.restore();
    }

    // Bombable Secret Cracked Wall
    if (curRoom.secretWall && !curRoom.secretWall.opened) {
      const sx = curRoom.secretWall.side === "L" ? WALL_L - 5 : WALL_R;
      const wallY = groundAt(sx);
      ctx.fillStyle = Math.sin(time * 6) > 0 ? "#ffe36e" : "#ff1e97";
      if (curRoom.cleared && curRoom.secretWall.target) {
        drawPillLabel(touchState.enabled ? "炸弹 · 裂墙" : pad.active ? "[B] 裂墙" : "[G] 裂墙", curRoom.secretWall.side === "L" ? 30 : W - 30, (touchState.enabled ? Math.min(wallY-47,view.y+view.h*.43) : wallY-47), "#ffe36e");
      }
      ctx.fillRect(sx, wallY - 26, 5, 2); ctx.fillRect(sx + 1, wallY - 22, 3, 2); ctx.fillRect(sx, wallY - 17, 5, 2);
    }

    // 5. Biome-Specific Doors with Destination Badges & Static Platforms!
    if (assetsReady) {
      const tySrc = bRow * 32;
      const doorColX = curRoom.cleared ? 160 : 128;
      for (const side of ["L", "R", "U", "D"]) {
        const key = curRoom.doors[side];
        if (!key || (side === "D" && floorPortal)) continue;
        const lateral = side === "L" || side === "R";
        const x = lateral ? (side === "L" ? 12 : W - 12) : W / 2;
        const y = side === "U" ? (curRoom.stage ? curRoom.stage.north - 48 : 60) : groundAt(x) - (lateral ? 38 : 34);
        const width = lateral ? 22 : 32;
        if (street) StreetArt.door(ctx,x,y,width,lateral?38:34,curRoom.cleared);
        else ctx.drawImage(IMGS.biomeTiles, doorColX, tySrc, 32, 32, x - width / 2, y, width, lateral ? 38 : 34);
        if (!curRoom.cleared || activeAction?.side === side) continue;
        const next = floor.rooms.get(key);
        const main = side === nextDoor;
        const arrow = arrows[side];
        const label = next.type === "combat" && next.cleared ? "已清" : roomNames[next.type];
        const py = lateral && touchState.enabled ? Math.min(groundAt(x)-107, view.y+view.h*.43) : y - (side === "D" ? 25 : 8);
        if (!(main && openingExit())) drawPillLabel(arrow + " " + doorRole(side) + " · " + label, Math.max(24, Math.min(W - 24, x)), py, main ? "#7cffde" : side === backDoor ? "#c7bfdb" : "#ffe36e");
        if (main && openingExit() && side === "R") {
          // Match the trail to the mint entry button.
          for (let i = 0; i < 4; i++) {
            const tx = WALL_R - 28 - i * 13, ty = groundAt(tx) - 15;
            ctx.strokeStyle = "#7cffde";
            ctx.lineWidth = 3;
            ctx.globalAlpha = reduceMotion ? .85 : .65 + .35 * Math.sin(time*5 + i);
            ctx.beginPath(); ctx.moveTo(tx-4,ty-5); ctx.lineTo(tx+1,ty); ctx.lineTo(tx-4,ty+5); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        if (main) {
          ctx.strokeStyle = "#7cffde";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x - width / 2, y, width, lateral ? 38 : 34);
        }
      }

      // Static Biome Platforms (14px height includes icicles / rivets / hanging runes!)
      for (const p of street ? [] : curRoom.platforms) {
        const useAccent = (p.col === b.accent1);
        const srcX = useAccent ? 96 : 64;
        // Soft drop shadow behind platform so it separates crisply from rich backdrop
        ctx.fillStyle = "rgba(4, 2, 10, 0.45)";
        ctx.fillRect(p.x + 2, p.y + 8, p.w - 4, 4);
        for (let px = p.x; px < p.x + p.w; px += 32) {
          const segW = Math.min(32, p.x + p.w - px);
          ctx.drawImage(IMGS.biomeTiles, srcX, tySrc, segW, 14, px, p.y, segW, 14);
        }
      }
    }

    // Moving Neon Elevator Platforms
    for (const m of curRoom.movers) {
      const mx = Math.round(m.x), my = Math.round(m.y);
      ctx.fillStyle = "#161229"; ctx.fillRect(mx, my, m.w, 8);
      if (m.lift) {
        ctx.fillStyle="#ffb451";
        for (let j=0;j<m.w;j+=12) ctx.fillRect(mx+j,my+4,Math.min(6,m.w-j),6);
      }
      ctx.fillStyle = m.lift && curRoom.stage && !curRoom.stage.powered ? "#fa7543" : m.col;
      ctx.fillRect(mx, my, m.w, 2);
      ctx.fillStyle = "#35e6ff"; ctx.fillRect(mx + 4, my + 8, 8, 2); ctx.fillRect(mx + m.w - 12, my + 8, 8, 2);
    }

    // High-Speed Conveyor Belts (animated glowing chevrons!)
    for (const cv of curRoom.conveyors) {
      ctx.fillStyle = "#1b142c"; ctx.fillRect(cv.x, cv.y, cv.w, 9);
      ctx.fillStyle = "#ffe36e"; ctx.fillRect(cv.x, cv.y, cv.w, 2);
      const off = ((time * cv.speed * cv.dir) % 12 + 12) % 12;
      ctx.fillStyle = "#ff6624";
      for (let x = cv.x + off; x < cv.x + cv.w - 4; x += 12) {
        ctx.fillRect(Math.round(x), cv.y + 4, 4, 3);
      }
    }

    // Crumbling Hologram Bridges
    for (const cr of curRoom.crumblers) {
      if (cr.state === "gone") {
        ctx.strokeStyle = "rgba(53,230,255,0.22)"; ctx.setLineDash([3, 3]);
        ctx.strokeRect(cr.x + 0.5, cr.y + 0.5, cr.w - 1, 7); ctx.setLineDash([]);
      } else {
        const sh = cr.state === "shaking" ? Math.round(Math.sin(time * 84) * 0.015 * prefs.shake) : 0;
        ctx.fillStyle = cr.state === "shaking" ? "rgba(255,30,151,0.55)" : "rgba(53,230,255,0.38)";
        ctx.fillRect(cr.x + sh, cr.y, cr.w, 7);
        ctx.fillStyle = cr.state === "shaking" ? "#ffe36e" : "#b8f7ff";
        ctx.fillRect(cr.x + sh, cr.y, cr.w, 2);
      }
    }

    ctx.save();
    for (const ring of curRoom.stage?.rings || []) {
      if (ring.used) continue;
      const {x,y} = ring;
      ctx.beginPath(); ctx.arc(x,y,17,0,Math.PI*2);
      ctx.strokeStyle = "#51285f"; ctx.lineWidth = 6; ctx.stroke();
      ctx.strokeStyle = "#ffdc63"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#fff2be";
      const top = y-6+Math.round(Math.sin(time*5)*2);
      for (let j=0; j<6; j++) {
        ctx.fillRect(x-j-2,top+j,3,3);
        ctx.fillRect(x+j-1,top+j,3,3);
      }
    }
    ctx.restore();

    // Destructible Barricade Pillars
    for (const br of curRoom.barricades) {
      if (br.panel || (street && br.cache)) {
        StreetArt.crate(ctx,br);
        continue;
      }
      ctx.fillStyle = "#201a38"; ctx.fillRect(br.x, br.y, br.w, br.h);
      ctx.strokeStyle = "#35e6ff"; ctx.strokeRect(br.x + 0.5, br.y + 0.5, br.w - 1, br.h - 1);
      if (br.cache) {
        for (let i=0; i<4; i++) {
          ctx.fillStyle = i%2 ? "#493046" : "#35283b";
          ctx.fillRect(br.x+3, br.y+3+10*i, br.w-6, 9);
        }
        ctx.fillStyle = "#ffdc68"; ctx.fillRect(br.x+16,br.y+16,12,14);
        ctx.fillStyle = "#b57422"; ctx.fillRect(br.x+21,br.y+19,3,8);
        ctx.fillStyle = "#ffdc68"; ctx.fillRect(br.x+4,br.y+3, (br.w-8)*br.hp/br.maxHp, 2);
      }
      if (br.hp < br.maxHp * 0.65) { ctx.fillStyle = "#ff1e97"; ctx.fillRect(br.x + 3, br.y + 10, br.w - 6, 2); ctx.fillRect(br.x + 4, br.y + 22, br.w - 8, 2); }
    }

    // Timed Security Laser Grids
    for (const ls of curRoom.lasers) {
      ctx.fillStyle = "#2b2447"; ctx.fillRect(ls.x1 - 3, ls.y1 - 3, 6, 6); ctx.fillRect(ls.x2 - 3, ls.y2 - 3, 6, 6);
      const cyc = ((time + ls.phase) % ls.period) / ls.period;
      if (cyc < ls.duty) {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#ff1e56"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(ls.x1, ls.y1); ctx.lineTo(ls.x2, ls.y2); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ls.x1, ls.y1); ctx.lineTo(ls.x2, ls.y2); ctx.stroke();
        ctx.restore();
      } else if (cyc > 0.82) {
        ctx.strokeStyle = "rgba(255, 227, 110, 0.7)"; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(ls.x1, ls.y1); ctx.lineTo(ls.x2, ls.y2); ctx.stroke(); ctx.setLineDash([]);
      }
    }

    // Floor Lava & Spike Hazards
    for (const hz of curRoom.hazards) {
      if (hz.kind === "lava") {
        ctx.fillStyle = "#4f1327"; ctx.fillRect(hz.x-2, FLOOR_Y-7, hz.w+4, 19);
        ctx.fillStyle = "#ff4500"; ctx.fillRect(hz.x, FLOOR_Y-5, hz.w, 11);
        ctx.fillStyle = "#fff3a1"; ctx.fillRect(hz.x, FLOOR_Y-5, hz.w, 2);
        ctx.fillStyle = "#ffe36e";
        for (let x = hz.x + 4; x < hz.x + hz.w - 4; x += 12) {
          const bub = Math.round(Math.sin(time * 6 + x) * 2);
          ctx.fillRect(x, FLOOR_Y - 6 + bub, 5, 2);
        }
      } else {
        for (let x = hz.x; x < hz.x + hz.w; x += 7) {
          ctx.fillStyle = "#ff1e56"; ctx.beginPath(); ctx.moveTo(x, FLOOR_Y); ctx.lineTo(x + 3.5, FLOOR_Y - 7); ctx.lineTo(x + 7, FLOOR_Y); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.fillRect(x + 3, FLOOR_Y - 6, 1, 2);
        }
      }
    }

    // 🎹 Floor Piano Keys!
    if (curRoom.piano) {
      for (const k of curRoom.piano.keys) {
        const active = k.lit > 0;
        ctx.fillStyle = active ? k.col : "#1a1430";
        ctx.fillRect(k.x, FLOOR_Y - (active ? 8 : 5), k.w, active ? 8 : 5);
        ctx.strokeStyle = k.col; ctx.strokeRect(k.x + 0.5, FLOOR_Y - (active ? 7.5 : 4.5), k.w - 1, active ? 7 : 4);
        ctx.font = "bold 8px monospace"; ctx.textAlign = "center"; ctx.fillStyle = active ? "#080512" : k.col;
        ctx.fillText(k.label, k.x + k.w / 2, FLOOR_Y + 9);
      }
      drawPillLabel(curRoom.piano.solved ? "🎹 演奏完成！" : `🎹 可选 ${curRoom.piano.step}/${curRoom.piano.seq.length} · 跳踩亮灯键`, W * 0.5, FLOOR_Y - 18, "#7dffb3");
    }

    const pulse = 0.65 + 0.35 * Math.sin(time * 8);
    if (tutState && !tutState.engaged) {
      ctx.fillStyle = "#7cffde";
      ctx.fillRect(154, FLOOR_Y - 42, 2, 42);
      ctx.fillRect(156, FLOOR_Y - 42, 14, 10);
      drawPillLabel("走到这里 ↓", 154, FLOOR_Y - 55, "#7cffde");
    }

    if (!curRoom.stage && !tutState) for (const pad of JUMP_PADS) {
      if (curRoom.cleared && curRoom.doors[pad.side]) continue;
      ctx.fillStyle = "#16203b"; ctx.fillRect(pad.x, pad.y, pad.w, 5);
      ctx.fillStyle = `rgba(53, 230, 255, ${pulse})`; ctx.fillRect(pad.x + 2, pad.y, pad.w - 4, 2);
    }
  }

  // Razor-sharp native 960x540 HD Chinese label pill renderer (ZERO blur!)
  function drawPillLabel(txt, x, y, col) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, renderShakeX * 2, renderShakeY * 2);
    ctx.font = 'bold 13px "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (x < view.x || x > view.x + view.w) { ctx.restore(); return; }
    const tw = Math.ceil(ctx.measureText(txt).width) + 14;
    const hx = Math.max(tw/2 + 3, Math.min(canvas.width - tw/2 - 3, screenX(x))), hy = screenY(y) - 4;
    const th = 20;
    ctx.fillStyle = "rgba(7, 5, 18, 0.86)";
    ctx.fillRect(Math.round(hx - tw / 2), Math.round(hy - th / 2), tw, th);
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(hx - tw / 2), Math.round(hy - th / 2), tw, 1.5);
    ctx.fillText(txt, hx, hy + 1);
    ctx.restore();
    ctx.imageSmoothingEnabled = false;
  }

  function drawWarnings(e) {
    if (e.rain) {
      ctx.save();
      for (const lane of e.rain) {
        const landing = lane.x + (FLOOR_Y - lane.y) * lane.vx / lane.vy;
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = "#ffda78a0"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(lane.x, lane.y); ctx.lineTo(landing, FLOOR_Y); ctx.stroke();
        ctx.fillStyle = "#ffcc4b"; ctx.fillRect(landing - 6, FLOOR_Y - 2, 12, 2);
        ctx.fillRect(lane.x - 2, lane.y + 18, 4, 4);
      }
      ctx.restore();
    }
    if (e.copyAngle != null) {
      ctx.save();
      ctx.strokeStyle = "#86ffba"; ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (const offset of copySpread[WEAPONS[e.copy].id] || [0]) {
        const a=e.copyAngle+offset;
        ctx.moveTo(e.x,e.y);
        ctx.lineTo(e.x+Math.cos(a)*W,e.y+Math.sin(a)*W);
      }
      ctx.stroke(); ctx.restore();
      drawPillLabel("复制 · " + WEAPONS[e.copy].name, e.x, e.y>FLOOR_Y-55 ? e.y-42 : e.y+43, "#86ffba");
    }
    if (e.mirror) drawPillLabel("镜像", e.x, e.y - 34, "#86ffba");
    if (e.arena && e.arena.active > 0) {
      const { color, zones, warning } = e.arena;
      ctx.save();
      for (const { x, y, w, h } of zones) {
        ctx.fillStyle = color + (warning > 0 ? "33" : "b0");
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.setLineDash(warning > 0 ? [5, 3] : []);
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = warning > 0 ? color : "#fff4ce";
        ctx.fillRect(x, y + h - 3, w * (1 - Math.max(0, warning) / 1.1), 3);
        if (warning > 0) drawPillLabel(e.bossKind === "boss_mech" ? "冲刺泄压" : "!", x + w / 2, y + h - 16, color);
      }
      ctx.restore();
    }
    if (e.type === "boss" && e.phase === 0 && e.cd < 0.8 && floor.floorNum <= 2) {
      const feast = floor.floorNum === 1;
      drawPillLabel(feast ? "◆ 跳弹" : "▲ 震地", e.x, e.y + 39, feast ? "#ff75c5" : "#ffe36e");
      if (!feast) {
        ctx.fillStyle = "#ff8238";
        for (let x = WALL_L; x < WALL_R; x += 12) ctx.fillRect(x, FLOOR_Y - 10, 6, 2);
      }
    }
    if (!e.elite) return;
    const drone = e.type === "drone", color = drone ? "#ff75c5" : "#ffe36e";
    drawPillLabel("★ " + e.elite, e.x, e.y - e.r - 15, color);
    if (e.aim == null) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = drone ? 1 : 3;
    ctx.setLineDash([5, 4]);
    if (drone) {
      for (const off of fanAngles) {
        const a = e.aim + off;
        ctx.beginPath(); ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(a) * 450, e.y + Math.sin(a) * 450); ctx.stroke();
      }
    } else {
      ctx.beginPath(); ctx.moveTo(e.x, FLOOR_Y - 10);
      ctx.lineTo(e.facing > 0 ? WALL_R : WALL_L, FLOOR_Y - 10); ctx.stroke();
    }
    ctx.restore();
  }

  function drawWorldEntities() {
    if (!curRoom || !assetsReady) return;
    const bRow = getBiomeRow(floor ? floor.biome : window.CyberDungeon.BIOMES[0]);
    if (!bossWarning) combatFX.drawBursts(ctx, prefs.flash);
    for (const fp of firePools) {
      ctx.fillStyle = Math.sin(time * 24 + fp.x) > 0 ? "#ff6633" : "#ff1e97"; ctx.fillRect(Math.round(fp.x - fp.w / 2), Math.round(fp.y - 4), fp.w, 4);
      ctx.fillStyle = "#ffe36e"; ctx.fillRect(Math.round(fp.x - fp.w / 3), Math.round(fp.y - 6), Math.round(fp.w * 0.66), 3);
    }

    for (const p of curRoom.props) {
      const px = Math.round(p.x), py = Math.round(p.y);
      if (p.landmark) {
        StreetArt.landmark(ctx,p,curRoom.stage,time);
        continue;
      }
      const focused = activeAction?.target === p;
      // Distant objects only need a name. The selected object gets the full action and price.
      const tag = (name, height, color) => {
        if (!focused) drawPillLabel(name, px, py - height, color);
      };
      ctx.fillStyle = "rgba(5, 3, 12, 0.55)"; ctx.fillRect(px - 14, py - 2, 28, 3);
      if (p.kind === "crate" || p.kind === "barrel" || p.kind === "chest" || p.kind === "waystone") {
        const sx = p.kind === "crate" ? 0 : p.kind === "barrel" ? 32 : p.kind === "chest" ? (p.opened ? 96 : 64) : 128;
        const bob = p.kind === "waystone" ? Math.round(Math.sin(time * 3.5) * 2) : 0;
        ctx.drawImage(IMGS.props, sx, 0, 32, 32, px - 16, py - 32 + bob, 32, 32);
        if (p.kind === "chest" && !p.opened) tag("宝箱", 38, "#ffe36e");
      } else if (p.kind === "mirror") {
        ctx.save();
        ctx.translate(px, py-29);
        ctx.beginPath();
        ctx.moveTo(0,-31); ctx.lineTo(16,-18); ctx.lineTo(16,18);
        ctx.lineTo(0,29); ctx.lineTo(-16,18); ctx.lineTo(-16,-18); ctx.closePath();
        ctx.fillStyle = "#073c45"; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = "#6fffd7"; ctx.stroke();
        ctx.clip();
        for (let j=0; j<3; j++) {
          const y = (time*22+j*26)%80 - 40;
          ctx.fillStyle = "#8ffff88c";
          ctx.rotate(-.08);
          ctx.fillRect(-16,y,32,j===0?6:2);
        }
        ctx.restore();
        // Leave space for the pad and chest directly above the mirror.
        if (!curRoom.stage?.sector || (Math.abs(player.x-p.x)<105 && Math.abs(player.y-p.y)<60))
          tag("穿梭镜", 72, "#6fffd7");
      } else if (p.kind === "repair" && !p.used && !curRoom.cleared) {
        ctx.drawImage(IMGS.props, 128, 0, 32, 32, px - 16, py - 32, 32, 32);
        for (const platform of curRoom.lockedPlatforms) {
          ctx.fillStyle = "#ffe36ea0";
          for (let i = 0; i < platform.w; i += 8) ctx.fillRect(platform.x + i, platform.y, 4, 2);
        }
        tag("修复台", 42, "#ffe36e");
      } else if (p.kind === "echo") {
        ctx.drawImage(IMGS.props, 160, 0, 32, 32, px - 16, py - 32, 32, 32);
        const color = curRoom.gift ? "#a294c0" : "#7dffb3";
        if (!curRoom.gift) {
          if (p.gift === "coins" || p.gift === "shield") {
            ctx.save();
            ctx.translate(px, py - 43);
            if (p.gift === "shield") ctx.rotate(Math.PI / 4);
            ctx.fillStyle = p.gift === "shield" ? "#35e6ff" : "#ffe36e";
            ctx.fillRect(-7, -7, 14, 14);
            ctx.fillStyle = "#fff9d7"; ctx.fillRect(-5, -5, 3, 9);
            ctx.restore();
          } else drawIcon(ctx, p.gift === "heart" ? 1 : 0, { egg: 4, heart: 15, bomb: 10, key: 15 }[p.gift], px - 11, py - 54, 22);
        }
        if (!curRoom.gift || curRoom.gift === p.gift) tag(curRoom.gift ? "已领取" : echoGifts[p.gift], 62, color);
      } else if (p.kind === "workbench") {
        const def = BY_ID[p.item], selected = curRoom.benchChoice === p.item;
        const locked = curRoom.benchChoice && !selected;
        ctx.save();
        if (locked) ctx.globalAlpha = 0.35;
        ctx.drawImage(IMGS.props, 160, 0, 32, 32, px - 16, py - 32, 32, 32);
        drawIcon(ctx, def.iconSheet, def.iconIdx, px - 11, py - 54, 22);
        const reward = maxed(def) ? "折换 6 金币" : def.name;
        if (focused) {
          ctx.fillStyle = def.col; ctx.fillRect(px - 18, py - 2, 36, 2);
        }
        if (!locked) tag(selected ? "✓ " + def.name : reward, 63, def.col);
        ctx.restore();
      } else if (p.kind === "lever") {
        StreetArt.lever(ctx,px,py,curRoom.stage.powered);
        tag(curRoom.stage.powered ? "开帘" : "防火闸",37,"#85efec");
      } else if (p.kind === "meal") {
        if (!p.used && !curRoom.stage.powered) {
          StreetArt.meal(ctx,px,py,time);
          if (curRoom.cleared) tag("热汤",36,"#ffe3a8");
        }
      } else if (p.kind === "locker") {
        StreetArt.locker(ctx,px,py,p.opened);
        if (!p.opened && curRoom.cleared) tag("寄存柜",48,"#ffe36e");
      } else if (p.kind === "eggStand") {
        StreetArt.stand(ctx,px,py,p.used);
        if (!p.used && curRoom.cleared) tag("宠蛋摊",49,"#98efcf");
      } else if (p.kind === "shortcut" && shortcutAvailable()) {
        ctx.drawImage(IMGS.props, 128, 0, 32, 32, px - 16, py - 32, 32, 32);
        tag("捷径", 42, "#ffe36e");
      } else if (p.kind === "supply" && !p.used) {
        drawIcon(ctx, 1, 15, px - 10, py - 25, 20);
        const timer = curRoom.cleared ? "" : " · " + Math.ceil(p.remaining) + "s";
        tag("红心" + timer, 40, "#ff90a8");
      } else if (p.kind === "challenge_term") {
        ctx.drawImage(IMGS.bosses, 64, 64, 64, 64, px - 24, py - 48, 48, 48);
        if (curRoom.challenge && !curRoom.challenge.active && !curRoom.challenge.done) tag("可选试炼", 54, "#ffe36e");
      } else if (p.kind === "gacha") {
        ctx.drawImage(IMGS.shrines, 0, 0, 48, 48, px - 24, py - 46, 48, 48);
        tag(p.playsLeft ? "扭蛋机" : "已抽空", 51, "#ff78e6");
      } else if (p.kind === "athena" || p.kind === "ares") {
        const wisdom = p.kind === "athena", color = wisdom ? "#35e6ff" : "#ff7088";
        const altar = curRoom.offering;
        const def = BY_ID[wisdom ? "chain_lightning" : "devil_pact"];
        const reward = maxed(def) ? "折换 6 金币" : def.name;
        ctx.drawImage(IMGS.shrines, wisdom ? 48 : 0, wisdom ? 0 : 48, 48, 48, px - 24, py - 46, 48, 48);
        if (!altar) tag((wisdom ? "护盾 +2 · " : "") + reward, 54, color);
        else if (altar === p.kind) tag("已选择", 50, "#8994b0");
      } else if (p.kind === "cameo_npc") {
        const cm = Story.CAMEOS[p.cameoId] || Story.CAMEOS.dzy;
        const top = cameoTop[cm.spriteKey] ?? cameoTop.dzyNpc;
        const height = CELL - top;
        const halfWidth = Math.round(CELL * STANDING_HEIGHT / height / 2);
        ctx.drawImage(IMGS[cm.spriteKey] || IMGS.dzyNpc, 0, top, CELL, height,
          px - halfWidth, py + 1 - STANDING_HEIGHT, 2 * halfWidth, STANDING_HEIGHT);
        if (!focused) {
          const high = touchState.enabled && px > 340 && py === FLOOR_Y && !tutState;
          tag(cm.name + (p.gifted ? "" : openingExit() ? " · 可选护盾" : " · 可对话"), high ? 104 : 64, cm.col);
        }
      } else if (p.kind === "memory_term") {
        const bob = Math.round(Math.sin(time * 4) * 1.5);
        ctx.drawImage(IMGS.dzyStory, 48, 0, 48, 48, px - 22, py - 44 + bob, 44, 44);
        if (!p.used && !openingExit()) tag("黑胶", 48, "#cda3ff");
      } else if (p.kind === "jukebox") {
        const bounce = Math.round(Math.abs(Math.sin(time * 9)) * 2);
        ctx.drawImage(IMGS.shrines, 48, 48, 48, 48, px - 22, py - 44 - bounce, 44, 44 + bounce);
        if (!openingExit()) tag("点唱机", touchState.enabled && px < 100 ? 80 : 50, "#8fe8ff");
      } else if (p.kind === "crystal") {
        drawIcon(ctx, 1, p.state === "fury" ? 14 : 13, px - 10, py - 24 + Math.round(Math.sin(time * 4) * 2), 20);
        if (!p.used && curRoom.cleared) tag("水晶", 30, "#8fe8ff");
      }
    }

    if (floorPortal) {
      const fx = Math.round(floorPortal.x), fy = Math.round(floorPortal.y);
      ctx.drawImage(IMGS.biomeTiles, 160, bRow * 32, 32, 32, fx - 18, fy - 42, 36, 42);
      if (activeAction?.target !== floorPortal) drawPillLabel(tutState ? "出口 ↓" : "第 " + (floor.floorNum+1) + " 层 ↓", fx, fy - (touchState.enabled && tutState ? 105 : 68), "#7cffde");
    }

    for (const item of curRoom.shopItems) {
      if (item.bought) continue;
      const ix = Math.round(item.x), iy = Math.round(item.y), oy = iy - 38 + Math.round(Math.sin(time * 4 + ix) * 2);
      ctx.drawImage(IMGS.props, 160, 0, 32, 32, ix - 16, iy - 32, 32, 32);
      if (item.kind === "souvenir") drawIcon(ctx, item.def.iconSheet, item.def.iconIdx, ix - 10, oy - 10, 20);
      else if (item.kind === "key") drawIcon(ctx, 0, 15, ix - 9, oy - 9, 18);
      else if (item.kind === "bomb") drawIcon(ctx, 0, 10, ix - 9, oy - 9, 18);
      else drawIcon(ctx, 1, 15, ix - 9, oy - 9, 18);
      drawPillLabel(item.def && maxed(item.def) ? "已满级" : `${itemPrice(item)}🪙`, ix, iy - 2, "#ffe36e");
      if (activeAction?.target !== item) drawPillLabel(item.label, ix, oy - 13, "#e8f8ff");
    }

    for (const ped of curRoom.pedestals) {
      const px = Math.round(ped.x), py = Math.round(ped.y), oy = py - 38 + Math.round(Math.sin(ped.bob) * 3);
      ctx.drawImage(IMGS.props, 160, 0, 32, 32, px - 16, py - 32, 32, 32);
      drawIcon(ctx, ped.def.iconSheet, ped.def.iconIdx, px - 10, oy - 10, 20);
      drawPillLabel(ped.illusion ? "幻 · 触碰封印 5 秒" : maxed(ped.def) ? "折换 6 金币" : ped.def.name,
        px, oy - 13, ped.illusion ? "#ff60b4" : ped.def.col);
    }

    for (const pk of curRoom.pickups) {
      const x = Math.round(pk.x), y = Math.round(pk.y);
      if (pk.cargo) {
        const cy=y-12+Math.round(2*Math.sin(time*4));
        ctx.fillStyle="#ed9e3433";ctx.fillRect(x-12,cy-10,24,21);
        ctx.fillStyle="#ad6525";ctx.fillRect(x-7,cy-6,14,14);
        ctx.fillStyle="#ffc846";ctx.fillRect(x-6,cy-7,12,13);
        ctx.fillStyle="#fff5a1";ctx.fillRect(x-4,cy-8,8,3);ctx.fillRect(x-2,cy-4,3,8);
        ctx.fillStyle="#a0592c";ctx.fillRect(x+1,cy-4,2,8);
      } else if (pk.kind === "coin") { ctx.fillStyle = "#0b0912"; ctx.fillRect(x - 4, y - 4, 8, 8); ctx.fillStyle = "#ffe36e"; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = "#fff"; ctx.fillRect(x - 1, y - 2, 2, 2); }
      else if (pk.kind === "heart") drawIcon(ctx, 1, 15, x - 7, y - 7, 14);
      else if (pk.kind === "key") drawIcon(ctx, 0, 15, x - 8, y - 8, 16);
      else if (pk.kind === "bomb") drawIcon(ctx, 0, 10, x - 8, y - 8, 16);
      else if (pk.kind === "egg") drawIcon(ctx, 0, 4, x - 9, y - 9, 18);
    }

    for (let i = 0; i < eggs.length; i++) drawIcon(ctx, 0, 4, eggs[i].x - 8, eggs[i].y - 8 + Math.round(Math.sin(time * 6 + i) * 2), 16);
    for (const pet of pets) { const px = Math.round(pet.x), py = Math.round(pet.y); ctx.fillStyle = "#0b0912"; ctx.fillRect(px - 5, py - 5, 10, 10); ctx.fillStyle = pet.col; ctx.fillRect(px - 4, py - 4, 8, 8); ctx.fillStyle = "#fff"; ctx.fillRect(px - 2, py - 2, 4, 4); if (pet.evolved) { ctx.fillStyle = "#ffe36e"; ctx.fillRect(px - 3, py - 8, 6, 2); } }
    if (pets[0]?.path) {
      const p = pets[0];
      ctx.strokeStyle = p.path === "guard" ? "#7dffb3" : "#ffe36e";
      ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, 2 * Math.PI); ctx.stroke();
    }
    if (player.feastTime > 0 || player.counterTime > 0) {
      const boosts = [player.feastTime > 0 && "+50% " + Math.ceil(player.feastTime) + "s",
        player.counterTime > 0 && "+30% " + Math.ceil(player.counterTime) + "s"].filter(Boolean);
      drawPillLabel(boosts.join(" · "), player.x, player.y - 49, "#ff9265");
    }
    if (player.bladeCharge > 0 && WEAPONS[player.weaponIdx].kind === "melee") {
      ctx.fillStyle = "#7dffb3";
      ctx.fillRect(player.x - 10, player.y + 2, Math.ceil(20 * player.bladeCharge / 1.2), 2);
    }
    for (const s of saws) drawIcon(ctx, 1, 8, player.x + Math.cos(s.angle) * s.r - 9, player.y - 24 + Math.sin(s.angle) * s.r - 9, 18);
    for (const dr of dzyDrones) {
      ctx.drawImage(IMGS.dzyStory, 0, 48, 48, 48, Math.round(dr.x - 14), Math.round(dr.y - 14), 28, 28);
    }

    for (const bh of blackHoles) {
      ctx.save(); ctx.translate(Math.round(bh.x), Math.round(bh.y)); ctx.scale(bh.r / 10, bh.r / 10); ctx.rotate(time * 7);
      ctx.strokeStyle = "#b86bff"; ctx.lineWidth = 2; ctx.strokeRect(-10, -10, 20, 20);
      ctx.strokeStyle = "#35e6ff"; ctx.rotate(0.78); ctx.strokeRect(-8, -8, 16, 16);
      ctx.fillStyle = "#05020a"; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }

    if (curRoom.heat) drawWarnings({arena:curRoom.heat,bossKind:"boss_mech"});
    if (curRoom.lesson && curRoom.stage?.sector==="lust") drawLessonReflections();
    // All 9 Enemies (including Lust Siren, Envy Shade, Lust Clone) + 6 Distinct Seven-Sin Bosses!
    for (const e of curRoom.enemies) {
      drawWarnings(e);
      const ex = Math.round(e.x), ey = Math.round(e.y);
      if ((e.type === "sniper" && e.aimWarn) || (e.type === "boss" && e.laserWarn)) {
        const a = e.type === "sniper" ? e.aimA : e.laserAngle;
        ctx.strokeStyle = e.sinId === "envy" ? "rgba(37, 255, 153, 0.82)" : e.sinId === "cryo" ? "rgba(108, 238, 255, 0.82)" : "rgba(255, 30, 86, 0.78)";
        ctx.save();
        const locked = e.type === "boss" ? e.cd <= 0.36 : curRoom.lesson && e.cd <= .55;
        ctx.lineWidth = locked ? 2 : 1;
        const x = e.type === "boss" ? e.laserX : ex, y = e.type === "boss" ? e.laserY : curRoom.lesson ? ey-4 : ey;
        if (locked) {
          ctx.fillStyle = "#fff3af";
          ctx.fillRect(x - 2, y - 2, 4, 4);
          ctx.beginPath(); ctx.arc(x, y, 7, 0, 2 * Math.PI); ctx.stroke();
        } else ctx.setLineDash([5, 4]);
        const length = curRoom.lesson ? W*2 : 420;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length); ctx.stroke();
        ctx.restore();
      }
      if (e.type === "boss" || e.type === "lust_clone") {
        bossArt.draw(ctx, IMGS, e, time, player.x, FLOOR_Y, prefs.flash);
        continue;
      }
      let img = IMGS.enemies, sx = 0, sy = 0, sw = 48, sh = 48, sz = 36;
      if (e.type === "drone") { sx = 0; sy = 0; sz = 34; }
      else if (e.type === "hopper") { sx = 48; sy = 0; sz = 34; }
      else if (e.type === "turret") { sx = 0; sy = 48; sz = 38; }
      else if (e.type === "kamikaze") { img = IMGS.enemies2; sx = 0; sy = 0; sz = 32; }
      else if (e.type === "sniper") { img = IMGS.enemies2; sx = 48; sy = 0; sz = 38; }
      else if (e.type === "shield") { img = IMGS.enemies2; sx = 0; sy = 48; sz = 38; }
      else if (e.type === "mage") { img = IMGS.enemies2; sx = 48; sy = 48; sz = 38; }
      else if (e.type === "lust_siren") { img = IMGS.minionLust; sx = 0; sy = 0; sw = 128; sh = 128; sz = 64; }
      else if (e.type === "envy_shade") { img = IMGS.sins; sx = 64; sy = 64; sw = 64; sh = 64; sz = 44; }
      const isSuccubus = e.type === "lust_siren";
      const bob = isSuccubus ? Math.round(Math.sin(time * 3.6 + e.uid) * 4)
        : ["drone", "kamikaze", "mage"].includes(e.type) ? Math.round(Math.sin(time * 5 + e.uid) * 2) : 0;
      ctx.save();
      if (prefs.flash && e.flash > 0) ctx.filter = "brightness(" + (1 + 1.8 * prefs.flash / 100 * e.flash / 0.11) + ")";
      else if (e.stun > 0 && !(isSuccubus && curRoom.lesson)) ctx.filter = "sepia(1) hue-rotate(15deg) brightness(1.4)";
      else if (e.chill > 0) ctx.filter = "hue-rotate(140deg) saturate(1.8)";
      else if (e.type === "lust_siren") ctx.filter = "drop-shadow(0 0 4px #ff4da6)";
      else if (curRoom.stage?.sector) {
        const tint=e.sinFilter || "";
        ctx.filter=tint+" brightness(1.56) saturate(.82) drop-shadow(0 1px 2px #060419)";
      }
      else if (e.sinFilter) ctx.filter = e.sinFilter;
      else if (usesRoomArt()) ctx.filter = "brightness(1.25)";
      if (isSuccubus) {
        // Flying succubus faces PRIDE with graceful mid-air hover tilt & crisp HD rendering!
        const flipToPlayer = player && player.x > e.x ? -1 : 1;
        const tilt = Math.sin(time * 2.6 + e.uid) * 0.045;
        ctx.translate(ex, ey + bob);
        ctx.rotate(tilt);
        ctx.scale(flipToPlayer, 1);
        ctx.drawImage(img, sx, sy, sw, sh, -sz / 2, -sz / 2, sz, sz);
      } else {
        ctx.drawImage(img, sx, sy, sw, sh, ex - sz / 2, ey - sz / 2 + bob, sz, sz);
      }
      ctx.restore();
      if (e.type !== "boss" && e.hp < e.maxHp) {
        const bw = 20; ctx.fillStyle = "#160a20"; ctx.fillRect(ex - bw / 2, ey - e.r - 8, bw, 3);
        ctx.fillStyle = "#ff1e97"; ctx.fillRect(ex - bw / 2, ey - e.r - 8, Math.max(1, Math.round((e.hp / e.maxHp) * bw)), 3);
      }
    }

    if (defeat) bossArt.dissolve(ctx, IMGS, defeat);
    if (!bossWarning) combatFX.drawHits(ctx, prefs.flash);

    for (const bm of bombs) { ctx.save(); if (prefs.flash && Math.floor(time * 8) % 2 === 0) ctx.filter = "brightness(" + (1 + 0.012 * prefs.flash) + ")"; drawIcon(ctx, 0, 10, bm.x - 9, bm.y - 9, 18); ctx.restore(); }

    // Render Boss Signature Attacks (Disco Bombs, Lava Shockwaves, Cryo Laser Pillars)
    for (const bb of bossBombs) {
      const bx = Math.round(bb.x), by = Math.round(bb.y);
      ctx.fillStyle = prefs.flash && Math.floor(time * 8) % 2 ? "#ffe36e" : bb.col;
      ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillRect(bx - 2, by - 2, 4, 4);
    }
    for (const sw of shockwaves) {
      const sx = Math.round(sw.x);
      ctx.fillStyle = "#ff4500"; ctx.fillRect(sx - 9, groundAt(sw.x) - sw.h, 18, sw.h);
      ctx.fillStyle = "#ffe36e"; ctx.fillRect(sx - 5, groundAt(sw.x) - sw.h + 3, 10, sw.h - 3);
    }
    for (const cp of cryoPillars) {
      const cx = Math.round(cp.x);
      if (cp.cover > 0) {
        ctx.fillStyle = "#35e6ff55"; ctx.fillRect(cx - 12, FLOOR_Y - 84, 24, 84);
        ctx.strokeStyle = "#95efff"; ctx.strokeRect(cx - 12, FLOOR_Y - 84, 24, 84);
        ctx.fillStyle = "#95efff"; ctx.fillRect(cx - 12, FLOOR_Y - 84, 24 * cp.cover / 2.4, 3);
        drawPillLabel("掩体", cx, FLOOR_Y - 94, "#95efff");
      } else if (cp.warn > 0) {
        ctx.fillStyle = "rgba(53, 230, 255, 0.22)"; ctx.fillRect(cx - 10, 0, 20, FLOOR_Y);
        ctx.strokeStyle = "#35e6ff"; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, FLOOR_Y); ctx.stroke(); ctx.setLineDash([]);
      } else {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = "rgba(53, 230, 255, 0.65)"; ctx.fillRect(cx - 11, 0, 22, FLOOR_Y);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - 4, 0, 8, FLOOR_Y);
        ctx.restore();
      }
    }

    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (const bm of beams) { const t = bm.life / bm.maxLife; ctx.strokeStyle = bm.col; ctx.lineWidth = bm.width * t; ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke(); ctx.strokeStyle = "#fff"; ctx.lineWidth = bm.width * 0.35 * t; ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke(); }
    for (const ln of lightnings) { ctx.strokeStyle = ln.col; ctx.lineWidth = 2; const mx = (ln.x1 + ln.x2) / 2 + Math.sin(time * 67 + ln.x1) * 7, my = (ln.y1 + ln.y2) / 2 + Math.cos(time * 63 + ln.y2) * 7; ctx.beginPath(); ctx.moveTo(ln.x1, ln.y1); ctx.lineTo(mx, my); ctx.lineTo(ln.x2, ln.y2); ctx.stroke(); }
    for (const sl of slashes) { const t = sl.life / sl.maxLife; ctx.strokeStyle = sl.col; ctx.lineWidth = 7 * t; ctx.beginPath(); ctx.arc(sl.x, sl.y, sl.radius * (1.1 - t * 0.25), sl.angle - 1.05, sl.angle + 1.05); ctx.stroke(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5 * t; ctx.beginPath(); ctx.arc(sl.x, sl.y, sl.radius * (1.1 - t * 0.25), sl.angle - 0.9, sl.angle + 0.9); ctx.stroke(); }
    for (const b of bullets) {
      const bx = Math.round(b.x), by = Math.round(b.y), sz = Math.max(4, Math.round(b.r * 2));
      if (b.isNote) { ctx.font = "bold 10px monospace"; ctx.textAlign = "center"; ctx.fillStyle = b.col; ctx.fillText(Math.floor(time * 12) % 2 ? "♪" : "♫", bx, by + 3); }
      else if (b.isRail || b.reflected) { const a = Math.atan2(b.vy, b.vx); ctx.strokeStyle = b.col; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - Math.cos(a) * 16, by - Math.sin(a) * 16); ctx.stroke(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - Math.cos(a) * 14, by - Math.sin(a) * 14); ctx.stroke(); }
      else { ctx.fillStyle = b.col; ctx.globalAlpha = 0.34; ctx.fillRect(bx - sz, by - sz, sz * 2, sz * 2); ctx.globalAlpha = 1; ctx.fillRect(bx - sz / 2, by - sz / 2, sz, sz); ctx.fillStyle = "#fff"; ctx.fillRect(bx - 1, by - 1, 2, 2); }
    }
    for (const b of enemyBullets) {
      const bx = Math.round(b.x), by = Math.round(b.y);
      if (b.gravity) {
        ctx.strokeStyle = "#25ff9966";
        ctx.beginPath(); ctx.arc(bx, by, 72, 0, Math.PI * 2); ctx.stroke();
      }
      if (b.r > 4) {
        ctx.fillStyle = b.col; ctx.beginPath(); ctx.arc(bx, by, b.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = b.col; ctx.globalAlpha = 0.36; ctx.fillRect(bx - 5, by - 5, 10, 10); ctx.globalAlpha = 1; ctx.fillRect(bx - 2, by - 2, 5, 5); ctx.fillStyle = "#fff"; ctx.fillRect(bx - 1, by - 1, 2, 2); }
    ctx.restore();

    ctx.fillStyle = "#ffe36e"; for (const s of shells) ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 1);
    ctx.save();
    if (bossWarning) ctx.globalAlpha *= .22;
    for (const p of particles) { if (p.ringRad) { ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(Math.round(p.x), Math.round(p.y), Math.round(p.ringRad * (1 - p.life / p.maxLife)), 0, Math.PI * 2); ctx.stroke(); } else { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); } }
    // Render floating combat damage numbers & quips in crisp native 960x540 HD!
    ctx.restore();
    if (floatTexts.length > 0) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, renderShakeX * 2, renderShakeY * 2);
      ctx.font = 'bold 15px "Noto Sans CJK SC", "Microsoft YaHei", system-ui, monospace';
      ctx.textAlign = "center";
      for (const f of floatTexts) {
        if (bossWarning && (f.crit || /^[0-9]+$/.test(f.text))) continue;
        const fx = screenX(f.x), fy = screenY(f.y);
        ctx.save();
        ctx.translate(fx, fy);
        ctx.globalAlpha = Math.min(1, f.life*6);
        if (f.crit) {
          const scale = 1.26 + (reduceMotion ? 0 : .6 * Math.max(0,(f.life-.57)/.15));
          ctx.scale(scale,scale);
          if (!reduceMotion) ctx.rotate(-.12);
        }
        ctx.lineWidth = 3; ctx.strokeStyle = f.crit ? "#601331" : "#080510";
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = f.col; ctx.fillText(f.text, 0, 0);
        ctx.restore();
      }
      ctx.restore();
      ctx.imageSmoothingEnabled = false;
    }
  }

  function drawCyber01(lights) {
    if (!assetsReady || !player) return;
    ctx.fillStyle = "rgba(8, 4, 18, 0.62)"; ctx.fillRect(Math.round(player.x - 10), Math.round(player.y) - 1, 20, 3);
    const row = (player.animState === "run" ? 2 : player.animState === "jump" ? 4 : 0) + (player.facing === 1 ? 0 : 1);
    const col = Math.floor(player.animTime) % 8;
    const drawX = Math.round(player.x) - 48, drawY = Math.round(player.y) - FOOT_Y - 24;
    const wp = WEAPONS[player.weaponIdx];
    const usedGL = IMGS.normal && useNormalLight && NormalLitRenderer.ready && NormalLitRenderer.render(col, row, player.x, player.y - 26, player.facing === -1, lights, player.hurtFlash > 0 ? 0.0085 * prefs.flash : 0);
    const pose = HeroPose.render(usedGL ? NormalLitRenderer.canvas : IMGS.atlas, col, row,
      player, wp.kind, reduceMotion, prefs.flash && player.muzzleFlash > 0 && wp.col);
    for (const g of ghosts) {
      ctx.save();
      ctx.globalAlpha = (g.life / .18) * .45;
      ctx.translate(Math.round(g.x), Math.round(g.y) - FOOT_Y - 24);
      ctx.scale(g.facing * player.facing, 1);
      ctx.drawImage(pose, -48, 0);
      ctx.restore();
    }
    if (!player.onGround && hasMark("f3_w")) {
      ctx.save();
      ctx.strokeStyle = "#75dfff88"; ctx.setLineDash([4, 7]);
      ctx.beginPath(); ctx.arc(player.x, player.y - 24, 90, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (hasPhantom() && !player.phantomSleep) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.filter = "sepia(1) hue-rotate(260deg) saturate(4)";
      ctx.drawImage(pose, Math.round(phantomX()) - 36, drawY + 6, 72, 72);
      ctx.restore();
    }
    if (player.hurtFlash > 0) {
      ctx.save();
      const progress = 1 - player.hurtFlash / 0.22;
      ctx.strokeStyle = player.impactColor || "#ff285c";
      ctx.lineWidth = 2; ctx.globalAlpha = 1 - progress;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + progress * 0.4;
        ctx.beginPath(); ctx.arc(player.x, player.y - 22, 17 + progress * 13, a, a + 0.81); ctx.stroke();
      }
      ctx.restore();
    }
    if (player.invuln > 0 && player.dashTimer <= 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 1 - prefs.flash * 0.0045;
    ctx.drawImage(pose, drawX, drawY);
    ctx.globalAlpha = 1;
    if (canPlay() && !touchState.enabled) { const point=pad.active ? padPoint() : mouse; const mx = Math.round(point.x), my = Math.round(point.y); ctx.fillStyle = "#35e6ff"; ctx.fillRect(mx - 5, my, 3, 1); ctx.fillRect(mx + 3, my, 3, 1); ctx.fillRect(mx, my - 5, 1, 3); ctx.fillRect(mx, my + 3, 1, 3); ctx.fillStyle = "#ff1e97"; ctx.fillRect(mx, my, 1, 1); }
  }

  let renderShakeX = 0, renderShakeY = 0;
  function render() {
    const strength = canPlay() && !bossWarning ? prefs.shake / 100 : 0;
    const amplitude = shake * strength / 2;
    renderShakeX = Math.round(Math.sin(time * 119) * amplitude + strength * combatFX.kick());
    renderShakeY = Math.round(Math.sin(time * 163) * amplitude);
    ctx.save();
    ctx.setTransform(view.scale, 0, 0, view.scale, renderShakeX*2-view.x*view.scale, renderShakeY*2-view.y*view.scale);
    ctx.imageSmoothingEnabled = false;
    drawRoomArchitecture();
    if (usesRoomArt() && player) StreetArt.contact(ctx,player);
    const lights = collectLights();
    drawWorldEntities();
    drawCyber01(lights);
    if (curRoom?.stage) drawRouteMarkers();
    if (canPlay() && routeIdle >= 6 && !activeAction?.side && !floorPortal) {
      const route = guideRoute(touchState.enabled);
      if (route && !outsideView(route) && !(curRoom.stage && nextDoor === "U" && route.y === FLOOR_Y)) {
        const side = route.x-view.x < view.w*.23 || route.x-view.x > view.w*.7;
        const y = Math.max(view.y+85, Math.min(route.y-18,view.y+view.h*(touchState.enabled && side ? .33 : .84)));
        drawPillLabel(route.mark + " ↓",route.x,y,"#7cffde");
      }
    }
    const atStart = openingExit() && Math.abs(player.x - W/2) < 16 && player.onGround;
    const entering = isFirstFight() &&
      !curRoom.cleared && !curRoom.reinforced && !player.usage.some(Boolean);
    if (canPlay() && !activeAction && (atStart || entering))
      drawPillLabel("你 ↓", player.x, Math.max(view.y + 76, player.y - (entering && touchState.enabled ? 104 : 68)), "#7cffde");
    if (tutState && canPlay() && tutState.engaged) {
      for (const e of curRoom.enemies) drawPillLabel("靶机 ↓", e.x, e.y - 30, "#ffb2bc");
    }
    ctx.restore();
    if (roomFade > 0) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(6, 4, 14, ${roomFade * 3.2})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
  }


  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (prologue.active) {
      pollGamepad();
      prologue.frame(dt);
      requestAnimationFrame(frame);
      return;
    }
    if (assetsReady && !reduceMotion && !elOverlay.inert && !elOverlay.classList.contains("hidden")) {
      titleScene.idle(Math.max(0, now - titleSince));
    }
    update(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
