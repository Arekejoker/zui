// World-space pixel effects. The clocks, particle budget and random stream
// are independent of movement, encounters and loot.
window.createCombatFX = function createCombatFX(reduced) {
  const tau = 2 * Math.PI;
  const blasts = [], sparks = [], hits = [], embers = [];
  let seed = 821, streak = 0, windowLeft = 0;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function push(list, limit, event) {
    if (list.length >= limit) list.shift();
    list.push(event);
  }
  function reset() {
    blasts.length = sparks.length = hits.length = embers.length = 0;
    streak = windowLeft = 0;
  }
  function tick(dt) {
    if (windowLeft > 0 && (windowLeft -= dt) <= 0) streak = 0;
    for (const list of [blasts, sparks, hits, embers]) {
      let end = 0;
      for (const e of list) if ((e.age += dt) < e.duration) list[end++] = e;
      list.length = end;
    }
  }

  // Reuse a short strip of hand-shaped fire clouds. Integer scanlines give the
  // curling edges the same stepped silhouette as the room and character art.
  const glow = document.createElement("canvas");
  glow.width = glow.height = 96;
  const g = glow.getContext("2d");
  const light = g.createRadialGradient(48,48,1,48,48,48);
  light.addColorStop(0,"#fff7bd");
  light.addColorStop(.36,"#ff9430c0");
  light.addColorStop(1,"#ff146900");
  g.fillStyle = light;
  g.fillRect(0,0,96,96);
  const strip = document.createElement("canvas");
  strip.width = 64 * 16;
  strip.height = 64;
  const pen = strip.getContext("2d");
  function puff(x, y, r) {
    r = Math.round(r);
    if (r < 1) return;
    for (let j=-r; j<=r; j++) {
      const half = Math.round(Math.sqrt(r*r - j*j));
      pen.fillRect(Math.round(x)-half, Math.round(y)+j, 2*half+1, 1);
    }
  }
  const lobes = [[0,0,15],[-12,1,10],[12,-2,11],[-6,-10,12],[7,-13,9],
    [17,5,6],[-17,-8,5],[4,9,9],[-8,8,7],[1,-19,6],[15,-13,5]];
  const colors = ["#371631","#992045","#f43343","#ff781e","#ffca32","#fff6a4"];
  for (let frame=0; frame<16; frame++) {
    const t = frame/15, spread = 1 - (1-t)**5;
    const grow = .4 + .7*Math.min(1, t*6);
    pen.save();
    pen.translate(frame*64+32,32);
    pen.beginPath(); pen.rect(-32,-32,64,64); pen.clip();
    for (let layer=0; layer<colors.length; layer++) {
      pen.fillStyle = colors[layer];
      for (let i=0; i<lobes.length; i++) {
        const [x,y,r] = lobes[i];
        const fade = Math.max(0, t*(1.12 + layer*.19 + i%3*.10) - .24);
        const radius = r*grow*(1 - fade) - layer*1.05;
        const lift = t*t*(10+i%4);
        puff(x*spread*(1.1-layer*.07), y*spread*(1.1-layer*.08)-lift+layer*.45, radius);
      }
    }
    pen.restore();
  }

  function spray(x,y,count,radius,color,delay,upward) {
    for (let i=0; i<count; i++) {
      const angle = upward ? -Math.PI*(.07 + .86*rand()) : tau*(i+rand()*.8)/count;
      const speed = radius*(upward ? 3.8+rand()*4.2 : 5+rand()*4);
      const duration = upward ? .45+rand()*.43 : .14+rand()*.19;
      push(sparks, reduced ? 32 : 260, {x,y,age:-delay,duration,upward,
        vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
        color:[color,"#ffb12c","#fff4a3","#ff5743"][i%4], wide:i%4===0});
    }
  }
  function hit(x,y,color,crit=false,dir=1) {
    const last = hits[hits.length-1];
    // Overlapping impacts must read as one accent, even on high-refresh screens.
    if (last && last.age < .035 && Math.abs(last.x-x)+Math.abs(last.y-y)<9) {
      last.crit ||= crit;
      return;
    }
    push(hits, 18, {x,y,color,crit,dir,age:0,duration:crit ? .19 : .13,angle:rand()*.7-.35});
    if (!reduced) spray(x,y,crit?10:5,crit?24:14,color,0,false);
  }
  function bloom(x,y,r,color,delay,sub) {
    push(blasts, reduced ? 5 : 28, {x,y,r,color,sub,age:-delay,duration:sub ? .39 : .56,flip:rand()<.5});
    if (!reduced) {
      spray(x,y,sub ? 5 : 14,r,color,delay,false);
      if (!sub) spray(x,y,12,r,color,delay,true);
    }
  }
  function burst(x,y,r,color,extras=0) {
    bloom(x,y,reduced ? Math.min(24,r*.65) : r,color,0,false);
    if (reduced) return;
    for (let i=0; i<extras; i++) {
      const a = -Math.PI*(.08+.84*(i+.5)/extras);
      const d = r*(.78+rand()*.75);
      bloom(x+Math.cos(a)*d, y+Math.sin(a)*d, r*(.34+rand()*.28),
        color,.065+i*.062+rand()*.028,true);
    }
  }
  // Trace the same curved path to a scheduled secondary bloom. Keep the
  // crest in the visible room even when the defeated enemy is near the ceiling.
  function cascade(e,color,view,count) {
    const cx = view.x+view.w/2;
    const across = e.x<cx ? 1 : -1;
    for (let i=0; i<count; i++) {
      const dx = across * view.w * (.12+rand()*.22) * (i%3===2 ? -.69 : 1);
      const x = Math.max(view.x+32,Math.min(view.x+view.w-32,e.x+dx));
      const y = Math.max(view.y+58+rand()*38, e.y-view.h*(.17+rand()*.33));
      const duration = .29 + i*.103 + rand()*.06;
      const height = Math.max(14,Math.min(68,Math.min(e.y,y)-view.y-44));
      push(embers,12,{x:e.x,y:e.y,dx:x-e.x,dy:y-e.y,height,duration,age:0,color});
      bloom(x,y,24+rand()*16,color,duration,true);
    }
  }
  function defeat(e,color,fever,view) {
    const boss = e.type === "boss";
    streak++;
    windowLeft = 1.1;
    const combo = Math.min(3,streak-1);
    const r = boss ? 81 : e.elite ? 57 : 37 + combo*4 + (fever ? 7 : 0);
    const extras = boss ? 7 : e.elite || fever ? 4 : 1 + combo;
    if (e.type !== "kamikaze") burst(e.x,e.y,r,color,extras);
    if (!reduced && (boss || e.elite || streak>=2 || fever) &&
        e.x>=view.x && e.x<=view.x+view.w && e.y>=view.y && e.y<=view.y+view.h) {
      cascade(e,color,view,boss ? 5 : e.elite || streak===3 || fever ? 3 : 1);
    }
    return boss ? 3 : e.elite || streak>=3 || fever ? 2 : 1;
  }

  function drawBursts(c,flash) {
    if (!blasts.length && !sparks.length && !embers.length) return;
    c.save();
    c.imageSmoothingEnabled = false;
    for (const b of blasts) {
      if (b.age<0) continue;
      const t = b.age / b.duration, frame = Math.min(15,Math.floor(t*16));
      const r = Math.round(b.r);
      c.save();
      c.translate(Math.round(b.x),Math.round(b.y));
      if (b.flip) c.scale(-1,1);
      if (!reduced && !b.sub && t<.56) {
        const radius = r*(.42+1.12*(1-(1-t/.56)**3));
        c.globalAlpha = (1-t/.56)*.83;
        c.strokeStyle = b.color;
        c.lineWidth = 1+r*.076*(1-t/.56);
        for (let i=0; i<5; i++) {
          const a = i*tau/5 + t*.6 + r;
          c.beginPath(); c.arc(0,0,radius,a,a+.85); c.stroke();
        }
        if (flash && t<.3) {
          c.globalAlpha = flash/100*(1-t/.3);
          c.fillStyle = "#ffde76";
          c.fillRect(-r*2,-2,r*4,4);
          c.drawImage(glow,-r*2,-r*2,r*4,r*4);
        }
      }
      c.globalAlpha = (reduced ? .68 : .93) * Math.min(1,(1-t)*3.5);
      c.drawImage(strip,frame*64,0,64,64,-r,-r,2*r,2*r);
      c.restore();
    }
    for (const e of embers) {
      for (let i=8; i>=0; i--) {
        const t = (e.age-i*.014)/e.duration;
        if (t<0) continue;
        const x = Math.round(e.x+e.dx*t), y = Math.round(e.y+e.dy*t-4*e.height*t*(1-t));
        const size = 6-Math.floor(i*.62);
        c.globalAlpha = 1-i*.095;
        c.fillStyle = i===0 ? "#ffef9a" : i<4 ? "#ff8529" : e.color;
        c.fillRect(x-size/2,y-size/2,size,size);
        if (!i) {
          c.fillRect(x-6,y-1,12,2);
          c.fillRect(x-1,y-6,2,12);
        }
      }
    }
    for (const p of sparks) {
      if (p.age<0) continue;
      const t = p.age/p.duration;
      const drag = p.upward ? .52 : .65;
      const speed = 1-t*drag;
      const fall = p.upward ? 320 : 115;
      const x = p.x + p.age*p.vx*speed;
      const y = p.y + p.age*(p.vy*speed + fall*p.age);
      const length = Math.min(p.age,.062)*(1-t);
      const vx = p.vx*(1-2*t*drag), vy = p.vy*(1-2*t*drag)+2*fall*p.age;
      c.globalAlpha = Math.min(1,(1-t)*2.3);
      c.strokeStyle = p.color;
      c.lineWidth = p.wide ? 2.6 : 1.4;
      c.beginPath(); c.moveTo(Math.round(x-vx*length),Math.round(y-vy*length));
      c.lineTo(Math.round(x),Math.round(y)); c.stroke();
      c.fillStyle = p.wide ? "#ffefa0" : p.color;
      c.fillRect(Math.round(x)-1,Math.round(y)-1,p.wide?3:2,2);
    }
    c.restore();
  }
  // One damped sideways impulse per contact. Never sum several in a crowd.
  function kick() {
    if (reduced || !hits.length) return 0;
    const h = hits[hits.length-1];
    const t = Math.min(1,h.age/.105);
    return h.dir*(h.crit ? 4 : 1.6)*Math.cos(t*5)*(1-t)**2;
  }
  function drawHits(c,flash) {
    for (const h of hits) {
      const t = h.age/h.duration;
      const r = (h.crit ? 25 : 15)*(1-t*t)*(reduced ? .65 : 1);
      c.save();
      c.translate(Math.round(h.x),Math.round(h.y));
      c.scale(h.dir,1);
      c.rotate(h.angle);
      c.globalAlpha = 1-t;
      for (let i=0; i<2; i++) {
        c.fillStyle = i ? (flash && !reduced ? "#fffbdc" : "#ffc651") : h.crit ? "#ff813c" : h.color;
        const size = r*(i ? .61 : 1);
        c.beginPath();
        for (let j=0;j<16;j++) {
          const a = j*tau/16;
          const d = j%2 ? size*.22 : j%4 ? size*.58 : size;
          c.lineTo(Math.cos(a)*d*(j===0?1.42:1),Math.sin(a)*d);
        }
        c.closePath(); c.fill();
      }
      c.restore();
    }
  }
  return { reset, tick, hit, burst, defeat, kick, drawBursts, drawHits };
};
