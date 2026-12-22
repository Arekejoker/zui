// 弑王之夜 • The shutter, rain, vote and six falling seals share the score's clock.
// Keep all motion deterministic. Watching an extra shot cannot change the dungeon.
window.createPrologue = function (root, images, reduced, prefs, idle) {
  const canvas = root.querySelector("canvas"), c = canvas.getContext("2d");
  const reflection=document.createElement("canvas");
  reflection.width=1280;reflection.height=420;
  const caption = root.querySelector("p"), label = root.querySelector("small");
  const pause = root.querySelector("#film-pause"), skip = root.querySelector("#film-skip");
  const opening = [
    [0,    "新东京　·　六小时前", "那天夜里，七罪议会只表决了一件事。"],
    [4.4,  "议长宣读议案", "「是否处决七罪之首，傲慢？」"],
    [8.4,  "七罪议会", "六票赞成。"],
    [11.4, "傲慢", "我投了反对票。"],
    [14.2, "", "他们砸碎了我的王座。"],
    [17.4, "", "我的权柄化作六枚印记，他们一人拿走一枚。"],
    [21.6, "暴食街　·　现在", "至于我，他们把我扔到了城底。"],
    [25.2, "傲慢", "「偏偏落在暴食的地盘上。」"],
    [28.6, "傲慢", "「行。第一枚印记，就从他手里拿回来。」"],
  ];
  const chapterPaint=window.PrideFilms.renderer(c,images,reduced);
  let cues, duration, chapter;
  const colors = ["#ffe485","#ff682d","#4bdeff","#ff55ac","#33ff9c","#e9b457"];
  const clamp = n => Math.min(1, Math.max(0,n));
  const ease = n => clamp(n)**2*(3-2*clamp(n));
  const tau = 2*Math.PI;
  let elapsed, shot, beat, votes, paused, done, pad, touch;
  const rect = (color,x,y,w,h) => { c.fillStyle=color; c.fillRect(x,y,w,h); };
  function line(color,x,y,u,v,width=1) {
    c.beginPath(); c.strokeStyle=color; c.lineWidth=width;
    c.moveTo(x,y); c.lineTo(u,v); c.stroke();
  }
  function glow(x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,"transparent");
    rect(g,x-r,y-r,2*r,2*r);
  }
  // Independent camera crops keep the panel seams outside the aperture.
  function plate(panel,zoom=1,x=.5,y=.5) {
    const sheet=panel>=0 && images.bg_prologue;
    const image=sheet || images.bg_neon_bar || images.bg_club;
    if (!image) return;
    const w=sheet ? 828 : image.width, h=sheet ? 462 : image.height;
    const left=sheet ? (panel%2)*836+4 : 0, top=sheet ? (panel>>1)*470+4 : 0;
    c.drawImage(image,left+w*(1-1/zoom)*x,top+h*(1-1/zoom)*y,w/zoom,h/zoom,0,0,1280,720);
  }
  function rain(t,density) {
    if (reduced) return;
    c.save();
    for (let i=0;i<density;i++) {
      const z=(i*59%101)/101, speed=550+z*710;
      const y=(i*171+t*speed)%830-60, x=(i*773+1500-y*.19)%1430-55;
      c.globalAlpha=.05+z*.26;
      line("#b3dfff",x,y,x-2-6*z,y+10+32*z,z*1.5+.5);
    }
    c.restore();
  }
  function embers(t) {
    if (reduced) return;
    for (let i=0;i<70;i++) {
      const x=i*733%1280+18*Math.sin(t+i),y=740-(i*83+t*(16+i%48))%780;
      rect(i%3 ? "#ff799c8c":"#ffdfadbb",x,y,1+i%3,3+i%4);
    }
  }
  function city(t) {
    // Layer the first district's rail cars against the distant skyline.
    const district=images.bg_district;
    if (district) {
      c.drawImage(district,86+22*ease(t/4.4),12,712,236,0,0,1280,472);
      const offset=(t*270)%918;
      for(let i=0;i<3;i++) {
        c.drawImage(district,91,260,878,225,i*918-offset,436,918,235);
      }
      rect("#0b091b",0,671,1280,50);
      glow(246-36*ease(t/4.4),168,135,"#ffb5604f");
      for(let i=0;i<3;i++) {
        c.drawImage(district,42,0,44,475,i*987-931+t*48,0,70,720);
      }
    } else plate(-1);
    rect("#08031c24",0,0,1280,720);
    rain(t,310);
    const g=c.createLinearGradient(0,0,0,720);
    g.addColorStop(0,"#08051422");g.addColorStop(.44,"#0805149c");g.addColorStop(1,"#08051444");
    rect(g,0,0,1280,720);
    c.save(); c.textAlign="center"; c.fillStyle="#fff4e7"; c.font="900 82px serif";
    for (let i=0;i<4;i++) c.fillText("弑王之夜"[i],475+i*110,369);
    line("#ff376f",405,261,554,261,2); line("#ff376f",726,261,875,261,2);
    c.font="bold 22px sans-serif"; c.fillStyle="#ff889b"; c.fillText("序　　章",640,269);
    c.restore();
  }
  function council(t) {
    plate(1,1.04-.04*ease(t/3),.5,0);
    const eyes=[[191,119],[409,75],[598,134],[788,148],[986,129],[1161,88]];
    eyes.forEach(([x,y],i)=>{
      const f=reduced?1:clamp((t-i*.34-.12)*5);
      if (!f) return;
      c.save(); c.globalAlpha=f;
      glow(x,y,82,colors[i]+"69");
      c.translate(x,266);
      c.rotate(Math.PI/4);
      rect("#10071d", -17,-17,34,34);
      c.strokeStyle=colors[i]; c.lineWidth=2; c.strokeRect(-12,-12,24,24);
      rect(colors[i],-7,-7,14,14);
      c.restore();
    });
  }
  function shatter(t) {
    const impact=ease((t-.45)/.4);
    if(t<.85) {
      plate(0,1.18,.5,0);
      rect("#080311aa",0,0,1280,720);
      for(let i=0;i<6;i++) {
        const a=tau*i/6+.26, r=1300*(1-ease(t/.6));
        line(colors[i],640+Math.cos(a)*1300,295+Math.sin(a)*1300,640+Math.cos(a)*r,295+Math.sin(a)*r,5+impact*19);
      }
    }
    glow(640,300,510,"#92103883");
    if (!reduced && prefs.flash && t>.55 && t<1.05) {
      c.save(); c.globalAlpha=(1-ease((t-.55)/.5))*prefs.flash/100;
      rect("#ffcfbc",0,0,1280,720); c.restore();
    }
    for (let i=0;i<6;i++) {
      const a=tau*i/6-Math.PI/2, f=ease((t-.54)/1.08), fly=ease((t-2.35)/.86);
      const r=42+f*165+fly*735;
      c.save();
      c.translate(640+Math.cos(a)*r*1.65,320+Math.sin(a)*r);
      c.rotate((1-f)*a+fly*3);
      glow(0,0,110,colors[i]+"80");
      c.beginPath(); c.moveTo(0,-51);c.lineTo(29,-6);c.lineTo(0,48);c.lineTo(-29,-6);c.closePath();
      c.fillStyle=colors[i];c.fill(); c.strokeStyle="#ffebba";c.lineWidth=2;c.stroke();
      c.fillStyle="#1b0e34ae";c.beginPath();c.moveTo(0,-49);c.lineTo(26,-6);c.lineTo(0,47);c.fill();
      line("#fff8e6",-17,-7,0,-32,3);c.restore();
    }
    embers(t);
  }
  function shards(t) {
    for(let i=0;i<50;i++) {
      const z=(i%7+1)/8;
      c.save();
      c.translate(i*731%1340-30,840-(i*337+t*(180+z*350))%990);
      c.rotate(t*(i%5-2)+i); c.scale(z,z);
      c.beginPath(); c.moveTo(0,-23);c.lineTo(6,4);c.lineTo(-8,11);c.closePath();
      c.fillStyle="#ffb546b0";c.fill(); c.strokeStyle="#fff0c1";c.stroke(); c.restore();
    }
  }
  function paint() {
    const age=elapsed-cues[shot][0], t=reduced ? 1.85 : age;
    c.clearRect(0,0,1280,720);
    if (chapter) chapterPaint(chapter,shot,elapsed,age);
    else {
      if (shot<8) rect("#090618",0,0,1280,720);
      switch(shot) {
        case 0: city(t); break;
        case 1: plate(0,1+.13*ease(t/4),.5,0); embers(t); break;
        case 2: council(t); break;
        case 3: plate(0,2.35+.32*ease(t/2.8),.5,.076); embers(t); break;
        case 4: shatter(t); break;
        case 5: plate(2,1.42-.42*ease(t/4.2),.32,0); shards(t); break;
        case 6:
          plate(-1,1.25,.48,.81);
          // The sign and windows break into ripples at the waterline.
          reflection.getContext("2d").drawImage(canvas,0,0);
          for (let y=0;y<300;y+=3) {
            const shift=4+Math.sin(y*.27+t*4)*3;
            c.drawImage(reflection,0,417-y*.8,1280,3,-shift,420+y,1288,3);
          }
          rect("#07032055",0,0,1280,720);
          rect("#04132e70",0,420,1280,300);
          for (let i=0;i<21;i++) {
            const r=(i*79+t*110)%175;
            c.beginPath(); c.ellipse((i*257)%1280,425+i*167%298,r,r*.14,0,0,tau);
            c.strokeStyle="rgba(136,202,255,"+(.56*(1-r/175))+")"; c.lineWidth=2;c.stroke();
          }
          rain(t,420);break;
        case 7: plate(3,1+.12*ease(t/3.4),.56,.42);rain(t,170);break;
        case 8: idle(reduced?0:t*1000);rain(t,110);break;
      }
    }
    const g=c.createLinearGradient(0,0,0,720);
    g.addColorStop(0,"#0603155c");g.addColorStop(.24,"#06031500");g.addColorStop(.62,"#06031500");g.addColorStop(1,"#060315fa");
    rect(g,0,0,1280,720);
    const left=(cues[shot+1]?.[0]??duration)-elapsed;
    const alpha=reduced ? 1 : Math.min(ease(age/.25),ease(left/.27));
    caption.style.opacity=label.style.opacity=alpha;
    if(!chapter && !reduced && (shot===0 || shot===6 || shot===8 || (shot===5 && left<.4))) {
      c.save();c.globalAlpha=shot===5 ? 1-ease(left/.4) : 1-ease(age/.62);
      rect("#050411",0,0,1280,720);c.restore();
    }
    root.style.setProperty("--played",elapsed/duration);
  }
  function frame(dt) {
    if (!done || paused || document.hidden) return;
    elapsed+=dt;
    if (elapsed>=duration) return finish();
    if (shot+1<cues.length && elapsed>=cues[shot+1][0]) {
      shot++;
      const [,speaker,text]=cues[shot];
      label.textContent=speaker;
      caption.textContent=text;
      if (chapter) CyberAudio.chapterCue(chapter,shot);
      else CyberAudio.filmCue(shot);
    }
    if (!chapter && shot===2 && votes<6 && elapsed-cues[2][0]>=votes*.34+.12) CyberAudio.filmSeal(votes++);
    const pulse=Math.floor(elapsed/.5);
    if (pulse!==beat) {
      beat=pulse;
      if (chapter) CyberAudio.chapterBeat(chapter,beat,shot);
      else CyberAudio.filmBeat(beat,shot);
    }
    paint();
  }
  function controls() {
    pause.textContent=(pad?"A  ":"")+(paused?"继续":"暂停");
    skip.textContent=(pad?"B  ":touch?"":"Esc  ")+"跳过";
  }
  function finish() {
    if (!done) return;
    const callback=done;
    done=null; root.hidden=true;
    CyberAudio.setFilm(false);
    callback(elapsed>=duration);
  }
  pause.onclick=()=>{paused=!paused;controls();};
  skip.onclick=finish;
  return {
    get active(){return !!done;},
    play(callback,film=null) {
      chapter=film;
      cues=film?.cues || opening;
      duration=film?.duration || 33;
      root.setAttribute("aria-label",film?.title || "序章 · 弑王之夜");
      skip.setAttribute("aria-label",film?"跳过本段":"跳过序章");
      root.dataset.film=film?.id || "intro";
      label.style.color=film?.color || "";
      done=callback;elapsed=votes=0;shot=beat=-1;paused=false;
      root.hidden=false; controls(); CyberAudio.setFilm(true);
      frame(0);
    },
    input(gamepad,mobile){ pad=gamepad;touch=mobile;controls(); },
    frame, finish, toggle:()=>pause.click(),
  };
};
