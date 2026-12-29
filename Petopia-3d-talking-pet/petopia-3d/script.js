import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const canvas = document.querySelector("#game-canvas");
const wrap = document.querySelector("#scene-wrap");
const loading = document.querySelector("#scene-loading");
const scene = new THREE.Scene();
scene.background = new THREE.Color("#f4e5df");
scene.fog = new THREE.Fog("#f4e5df", 13, 27);

const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
camera.position.set(0, 5.4, 12.7);
camera.lookAt(0, 1.45, 0);

const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:false});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

scene.add(new THREE.HemisphereLight(0xfff3e9, 0x9b8794, 2.1));
const sun = new THREE.DirectionalLight(0xffe5cc, 3.1);
sun.position.set(-4, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-9; sun.shadow.camera.right=9; sun.shadow.camera.top=9; sun.shadow.camera.bottom=-9;
scene.add(sun);
const fill = new THREE.PointLight(0xd9c7ff, 24, 16); fill.position.set(5,4,4); scene.add(fill);

const mat = (color, rough=.82, metal=0) => new THREE.MeshStandardMaterial({color, roughness:rough, metalness:metal});
const mats = {
  cream:mat("#fff5e9"), wood:mat("#c99570"), woodLight:mat("#e0b58f"), pink:mat("#efb2bd"),
  dark:mat("#574958"), white:mat("#fffaf4"), green:mat("#9fbd91"), leaf:mat("#77a77e"),
  blue:mat("#a8c9d4"), lavender:mat("#b7a8d2"), yellow:mat("#f4d18d"), water: new THREE.MeshStandardMaterial({color:"#a8dfe5",roughness:.25,transparent:true,opacity:.82})
};

const floor = new THREE.Mesh(new THREE.PlaneGeometry(30,30), mat("#ead6c9"));
floor.rotation.x=-Math.PI/2; floor.position.y=-.03; floor.receiveShadow=true; scene.add(floor);
const roomGroup = new THREE.Group(); scene.add(roomGroup);
const petRoot = new THREE.Group(); scene.add(petRoot);
let pet = null, room = "home", action = "idle", actionTime = 0, actionDuration = 0;
let ball = null, bowl = null, food = null, tub = null, bed = null, bubbles=[];
let coins = 120, soundOn = true;
let stats = {hunger:78,energy:82,clean:90,happy:92};
let petType="cat", petColor="#d99b70", petName="Milo";
let lastTime=0, bubbleTimer=0, walkTarget=0, blinkTimer=0, isBlink=false;
const clock = new THREE.Clock();

function mesh(geometry, material, parent, x=0,y=0,z=0) {
  const m = new THREE.Mesh(geometry, material); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; parent.add(m); return m;
}
function sphere(parent, material, pos, scale) {
  const m=mesh(new THREE.SphereGeometry(1,28,20),material,parent,...pos); m.scale.set(...scale); return m;
}
function box(parent, material, pos, size, radius=0) {
  const m=mesh(new THREE.BoxGeometry(...size),material,parent,...pos); return m;
}
function cylinder(parent, material, pos, r1,r2,h,segments=24) {
  return mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material,parent,...pos);
}
function makeEyes(head, dark) {
  const eyeMat=mat("#493d42",.35), shine=mat("#ffffff",.2);
  const eyes=[];
  [-.32,.32].forEach(x=>{
    const e=sphere(head,eyeMat,[x,.05,.47],[.105,.145,.065]); eyes.push(e);
    sphere(head,shine,[x-.025,.105,.523],[.033,.04,.018]);
  });
  return eyes;
}
function createPet(type,color) {
  petRoot.clear(); petRoot.position.set(0,0,0);
  const fur=mat(color), pale=mat("#fff0df"), inner=mat("#d88f9e"), dark=mat("#4a3e47"), nose=mat("#8e5f68");
  const rig={group:new THREE.Group(), limbs:[], eyes:[], tail:null, head:null, mouth:null, ears:[], fur, pale};
  petRoot.add(rig.group);
  const g=rig.group;
  // Body and neck
  sphere(g,fur,[0,1.0,0],[.68,.78,.48]);
  sphere(g,pale,[0,.78,.435],[.42,.48,.09]);
  sphere(g,fur,[0,1.92,.02],[.63,.58,.51]); rig.head=g.children[g.children.length-1];
  // cheeks and muzzle
  sphere(rig.head,pale,[-.16,-.17,.43],[.22,.16,.13]);
  sphere(rig.head,pale,[.16,-.17,.43],[.22,.16,.13]);
  const noseMesh=sphere(rig.head,nose,[0,-.08,.565],[.075,.055,.04]);
  // smile curve
  const smileMat=mat("#76545b");
  const smileGeo=new THREE.TorusGeometry(.105,.012,8,24,Math.PI);
  const smile=mesh(smileGeo,smileMat,rig.head,[0,-.24,.54]); smile.rotation.z=Math.PI;
  rig.mouth=smile;
  rig.eyes=makeEyes(rig.head,dark);
  // ears vary by species
  if(type==="cat" || type==="fox") {
    [-1,1].forEach(s=>{
      const ear=sphere(g,fur,[s*.43,2.48,.01],[.23,.39,.16]); ear.rotation.z=-s*.34; rig.ears.push(ear);
      const innerEar=sphere(g,inner,[s*.43,2.49,.145],[.115,.23,.045]); innerEar.rotation.z=-s*.34;
    });
  } else if(type==="bunny") {
    [-1,1].forEach((s,i)=>{
      const ear=sphere(g,fur,[s*.28,2.65,-.02],[.18,.62,.13]); ear.rotation.z=-s*.18; rig.ears.push(ear);
      const ie=sphere(g,inner,[s*.28,2.67,.105],[.085,.45,.035]); ie.rotation.z=-s*.18;
    });
  } else if(type==="dog") {
    [-1,1].forEach(s=>{
      const ear=sphere(g,fur,[s*.55,1.98,-.02],[.2,.38,.17]); ear.rotation.z=s*.55; rig.ears.push(ear);
    });
    sphere(rig.head,mat("#fff8ed"),[0,-.22,.49],[.3,.22,.15]);
  } else {
    [-1,1].forEach(s=>{
      const ear=sphere(g,mat("#29292c"),[s*.42,2.4,.02],[.24,.28,.17]); rig.ears.push(ear);
    });
    sphere(rig.head,mat("#252529"),[-.28,.03,.48],[.19,.22,.08]);
    sphere(rig.head,mat("#252529"),[.28,.03,.48],[.19,.22,.08]);
    // redraw panda eyes
    rig.eyes.forEach(e=>e.material=mat("#222226"));
  }
  // arms and legs, pivoted
  [-1,1].forEach(s=>{
    const arm=new THREE.Group(); arm.position.set(s*.53,1.37,0); g.add(arm);
    sphere(arm,fur,[s*.08,-.28,.02],[.19,.38,.2]); sphere(arm,pale,[s*.08,-.52,.08],[.17,.14,.18]); rig.limbs.push({part:arm,kind:"arm",side:s});
    const leg=new THREE.Group(); leg.position.set(s*.35,.49,.02); g.add(leg);
    sphere(leg,fur,[0,-.13,.04],[.23,.35,.23]); sphere(leg,pale,[0,-.31,.19],[.25,.14,.28]); rig.limbs.push({part:leg,kind:"leg",side:s});
  });
  // tail
  const tailPivot=new THREE.Group(); tailPivot.position.set(0,1.05,-.42); g.add(tailPivot);
  const tail=sphere(tailPivot,fur,[.12,.28,-.05],[.16,.48,.16]); tail.rotation.z=-.55;
  if(type==="dog") tail.scale.set(.13,.36,.13);
  rig.tail=tailPivot;
  // little collar
  const collar=cylinder(g,mat("#e9a2b2"),[0,1.48,.0],.48,.48,.12,32); collar.rotation.x=Math.PI/2; collar.scale.set(1,.28,1);
  return rig;
}

