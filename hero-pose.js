// Pixel layers for the 64px side-view hero. The original atlas has swinging
// arms baked into the coat, so retain its head and stride around a new jacket.
window.HeroPose = (() => {
  const ink = "#100e1c", shade = "#231f32", cloth = "#363143", edge = "#595369";
  const pink = "#fb248b", blue = "#50e1fb";
  const palette = {
    "#": ink, x: shade, o: cloth, s: edge, p: pink, b: blue,
    w: "#faf5ff", l: "#bcb7cd", h: "#ffdfdc", d: "#c692ac", v: "#85416f",
  };
  function sprite(rows, accent) {
    const image = document.createElement("canvas");
    image.width = Math.max(...rows.map(line => line.length));
    image.height = rows.length;
    const pen = image.getContext("2d");
    rows.forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        const c = line[x];
        if (c === ".") continue;
        pen.fillStyle = c === "+" ? accent : palette[c];
        pen.fillRect(x, y, 1, 1);
      }
    });
    return image;
  }

  // Native-resolution silhouettes. + is the inventory accent.
  const shapes = {
    gun: [
      ".....######............",
      "..####osss#..########..",
      "###oolxxbx####o++++o##.",
      "#ssoxxxosssssssxxoxxx##",
      "#ooxx#++++ww++++###+++#",
      "##xxoxxxxxxoxxxxxosxx##",
      ".###x###ss###ooo#####..",
      "...#o#.#xx#..###.......",
      "...###.###.............",
    ],
    railgun: [
      "......######...................",
      ".....#ooosx#..################.",
      "..####x++xx###ssllsssssssoxox#.",
      "###lossssssoolx#########++#++##",
      "#xoxx#++++#xx#++++++++++++++ww#",
      "##oxo#+ww+#oo#xxxxxxxxxx++#++##",
      ".###xx#++#xxxx#sssssssooooxx#..",
      "...##o#######o##############...",
      "....##.....###.................",
    ],
    shotgun: [
      ".......#####...........",
      "...#####ooo###########.",
      "..#osssx###osssslso++##",
      "##oxxxxx++++xxxxxxo+xx#",
      "#xx##xxx####ooooosx+ww#",
      "##oo#oxxss#x++++++x+xx#",
      ".#xx#xxxoo#xxxxxxx#+++##",
      ".###xo#######s#s#s#####.",
      "...#x#......#######.....",
      "...###..................",
    ],
    blackhole: [
      "...........#######.....",
      ".........##++www++##...",
      "....#####+##xxxxx##+#..",
      "..##ooo#+#xx+++++xx#+#.",
      ".#slssx#+#x+##xx#++#+#.",
      "##xx++ox#x+#x###+#x#+##",
      "#ooo++sx#x+#xx##+#x#+w#",
      "##xxxxx#+#x++###++x#+##",
      ".#####x#+#xxx+++xxx#+#.",
      "....#o###+##xxxxx##+#..",
      "....#x#..##+++++++##...",
      "....###....#######.....",
    ],
    guitar: [
      "..###....###.............",
      ".#+++####++#..........###",
      "#+ww+++++##..........#++#",
      "#w+++xxx+############+++#",
      "#+++xwwwxlsslslslslso++#.",
      "#+++#xxx#ooooooooooo###..",
      ".#+++swss############....",
      "..#++++++##..............",
      ".#++p##+++##.............",
      ".#pp#..####..............",
      "..##.....................",
    ],
    melee: [
      ".....##.....................###",
      "....#+#.............########+w#",
      "..###o##############++++wwww+#.",
      "##xxx+wwwwwwwwwwwwwwww++#####..",
      "#o+x#o+++++#############.......",
      "#####+#####....................",
      "....###........................",
    ],
  };
  const props = Object.fromEntries(window.CyberArsenal.WEAPONS.map(w => [w.kind, sprite(shapes[w.kind], w.col)]));
  const fist = sprite([".###.", "#whh#", "#hhd#", "#ddv#", ".###."]);
  const coat = sprite([
    "....######....", "..##sxooox##..", ".#oppxx#xol#..", ".#xvxosoxolx#.",
    "#oxxoxxx#owx#.", "#xxoxxooxolb#.", "#xooxbxxxolx#.", "#oxxxxxxxolx#.",
    "#oxxxxsooowx#.", "#xxxxxoooowx#.", "#xpooxxxxolx#.", "#ppoxxpppolx#.",
    "#xxoxppxxolx#.", "#osssxxxxxox#.", "#xxxxxxxxxxx#.", ".####ll#####..",
    "..#x#ss#oxo#..", "..#oxxxxxxx#..", "..#xxoxxxxo#..", "..#xoxxxxxx#..",
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const c = canvas.getContext("2d");
  c.imageSmoothingEnabled = false;

  // Y of collar and first intact row of trousers, measured frame by frame.
  const collars = [[20,20,19,19,19,19,19,20],[21,21,21,20,21,21,21,20],[26,23,21,20,21,23,26,21]];
  const hips = [[39,39,38,38,38,38,38,39],[38,39,38,36,38,39,38,37],[43,38,35,34,35,39,42,38]];
  function rect(x,y,w,h,color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x),Math.round(y),w,h);
  }
  // Stepped spans keep elbows and cuffs on the same pixel grid as the face.
  function stroke(a,b,r,color) {
    const n = Math.max(1, Math.abs(a.x-b.x), Math.abs(a.y-b.y));
    c.fillStyle = color;
    for (let i = 0; i <= n; i++) {
      c.fillRect(Math.round(a.x + (b.x-a.x)*i/n)-r, Math.round(a.y + (b.y-a.y)*i/n)-r, 2*r+1, 2*r+1);
    }
  }
  function sleeve(shoulder, hand, back) {
    const dx = hand.x - shoulder.x, dy = hand.y - shoulder.y;
    const bend = Math.max(1, 6 - Math.hypot(dx,dy) * .25);
    const elbow = {
      x: Math.round(shoulder.x + dx * .43 - dy * .22 - (back ? 0 : 1)),
      y: Math.round(shoulder.y + dy * .42 + bend),
    };
    const cuff = { x: Math.round(elbow.x*.32+hand.x*.68), y: Math.round(elbow.y*.32+hand.y*.68) };
    for (const [r, color] of [[3,ink],[2,back ? shade : cloth]]) {
      stroke(shoulder, elbow, r, color);
      stroke(elbow, cuff, r, color);
    }
    stroke(elbow, cuff, 1, shade);
    if (!back) {
      rect(shoulder.x-1,shoulder.y-2,4,1,edge);
      rect(shoulder.x-2,shoulder.y-1,3,2,pink);
      rect(elbow.x-2,elbow.y,2,2,pink);
      rect(elbow.x,elbow.y-1,1,2,blue);
      rect(cuff.x-1,cuff.y-2,2,1,edge);
      rect(cuff.x,cuff.y,1,2,blue);
    }
  }

  function render(sheet, frame, row, hero, kind, reduceMotion, flash) {
    const cycle = row >> 1, lit = sheet.width === 64;
    const sx = lit ? 0 : frame*64, sy = lit ? 0 : row*64;
    const neck = collars[cycle][frame], hip = hips[cycle][frame];
    const sign = hero.facing, running = cycle === 1;
    // Keep the arms raised through a burst, then settle into the resting pose.
    const remaining = hero.poseTime || 0;
    const lift = Math.min(1, remaining / .18);
    const kick = reduceMotion ? 0 : Math.pow(Math.max(0, remaining - .24) / .16, 2);
    const lean = (running ? 2 : cycle === 2 ? 1 : 0) - Math.round(kick);
    const tilt = Math.atan2(Math.sin(hero.aimAngle), Math.abs(Math.cos(hero.aimAngle)));
    const blade = kind === "melee", music = kind === "guitar";
    const bob = running && !reduceMotion ? [0,1,0,-1,0,1,0,-1][frame] : 0;
    const swing = blade ? -.74 + 1.65 * Math.sin(Math.PI * Math.sqrt(kick)) :
      music ? -.32 + kick*.18 : -.16*kick + bob*.025 + (1-lift)*.12;
    const angle = Math.max(-1.57, Math.min(1.57, tilt + swing));
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const x = 40 + lean + Math.round(Math.abs(Math.sin(tilt))*4 + lift - kick*2);
    const y = neck + 10 + bob + Math.round(Math.sin(tilt)*5 - 4*lift - kick);
    const point = (u,v) => ({x:Math.round(x+cos*u-sin*v), y:Math.round(y+sin*u+cos*v)});
    const near = point(music ? 2 : 0, music ? Math.round(kick*4) : 3);
    const far = point(blade ? -2 : music ? 9 : 8, blade ? 2 : 3);
    const prop = props[kind];
    c.clearRect(0,0,96,96);
    c.save();
    c.translate(16,24);
    // Left-facing atlas cells are mirrored already, including their illumination.
    c.drawImage(sheet,sx,sy+hip,64,64-hip,0,hip,64,64-hip);
    if (sign < 0) { c.translate(64,0); c.scale(-1,1); }
    // The jump's lowered hand overlaps the trousers in the landing frames.
    if (cycle === 2) {
      if (frame === 0) rect(32,43,5,2,shade);
      if (frame === 6) { rect(34,42,5,3,shade); rect(39,42,2,1,ink); }
      if (frame === 7) { rect(35,38,4,3,shade); rect(34,41,3,1,cloth); }
    }
    sleeve({x:35+lean,y:neck+5},far,true);
    c.drawImage(coat,0,0,14,Math.min(20,hip-neck+2),25+Math.round(lean/2),neck-1,14,hip-neck+2);
    c.restore();
    c.save();
    c.translate(16,24);
    const shift = -Math.round(kick)*sign;
    c.drawImage(sheet,sx,sy,64,neck,shift,0,64,neck);
    // The raised fist in the source atlas reaches past the chin at the apex.
    if (cycle === 2 && (frame === 2 || frame === 3)) {
      c.clearRect((sign > 0 ? 42 : 0) + shift,17,22,neck-17);
    }
    if (sign < 0) { c.translate(64,0); c.scale(-1,1); }
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    c.drawImage(prop,-5,-Math.floor(prop.height/2));
    if (flash && !blade && !music) {
      const end = prop.width-4;
      rect(end,-1,6,2,flash);
      rect(end+1,-3,2,6,flash);
      rect(end,-1,3,2,"#fff");
    }
    c.restore();
    c.drawImage(fist,far.x-2,far.y-2);
    sleeve({x:29+lean,y:neck+5}, near, false);
    c.drawImage(fist,near.x-2,near.y-2);
    c.restore();
    return canvas;
  }
  return { render };
})();
