// Short films are value objects. Replays use the same renderer and never call
// into the combat simulation, story choices, rewards or dungeon random source.
window.PrideFilms = (() => {
  const sins = ["暴食","暴怒","怠惰","色欲","嫉妒","贪婪"];
  const titles = ["饕餮骷髅","炼狱机甲","时间执政官","阿斯莫德","拟态影魔","星渊巨龙"];
  const colors = ["#ffce65","#ff7444","#82eaff","#ff75ba","#6cf7bf","#ffda75"];
  const entrances = [
    ["唱针落下。整条街的灯，一盏接一盏熄了。","「最后一道菜，自己走进来了。」"],
    ["炉门内侧，有人敲了两下。","「让开！这一拳，我等了六个钟头。」"],
    ["雪停在半空。只有我的脚步声还在走。","「睡吧。醒来，什么都不疼了。」"],
    ["观众席上，坐满了和我一模一样的人。","「今晚的谢幕，留给你。」"],
    ["我没碰枪。镜子里的我却扣下了扳机。","「从这一刻起，我才是傲慢。」"],
    ["王座下，六份契约上都盖着同一枚金印。","「连他们的背叛，都是我买来的。」"],
  ];
  const losses = [
    "碎裂的王冠里，滚出一枚刻着龙纹的金币。",
    "炉火熄了。他第一次听清自己的心跳。",
    "冰封的秒针，终于往前走了一格。",
    "她向空无一人的剧场，行了最后一个礼。",
    "这一次，我转过身。镜子里没有人跟上来。",
    "巨龙合上眼。最后一枚印记落进我手里。",
  ];
  const roads = [
    ["末班车","街在脚下塌了。","我跳上最后一列货车。","车厢里，全是运往暴怒熔炉的王座碎片。"],
    ["零度以下","机甲倒下，整座熔炉开始倒吸冷气。","我刚摸到闸门，指尖就结了霜。","门后那场雪，已经下了三十年。"],
    ["冰下的掌声","冰层下面，有人在鼓掌。","我踩碎湖面。飞起来的全是玫瑰。","幕布升起。头排座位上，放着我的讣告。"],
    ["迟到的倒影","散场时，我在后台看见一面镜子。","我抬手擦去脸上的血。","它慢了半拍。然后，它笑了。"],
    ["金库来信","最后一面镜子背后，藏着一扇金门。","我把五枚印记按进锁孔。","门开了。里面那条龙，正在数我的赏金。"],
  ];
  const endings = [
    ["sovereign","七罪共主","我把第七把椅子，摆回了长桌旁。","新契约只有一条。","「再想杀我，记得当面提案。」","天亮前，城里的封锁解除了。","酒吧还开着。老板替我留了老位置。"],
    ["crown","唯一原罪","六枚印记在掌心跳动。","仿佛还有六个人，等着举手表决。","我攥紧了手。","那一夜，全城的屏幕只剩下一张脸。","「这一次，全票通过。」"],
    ["seventh_dawn","第七黎明","王座问我，谁将继承金库。","我填上了新东京每一个人的名字。","第一盏灯，在暴食街的巷口亮了起来。","接着，是千家万户。","太阳升起时，议会第一次听见了街上的声音。"],
  ];
  const catalog = [];
  for (let i=0;i<6;i++) {
    const n=i+1, color=colors[i], sin=sins[i];
    catalog.push({id:"in"+n,kind:"in",i,color,title:sin+" · "+titles[i],duration:6.6,
      cues:[[0,"第"+"一二三四五六"[i]+"罪　／　"+sin,entrances[i][0]],[3,titles[i],entrances[i][1]]]});
    catalog.push({id:"out"+n,kind:"out",i,color,title:sin+" · 落幕",duration:4.8,
      cues:[[0,"第"+"一二三四五六"[i]+"枚印记　／　"+sin,losses[i]]]});
    if (i<5) {
      const [title,...lines]=roads[i];
      catalog.push({id:"road"+n,kind:"road",i,color:colors[i+1],title,duration:9.6,
        cues:lines.map((t,j)=>[[0,2.7,5.9][j],j===2 ? sins[i]+"　→　"+sins[i+1] : title,t])});
    }
  }
  endings.forEach(([id,title,...lines],i)=>catalog.push({id,kind:"ending",i,title,duration:22,
    color:["#91eaff","#ff587d","#ffda85"][i],
    cues:lines.map((t,j)=>[j*4.4,j===4 ? "终章　／　"+title : "傲慢",t])}));

  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>clamp(x)**2*(3-2*clamp(x));
  const tau=Math.PI*2;
  function renderer(c,images,reduced) {
    const fill=(col,x=0,y=0,w=1280,h=720)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    function art(sheet,i,zoom=1,x=.5,y=.5) {
      const img=images["bg_"+sheet];
      if (!img) {
        if (images.bg_district) c.drawImage(images.bg_district,0,0,1024,490,0,0,1280,720);
        return;
      }
      const w=img.width/2,h=img.height/3;
      const vw=Math.min(w-10,(h-10)*16/9)/zoom, vh=vw*9/16;
      c.drawImage(img,w*(i%2)+5+(w-vw-10)*x,h*Math.floor(i/2)+5+(h-vh-10)*y,vw,vh,0,0,1280,720);
    }
    function ring(x,y,r,color,width=2) {
      c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    function diamond(x,y,size,color,angle) {
      c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
      c.beginPath();c.moveTo(0,-1);c.lineTo(.63,0);c.lineTo(0,1);c.lineTo(-.63,0);c.closePath();
      c.fillStyle=color;c.fill();c.strokeStyle="#fff3d6";c.lineWidth=.05;c.stroke();
      c.fillStyle="#27163199";c.beginPath();c.moveTo(0,-1);c.lineTo(.63,0);c.lineTo(0,1);c.fill();
      c.restore();
    }
    function weather(i,t,color) {
      c.save();
      for (let j=0;j<72;j++) {
        const z=(j*53%97)/97, x=(j*853+90*Math.sin(t*.62+j)+1410)%1440-80;
        const d=(j*87+t*(38+z*125))%860-70;
        const y=i===1 || i===5 ? 720-d : d;
        c.globalAlpha=.22+.6*z;
        if (i===3) {
          c.save();c.translate(x,y);c.rotate(j+t*(1+z));
          c.beginPath();c.ellipse(0,0,3+z*8,1+Math.abs(Math.sin(j+t))*4,0,0,tau);
          c.fillStyle=j%2 ? "#ff386c":"#ffa0be";c.fill();c.restore();
        } else if (i===4) {
          if (j%3===0) diamond(x,y,6+z*15,color+"88",j+t);
        } else if (i===0 || i===5) {
          c.beginPath();c.ellipse(x,y,(4+z*8)*Math.abs(Math.cos(t*4+j)),5+z*7,.38,0,tau);
          c.fillStyle=color;c.fill();c.strokeStyle="#fff5cc";c.stroke();
        } else fill(i===2?"#eaffff":color,x,y,2+z*4,i===2?2+z*4:4+z*17);
      }
      c.restore();
    }
    function emblem(i,t,color) {
      c.save();c.translate(212,334);c.rotate(t*.19);
      ring(0,0,148,color+"88",2);ring(0,0,156,color+"55",1);
      for(let j=0;j<60;j++) {
        c.rotate(tau/60);
        fill(color+"bb",0,129,2,j%5?4:13);
      }
      if(i===0) for(let r=67;r<121;r+=8) ring(0,0,r,color+"45",2);
      if(i===1) for(let j=0;j<12;j++) {c.rotate(tau/12);fill(color+"88",-10,135,20,32);}
      if(i===2) { c.rotate(t);fill(color,0,-126,3,143);c.rotate(-t*.84);fill(color,0,-72,5,82); }
      if(i===3) for(let j=0;j<6;j++){c.rotate(tau/6);ring(60,0,61,color+"77");}
      if(i===4) for(let j=0;j<4;j++){c.rotate(tau/4);diamond(0,114,22,color,j*.31);}
      if(i===5) for(let j=0;j<3;j++){c.rotate(tau/3);ring(46,0,87,color+"99",4);}
      c.restore();
    }
    function type(text,x,y,size,color) {
      c.save();c.textAlign="center";c.fillStyle=color;c.font="900 "+size+"px serif";
      c.shadowColor="#090713";c.shadowBlur=13;c.fillText(text,x,y);c.restore();
    }
    function titleCard(i,t,color) {
      c.save();
      if(i===5) { c.translate(1280,0);c.scale(-1,1); }
      const g=c.createLinearGradient(0,0,695,0);
      g.addColorStop(0,"#060314ef");g.addColorStop(.5,"#06031499");g.addColorStop(1,"#06031400");fill(g);
      emblem(i,t,color);
      c.restore();
      c.save();
      if(i===5) c.translate(856,0);
      type(sins[i],212,355,84,"#fff5e3");
      type(titles[i],212,406,26,color);
      c.restore();
    }
    function draw(f,shot,elapsed,age) {
      const {kind,i,color,duration}=f;
      const t=reduced?1.6:elapsed, p=reduced?.5:elapsed/duration;
      const u=reduced?.65:ease(age/4.3);
      fill("#070515");
      if (kind==="in") {
        art("arrivals",i,shot?1+.085*u:1.44-.24*u,[.75,.96,.77,.7,.66,.1][i],.12);
        if (i===3) {
          const cone=c.createRadialGradient(706,290,26,706,290,210+530*ease(t/2));
          cone.addColorStop(0,"#16032000");cone.addColorStop(1,"#100011ed");fill(cone);
        }
        weather(i,t,color);
        if (shot) titleCard(i,t,color);
      } else if (kind==="out") {
        art("fallen",i,1+.14*p,.51,.4);weather(i,t,color);
        const fizzle=ease((p-.42)/.45);
        fill("rgba(9,5,22,"+(.76*fizzle)+")");
        c.save();c.globalAlpha=fizzle;
        for(let j=0;j<30;j++) {
          const a=j*2.4+t*.3, r=(1-fizzle)*(160+j*18)+78;
          fill(color,640+r*Math.cos(a),326+r*Math.sin(a),4,5);
        }
        ring(640,326,94+fizzle*22,color+"99");
        diamond(640,326,67,color,(1-fizzle)*Math.PI);
        c.restore();
      } else if (kind==="road") {
        if (shot===0) art("fallen",i,1.44+.12*u,.35,.55);
        else art("crossings",i,shot===1?1.35-.19*u:1+.05*u,shot===1?.21:.68,.25);
        weather(shot===0?i:i+1,t,shot?color:colors[i]);
        if (i===0 && shot>0) {
          for (let j=0;j<3;j++) fill("#0b071dbb",((j*630+1800-t*780)%1890+1890)%1890-260,0,42,720);
        }
        if(i===4 && shot===1) for(let j=0;j<5;j++) diamond(480+j*80,487-65*Math.sin(j*.78),25,colors[j],t*.5);
      } else {
        if(shot===0) art("crossings",5,1.20-.19*u,.45,.25);
        else if(shot<3) art("finales",2*i,shot===1?1.04+.09*u:1.36-.23*u,.52,.19);
        else art("finales",2*i+1,shot===3?1.36-.25*u:1+.07*u,[.32,.5,.78][i],.13);
        if(shot<3) {
          const radius=i===1 ? 240*(1-ease((p-.3)/.21)) : 180+60*Math.cos(t*.8)+i*200*ease((p-.34)/.22);
          for (let j=0;j<6;j++) {
            const a=j*tau/6+t*.45;
            diamond(640+radius*1.66*Math.cos(a),334+radius*Math.sin(a),17,colors[j],a);
          }
        } else if(i===0) {
          for(let j=0;j<120;j++) fill("#92eaff70",j*577%1280,(j*79+t*771)%750,1.4,18);
        } else weather(1,t,color);
        if (shot===4) {
          fill("rgba(7,4,19,"+(.67*u)+")");type(f.title,640,342,87,"#fff5de");
          fill(color,490,393,300,2);type("罪　　／　　终　章",640,447,23,color);
        }
      }
      if(!reduced) {
        const darkness=1-Math.min(ease(elapsed/.32),ease((duration-elapsed)/.44));
        if (darkness) fill("rgba(5,3,15,"+darkness+")");
      }
    }
    return draw;
  }
  return {catalog,renderer};
})();