function clearRoom(){roomGroup.clear(); bubbles=[];ball=null;bowl=null;food=null;tub=null;bed=null;}
function addWall(color="#f3dfd9"){
  const wall=box(roomGroup,mat(color),[0,2.8,-2.8],[14,6,.25]); wall.receiveShadow=true;
  const trim=box(roomGroup,mat("#fff6ed"),[0,.12,-2.55],[14,.18,.35]);
}
function addPlant(x,z,scale=1){
  const pot=cylinder(roomGroup,mat("#d99f91"),[x,.25,z],.25,.32,.5);
  cylinder(roomGroup,mat("#b47e70"),[x,.5,z],.27,.27,.07);
  for(let i=0;i<5;i++){let leaf=sphere(roomGroup,mats.leaf,[x+Math.cos(i*1.25)*.22,.85+(i%2)*.16,z],[.13,.4,.1]);leaf.rotation.z=(i-2)*.28;}
}
function addWindow(){
  box(roomGroup,mat("#fff8f0"),[-3.4,3,-2.62],[2.4,1.9,.12]);
  box(roomGroup,mat("#b6d8df"),[-3.4,3,-2.53],[2.12,1.62,.06]);
  box(roomGroup,mat("#fff7ef"),[-3.4,3,-2.45],[.08,1.8,.12]);box(roomGroup,mat("#fff7ef"),[-3.4,3,-2.45],[2.3,.08,.12]);
}
function buildRoom(which){
  clearRoom(); room=which;
  const palettes={
    home:{wall:"#f3e3df",floor:"#ead6c9",caption:"Milo is having a lovely day",tag:"HOME · DAYTIME"},
    kitchen:{wall:"#f4e8d8",floor:"#e9d4bd",caption:"Something yummy is cooking!",tag:"KITCHEN · SNACK TIME"},
    play:{wall:"#e9e6f3",floor:"#d9d5e9",caption:"Let's make some happy memories!",tag:"PLAYROOM · GAME ON"},
    bath:{wall:"#dcebed",floor:"#cbdfe1",caption:"Splish splash, fresh and clean!",tag:"BATHROOM · BUBBLE TIME"},
    bed:{wall:"#e8e2f2",floor:"#d9d1e7",caption:"Sweet dreams, little one.",tag:"BEDROOM · GOOD NIGHT"},
    garden:{wall:"#dce9d7",floor:"#c7d8b9",caption:"Fresh air and sunshine!",tag:"GARDEN · OUTSIDE"}
  };
  const p=palettes[which]; scene.background.set(p.wall);scene.fog.color.set(p.wall);
  addWall(p.wall);
  const f=mesh(new THREE.PlaneGeometry(18,14),mat(p.floor),roomGroup,0,0,-.2);f.rotation.x=-Math.PI/2;f.position.y=0;f.receiveShadow=true;
  addWindow();
  if(which==="home"){
    // rug, couch, side table, picture frames, plant
    const rug=mesh(new THREE.CircleGeometry(2.7,64),mat("#e9bfc4"),roomGroup,0,.015,1.1);rug.rotation.x=-Math.PI/2;
    box(roomGroup,mat("#c99b91"),[-3,.65,-.2],[2.1,1.1,.8]);box(roomGroup,mat("#e8c0b8"),[-3,.98,.12],[2.2,.42,.85]);
    box(roomGroup,mat("#c89b78"),[2,.35,-.5],[1.15,.7,.8]);cylinder(roomGroup,mat("#fff3e7"),[2,.74,-.5],.45,.45,.08);
    addPlant(4,-1,1);
    box(roomGroup,mat("#fff8ef"),[2.6,2.7,-2.6],[1.3,1.1,.1]);box(roomGroup,mat("#e9b4be"),[2.6,2.7,-2.52],[1.05,.84,.05]);
  }
  if(which==="kitchen"){
    box(roomGroup,mat("#fff9f0"),[-3,.75,-1.2],[2.4,1.4,.75]);box(roomGroup,mat("#c89c7d"),[-3,1.48,-1.2],[2.5,.12,.82]);
    for(let i=0;i<3;i++){box(roomGroup,mat("#dfc7b2"),[-3.7+i*.7,1.08,-.78],[.48,.55,.06]);}
    bowl=mesh(new THREE.CylinderGeometry(.48,.32,.22,32,1,true),mat("#ed9eae"),roomGroup,[1.45,.16,.45]);bowl.rotation.x=0;
    cylinder(roomGroup,mat("#fff1e6"),[1.45,.05,.45],.33,.33,.07);
    sphere(roomGroup,mat("#d98e62"),[1.4,.31,.43],[.19,.11,.18]);
    addPlant(4,-1);
  }
  if(which==="play"){
    const rug=mesh(new THREE.CircleGeometry(2.9,64),mat("#c9c1e0"),roomGroup,0,.018,.9);rug.rotation.x=-Math.PI/2;
    // toy blocks
    box(roomGroup,mat("#efb3b8"),[-3,.28,.4],[.55,.55,.55]);box(roomGroup,mat("#f2d28e"),[-2.55,.22,.65],[.42,.42,.42]);
    ball=sphere(roomGroup,mat("#e99c75"),[2.3,.28,.8],[.27,.27,.27]);
    addPlant(4,-1);
  }
  if(which==="bath"){
    tub=mesh(new THREE.CylinderGeometry(1.15,1.05,.68,48,1,true),mat("#fff9f3"),roomGroup,[0,.35,.25]);tub.rotation.x=0;
    const water=mesh(new THREE.CylinderGeometry(1.04,1.02,.08,48),mats.water,roomGroup,[0,.48,.25]);
    for(let i=0;i<8;i++){const b=sphere(roomGroup,mat("#ffffff",.2),[(Math.random()-.5)*2,.55+Math.random()*.2,.25+(Math.random()-.5)*1.6],[.07,.07,.07]);b.userData.float=true;bubbles.push(b);}
    addPlant(4,-1);
  }
  if(which==="bed"){
    box(roomGroup,mat("#a994b7"),[0,.4,-.4],[3.4,.5,1.8]);box(roomGroup,mat("#f4dfe4"),[0,.7,.12],[3.3,.18,1.75]);
    box(roomGroup,mat("#fff3ef"),[-.95,.85,.25],[.9,.32,.65]);box(roomGroup,mat("#eab8c3"),[.8,.85,.25],[.9,.32,.65]);
    box(roomGroup,mat("#a994b7"),[0,1.05,-1.15],[3.4,1.1,.25]);
    for(let i=0;i<6;i++){const star=sphere(roomGroup,mat("#fff1bd"),[-4+i*1.5,3.8+(i%2)*.5,-2.55],[.045,.045,.025]);}
  }
  if(which==="garden"){
    // grass floor and stepping stones
    for(let i=0;i<7;i++){const stone=mesh(new THREE.CircleGeometry(.34,24),mat("#e7e1cf"),roomGroup, -3+i, .025, 1.6+(i%2)*.3);stone.rotation.x=-Math.PI/2;}
    for(let i=0;i<5;i++)addPlant(-4+i*2,-1.6,.9);
    // fence
    for(let i=0;i<9;i++){box(roomGroup,mat("#f7ead6"),[-5.3+i*1.3,.55,-2.1],[.12,1.1,.15]);}
    box(roomGroup,mat("#f7ead6"),[0,.8,-2.1],[11,.13,.18]);box(roomGroup,mat("#f7ead6"),[0,.35,-2.1],[11,.13,.18]);
    const sunBall=sphere(roomGroup,mat("#f5d68d"),[4,4,-2.3],[.55,.55,.12]);
  }
  document.querySelector("#scene-caption").textContent=p.caption;
  document.querySelector("#scene-tag").textContent=p.tag;
  document.querySelector("#room-title").innerHTML=({home:"Home sweet home",kitchen:"Yummy time",play:"Let's play!",bath:"Bubble bath",bed:"Dreamy bedroom",garden:"Garden adventures"}[which])+" <span>♡</span>";
  document.querySelector("#room-eyebrow").textContent=({home:"YOUR COZY SPACE",kitchen:"A LITTLE SOMETHING YUMMY",play:"PLAY, LAUGH, REPEAT",bath:"FRESH & SPARKLY",bed:"TIME TO REST",garden:"SUNSHINE & FRESH AIR"}[which]);
  action="idle";actionTime=0; petRoot.position.set(0,0,0); if(pet) pet.group.rotation.y=0;
}

