// One pixel-snapped layer per live room, rebuilt when the bridge opens.
window.StreetArt = (() => {
  const cache = new WeakMap();
  const ink = "#070c19";
  function rect(c,x,y,w,h,color) {
    c.fillStyle=color;
    c.fillRect(Math.floor(x),Math.floor(y),w,h);
  }
  function halo(c,x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,"transparent");
    rect(c,x-r,y-r,2*r,2*r,g);
  }
  function shaded(c,x,y,w,h,top,bottom) {
    const g=c.createLinearGradient(0,y,0,y+h);
    g.addColorStop(0,top); g.addColorStop(1,bottom);
    rect(c,x,y,w,h,g);
  }

  // Cache rebuilds and the order of room visits must not alter loot or scuffs.
  function artRng(seed) {
    return n=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return Math.floor(seed/4294967296*n);
    };
  }

  // Back walls sit immediately behind the playfield. Doorways and walkable
  // surfaces are drawn later, so recesses never get a bright landing edge.
  function drawInterior(c,room) {
    const {width:W,ground:H,kitchen,court}=room.stage;
    const box=(...args)=>rect(c,...args);
    const roll=artRng(room.skylineSeed);
    const shadow="#11152c", dark="#1a2039", trim="#394561";
    function stamp(x,y,size,rows,color) {
      rows.forEach((row,j)=>{
        for(let i=0;i<row.length;i++)if(row[i]==="#")box(x+i*size,y+j*size,size,size,color);
      });
    }
    function bevel(x,y,w,h,d,color) {
      box(x,y+d,w,h-2*d,color);
      for(let j=0;j<d;j+=2) {
        box(x+d-j,y+j,w-2*d+2*j,2,color);
        box(x+d-j,y+h-2-j,w-2*d+2*j,2,color);
      }
    }
    // Uneven courses of concrete panels, smaller glazed tiles in the kitchen.
    const step=kitchen?26:42;
    box(0,0,W,H,kitchen?"#453344":court?"#26354d":"#2a304e");
    for(let y=-8;y<H;y+=step) {
      for(let x=-roll(32);x<W;) {
        const w=kitchen?40:[32,48,48,64][roll(4)];
        const color=roll(6)<2?"#080c201c":"#adb9ed0c";
        bevel(x+1,y+1,w-2,step-2,2,color);
        box(x+2,y,w-3,1,"#12132c70");
        box(x,y+2,1,step-3,"#12132c70");
        box(x+3,y+1,w-6,1,kitchen?"#ffe1bd24":"#b9cbe61a");
        box(x+1,y+2,1,step-5,"#b8dfea12");
        if(!roll(5)){
          box(x+4,y+4,w-8,2,"#11142733");
          box(x+4,y+5,2,step-9,"#11142733");
          box(x+w-5,y+5,1,step-9,"#768eae33");
          box(x+5,y+step-5,w-10,1,"#768eae33");
        }
        for(let j=0;j<5;j++){
          const a=x+roll(w-6),b=y+roll(step-5);
          box(a,b,roll(5)+1,2,"#0a122622");box(a,b+2,2,1,"#ccd4df13");
        }
        if(!roll(7)){
          let a=x+roll(w);
          for(let j=0;j<3+roll(5);j++){
            box(a,y+3*j,2,4,"#10132866");box(a+2,y+3*j,1,2,"#6b758233");
            a+=roll(2)?2:-2;
          }
        }
        x+=w;
      }
    }
    for(let i=0;i<W/8;i++){
      const x=roll(W), y=roll(H);
      box(x,y,2+roll(10),8+roll(58),"#0c0d260c");
      box(x,y,2,4+roll(26),"#080b2311");
    }
    halo(c,W*.42,H*.63,H*.8,kitchen?"#e5986940":court?"#5b9eb742":"#7583b944");

    function niche(x,y,w,h) {
      bevel(x-8,y-6,w+16,h+18,10,"#10112757");
      bevel(x-6,y-6,w+12,h+12,10,dark);
      bevel(x-5,y-5,w+10,h+10,10,trim);
      bevel(x-4,y-2,w+8,h+6,8,"#252c46");
      bevel(x,y,w,h,6,shadow);
      for(const a of [x-4,x+w+2])for(const b of [y+10,y+h-10])box(a,b,2,2,"#65708a");
      for(let i=0;i<6;i++)box(x+roll(w),y+h+5,2,3+roll(14),"#14152c42");
    }
    function vent(x,y,w,h) {
      niche(x,y,w,h);
      for(let a=x+6;a<x+w-6;a+=8)box(a,y+4,2,h-8,"#1c263e");
      for(let b=y+8;b<y+h-3;b+=8)box(x+3,b,w-6,2,"#202940");
      for(let a=x+8;a<x+w-9;a+=22) {
        box(a,y+2,5,h-4,"#0c1227");box(a,y+2,1,h-5,"#39425e");
      }
      shaded(c,x+2,y+2,w-4,h-4,"#090c2499","#353b630f");
    }
    function cable(x,y,w,sag) {
      for(let i=0;i<w;i+=2){
        const t=i/w, b=Math.round(y+4*sag*t*(1-t));
        box(x+i,b+4,2,3,"#0c102845");
        box(x+i,b,2,3,"#11162b");
        if(i%16<8)box(x+i,b,2,1,"#292f42");
      }
      for(const a of [x,x+w]){
        box(a-3,y-3,6,8,shadow);
        box(a-2,y-1,3,3,trim);
      }
    }
    function pipe(x,y,h) {
      bevel(x-8,y+h-10,30,22,4,shadow);
      bevel(x-6,y+h-8,26,18,4,trim);
      bevel(x-4,y+h-6,22,14,4,dark);
      for(let i=0;i<4;i++)box(x+roll(14),y+h+11,2,roll(14),"#0e142853");
      box(x-4,y,23,h,"#0b102d4a");box(x,y,14,h,dark);
      box(x+2,y,9,h,"#353650");box(x+3,y,2,h,"#4b4e64");
      for(let b=y+18;b<y+h-10;b+=68){
        box(x-2,b,18,10,shadow);box(x-1,b,16,6,trim);
        box(x,b+1,4,4,"#5a5c6e");box(x+11,b,2,5,dark);
      }
    }
    // A torn print with the port's setting sun and chimneys.
    function poster(x,y,notice=false) {
      c.save(); c.globalAlpha=.56;
      box(x-2,y+2,36,47,dark);box(x,y,32,44,"#a18970");
      if(notice){
        box(x,y,32,44,"#748188");
        stamp(x+4,y+4,3,["#.....##",".##..#..",".#####..","##.#.##.","#######.",".#####..","#.#.#.#."],"#28243b");
        for(let j=0;j<3;j++)box(x+4,y+28+j*4,12+roll(12),2,shadow);
      } else {
        box(x+3,y+3,26,30,"#4a414c");
        bevel(x+7,y+6,18,18,4,"#de8357");
        for(let j=0;j<6;j++){
          const h=[8,16,10,6,12,8][j];
          box(x+4+j*4,y+33-h,4,h,"#212139");
          box(x+3+j*4,y+36,3,4,shadow);
        }
      }
      for(let j=0;j<20;j++){
        box(x+roll(29),y+roll(42),roll(4)+1,1,"#30284059");
      }
      for(let j=0;j<9;j++)box(x+roll(30),y+40+roll(4),3,5,trim);
      box(x+3,y+2,9,3,"#cab9a3");box(x+26,y+12,8,13,trim);
      c.restore();
    }
    function lamp(x,y) {
      box(x-7,y-15,14,32,shadow);box(x-5,y-12,10,23,"#804432");
      box(x-3,y-10,6,18,"#ffa34e");box(x-2,y-8,4,14,"#fff9b5");
      for(const j of [-13,-4,4,10])box(x-7,y+j,14,2,"#502633");
      box(x-9,y-15,18,4,trim);
      c.save();
      c.globalCompositeOperation="lighter";
      halo(c,x,y,90,"#ff59352e");halo(c,x,y,46,"#ff7a2965");
      halo(c,x,y,19,"#ffb35990");
      c.restore();
    }
    function sign(x,y,rows,tint) {
      const w=rows[0].length*3,h=rows.length*3;
      bevel(x-6,y-5,w+12,h+10,4,"#1013279c");
      stamp(x+1,y+2,3,rows,shadow);
      stamp(x,y,3,rows,tint);
      c.save();
      c.globalCompositeOperation="lighter";
      halo(c,x+w/2,y+h/2,85,tint+"44");
      halo(c,x+w/2,y+h/2,34,tint+"67");
      c.restore();
    }
    const {sector,name}=room.stage;
    const mid=W/2;
    function disc(x,y,r,color) {
      for(let j=-r;j<=r;j+=2) {
        const half=2*Math.round(Math.sqrt(r*r-j*j)/2);
        box(x-half,y+j,2*half,2,color);
      }
    }
    if(sector==="reactor") {
      box(0,0,W,H,"#411b22a6");
      // A bank of fireboxes. The shaft has one long flue next to the lift.
      const bays=name==="高炉检修井"?[172]:name==="回火风道"?[158,mid,W-158]:
        name==="断电熔桥"?[mid]:[210,W-210];
      for(const x of bays) {
        const w=bays.length===1?172:112;
        for(const a of [x-w/2-32,x+w/2+18])pipe(a,0,H-34);
        niche(x-w/2,66,w,H-96);
        for(let y=H-54;y>90;y-=152){
          const h=Math.min(122,y-72);
          shaded(c,x-w/2+4,y-h,w-8,h,"#361a2b","#b44323");
          for(let a=x-w/2+6;a<x+w/2-8;a+=6) {
            const flame=roll(Math.min(54,h));
            box(a,y-flame,6,flame,"#e6602973");box(a,y-flame/2,5,flame/2,"#ffad483e");
          }
          for(let a=x-w/2+8;a<x+w/2;a+=14) {
            box(a,y-h,7,h,shadow);box(a+5,y-h,2,h,"#81403b");
          }
          for(let j=0;j<3;j++)box(x-w/2,y-8-j*34,w,5,dark);
          halo(c,x,y-25,128,"#ff692233");
        }
        cable(x-w/2-25,22,w+50,32);
      }
      for(const x of [48,W-112]) {
        vent(x,112,64,82);lamp(x+32,H-104);
      }
      for(let i=0;i<W/8;i++)box(roll(W),H-roll(92),2,2+roll(4),"#fa954544");
    } else if(sector==="cryo") {
      box(0,0,W,H,"#15406199");
      const train=name==="碎冰列车", shaft=name==="深冻竖井";
      const y=train?112:shaft?54:78;
      if(train) {
        for(const b of [91,210,216])box(0,b,W,4,"#7f96ac77");
        for(let x=78;x<W-90;x+=132)niche(x,114,99,70);
      } else {
        for(const x of (shaft?[140,W-140]:name==="冰裂湖"?[mid]:[190,mid,W-190])){
          const r=shaft?61:74;
          niche(x-r,y,2*r,H-y-54);
          shaded(c,x-r+4,y+4,2*r-8,H-y-62,"#214466","#11223e");
          for(let j=y+78;j<H-64;j+=146) {
            disc(x,j,r-8,"#385576");disc(x,j,r-12,"#121e39");
            for(let k=0;k<6;k++)for(let t=5;t<r-18;t+=2) {
              const a=k*Math.PI/3+t*.012;
              box(x+Math.cos(a)*t-7,j+Math.sin(a)*t-7,14,14,"#233857");
            }
            disc(x,j,14,"#466787");disc(x,j,10,"#1c2948");
          }
          halo(c,x,y+60,135,"#5bdced35");
        }
      }
      for(const x of [44,66,W-80,W-58])pipe(x,0,H-34);
      for(let x=40;x<W-42;x+=8) {
        let len=roll(32)+Math.floor(Math.pow(Math.cos(x/49),6)*60);
        if(train)len=Math.floor(len/2);
        for(let j=0;j<len;j+=4){
          const w=Math.ceil(8*(1-j/len));
          box(x-w,14+j,2*w,4,"#395679");box(x-w,14+j,2,4,"#5d87a3");
        }
      }
      for(let i=0;i<W/3;i++)box(roll(W),roll(H),2,2,"#a9eeff36");
      shaded(c,0,H-96,W,96,"#4bc4ff00","#489fd544");
    } else if(sector==="lust") {
      box(0,0,W,H,"#36102ecc");
      const span=name==="谢幕暗道"?118:name==="换景舞台"?260:190;
      // Scalloped velvet, folded side drapes and a gilt frame around the stage.
      for(const dir of [-1,1]){
        for(let i=0;i<mid-26;i+=4){
          const h=i<span ? 62+Math.floor(45*(1-Math.pow(i/span,2))) : H;
          const x=mid+dir*i, fold=(i/4)%6;
          box(x,0,4,h,["#4c1637","#5d1a3c","#702445","#6a2243","#461632","#32142d"][fold]);
          box(x,h-6,4,3,"#aa634e");
          if(i>span && i%52===0)box(x,0,2,H,"#cf754f50");
        }
        const x=mid+dir*span;
        for(let y=32;y<H;y+=48) {
          box(x-10,y,20,47,"#34172d");box(x-8,y,14,44,"#774040");
          box(x-6,y,2,42,"#bd8058");box(x-2,y+9,4,24,"#562237");
          box(x-13,y,26,5,"#ad674d");
        }
        for(let i=0;i<5;i++){
          const a=mid+dir*(span+36+i*28);
          const h=H-52-i*23;
          box(a-1,0,2,h,"#361631");disc(a,h,9,"#452036");disc(a,h,4,"#ec9a66");
          halo(c,a,h,40,"#f467493f");
        }
      }
      const band=name==="吊景塔"?220:138;
      halo(c,mid,band+44,span,"#c5366a44");
      for(let i=-4;i<=4;i++){
        const x=mid+i*22,y=band+24-Math.abs(i)*6;
        box(x-1,14,2,y-14,"#98604973");
        disc(x,y,5,"#a6684b");disc(x,y,2,"#f2bd77");
      }
      for(let i=0;i<3;i++)cable(mid-span,22+i*14,span*2,28);
      if(name==="吊景塔" || name==="换景舞台") {
        for(const dir of [-1,1]) {
          const x=mid+dir*(span-66);
          const y=name==="吊景塔" ? (dir>0?322:168) : 86;
          for(const a of [x-20,x+18])box(a,0,2,y,"#825050");
          bevel(x-42,y,84,98,12,"#361325");
          bevel(x-38,y+4,76,90,10,"#683044");
          stamp(x-28,y+22,5,["##.......##","####...####",".#########.",".#..###..#.","..##...##..",".....#....."],"#b26c60");
          stamp(x-18,y+60,5,dir>0?["#.....#",".#####."]:[".#####.","#.....#"],"#b26c60");
        }
      }
    } else if(sector==="envy") {
      box(0,0,W,H,"#062e31bf");
      const span=name==="错位镜厅"?108:name==="折光画廊"?188:148;
      const count=Math.floor((W-52)/span);
      for(let i=0;i<count;i++){
        const x=mid+(i-(count-1)/2)*span;
        const y=46+(name==="镜中楼梯"?(count-i)*34:i%2*44);
        const h=H-y-42, w=span-36;
        for(const [inset,color] of [[0,"#0c1c2b"],[4,"#376061"],[7,"#19303c"],[12,"#32575b"],[14,"#102433"]])
          bevel(x-w/2+inset,y+inset,w-2*inset,h-2*inset,28-inset,color);
        for(let j=0;j<w-36;j+=2) {
          const a=i%2?j:w-36-j, b=y+58+Math.floor(a*.6);
          box(x-w/2+18+j,b,2,26,"#30555a");box(x-w/2+18+j,b+34,2,5,"#41676c");
          box(x-w/2+18+j,b+70,2,8,"#264147");
        }
        for(let j=-14;j<14;j+=2)box(x-14+Math.abs(j),y+j+7,28-2*Math.abs(j),2,"#4b7c75");
        halo(c,x,y+45,106,"#3db1972e");
      }
      for(let i=0;i<84;i++)box(roll(W),H-roll(63),8+roll(33),2,"#78d4c524");
    } else if(sector==="astral") {
      box(0,0,W,H,"#24143bc9");
      const cx=name==="王座侧廊"?230:mid, cy=H*.51;
      const radius=name==="金库吊桥"?126:156;
      for(const r of [radius,radius-8,radius-36,radius-72]) {
        disc(cx,cy,r,"#79514d");disc(cx,cy,r-3,"#271a39");
      }
      for(let i=0;i<60;i++) {
        const a=i*Math.PI/30;
        const x=cx+Math.cos(a)*(radius-21), y=cy+Math.sin(a)*(radius-21);
        disc(x,y,i%5===0?6:2,i%5===0?"#b88858":"#795047");
      }
      if(name==="黄金天秤"){
        box(mid-5,68,10,H-68,"#735045");
        for(let j=-196;j<=196;j+=2)box(mid+j,115+j*.18,2,8,"#8b5d49");
        for(const dir of [-1,1]){
          const x=mid+dir*196, y=120+dir*35;
          disc(x,y,9,"#a47250");
          for(let j=0;j<136;j+=2) for(const side of [-1,1])box(x+side*j*.48,y+j,3,2,"#865c4d");
          for(let j=0;j<30;j+=2)box(x-68+j,y+136+j,136-2*j,2,j<5?"#bb875c":"#69424b");
          halo(c,x,y+136,90,"#eb813424");
        }
      } else if(name==="金库吊桥"){
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4;
          for(let j=10;j<96;j+=2)box(cx+Math.cos(a)*j-4,cy+Math.sin(a)*j-4,8,8,"#704b4c");
        }
        disc(cx,cy,46,"#935d4b");disc(cx,cy,41,"#38233f");
        disc(cx,cy-6,13,"#97644b");box(cx-6,cy,12,24,"#97644b");
      } else {
        for(let j=-84;j<=84;j+=2){
          const w=4+Math.round(70*Math.pow(1-Math.abs(j)/84,3));
          box(cx-w,cy+j,w,2,"#5f4049");box(cx,cy+j,w,2,"#80564c");
        }
        if(name==="逆重力井")for(const x of [cx-200,cx+200]) {
          box(x-14,0,28,H,"#180f2b");
          for(let j=20;j<H;j+=36)for(let k=0;k<12;k+=2){
            box(x-k,j+k,4,4,"#85594e");box(x+k,j+k,4,4,"#85594e");
          }
        }
      }
      halo(c,cx,cy,180,"#e8945424");
      for(const x of [74,W-74,...(W>800?[242,W-242]:[])]){
        box(x-22,0,44,H,"#141227");
        for(let j=-16;j<=16;j+=8){
          box(x+j,0,6,H,"#422e46");box(x+j,0,2,H,"#68404a");
        }
        for(const y of [50,64,H-68,H-48]){
          box(x-28,y,56,10,"#735043");box(x-26,y+1,52,2,"#b07a51");
        }
        halo(c,x,H-50,80,"#f391372b");
      }
      for(let i=0;i<W/4;i++)box(roll(W),roll(H),2,2,"#ffcf7733");
    } else if(court) {
      // The lift cables continue down behind the gap to the sunken landing.
      niche(340,78,120,H-66);
      for(const x of [348,360,436,448]){
        box(x,82,4,H,dark);box(x,82,1,H,trim);
      }
      for(let y=100;y<H;y+=86) {
        for(let j=0;j<40;j++){
          box(357+j*2,y+j*2,9,2,"#1e263e");
          box(435-j*2,y+j*2,9,2,"#1e263e");
        }
      }
      for(const x of [374,424]) {
        box(x,128,4,H,shadow);box(x,128,1,H,"#455069");
        for(let y=132;y<H;y+=12)box(x+1,y,2,5,trim);
      }
      for(const [r,col] of [[32,shadow],[29,"#414765"],[26,dark],[21,"#323c56"],[13,shadow],[8,trim]]) {
        for(let j=-r;j<r;j+=2){
          const dx=2*Math.round(Math.sqrt(r*r-j*j)/2);
          box(400-dx,127+j,dx*2,2,col);
        }
      }
      for(const x of [98,644])vent(x,130,58,102);
      for(const x of [82,704])pipe(x,0,290);
      poster(163,205,true);poster(606,73);
      cable(85,37,255,54);cable(453,30,255,41);
      lamp(286,218);lamp(514,310);
      sign(539,141,["...##...##...",".###########.","#...........#","#..###.###..#","#..#.....#..#","#..###.###..#","#...........#",".###########."],"#4fcfd2");
      halo(c,400,H-30,160,"#339eb85c");
    } else if(kitchen){
      // Serving hatch, a short split curtain, and a steaming bowl.
      niche(134,116,160,110);
      shaded(c,138,122,152,100,"#0d1125","#583447");
      for(let i=0;i<5;i++) {
        const x=138+i*31, h=[40,44,42,38,41][i];
        box(x,117,28,h,"#792f40");box(x+2,119,3,h-7,"#99424b");
        box(x+21,120,4,h-5,"#622a3d");box(x+1,116+h,26,2,"#af6759");
        box(x+12,133,4,13,"#bd7d61");box(x+8,137,12,4,"#bd7d61");
      }
      for(const [x,h] of [[150,29],[166,21],[228,26],[265,35]]) {
        box(x,220-h,12,h,"#261e32"); box(x+3,210-h,6,14,"#261e32");
        box(x+1,228-h,10,9,"#694551");
      }
      halo(c,204,209,85,"#ff823638");
      pipe(682,0,266);pipe(705,0,296);
      vent(566,61,70,68);vent(332,278,60,82);
      lamp(321,170);lamp(645,240);poster(70,216,true);poster(532,349);
      cable(34,27,262,50);cable(294,28,274,32);
      sign(464,94,["...#..#..#...","..#..#..#....","...#..#..#...",".............","#############",".#.........#.","..#.......#..","...#######...",".....###....."],"#ff855c");
    } else if(room.stage.dock) {
      // Expose the railway through the wall. Metal ribs stay in the foreground.
      box(33,56,W-66,130,ink);
      c.clearRect(42,65,W-84,112);
      for(let x=42;x<W-40;x+=121){
        box(x,62,7,116,dark); box(x+1,66,2,109,trim);
        box(x,63,12,8,ink); box(x,167,12,10,ink);
        for(let k=0;k<15;k++)box(x+6+k*2,66+k*2,4,4,dark);
        box(x+12,65,106,2,"#99baff48");
        box(x+12,175,107,2,"#4a4963");
        box(x+2,76,2,3,"#687896");
      }
      for (let x=42;x<W-44;x+=18) box(x,181,14,2,trim);
      for(const x of [176,860]) {
        pipe(x,0,238);pipe(x+13,24,208);
      }
      const {x,y,w}=room.stage.dock;
      niche(x+18,y-144,w-36,152);
      for(let j=y-134;j<y;j+=12){
        box(x+24,j,w-48,10,"#232a43");box(x+24,j,w-48,1,trim);
      }
      for(const a of [x+22,x+w-31]){
        box(a,y-138,9,142,dark);box(a+2,y-136,2,142,trim);
      }
      stamp(x+73,y-98,7,[".###..#####","#...#.....#","#...#....#.","#...#...#..","#...#..#...","#...#..#...",".###...#..."],"#77799562");
      vent(562,291,52,76);vent(788,244,50,58);
      poster(118,281);poster(837,299,true);poster(958,199);
      cable(189,38,258,46);cable(189,38,258,58);cable(710,34,225,46);
      lamp(226,243);lamp(649,317);lamp(798,144);
      sign(319,208,["...#######...","..#.......#..","..#.##.##.#..","###.......###","..#.#...#.#..","...#######...","...#.....#...","..#.......#.."],"#51d9e3");
    }
    // Water collects in broken patches below seams and metalwork.
    for(let i=0;i<W/26;i++){
      const x=roll(W), y=roll(H);
      for(let j=0;j<9;j++){
        const a=x+roll(23), b=y+roll(8);
        box(a,b,2+roll(5),4+roll(17),"#0a102214");
        box(a,b,1,6+roll(32),"#11132b21");
      }
    }
    // Ceiling cutaway and the shadow cast by the perimeter masonry.
    for(const right of [true,false]) {
      c.save();
      if(right){c.translate(W,0);c.scale(-1,1)}
      const g=c.createLinearGradient(22,0,82,0);
      g.addColorStop(0,"#050920c2");g.addColorStop(1,"#05092000");
      box(22,0,60,H,g);
      c.restore();
    }
    shaded(c,0,H-34,W,34,"#070b2100","#070b2177");
    shaded(c,0,0,W,86,"#070a21e6","#070a2100");
    for(let x=22;x<W-22;x+=22) {
      const dist=Math.min(x-22,W-x-22);
      const y=dist<68?16:dist<140?10:4;
      box(x,0,22,y+10,"#030719");
      box(x+1,y,20,8,"#192439");box(x+2,y+6,18,2,"#34425b");
      if(!roll(3))box(x+roll(19),y+9,2,2+roll(8),shadow);
    }
  }

  // The train and skyline sit behind the window mullions and the upper walkway.
  // Paint the expensive layers only when the room is built.
  function railYard(room) {
    const random=artRng(room.skylineSeed ^ 0xa163);
    const sky=document.createElement("canvas"), train=document.createElement("canvas");
    sky.width=room.stage.width+100; sky.height=117;
    train.width=864; train.height=47;
    const s=sky.getContext("2d"), t=train.getContext("2d");
    shaded(s,0,0,sky.width,117,"#151a37","#756285");
    halo(s,598,66,141,"#f77f704d");
    for (let layer=0;layer<2;layer++) {
      for (let x=-5;x<sky.width;) {
        const y=9+random(49)+layer*24, w=18+random(41);
        const shade=layer ? "#142039" : "#303051";
        rect(s,x,y,w,117-y,shade);
        rect(s,x+3,y-4,w/2,5,shade);
        if (!random(3)) {
          rect(s,x+7,y-17,2,16,shade);
          rect(s,x+7,y-18,2,2,"#de6d79");
        }
        for(let a=x+4;a<x+w-4;a+=6) for(let b=y+5;b<102;b+=7)
          if(!random(4)) rect(s,a,b,3,2,random(3)?"#6687aa":"#c29087");
        if (!random(5)) rect(s,x+w-5,y+3,2,26,"#af5e94");
        x+=w+random(8);
      }
    }
    for(let i=0;i<6;i++){
      const x=144*i, red=i===0||i===5;
      rect(t,x,13,144,26,"#0b1124");
      rect(t,x+2,4,140,37,"#172136");
      rect(t,x+8,1,128,4,"#43435d");
      rect(t,x+3,5,138,2,"#77718a");
      rect(t,x+3,30,138,5,red?"#a74657":"#6b334e");
      rect(t,x+4,31,136,1,"#da7568");
      for (const a of [x+8,x+110]) rect(t,a,41,25,6,"#0d162a");
      for (const a of [x+17,x+99]) rect(t,a,0,25,3,"#242b43");
      for(let j=0;j<7;j++){
        const a=x+8+j*19;
        rect(t,a-2,10,18,j===3?29:17,"#080f26");
        shaded(t,a,12,14,12,"#b68974","#eac181");
        rect(t,a,12,14,2,"#fbd79a");
        if (random(3)) {
          const u=a+2+random(6);
          rect(t,u,17,4,4,"#53435a");rect(t,u-1,21,7,4,"#42384b");
        }
        if(j===3) rect(t,a+6,11,2,27,"#162337");
      }
    }
    rect(t,2,26,6,3,"#ff5559");
    rect(t,854,21,8,5,"#ffe9af");
    return {sky,train};
  }

  function drawTrain(c,art,t,cameraX) {
    c.save();
    c.beginPath(); c.rect(42,65,972,112); c.clip();
    c.drawImage(art.sky,Math.round(cameraX*.24)-75,64);
    const x=Math.round((t*194+1200)%2520-960+cameraX*.1);
    c.drawImage(art.train,x,124);
    rect(c,42,169,972,5,"#0c1227");
    rect(c,42,170,972,1,"#687b99");
    shaded(c,42,65,972,112,"#0d16376b","#14224644");
    for (let i=0;i<66;i++) {
      const a=42+((i*167-Math.floor(t*21)+9720)%972+972)%972;
      const b=65+(i*79+Math.floor(t*148))%112;
      rect(c,a,b,1,6,"#acdafa35");
    }
    c.restore();
  }

  function drawCircuit(c,room,t) {
    const circuit=room.stage.dock.circuit;
    if(!circuit) return;
    const {nodes,padX,padY,fired,delay}=circuit;
    const ready=!room.cleared && delay===null;
    const box=(...args)=>rect(c,...args);
    const amber="#ffcc59";
    let prev={x:padX,y:padY-4};
    nodes.forEach(({x,y},i)=>{
      const live=!room.cleared && i>=fired;
      const armed=live && delay!==null && i===fired;
      const mid=prev.x+Math.floor((x-prev.x)*.52);
      const color=armed?"#fff0ad":live?"#b36e3a":"#484056";
      for (const [size,paint] of [[5,ink],[2,color]]) {
        c.beginPath();
        c.moveTo(prev.x,prev.y); c.lineTo(mid,prev.y);
        c.lineTo(mid,y+8); c.lineTo(x,y+8);
        c.lineWidth=size; c.strokeStyle=paint; c.stroke();
      }
      prev={x,y:y+8};
      box(x-12,y+12,24,5,ink);
      if(!live) {
        box(x-7,y+8,14,5,"#544350");box(x-5,y+6,6,2,"#a15642");
        return;
      }
      box(x-10,y-12,20,26,ink);
      box(x-8,y-10,16,22,"#912b33");
      box(x-6,y-9,4,20,"#e55931");box(x+5,y-9,2,20,"#642637");
      for(const a of [y-10,y+7]){
        box(x-10,a,20,4,"#322537");box(x-9,a,18,2,armed?"#fff7cc":amber);
      }
      box(x-5,y-5,10,11,"#391829");
      box(x,y-4,3,4,amber);box(x-2,y-1,5,3,amber);box(x-2,y+1,2,4,amber);
      if (armed) halo(c,x,y,50,"#ff9129ab");
    });
    box(padX-32,padY-5,64,6,ink);
    box(padX-30,padY-4,60,4,ready?amber:"#625363");
    if (ready) {
      for(let j=-24;j<=24;j+=12) box(padX+j,padY-4,4,4,"#824c28");
      const y=padY-20+Math.round(Math.sin(t*4)*2);
      for(let j=0;j<5;j++){
        box(padX-9+j*2,y+j*2,4,3,amber);
        box(padX+6-j*2,y+j*2,4,3,amber);
      }
    }
  }

  // The alley opens onto the skyline. Keep the lower firing lane dark and
  // reserve horizontal highlights for the actual walkable platforms.
  function drawAlley(c,room) {
    const {width:w,ground:h}=room.stage, roll=artRng(room.skylineSeed);
    const box=(...args)=>rect(c,...args);
    shaded(c,0,0,w,h,"#101737","#68517d");
    halo(c,476,158,174,"#db7eb04d");
    for (let j=0;j<3;j++) {
      for (let x=0;x<w;) {
        const y=54+j*86+roll(88), span=25+j*13+roll(38);
        const shade=["#39345b","#202445","#111930"][j];
        box(x,y,span,h-y,shade);
        box(x+4,y-7,span/2,8,shade);
        box(x+6,y-31,2,30,shade);
        if(!roll(3)) box(x+6,y-32,2,2,"#ff879a");
        for(let a=x+4;a<x+span-4;a+=7) for(let b=y+5;b<h-62;b+=10)
          if(!roll(4))box(a,b,3,4,roll(4)?"#6395b07a":"#ffc88c93");
        if(!roll(3)) box(x+span-6,y+2,2,50,roll(2)?"#60b7ce":"#bd679c");
        x+=span+roll(7);
      }
    }
    for(const right of [false,true]) {
      c.save();
      if(right){c.translate(w,0);c.scale(-1,1);}
      const glow=right?"#68d9da":"#eb839c";
      const edge=right?189:151;
      box(0,0,edge,h,"#10162c");
      for(let y=0;y<h;y+=8) for(let x=(y%16)-10;x<edge-18;x+=19)
        box(x,y,18,7,roll(3)?"#151e35":"#1b233c");
      for(let y=31;y<h-80;y+=89) {
        box(38,y,81,58,ink);
        for(let x=42;x<118;x+=19) {
          shaded(c,x,y+3,16,46,roll(3)?"#28334b":"#975965","#1a1d34");
          box(x,y+17,16,3,ink);
        }
        box(30,y+56,97,6,"#293149");
        for(let x=34;x<127;x+=7) box(x,y+33,2,23,ink);
        box(30,y+31,97,3,ink);
      }
      box(edge-17,0,11,h,ink);
      box(edge-14,0,3,h,"#404662");
      for(let y=17;y<h;y+=49)box(edge-19,y,15,4,"#303850");
      const sy=right?104:166;
      box(edge,sy,35,4,ink);box(edge,sy+67,35,4,ink);
      box(edge+4,sy-6,28,83,ink);
      halo(c,edge+18,sy+36,89,glow+"38");
      for(let k=0;k<3;k++){
        const y=sy+4+k*22;
        box(edge+10,y,16,14,glow);box(edge+12,y+2,12,10,"#2b233f");
        box(edge+12,y+6,12,2,glow);box(edge+17,y+2,2,10,glow);
      }
      c.restore();
    }
    for(const [y,sag] of [[16,85],[30,79],[16,156]]) {
      c.strokeStyle="#10162b";c.lineWidth=2;
      c.beginPath();c.moveTo(0,y);c.quadraticCurveTo(w*.47,sag,w,y+27);c.stroke();
    }
    shaded(c,0,h-124,w,124,"#080e2000","#090e20");
    for(let i=0;i<180;i++){
      const x=roll(w);
      box(x,h-18+roll(18),3+roll(14),1,x<w/2?"#d185ac47":"#83cce644");
    }
  }

  function build(room,groundAt) {
    const s=room.stage, W=s.width, Y=s.ground;
    const warm=s.kitchen || s.canopy;
    const layer=document.createElement("canvas");
    layer.width=W; layer.height=Y+48;
    const c=layer.getContext("2d");
    const roll=artRng(room.skylineSeed);
    const box=(...args)=>rect(c,...args);
    const palette={
      reactor:["#d69369","#ffd49a","#653e42","#955442","#613c47"],
      cryo:["#9ad8ed","#e2fbff","#476182","#507b99","#294862"],
      lust:["#e6ab8a","#ffdeaa","#81294b","#b34c60","#79344a"],
      envy:["#8cd2c2","#c0fff3","#2c5459","#497b72","#2a5251"],
      astral:["#deb778","#fff0a7","#69506b","#996947","#584064"]
    }[s.sector];
    const [edge,chip]=palette || (s.banks
      ? (warm?["#b99589","#e5b99c"]:["#7d98b5","#b4cedb"])
      : (warm?["#cab29a","#ffddaa"]:["#99bcc9","#d5f2f5"]));
    const steel=palette?palette.slice(2):warm?["#544255","#654a50","#52404c"]:["#3e5065","#32455e","#45556a"];

    let backdrop;
    if(room.lesson==="intro" && !room.stage.sector) drawAlley(c,room);
    else if(s.shaft && s.sector) {
      // The animated lift travels behind the walkable landings.
      backdrop=document.createElement("canvas");
      backdrop.width=W; backdrop.height=Y;
      drawInterior(backdrop.getContext("2d"),room);
    } else if(s.banks || s.sector) drawInterior(c, room);

    // Wet stone coping. Chips break the highlight rather than tracing a
    // continuous line around every face.
    function cap(x,y,w) {
      for(let i=0; i<w;) {
        const a=x+i, n=Math.min(w-i,16+roll(21));
        box(a,y,n,14,ink);
        if(n>=4){
          shaded(c,a+1,y+1,n-2,11,steel[roll(3)],"#111829");
          box(a+1,y,n-2,2,edge);
          box(a+2,y+2,n-3,1,"#ffffff45");
          box(a+1,y+3,1,6,"#9ab9ce55");
          box(a+2,y+10,n-4,1,"#03061988");
          if(n>9){
            const k=a+3+roll(n-7);
            box(k,y,2,1,"#131c30");
            box(k+1,y+1,1,2,"#202638");
            box(a+2+roll(n-7),y,4,1,chip);
            for(let j=0;j<5;j++)box(a+2+roll(n-6),y+4+roll(6),1+roll(3),1,roll(2)?"#090b2270":"#eee1da2e");
          }
        }
        i+=n;
      }
    }

    // Worn retaining walls. The occlusion below the rim and the staggered
    // bond continue across steps, even where a landing meets the main street.
    const core=s.banks?"#030719":ink;
    box(0,Y,W,48,core);
    const lips=[];
    for(let x=22;x<W-22;){
      const y=groundAt(x);
      let end=x+1;
      while(end<W-22 && groundAt(end)===y)end++;
      lips.push({x,y,w:end-x});
      box(x,y,end-x,Y+48-y,core);
      x=end;
    }
    const top=Math.min(...lips.map(p=>p.y));
    // Clip one staggered brick pattern to the whole silhouette, so mortar
    // joins across risers without querying ground collision for every pixel.
    c.save(); c.beginPath();
    for (const {x,y,w} of lips) c.rect(x,y+12,w,s.banks?26:56);
    c.clip();
    for(let y=Y+38;y>top;y-=12) {
      for(let x=y%24===8?-9:4;x<W;x+=25) {
        box(x,y,24,11,warm?"#261f2c":"#141e32");
        box(x,y,23,1,"#54678255");box(x,y,1,9,"#48658344");
        for(let i=0;i<4;i++)box(x+roll(21),y+roll(10),1+roll(3),2,"#04071290");
      }
    }
    c.restore();
    for(const {x,y,w} of lips) {
      if(s.banks){
        shaded(c,x,y+12,w,26,"#03071988","#030719");
      }else{
        shaded(c,x,y+12,w,26,"#030717b8","#03071700");
        shaded(c,x,y+24,w,44,"#060b1800",ink);
      }
      cap(x,y,w);
      for(let i=7;i<w-6;i+=13+roll(17)){
        box(x+i,y+12,2,roll(14)+2,"#01040caf");
        box(x+i+2,y+13,1,roll(8), "#7e765b55");
      }
    }
    for(const right of [false,true]){
      const x=right?W-22:0;
      box(x,0,22,Y+48,ink);
      c.save();
      if(right){c.translate(W,0);c.scale(-1,1)}
      for(let y=-8;y<Y+30;y+=26){
        const d=19+roll(4);
        box(2,y,d-2,24,"#1d283e");box(4,y+1,d-6,1,"#34475e");
        box(d-3,y+1,3,21,"#42566a");box(d-1,y+2,1,roll(12)+5,"#839aab");
        for(let j=0;j<7;j++)box(5+roll(11),y+roll(22),2,2,"#0c102555");
      }
      if(s.banks) {
        const shade=c.createLinearGradient(0,0,18,0);
        shade.addColorStop(0,"#030719");shade.addColorStop(1,"#03071900");
        box(0,0,18,Y+48,shade);
      }
      c.restore();
    }

    // Heavy load-bearing roof, open grating on the one-way platforms.
    if(s.dock){
      const {x,y,w}=s.dock;
      shaded(c,x,y+8,w,64,"#070a19","#24263b");
      for(let a=x+3;a<x+w-6;a+=12){
        box(a,y+16,7,52,"#040b1a88");box(a+7,y+16,1,52,"#4853678c");
        box(a+8,y+17,2,roll(28),"#85433540");
      }
      box(x+3,y+63,w-6,7,"#0a1220");
      for(const a of [x+6,x+w-12]){
        box(a,y+8,6,62,"#1c3044");box(a+2,y+10,1,54,"#53616a");
        box(a-2,y+61,10,9,"#263348");
      }
      box(x+84,y+16,66,5,ink);box(x+92,y+18,50,2,"#ffe4ac");
      halo(c,x+117,y+20,62,"#ffab4359");
    }
    for(const p of room.platforms){
      if (p === s.shutter) continue;
      const {x,y,w}=p;
      const bridge=s.bridges.some(b=>b.x===x && b.y===y);
      shaded(c,x-4,y+5,w+8,30,"#030714bf","#070b1500");
      if(p.solid){
        if (p.h>14) {
          box(x,y,w,p.h,ink);
          for(let a=x+2;a<x+w-16;a+=18) {
            box(a,y+14,16,p.h-2-14,"#202d44");
            box(a+1,y+p.h-3,14,2,"#435971");
          }
        }
        cap(x,y,w);
        continue;
      }
      if((s.banks || s.sector) && !bridge){
        // Short mounting brackets recede into the wall below each grate.
        for(const a of [x+7,x+w-11]){
          const dir=a<x+w/2?1:-1;
          for(let j=0;j<8;j++)box(a+dir*2*j,y+24-j*2,5,3,"#0a122b91");
          box(a,y+9,4,18,"#0d142a");
          box(a+1,y+23,2,2,"#404659");
        }
      }
      if(!s.canopy && y<=200 && w>150 && !bridge){
        for(const u of [x+13,x+w-13]){
          if(room.doors.U && Math.abs(u-W/2)<21)continue;
          for(let j=0;j<y;j+=8){
            box(u-2,j,5,6,"#080e1e");box(u-1,j+1,2,4,"#455367");
            box(u,j+3,2,5,"#060d1c");box(u+1,j+4,1,3,"#48516a");
          }
        }
      }
      box(x-1,y,w+2,11,ink);
      box(x,y+2,w,6,steel[0]);
      box(x+1,y+4,w-2,4,"#151b2b");
      for(let a=x+4;a<x+w-6;a+=9){
        box(a,y+4,5,4,"#060c1d");box(a+5,y+4,1,4,steel[1]);
        box(a,y+8,4,1,"#475066");
      }
      for(let a=x;a<x+w;){
        const n=Math.min(w+x-a,19+roll(28));
        box(a,y,n,2,bridge?"#7adfc9":edge);
        box(a,y,1,3,"#101929");
        if(n>6)box(a+2,y,roll(n-4),1,chip);
        a+=n;
      }
      for(const a of [x+3,x+w-16]){
        box(a,y+2,13,10,ink);box(a+1,y+3,11,7,steel[1]);
        box(a+2,y+4,9,2,"#161f30");box(a+3,y+4,2,1,edge);
        box(a+2,y+9,9,2,bridge?"#66ebd6":"#bb8559");
        box(a+3,y+12,7,3,ink);
      }
      if(s.sector && !bridge){
        for(let j=19;j<w-18;j+=18){
          if(s.sector==="cryo"){
            const h=5+roll(11);
            box(x+j,y+10,5,h/2,"#6096bd");box(x+j+1,y+10,2,h,"#8ec6dd");
          } else if(s.sector==="lust"){
            box(x+j-7,y+10,16,6,"#882347");box(x+j-4,y+16,10,2,"#bd5557");
            box(x+j,y+18,2,4,"#ecaf62");
          } else if(s.sector==="reactor"){
            box(x+j-5,y+10,12,4,"#642d32");box(x+j-3,y+11,8,1,"#df7736");
          } else {
            for(let b=0;b<4;b++)box(x+j-4+b,y+10+b*2,8-b*2,2,steel[1]);
          }
        }
      }
      if(!bridge && w>100){
        for(let j=0;j<4;j++){
          const a=x+21+roll(w-43);
          box(a,y+10,1,roll(9)+3,"#070b19d9");box(a+1,y+10,2,roll(5)+2,"#201e2d");
        }
      }
    }
    if (s.shutter && s.powered) shutter(c,s.shutter);
    // Work lights follow the height of each landing.
    for(const right of [false,true]){
      const wall=right?W-22:22, dir=right?-1:1;
      const x=wall+dir*13, floor=groundAt(x), y=floor-108;
      const color=warm?"#ff7540":"#ffb15c";
      box(Math.min(wall,x),y-11,15,4,ink);
      box(wall-3,y-19,7,32,"#121627");
      box(wall-2,y-17,5,27,"#48404b");
      halo(c,x,y,88,color+"54");
      box(x-8,y-10,16,21,ink);
      box(x-6,y-8,12,15,"#a6512f");
      box(x-4,y-7,8,13,"#ffce81");box(x-2,y-5,4,9,"#fff9c1");
      box(x-8,y-2,16,2,"#6e422b");box(x-9,y-11,18,3,"#a6744c");
      box(x-5,y+9,10,4,"#473543");
      c.save();c.globalCompositeOperation="lighter";
      halo(c,x,y,42,color+"61"); halo(c,x,y,21,"#ff91334c");
      halo(c,x+dir*14,floor-14,67,color+"25");
      for(let j=0;j<16;j++){
        const a=x+dir*roll(60);
        box(a,floor+roll(4),roll(8)+1,1,"#ffb3636e");
      }
      c.restore();
    }
    return {layer,backdrop,rail:s.dock ? railYard(room) : null,powered:s.powered};
  }

  function terrain(ctx,room,groundAt,drawLift,t=0,cameraX=0){
    let art=cache.get(room);
    if(!art || art.powered!==room.stage.powered) {
      art=build(room,groundAt);
      cache.set(room,art);
    }
    if(art.backdrop) {
      ctx.drawImage(art.backdrop,0,0);
      drawLift(room.movers.find(m=>m.lift));
    }
    if(art.rail) drawTrain(ctx,art.rail,t,cameraX);
    ctx.drawImage(art.layer,0,0);
    if(room.lesson==="intro" && !room.stage.sector) {
      for(let i=0;i<115;i++) {
        const y=(i*193+t*(i%2?184:242))%369;
        const x=205+(i*137)%398-y*.09;
        rect(ctx,x,y,1,4+i%5,"#a0ddff36");
      }
    }
    if(art.rail) {
      ctx.save();
      drawCircuit(ctx,room,t);
      ctx.restore();
    }
  }

  // An inset sliding shutter. Reserve saturated colors for lock state.
  function door(c,x,y,w,h,open){
    const l=x-w/2, tint=open?"#69ffcc":"#ff695f";
    rect(c,l-3,y-3,w+6,h+3,ink);
    rect(c,l-1,y-2,w+2,h+2,"#455267");
    rect(c,l+1,y,w-2,h,ink);
    if(!open){
      for(let j=4;j<h-1;j+=5){
        rect(c,l+3,y+j,w-6,4,"#2e3348");rect(c,l+3,y+j,w-6,1,"#505165");
      }
      rect(c,x-7,y+12,14,12,ink);
      rect(c,x-3,y+14,6,5,tint);rect(c,x-2,y+15,4,4,ink);
      rect(c,x-4,y+18,8,5,tint);rect(c,x-1,y+19,2,3,ink);
    }else{
      shaded(c,l+2,y+2,w-4,h-2,"#0d1727","#2c8c7b");
      for(const a of [l+2,l+w-4])rect(c,a,y+3,2,h-3,tint);
    }
    rect(c,l+3,y+1,w-6,2,tint);
    halo(c,x,y+3,open?44:30,open?"#4fffc665":"#ff482b4c");
  }
  function contact(c,player) {
    if(!player.onGround)return;
    const x=Math.round(player.x), y=Math.round(player.y);
    rect(c,x-14,y,28,2,"#0406186b");rect(c,x-9,y-1,18,3,"#030412a8");
  }

  function spring(c,{x,y},time) {
    // Keep the recognisable fabric stripes on the jump sign, but let them
    // wrap over the frame rather than covering the edge of the platform.
    rect(c,x-34,y-2,68,22,ink);
    for(let i=0;i<8;i++){
      const a=x-32+i*8;
      shaded(c,a,y+1,8,13,i%2?"#e35761":"#ffe5b7",i%2?"#872b47":"#b88263");
      rect(c,a+1,y+14,6,3,i%2?"#b53c52":"#e6b680");
      rect(c,a+1,y+1,6,2,i%2?"#ff9185":"#fffbe0");
    }
    rect(c,x-33,y+10,66,2,"#360f2b77");
    const top=y-9+Math.round(1.5*Math.sin(time*4));
    halo(c,x,y-5,32,"#4effdb47");
    for(const a of [x-14,x,x+14]) for(let i=0;i<5;i++){
      rect(c,a-i-1,top+i,3,2,"#9effe0");
      rect(c,a+i-1,top+i,3,2,"#9effe0");
    }
  }

  function crate(c,br) {
    const {x,y,w,h,panel}=br;
    rect(c,x-1,y-1,w+2,h+2,ink);
    // Stagger wood grain, iron bindings and the hazard paint.
    for(let i=0;i<4;i++){
      const top=y+1+Math.floor(i*h/4);
      shaded(c,x+2,top,w-4,Math.floor(h/4)-1,"#a35d39","#4b2b30");
      rect(c,x+3,top,w-6,1,"#d4975b");
      rect(c,x+11+i%2*7,top+4,12,1,"#522e28");
      rect(c,x+15-i*2,top+6,8,1,"#dd956044");
    }
    for(const a of [x,x+w-8]){
      rect(c,a,y,8,h,"#131527");rect(c,a+1,y+1,6,h-2,"#303344");
      if(panel)for(let j=0;j<4;j++)for(let i=0;i<8;i++)
        rect(c,a+i,y+7+j*12-Math.floor(i/2),1,5,"#ffd063");
      for(const dy of [2,h-5])rect(c,a+3,y+dy,2,2,"#b4af95");
    }
    if(!panel){
      halo(c,x+w/2,y+22,40,"#ffc35058");
      rect(c,x+14,y+14,16,17,"#49282a");
      rect(c,x+16,y+15,12,14,"#ffc448");rect(c,x+19,y+16,6,2,"#fff3a7");
      if(br.loot==="key") {
        rect(c,x+18,y+17,8,6,ink);rect(c,x+20,y+19,4,2,"#ffcf64");
        rect(c,x+21,y+22,2,6,ink);rect(c,x+22,y+25,4,2,ink);
      } else rect(c,x+21,y+18,2,8,"#a76b2e");
    }
    if(br.hp<br.maxHp){
      rect(c,x+5,y+2,w-10,4,ink);
      rect(c,x+6,y+3,Math.round((w-12)*br.hp/br.maxHp),2,"#ffca67");
      for(let j=0;j<12;j++)rect(c,x+10+j+Math.floor(j/4)*2,y+9+j*3,3,4,"#1e1222");
    }
  }

  function shutter(c,deck) {
    const {x,y,w}=deck;
    // Closed slats stay behind the actor. The projecting steel lip is walkable.
    rect(c,x+18,116,w-24,108,ink);
    for (let j=118;j<220;j+=8) {
      const top=j<y?"#755157":"#533d4b";
      shaded(c,x+21,j,w-30,7,top,"#2a2338");
      rect(c,x+22,j,w-33,1,"#ffb38944");
    }
    rect(c,x+18,y+12,w-24,5,"#0b0c2399");
    rect(c,x+w-8,y,9,72,ink);
    rect(c,x+w-6,y,5,70,"#76434a");
    for(let j=12;j<70;j+=12) rect(c,x+w-5,y+j,3,6,"#fdba6c");
    rect(c,x,y,w,13,ink);
    rect(c,x+1,y,w-2,2,"#f6b47a");
    for(let a=x+4;a<x+w-12;a+=16) for(let i=0;i<6;i++)
      rect(c,a+5-i,y+3+i,7,1,"#bc663a");
    for (const a of [x+2,x+w-8]) rect(c,a,y+3,6,7,"#81e7d2");
  }

  function lever(c,x,y,closed) {
    const color=closed?"#77ffcd":"#ffb35e";
    rect(c,x-10,y-23,20,24,ink);
    rect(c,x-8,y-21,16,19,"#504051");
    rect(c,x-3,y-19,6,15,ink);
    const h=closed?y-8:y-19;
    rect(c,x-8,h-2,16,6,ink);
    rect(c,x-6,h,12,3,color);
    halo(c,x,h,24,color+"44");
  }

  function meal(c,x,y,time) {
    halo(c,x,y-10,28,"#ff934850");
    for(let j=0;j<3;j++){
      const rise=(time*8+j*4)%12;
      rect(c,x-6+j*6+Math.sin(time*3+j),y-14-rise,2,4,"#fff1ce99");
    }
    rect(c,x-13,y-12,26,6,ink);
    rect(c,x-10,y-10,20,7,"#df5a3c");
    rect(c,x-11,y-11,22,3,"#ffdb90");
    rect(c,x-6,y-3,12,3,"#bb8066");
    rect(c,x-2,y-8,4,4,"#fff4c2");
  }

  function locker(c,x,y,open) {
    rect(c,x-17,y-44,34,44,ink);
    rect(c,x-15,y-42,30,40,"#54414b");
    shaded(c,x-13,y-41,26,38,open?"#0b1525":"#ac6944","#241b30");
    for(let i=0;i<3;i++)rect(c,x-9,y-38+i*4,18,2,ink);
    rect(c,x-13,y-43,26,2,open?"#69ffcb":"#ffd573");
    if(open){
      rect(c,x+10,y-40,5,38,"#a17357");
      rect(c,x-10,y-7,19,2,"#536872");
    } else {
      rect(c,x-7,y-23,14,16,ink);
      rect(c,x-5,y-21,10,12,"#ffcf67");
      rect(c,x-2,y-19,4,4,ink);rect(c,x-1,y-16,2,5,ink);
      halo(c,x,y-15,29,"#ffad323e");
    }
  }

  function stand(c,x,y,used) {
    rect(c,x-21,y-40,42,40,ink);
    rect(c,x-18,y-35,36,20,"#274255");
    if(!used){
      halo(c,x,y-23,31,"#63fdd968");
      rect(c,x-5,y-32,10,16,"#7bc6ce");
      rect(c,x-7,y-28,14,10,"#94fff0");
      rect(c,x-4,y-31,5,6,"#f7fff4");rect(c,x+2,y-24,4,4,"#679dc1");
    }
    rect(c,x-20,y-14,40,12,"#663046");
    rect(c,x-8,y-11,16,4,ink);
    for(let i=0;i<6;i++)rect(c,x-21+i*7,y-41,7,7,i%2?"#c84859":"#fbc78d");
  }

  function lantern(c,x,y) {
    halo(c,x,y,62,"#ff512474");
    rect(c,x-2,y-29,4,18,ink);rect(c,x-8,y-18,16,39,"#3b1d28");
    rect(c,x-11,y-13,22,28,"#96283a");rect(c,x-9,y-15,18,32,"#e34434");
    rect(c,x-6,y-14,12,29,"#ff8f41");rect(c,x-3,y-12,6,26,"#ffcc65");
    for(let i=-9;i<=12;i+=6)rect(c,x-11,y+i,22,1,"#83202e99");
    rect(c,x-6,y+18,12,2,"#e39a53");rect(c,x-2,y+20,4,9,"#cf5146");
    halo(c,x,y,29,"#ff8a353f");
  }
  // Bright silhouettes match the floor mechanic. Only a nearby, actionable
  // object needs a text prompt. The spotlight meter fills at the player's feet.
  function landmark(c,p,stage,time) {
    const {x,y}=p;
    const box=(a,b,w,h,col)=>rect(c,x+a,y+b,w,h,col);
    if(p.kind==="spotlight"){
      if(p.used)return;
      const beam=c.createLinearGradient(x,y-134,x,y);
      beam.addColorStop(0,"#ffc66120");beam.addColorStop(1,"#ffdb825c");
      for(let j=0;j<128;j+=2){
        const w=6+Math.floor(j/6);
        box(-w,j-128,2*w,2,beam);
      }
      box(-11,-142,22,12,ink);box(-8,-140,16,8,"#97404d");
      box(-6,-132,12,5,"#fff5ae");
      box(-28,-6,56,6,ink);box(-26,-4,52,3,"#b37855");
      box(-26,-4,Math.ceil(52*(p.hold||0)),3,"#fff27e");
      for(let j=-6;j<=6;j+=2){
        const w=1+Math.round(7*Math.pow(1-Math.abs(j)/6,2));
        box(-w,-22+j,2*w,2,"#fff3ad");
      }
      return;
    }
    if(p.kind==="iceEgg" && p.used)return;
    const ready=p.ready || (p.kind==="vault" && stage.rings.every(r=>r.used));
    const pulse=Math.round(Math.sin(time*4)*2);
    const color=p.used?"#716878":p.kind==="valve"?"#ff8a49":p.kind==="iceEgg"?"#86edff":
      ready?"#ffde6c":p.kind==="vault"?"#d5a6ff":"#69ffbb";
    if(!p.used)halo(c,x,y-18,40+pulse,color+"47");
    if(p.kind==="valve"){
      box(-8,-22,16,22,ink);box(-5,-20,10,18,"#984535");box(-3,-20,3,18,"#efb171");
      for(const [r,col] of [[16,ink],[13,color],[10,"#4a2635"]]){
        for(let j=-r;j<=r;j+=2){
          const w=Math.round(Math.sqrt(r*r-j*j));
          box(-w,-23+j,2*w,2,col);
        }
      }
      box(-12,-24,24,3,color);box(-2,-35,4,24,color);
      box(-4,-27,8,8,ink);box(-2,-25,4,4,"#f9da8a");
      if(!p.used)box(6,-34,4,4,"#fff6bf");
    } else if(p.kind==="iceEgg"){
      for(let i=-12;i<=12;i+=2) {
        const w=13-Math.abs(i)*.5;
        box(-w,-16+i,w*2,2,ink);box(2-w,-16+i,w*2-4,2,color);
      }
      box(-7,-21,14,12,"#f1fdff");box(-4,-25,8,20,"#fff9cc");
      box(-3,-15,4,4,"#f48778");box(3,-19,3,3,"#eb8470");
      box(-23,-4,46,4,"#e8ffff");box(-21,0,42,3,"#ffce61");
    } else {
      const mirror=p.kind==="mirrorBox";
      box(-19,-27,38,27,ink);box(-16,-24,32,21,mirror?"#185058":"#574071");
      for(const a of [-16,12])box(a,-24,4,21,color);
      box(-17,-18,34,4,ink);box(-17,-18,34,2,color);
      box(-14,-25,28,2,color);
      if(!p.used){
        box(-7,-21,14,15,ink);
        if(ready) {
          for(let i=-5;i<=5;i++)box(-6+Math.abs(i),i-14,12-2*Math.abs(i),1,color);
          box(-2,-16,3,3,"#fff6d4");
        } else {
          box(-5,-15,10,7,color);box(-4,-20,8,6,color);box(-2,-18,4,3,ink);
          box(-1,-13,2,3,ink);
        }
        if(!mirror)stage.rings.forEach((r,i)=>box(-10+12*i,-30,8,4,r.used?"#fff197":"#7b6786"));
      }
    }
  }

  return {landmark,terrain,door,contact,spring,crate,lantern,lever,meal,locker,stand};
})();
