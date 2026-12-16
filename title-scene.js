// Front view. Draw at the sprite's native scale, with extra space above the cap for smoke.
window.createTitleScene = function (canvas, strip) {
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(1, 0, 0, 1, 8, 16);
  const round = Math.round;
  const cycle = 5600;
  const ink = "#181520", cloth = "#393544", shade = "#272532", trim = "#625f77";
  const skin = "#f9d6dd", rose = "#c797b4", neon = "#fe2393", blue = "#68d7e9";
  function box(x, y, w, h, colour) {
    ctx.fillStyle = colour;
    ctx.fillRect(round(x), round(y), w, h);
  }
  // The third south-facing frame has level shoulders and both eyes under the visor.
  function patch(x, y, w, h, dx, dy) {
    ctx.drawImage(strip, 128 + x, y, w, h, dx, dy, w, h);
  }
  function ramp(t, start, end) {
    const p = Math.max(0, Math.min(1, (t - start) / (end - start)));
    return p*p*(3-2*p);
  }
  function line(x, y, x2, y2, width, colour) {
    const n = Math.max(1, Math.abs(x2-x), Math.abs(y2-y));
    for (let i = 0; i <= n; i++) {
      box(x + (x2-x)*i/n - (width>>1), y + (y2-y)*i/n - (width>>1), width, width, colour);
    }
  }
  function limb(x, y, x2, y2, colour) {
    line(x, y, x2, y2, 7, ink);
    line(x, y, x2, y2, 5, colour);
  }
  function boot(x, y) {
    box(x-3, y-7, 7, 8, ink);
    box(x-2, y-6, 5, 5, shade);
    box(x-2, y-5, 4, 1, trim);
    box(x-4, y-3, 8, 3, ink);
    box(x-3, y-3, 6, 2, cloth);
    box(x-2, y-3, 3, 1, trim);
    box(x-2, y-1, 5, 1, shade);
  }
  function legs(hips, belt, release) {
    // The screen-right foot takes the weight while the other clears the crossed ankle.
    const step = ramp(release, 205, 525);
    const toe = 39 - round(13*step);
    const sole = 58 - round(4*Math.sin(Math.PI*step));
    const knee = 31 - round(4*step);
    const support = 33;
    box(Math.min(toe, support)-6, 57, 13 + Math.abs(toe-support), 2, "#08051a77");
    box(support-4, 58, 9, 1, "#090717");
    box(toe-5, 59, 10, 1, "#08051a88");
    limb(hips+3, belt, 36, 45, shade);
    limb(36, 45, support, 52, shade);
    boot(support, 58);
    limb(hips-4, belt, knee, 44, cloth);
    limb(knee, 44, toe, sole-6, shade);
    patch(24, 42, 6, 6, knee-3, 41);
    box(knee-2, 44, 4, 1, trim);
    boot(toe, sole);
  }

  // From lips to an easy hold beside the jacket, then back up for the next draw.
  function gesture(time, release) {
    const t = (time + cycle) % cycle;
    const low = ramp(t, 1150, 1910) - ramp(t, 4480, 5140);
    const down = ramp(release, 20, 380);
    const lift = round(Math.sin(t * Math.PI*2/cycle) * .85 * (1-down));
    const x = round((29 - 13*low)*(1-down) + 19*down - 3*Math.sin(Math.PI*down));
    const y = round((19 - lift + 7*low)*(1-down) + 39*down);
    return { x, y, lift, down, tipX:x-7, tipY:y+round(2 - 5*low + 3*down) };
  }
  function arm(pose, shoulder, release, time) {
    const { x, y, down, tipX, tipY } = pose;
    const elbow = round(20 + 2*down);
    const cuff = y + round(5 - down*8);
    const wrist = x + round((elbow-x)*.26);
    limb(23, shoulder, elbow, 32, shade);
    patch(21, 23, 6, 8, 19, shoulder-2);
    limb(elbow, 32, wrist, cuff, cloth);
    line(elbow-2, 32, wrist-2, cuff, 1, trim);
    box(elbow-2, 30, 3, 2, neon);
    box(elbow, 32, 2, 1, blue);
    box(wrist-3, cuff-1, 7, 3, ink);
    box(wrist-2, cuff, 5, 1, trim);

    // Two fingers surround the filter. Keep the coal distinct from the white paper.
    box(x-2, y-1, 5, 5, "#5d3951");
    box(x-2, y+1, 5, 2, rose);
    box(x-1, y, 4, 2, skin);
    box(x-1, y+2, 3, 1, skin);
    // The last spark arcs away as the hand turns down.
    if (release >= 340) {
      const p = (release-340)/240;
      if (p < 1) {
        const spark = gesture(time, 340);
        box(spark.tipX-10*p, spark.tipY-10*p+24*p*p, 1, 1, p < .5 ? "#ffb45a" : "#dd5940");
      }
      return;
    }
    line(x+2, y+1, tipX, tipY+1, 1, "#392335");
    line(x+2, y, tipX, tipY, 1, "#fcf0d6");
    box(x+1, y, 2, 1, "#d49a67");
    box(x-1, y-1, 2, 2, skin);
    box(x+1, y+1, 2, 1, skin);
    const bright = time < 1200 && release < 100;
    box(tipX-2, tipY-2, 5, 5, bright ? "#ff531947" : "#ff4b1f22");
    box(tipX-1, tipY-1, 3, 3, "#ff491674");
    box(tipX, tipY, 1, 1, bright ? "#ffec88" : "#ff7438");
  }

  function smoke(time, release) {
    // Sample past ember positions so the smoke is left behind as the hand moves.
    const fade = 1 - ramp(release, 80, 560);
    if (!fade) return;
    for (let age = 52; age < 1640; age += 46) {
      if (release - age > 320) continue;
      const p = age/1640;
      const src = gesture(time - Math.max(0, age-release), Math.max(0, release-age));
      const x = src.tipX - 5*p + Math.sin((time+release)*.003 - 9*p)*p*3;
      ctx.globalAlpha = fade * (1-p) * .36;
      box(x, src.tipY - p*22, p < .4 ? 1 : 2, 2, "#d4e4fa");
    }
    // A separate plume rolls out from the lips after the hand has cleared the face.
    const elapsed = time + release - 1570;
    for (let i = 0; i < 16; i++) {
      const p = (elapsed - i*46) / 1760;
      if (p < 0 || p >= 1) continue;
      const x = 30 - 27*p + 2*Math.sin(11*p + i*.35);
      const y = 19 - 19*p*p + p*4*Math.cos(i*1.4 + p*7);
      const size = 1 + round(p*5);
      ctx.globalAlpha = fade * .39 * (1-p);
      box(x, y, size, size, "#cee3fc");
    }
    ctx.globalAlpha = 1;
  }

  function draw(time, release) {
    ctx.clearRect(-8, -16, canvas.width, canvas.height);
    const pose = gesture(time, release);
    const stand = ramp(release, 240, 660);
    const shift = round(2*stand);
    const dip = round(2*ramp(release, 110, 250)*(1-ramp(release, 250, 480)));
    const belt = 38 - shift + dip;
    const top = belt - 16 - pose.lift;
    const head = top - 22 - round(ramp(release, 30, 130)) + round(ramp(release, 630, 710));
    legs(34-shift, belt, release);
    box(27, top-2, 9, 4, ink);
    patch(25, 22, 19, 18, 25, top);
    patch(19, 2, 26, 20, 19, head+2);
    // Dark upper iris and a small glint keep the gaze legible under the cap.
    for (const eye of [28, 33]) {
      box(eye, head+15, 2, 1, "#852151");
      box(eye+1, head+15, 1, 1, "#ffe4ef");
    }
    if (release < 50 && ((time > 550 && time < 1150) || (time > 3510 && time < 3650))) {
      for (const eye of [28, 33]) {
        box(eye, head+15, 2, 2, skin);
        box(eye-1, head+16, 4, 1, "#5d3951");
      }
    }
    box(31, head+19, 2, 1, "#a55e78");
    arm(pose, top+3, release, time);
    smoke(time, release);
  }

  // Hold the current idle phase on click. Starting in the middle of a drag must
  // retract that hand position, without snapping back to the first frame.
  let phase = 0, lastFrame = -1;
  return {
    idle(ms) {
      const frame = Math.floor(ms/80);
      if (frame === lastFrame) return;
      lastFrame = frame;
      phase = (frame*80) % cycle;
      draw(phase, 0);
    },
    rise(ms) {
      lastFrame = -1;
      draw(phase, Math.max(0, ms));
    },
  };
};
