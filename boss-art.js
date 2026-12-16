// Sprite coordinates, dialogue portraits and combat poses share the same atlas frames.
// All animation runs on the game clock, with no writes to the combat simulation.
window.PrideBossArt = (() => {
  const frames = {
    boss_skull:  ["enemies", 48, 48, 48, 68, "#ff569b", "弹跳炸弹"],
    boss_mech:   ["bosses", 0, 0, 64, 72, "#ff9138", "震地冲击"],
    boss_archon: ["bosses", 64, 0, 64, 72, "#54edff", "冰柱降临"],
    boss_lust:   ["bossLust", 0, 0, 192, 104, "#ff499e", "魅影分身"],
    boss_envy:   ["sins", 64, 0, 64, 76, "#49ffa8", "镜像复制"],
    boss_dragon: ["bosses", 0, 64, 64, 72, "#ffcf58", "金色流星"],
  };
  const tau = Math.PI * 2;
  const arc = (c, x, y, radius, from = 0, to = tau) => {
    c.beginPath();
    c.arc(x, y, radius, from, to);
    c.stroke();
  };

  function portrait(canvas, images, kind) {
    const c = canvas.getContext("2d"), size = canvas.width;
    const frame = frames[kind];
    const color = frame?.[5] || "#ff417b";
    c.save();
    c.scale(size / 96, size / 96);
    c.imageSmoothingEnabled = false;
    c.fillStyle = "#0e091e";
    c.fillRect(0, 0, 96, 96);
    c.strokeStyle = color + "75";
    for (const r of [26, 35, 39, 55]) arc(c, 48, 47, r);
    c.fillStyle = color + "24";
    for (let y = 0; y < 96; y += 4) c.fillRect(0, y, 96, 1);
    if (frame) {
      const [key,x,y,n] = frame;
      if (kind === "boss_lust") c.drawImage(images[key], 43, 0, 104, 104, 0, 0, 96, 96);
      else c.drawImage(images[key], x,y,n,n, -4, 0, 104, 104);
    } else {
      // Council broadcast
      c.fillStyle = color;
      for (let i = -3; i <= 3; i++) {
        const h = [44, 24, 36, 12][Math.abs(i)];
        c.fillRect(46 + i * 8, 48 - h / 2, 4, h);
      }
    }
    c.fillStyle = color;
    for (let i = 0; i < 4; i++) {
      c.fillRect(4, 4, 12, 2); c.fillRect(4, 4, 2, 12);
      c.translate(96, 0); c.rotate(Math.PI / 2);
    }
    c.restore();
    canvas.dataset.kind = kind || "council";
  }

  // Outer wing membranes rotate at their joints. Keep the hair, hands, torso and train together.
  const wings = [
    [[9,8],[68,8],[71,44],[65,53],[58,58],[52,66],[56,77],[66,73],[68,86],[48,97],[34,111],[34,120],[8,120]],
    [[132,8],[183,8],[183,118],[157,118],[156,100],[139,87],[124,80],[128,75],[143,68],[145,52],[134,43]],
  ];
  function outline(c, polygon) {
    c.moveTo(...polygon[0]);
    for (let i = 1; i < polygon.length; i++) c.lineTo(...polygon[i]);
    c.closePath();
  }
  function drawWings(c, image, beat, charge) {
    c.save();
    c.scale(104 / 192, 104 / 192);
    c.translate(-96, -96);
    for (let i = 0; i < 2; i++) {
      const root = i ? 132 : 64, side = i ? 1 : -1;
      c.save();
      c.translate(root, 69);
      c.rotate(side * (beat * 0.16 - charge * 0.16));
      c.translate(-root, -69);
      c.beginPath(); outline(c, wings[i]); c.clip();
      c.drawImage(image, 0, 0);
      c.restore();
    }
    c.beginPath(); c.rect(0,0,192,192);
    for (const path of wings) outline(c, path);
    c.clip("evenodd");
    c.drawImage(image, 0, 0);
    c.restore();
  }

  function cue(e) {
    if (e.cd > 0.75 || e.cd <= 0) return "";
    if (e.phase === 1) return e.cd > 0.36 ? "激光瞄准" : "激光锁定";
    if (e.phase === 2) return e.bossKind === "boss_dragon" ? "双重螺旋" : "弹幕齐射";
    return frames[e.bossKind][6];
  }

  function draw(c, images, e, time, playerX, floorY, flash) {
    const clone = e.type === "lust_clone";
    const kind = clone ? "boss_lust" : e.bossKind;
    const [key, sx, sy, n, size, color] = frames[kind];
    const img = images[key], x = Math.round(e.x), y = Math.round(e.y);
    const rage = !clone && e.hp <= e.maxHp * 0.5;
    const charge = !clone && cue(e) ? 1 - e.cd / 0.75 : 0;
    const recoil = (e.release || 0) / 0.22;
    const facing = playerX > x ? 1 : -1;
    const beat = Math.sin(time * (rage ? 10 : 7) + e.uid);
    const impact = Math.max(0, e.flash / 0.11);
    c.save();
    if (kind === "boss_lust" && !clone) {
      c.save();
      c.translate(x, floorY); c.scale(-facing, -1);
      c.fillStyle = "#22031fef"; c.fillRect(-33, -21, 66, 21);
      c.globalAlpha = 0.86;
      c.drawImage(img, 0,0,192,192,-32,-21,64,21);
      c.fillStyle = "#ff73b7"; c.fillRect(-33,-2,66,2);
      c.fillStyle = "#fff2d4"; c.fillRect(-3,1,6,3); c.fillRect(-1,4,2,3);
      c.restore();
    }
    c.translate(x, y);
    if (rage || charge || recoil) {
      const r = size * 0.47 + 7 - charge * 6 + (recoil ? 15 * (1 - recoil) : 0);
      c.lineWidth = 1;
      c.strokeStyle = color + (charge ? "b5" : "73");
      for (let i = 0; i < 6; i++) {
        const a = i * tau/6 + e.spin * 0.5;
        arc(c,0,0,r,a,a+0.55);
        if (rage) {
          c.fillStyle = color;
          c.fillRect(Math.round(Math.cos(a)*r)-1,Math.round(Math.sin(a)*r)-1,3,3);
        }
      }
      if (charge) {
        c.strokeStyle = "#ffdf95"; c.lineWidth = 2;
        arc(c,0,0,r+3,-Math.PI/2,tau*charge-Math.PI/2);
      }
    }
    const lift = Math.round(beat * 1.5 - charge * 5 + recoil * 3);
    c.translate(Math.round(-facing * (charge * 3 + impact * 2 - recoil * 4)), lift);
    c.rotate(facing * (0.065 * charge - 0.11 * recoil - 0.05 * impact));
    if (clone) c.globalAlpha = 0.82;
    if (impact && flash) c.filter = "brightness(" + (1 + 1.7 * flash / 100 * impact) + ")";
    else if (e.chill > 0) c.filter = "hue-rotate(160deg)";
    if (kind === "boss_lust") {
      c.scale(-facing, 1);
      drawWings(c,img,beat,charge);
      if (charge) {
        c.strokeStyle = "#ffa9d8"; c.lineWidth = 1.5;
        arc(c,21,-19,4 + 7 * charge);
        c.fillStyle = "#ffebbf"; c.fillRect(19,-21,4,4);
      }
    } else c.drawImage(img,sx,sy,n,n,-size/2,-size/2,size,size);
    c.restore();
  }

  // A visual-only defeat. Settlement, loot and dialogue stay on the original tick.
  function dissolve(c, images, death) {
    const [key,sx,sy,n,size,color] = frames[death.kind];
    const t = Math.min(1, death.age / 0.64);
    c.save();
    c.translate(death.x, death.y);
    c.globalAlpha = 1 - t*t;
    c.strokeStyle = color; c.lineWidth = 2;
    arc(c,0,0,12 + 65 * t);
    for (let i = 0; i < 8; i++) {
      const dx = (i%2 ? 1 : -1) * (i+3) * 6 * t*t;
      const dy = (i-4)*6*t + 26*t*t;
      c.drawImage(images[key], sx, sy + i*n/8, n, n/8, Math.round(dx-size/2),
        Math.round(dy+(i-4)*size/8), size, Math.ceil(size/8));
    }
    c.restore();
  }
  return { draw, portrait, cue, dissolve };
})();