function showBubble(text){
  const el=document.querySelector("#bubble-message");el.textContent=text;el.classList.add("show");
  clearTimeout(showBubble.timer);showBubble.timer=setTimeout(()=>el.classList.remove("show"),1900);
}
function toast(text){
  const el=document.querySelector("#action-toast");el.textContent=text;el.classList.add("show");
  clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2100);
}
function setAction(name,duration=3){
  action=name;actionTime=0;actionDuration=duration;walkTarget=0;
}
function setNeed(key,value){stats[key]=Math.max(0,Math.min(100,value));}
function updateStats(){
  ["hunger","energy","clean","happy"].forEach(k=>{
    const v=Math.round(stats[k]);document.querySelector(`#${k}-value`).textContent=v+"%";
    document.querySelector(`#${k}-bar`).style.width=v+"%";
  });
  document.querySelector("#coins").textContent=coins;
}
function goRoom(which){
  buildRoom(which);
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.room===which));
  if(which==="kitchen"){setAction("idle");}
  if(which==="bath"){setAction("idle");}
  if(which==="bed"){setAction("idle");}
}
function doAction(name){
  const roomFor={feed:"kitchen",fetch:"play",bath:"bath",sleep:"bed",walk:"garden"};
  if(roomFor[name] && room!==roomFor[name])goRoom(roomFor[name]);
  if(name==="feed"){
    setAction("eat",5);setNeed("hunger",Math.min(100,stats.hunger+25));setNeed("happy",stats.happy+4);
    toast(`${petName} is eating a yummy meal!`);showBubble("Nom nom nom! ♡");
  } else if(name==="fetch"){
    setAction("fetch",6);setNeed("happy",stats.happy+12);setNeed("energy",stats.energy-8);
    toast(`${petName} is chasing the ball!`);showBubble("Throw it again! 🎾");
  } else if(name==="bath"){
    setAction("bath",6);setNeed("clean",Math.min(100,stats.clean+35));setNeed("happy",stats.happy+3);
    toast(`${petName} is having a bubbly bath!`);showBubble("Splish splash! 🫧");
  } else if(name==="sleep"){
    setAction("sleep",7);setNeed("energy",Math.min(100,stats.energy+28));
    toast(`${petName} is getting some rest...`);showBubble("Good night, bestie. Zzz");
  } else if(name==="walk"){
    setAction("walk",6);setNeed("happy",stats.happy+10);setNeed("energy",stats.energy-7);
    toast(`${petName} is enjoying a garden walk!`);showBubble("What a beautiful day!");
  } else if(name==="pet"){
    setAction("happy",2.5);setNeed("happy",Math.min(100,stats.happy+5));showBubble("Purr... I love you!");toast("You gave "+petName+" a cuddle.");
  } else if(name==="talk"){
    setAction("talk",2.5);showBubble("You're my favourite human! ♡");toast(`${petName} is talking to you.`);
  } else if(name==="dance"){
    setAction("dance",4);setNeed("happy",Math.min(100,stats.happy+8));toast(`${petName} is dancing!`);showBubble("La la la! ✨");
  } else if(name==="treat"){
    setAction("eat",3);setNeed("hunger",Math.min(100,stats.hunger+12));setNeed("happy",Math.min(100,stats.happy+8));coins=Math.max(0,coins-5);toast("A tiny treat for your best friend!");showBubble("My favourite! 🍪");
  }
  updateStats();
}
function changePet(type){
  petType=type;pet=createPet(type,petColor);
  const emoji={cat:"🐱",dog:"🐶",bunny:"🐰",fox:"🦊",panda:"🐼"}[type];
  document.querySelector("#pet-avatar").textContent=emoji;
  document.querySelectorAll(".pet-option").forEach(b=>b.classList.toggle("selected",b.dataset.pet===type));
  showBubble("Hi! I'm your new bestie!");
}
function resize(){
  const w=wrap.clientWidth,h=wrap.clientHeight;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
function animatePet(dt,t){
  if(!pet)return;
  const g=pet.group, limbs=pet.limbs;
  g.position.y=0;g.rotation.z=0;
  limbs.forEach(l=>{l.part.rotation.x=0;l.part.rotation.z=0;});
  pet.tail.rotation.x=0;pet.tail.rotation.z=Math.sin(t*3)*.22;
  pet.head.rotation.x=0;pet.head.rotation.z=Math.sin(t*1.8)*.025;
  // idle breathing, blinking and tail movement
  const breathe=1+Math.sin(t*2.1)*.012;
  g.scale.y=breathe;
  blinkTimer-=dt;if(blinkTimer<=0){isBlink=true;blinkTimer=.16;}else if(blinkTimer<-.1)isBlink=false;
  if(action==="idle"){
    g.position.y=Math.sin(t*2.4)*.035;
    pet.head.rotation.z=Math.sin(t*1.3)*.035;
  } else if(action==="eat"){
    pet.head.rotation.x=.28+Math.sin(t*10)*.08;pet.head.position.y=1.92-.12+Math.sin(t*10)*.025;
    limbs.filter(l=>l.kind==="arm").forEach(l=>l.part.rotation.x=-.7+Math.sin(t*9)*.15);
    pet.tail.rotation.z=Math.sin(t*8)*.35;
  } else if(action==="fetch"){
    const p=actionTime/actionDuration;
    const cycle=t*5;
    g.position.x=Math.sin(cycle)*.95;g.position.y=Math.abs(Math.sin(cycle*1.3))*.45;
    limbs.filter(l=>l.kind==="leg").forEach((l,i)=>l.part.rotation.x=Math.sin(cycle+i*Math.PI)*.9);
    limbs.filter(l=>l.kind==="arm").forEach((l,i)=>l.part.rotation.x=Math.sin(cycle+i*Math.PI)*.45);
    g.rotation.y=Math.sin(cycle)*.2;
    if(ball){ball.position.x=2.3-Math.min(2.2,p*4);ball.position.y=.28+Math.abs(Math.sin(t*5))*.4;ball.rotation.z=t*5;}
    if(p>.75){g.position.x=0;g.position.y=.1;}
  } else if(action==="bath"){
    g.position.y=-.18+Math.sin(t*8)*.025;pet.head.rotation.x=Math.sin(t*5)*.08;
    limbs.filter(l=>l.kind==="arm").forEach((l,i)=>l.part.rotation.z=(i===0?-.6:.6)+Math.sin(t*7)*.12);
    pet.tail.rotation.z=Math.sin(t*7)*.3;
    bubbles.forEach((b,i)=>{b.position.y=.55+((t*.35+i*.19)%1.5);b.position.x=Math.sin(t*1.8+i)*.95;});
  } else if(action==="sleep"){
    g.position.y=-.23;g.rotation.z=.12;
    pet.head.rotation.x=.25;pet.tail.rotation.z=.05;
    limbs.filter(l=>l.kind==="leg").forEach(l=>l.part.rotation.x=-.6);
  } else if(action==="walk"){
    const cycle=t*5;g.position.x=Math.sin(cycle)*1.7;g.position.y=Math.abs(Math.sin(cycle*2))*.09;
    limbs.filter(l=>l.kind==="leg").forEach((l,i)=>l.part.rotation.x=Math.sin(cycle+i*Math.PI)*.65);
    limbs.filter(l=>l.kind==="arm").forEach((l,i)=>l.part.rotation.x=-Math.sin(cycle+i*Math.PI)*.35);
    g.rotation.y=Math.sin(cycle)*.12;
  } else if(action==="happy"||action==="talk"){
    g.position.y=Math.abs(Math.sin(t*7))*.22;pet.head.rotation.z=Math.sin(t*5)*.14;
    limbs.filter(l=>l.kind==="arm").forEach((l,i)=>l.part.rotation.z=(i===0?-.6:.6)+Math.sin(t*8)*.18);
  } else if(action==="dance"){
    g.position.y=Math.abs(Math.sin(t*7))*.3;g.rotation.z=Math.sin(t*5)*.22;
    limbs.filter(l=>l.kind==="leg").forEach((l,i)=>l.part.rotation.x=Math.sin(t*7+i*Math.PI)*.8);
    limbs.filter(l=>l.kind==="arm").forEach((l,i)=>l.part.rotation.z=(i===0?-.9:.9)+Math.sin(t*7+i)*.3);
    pet.tail.rotation.z=Math.sin(t*10)*.5;
  }
  // restore head vertical offset after eating pose
  if(action!=="eat")pet.head.position.y=1.92;
  if(actionTime>=actionDuration && action!=="idle"){action="idle";actionTime=0;g.position.x=0;g.rotation.set(0,0,0);showBubble("That was fun! ♡");}
}
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.05), t=clock.elapsedTime;
  actionTime+=dt;
  animatePet(dt,t);
  // gentle camera drift
  camera.position.x=Math.sin(t*.16)*.12;camera.lookAt(0,1.45,0);
  renderer.render(scene,camera);
}
function init(){
  resize();window.addEventListener("resize",resize);
  pet=createPet(petType,petColor);buildRoom("home");
  loading.style.display="none";
  document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>goRoom(b.dataset.room)));
  document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>doAction(b.dataset.action)));
  document.querySelectorAll(".pet-option").forEach(b=>b.addEventListener("click",()=>changePet(b.dataset.pet)));
  document.querySelectorAll(".color-dot").forEach(b=>b.addEventListener("click",()=>{
    petColor=b.dataset.color;document.querySelectorAll(".color-dot").forEach(x=>x.classList.toggle("selected",x===b));
    pet=createPet(petType,petColor);
  }));
  document.querySelector("#save-name").addEventListener("click",()=>{
    const v=document.querySelector("#pet-name").value.trim();if(v){petName=v;document.querySelector("#pet-display-name").textContent=petName;showBubble(`I love my name, ${petName}!`);}
  });
  document.querySelector("#pet-name").addEventListener("keydown",e=>{if(e.key==="Enter")document.querySelector("#save-name").click();});
  document.querySelector("#sound-toggle").addEventListener("click",e=>{soundOn=!soundOn;e.currentTarget.style.background=soundOn?"#fff":"#f5e9ed";toast(soundOn?"Sound effects enabled":"Sound muted");});
  document.querySelector("#pet-display-name").textContent=petName;
  updateStats();
  setInterval(()=>{if(action==="idle"){setNeed("hunger",stats.hunger-.12);setNeed("clean",stats.clean-.06);setNeed("energy",stats.energy-.04);}updateStats();},3000);
  animate();
}
init();
