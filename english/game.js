const storeKey="duo-port-local-v2";
window.addEventListener("beforeunload",function(){try{save()}catch(e){}});

window.addEventListener('keydown', function(e){
  if(e.key==='Escape'){ closeCoursePicker(); closeGuidebook(); closeNode(); }
});
const units=[
 {name:"Basics",color:"#58cc02",items:[
  {kind:"choice",prompt:"hello",answer:"halo",hint:"Pilih arti yang tepat"},
  {kind:"translate",prompt:"selamat pagi",answer:"good morning",hint:"Terjemahkan ke bahasa Inggris"},
  {kind:"listen",prompt:"goodbye",answer:"goodbye",hint:"Dengarkan lalu ketik yang kamu dengar"},
  {kind:"words",prompt:"terima kasih",answer:"thank you",hint:"Susun kalimat dalam bahasa Inggris"},
  {kind:"choice",prompt:"please",answer:"tolong",hint:"Pilih arti yang tepat"}]},
 {name:"Introductions",color:"#1cb0f6",items:[
  {kind:"translate",prompt:"nama saya Ana",answer:"my name is Ana",hint:"Terjemahkan ke bahasa Inggris"},
  {kind:"choice",prompt:"I am a student",answer:"saya seorang pelajar",hint:"Pilih arti yang tepat"},
  {kind:"words",prompt:"senang bertemu denganmu",answer:"nice to meet you",hint:"Susun kalimat dalam bahasa Inggris"},
  {kind:"listen",prompt:"where are you from",answer:"where are you from",hint:"Dengarkan lalu ketik yang kamu dengar"},
  {kind:"choice",prompt:"I am from Indonesia",answer:"saya berasal dari Indonesia",hint:"Pilih arti yang tepat"}]},
 {name:"Food",color:"#ff9600",items:[
  {kind:"choice",prompt:"I like rice",answer:"saya suka nasi",hint:"Pilih arti yang tepat"},
  {kind:"translate",prompt:"air",answer:"water",hint:"Terjemahkan ke bahasa Inggris"},
  {kind:"words",prompt:"saya ingin teh",answer:"I want tea",hint:"Susun kalimat dalam bahasa Inggris"},
  {kind:"listen",prompt:"bread",answer:"bread",hint:"Dengarkan lalu ketik yang kamu dengar"},
  {kind:"choice",prompt:"the food is delicious",answer:"makanannya enak",hint:"Pilih arti yang tepat"}]},
 {name:"Daily routines",color:"#ce82ff",items:[
  {kind:"translate",prompt:"saya bangun pagi",answer:"I wake up early",hint:"Terjemahkan ke bahasa Inggris"},
  {kind:"choice",prompt:"I go to school",answer:"saya pergi ke sekolah",hint:"Pilih arti yang tepat"},
  {kind:"words",prompt:"saya membaca buku",answer:"I read a book",hint:"Susun kalimat dalam bahasa Inggris"},
  {kind:"listen",prompt:"I play games",answer:"I play games",hint:"Dengarkan lalu ketik yang kamu dengar"},
  {kind:"choice",prompt:"I sleep at night",answer:"saya tidur pada malam hari",hint:"Pilih arti yang tepat"}]},
 {name:"Travel",color:"#ff4b4b",items:[
  {kind:"choice",prompt:"where is the station",answer:"di mana stasiun",hint:"Pilih arti yang tepat"},
  {kind:"translate",prompt:"saya membutuhkan tiket",answer:"I need a ticket",hint:"Terjemahkan ke bahasa Inggris"},
  {kind:"words",prompt:"belok kiri",answer:"turn left",hint:"Susun kalimat dalam bahasa Inggris"},
  {kind:"listen",prompt:"the bus is late",answer:"the bus is late",hint:"Dengarkan lalu ketik yang kamu dengar"},
  {kind:"choice",prompt:"how much is it",answer:"berapa harganya",hint:"Pilih arti yang tepat"}]},
 {name:"Conversations",color:"#00cd9c",items:[
  {kind:"translate",prompt:"bisakah kamu membantu saya",answer:"can you help me",hint:"Terjemahkan ke bahasa Inggris"},
  {kind:"choice",prompt:"I do not understand",answer:"saya tidak mengerti",hint:"Pilih arti yang tepat"},
  {kind:"words",prompt:"tolong bicara pelan",answer:"please speak slowly",hint:"Susun kalimat dalam bahasa Inggris"},
  {kind:"listen",prompt:"see you tomorrow",answer:"see you tomorrow",hint:"Dengarkan lalu ketik yang kamu dengar"},
  {kind:"choice",prompt:"have a nice day",answer:"semoga harimu menyenangkan",hint:"Pilih arti yang tepat"}]}
];
const HEART_MAX=5;
const HEART_RECHARGE_MS=30*60*1000;
function defaultState(){return {unlocked:0,completed:[],xp:0,streak:0,gems:100,hearts:5,lastDay:"",lastLessonDay:"",quest:0,lastHeartAt:0,course:"ENGLISH",courseFlag:"🇺🇸",courseId:"DUOLINGO_EN_ID",pathProgress:{},dark:true}}
let state=defaultState();
try{state=Object.assign(defaultState(),JSON.parse(localStorage.getItem(storeKey)||"{}"))}catch(e){}
function applyTheme(){try{document.body.classList.toggle("dark", !!state.dark); var m=document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute('content', state.dark?'#131f22':'#ffffff');}catch(e){}}
applyTheme();

// --- Real Duolingo public server integration (no auth) ---
// Domains evidenced in APK 6.106.5: android-api.duolingo.com, android-api-cf.duolingo.com,
// www.duolingo.com, goals-api.duolingo.com, etc. See SERVER_DOMAINS.md.
// We only call public endpoints that do not require login.
const DUO_PUBLIC = {
  versionInfo: "https://www.duolingo.com/api/1/version_info",
  config: "https://www.duolingo.com/2017-06-30/config",
};
let duoServer = {status:"checking", versionInfo:null, config:null, coursesFromId:[], lastChecked:0};
async function fetchDuolingoPublic(){
  const out = {status:"checking", versionInfo:null, config:null, coursesFromId:[], lastChecked:Date.now()};
  try{
    const [viRes, cfgRes] = await Promise.all([
      fetch(DUO_PUBLIC.versionInfo, {mode:'cors', credentials:'omit'}).then(r=>r.ok?r.json():Promise.reject(new Error('version_info '+r.status))),
      fetch(DUO_PUBLIC.config, {mode:'cors', credentials:'omit'}).then(r=>r.ok?r.json():Promise.reject(new Error('config '+r.status))),
    ]);
    out.versionInfo = viRes;
    out.config = {apiHost: viRes?.apiHost || cfgRes?.apiHost || null, speechHost: viRes?.speechHost || null, tts_base_url: viRes?.tts_base_url || null, tts_cdn_url: viRes?.tts_cdn_url || null, coursesCount: Object.keys(cfgRes?.courses||{}).length};
    const idTargets = (cfgRes?.courses && cfgRes.courses.id) ? cfgRes.courses.id : [];
    out.coursesFromId = idTargets;
    out.status = "live";
  }catch(e){
    out.status = "offline";
    out.error = String(e && e.message || e);
    // Fallback to bundled config snapshot (downloaded from same public endpoint)
    try{
      const local = await fetch('assets/duolingo_config.json').then(r=>r.ok?r.json():null);
      if(local && local.courses){
        out.config = {apiHost: local.apiHost||null, speechHost: local.speechHost||null, tts_base_url: local.tts_base_url||null, tts_cdn_url: local.tts_cdn_url||null, coursesCount:Object.keys(local.courses||{}).length, source:'bundled snapshot of www.duolingo.com/2017-06-30/config'};
        out.coursesFromId = local.courses.id || [];
        out.status = "snapshot";
      }
    }catch(_){}
  }
  duoServer = out;
  return out;
}
// kick off early (non-blocking)
fetchDuolingoPublic().then(function(){
  try{
    document.querySelectorAll('[data-server-status]').forEach(function(el){ el.textContent = serverStatusLabel(); });
    document.querySelectorAll('.server-dot').forEach(function(el){ el.style.background = serverStatusDot(); });
    const pill=document.querySelector('.server-pill'); if(pill) pill.title = serverStatusLabel();
  }catch(e){}
});
function serverStatusLabel(){
  if(duoServer.status==='live') return 'Terhubung ke server publik Duolingo (www.duolingo.com)';
  if(duoServer.status==='snapshot') return 'Menggunakan snapshot config publik Duolingo (bundled)';
  if(duoServer.status==='checking') return 'Mengecek server publik Duolingo...';
  return 'Server publik Duolingo tidak terjangkau ('+(duoServer.error||'offline')+')';
}
function serverStatusDot(){
  if(duoServer.status==='live') return '#58cc02';
  if(duoServer.status==='snapshot') return '#ffc800';
  if(duoServer.status==='checking') return '#1cb0f6';
  return '#ff4b4b';
}
function resetLocal(){if(!window.confirm("Reset progres lokal demo ini?"))return;try{localStorage.removeItem(storeKey)}catch(e){}state=defaultState();session=null;home()}

function toggleTheme(){openSettings()}
function openSettings(){
 clearRive();
 document.getElementById("app").innerHTML='<div class="shell">'+topbar()+'<main class="content settings-page"><header class="page-actionbar"><button class="back-action" onclick="profile()">‹</button><h1>Pengaturan</h1><span></span></header>'
 +'<section class="settings-group"><h2>Tampilan</h2>'
 +'<div class="settings-row"><div class="settings-copy"><b>Mode gelap</b><small>Tema gelap seperti aplikasi (sesuai values-night/colors.xml APK)</small></div><button class="toggle '+(state.dark?'on':'')+'" aria-label="Mode gelap" aria-pressed="'+(state.dark?'true':'false')+'" onclick="flipDarkMode()"><span class="toggle-knob"></span></button></div>'
 +'</section>'
 +'<section class="settings-group"><h2>Kursus</h2>'
 +'<div class="settings-row"><div class="settings-copy"><b>'+esc(state.course)+'</b><small>ID kursus: '+esc(state.courseId||'DUOLINGO_EN_ID')+'</small></div><button class="secondary" onclick="openCoursePicker()">GANTI</button></div>'
 +'</section>'
 +'<section class="settings-group"><h2>Data lokal (demo)</h2>'
 +'<div class="settings-row"><div class="settings-copy"><b>Reset progres lokal</b><small>Hapus progres demo di browser ini.</small></div><button class="secondary danger" onclick="resetLocal()">RESET</button></div>'
 +'</section>'
 +'<section class="settings-group"><h2>Server Duolingo (bukti APK + cek publik)</h2>'
 +'<div class="settings-row"><div class="settings-copy"><b>Status koneksi publik</b><small><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:'+serverStatusDot()+';vertical-align:middle;margin-right:6px"></span><span data-server-status>'+esc(serverStatusLabel())+'</span></small></div><button class="secondary" onclick="refreshServerStatus()">CEK</button></div>'
 +'<div class="settings-row"><div class="settings-copy"><b>Endpoint publik (tanpa login)</b><small><code>GET https://www.duolingo.com/api/1/version_info</code><br><code>GET https://www.duolingo.com/2017-06-30/config</code><br>'+(duoServer.config?('apiHost: '+esc(duoServer.config.apiHost||'-')+' · speechHost: '+esc(duoServer.config.speechHost||'-')+' · courses: '+esc(String(duoServer.config.coursesCount||'-'))+(duoServer.config.tts_base_url?'<br>tts: '+esc(duoServer.config.tts_base_url):'')+(duoServer.config.source?'<br>sumber: '+esc(duoServer.config.source):'') ):'memuat...')+'</small></div></div>'
 +'<div class="settings-row"><div class="settings-copy"><b>Domain API (dari APK 6.106.5)</b><small>android-api.duolingo.com · android-api-cf.duolingo.com · android-api.duolingo.cn · android-api-stage.duolingo.com · goals-api.duolingo.com · goals-api.duolingo.cn · www.duolingo.com/api · api.duolingo.com · metrics.duolingo.com</small></div></div>'
 +'<div class="settings-row"><div class="settings-copy"><b>Domain konten/fitur (dari APK)</b><small>stories.duolingo.com · simg-ssl.duolingo.com · tts-data.duolingo.com · localization-duostrings.duolingo.com · duolingo-leaderboards-prod.duolingo.com · duolingo-achievements-prod.duolingo.com · drive-thru.duolingo.com · diagnostics.duolingo.com · schools.duolingo.com · englishtest.duolingo.com · invite.duolingo.com</small></div></div>'
 +'<div class="settings-row"><div class="settings-copy"><b>Catatan integritas</b><small>Endpoint privat Android API butuh auth/session Duolingo; konten lesson dikirim server (tidak ada di APK). Port ini memakai aset APK lokal + 30 prompt demo lokal, dan menampilkan bukti domain server nyata.</small></div></div>'
 +'</section>'
 +'<section class="settings-group"><h2>Tentang port ini</h2>'
 +'<div class="settings-row"><div class="settings-copy"><b>Duolingo Android 6.106.5</b><small>com.duolingo · paket APK lokal. Aset (font/Rive/Lottie/audio/drawable) dipakai ulang dari APK.</small></div></div>'
 +'</section>'
 +'</main>'+bottomNav("profile")+'</div>';
}
function flipDarkMode(){state.dark=!state.dark;save();applyTheme();openSettings();}
async function refreshServerStatus(){
  duoServer.status='checking'; duoServer.lastChecked=Date.now();
  try{ document.querySelectorAll('[data-server-status]').forEach(function(el){ el.textContent=serverStatusLabel(); }); document.querySelectorAll('.server-dot').forEach(function(el){ el.style.background = serverStatusDot(); }); }catch(e){}
  await fetchDuolingoPublic();
  openSettings();
}
let session=null;
let riveInstances=[],lottieInstances=[];
function clearRive(){
 riveInstances.forEach(function(v){try{v.cleanup()}catch(e){}});
 riveInstances=[];
 lottieInstances.forEach(function(v){try{v.destroy()}catch(e){}});
 lottieInstances=[];
}
function mountRive(id,file){
 let canvas=document.getElementById(id);
 if(!canvas||!window.rive||!window.rive.Rive)return false;
 let view;
 try{
  view=new window.rive.Rive({src:"assets/rive/"+file,canvas:canvas,autoplay:false,onLoad:function(){if(!view)return;try{view.resizeDrawingSurfaceToCanvas();let machines=view.stateMachineNames||[];let animations=view.animationNames||[];if(machines.length)view.play(machines[0]);else if(animations.length)view.play(animations[0]);else view.play();if(id==="resultRive"){let fallback=canvas.parentElement.querySelector(".result-duo");if(fallback)fallback.hidden=true}}catch(e){}},onLoadError:function(){}});
  riveInstances.push(view);
  return true;
 }catch(e){return false}
}
function mountLottie(id,data,loop){
 let container=document.getElementById(id);
 if(!container||!window.lottie||!data)return false;
 try{
  let view=window.lottie.loadAnimation({container:container,renderer:"svg",loop:loop!==false,autoplay:true,animationData:data});
  lottieInstances.push(view);
  return true;
 }catch(e){return false}
}
function mountCoach(mode){
 let slot=document.getElementById("coachAnimation");
 if(!slot)return;
 if(mode==="wrong"&&mountLottie("coachAnimation",window.__duoSadLottie||window.__duoNormalLottie,false))return;
 let data=mode==="correct"?window.__duoCrownLottie:window.__duoNormalLottie;
 if(!mountLottie("coachAnimation",data,mode!=="correct")){
  let fallback=document.getElementById("coachAnimation");
  if(fallback){fallback.outerHTML='<canvas id="coachRive" class="coach-rive" aria-label="Coach"></canvas>';mountRive("coachRive",mode==="correct"?"duo_perfect_epic_03.riv":"duo_prev_mistake_v1_16_deliv.riv")}
 }
}
function playSfx(file){
 try{
  let a=new Audio("assets/audio/"+file);a.volume=.72;
  a.onerror=function(){ /* no apk-assets fallback in web deploy */ };
  a.play().catch(function(){})
 }catch(e){}
}

function save(){try{localStorage.setItem(storeKey,JSON.stringify(state))}catch(e){}}
function syncHearts(){
 let now=Date.now();
 state.hearts=Number(state.hearts||0);
 if(state.hearts>=HEART_MAX){
  if(state.lastHeartAt){state.lastHeartAt=0;save()}
  return;
 }
 if(!state.lastHeartAt){state.lastHeartAt=now;save();return}
 let gained=Math.floor((now-state.lastHeartAt)/HEART_RECHARGE_MS);
 if(gained>0){
  let before=state.hearts;
  state.hearts=Math.min(HEART_MAX,state.hearts+gained);
  state.lastHeartAt=state.hearts>=HEART_MAX?0:state.lastHeartAt+gained*HEART_RECHARGE_MS;
  if(state.hearts!==before)save();
 }
}
function esc(v){return String(v).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]})}
function norm(v){return String(v||"").toLowerCase().trim().replace(/[.,!?]/g,"").replace(/\s+/g," ")}
function shuffle(a){return a.map(function(x){return [Math.random(),x]}).sort(function(a,b){return a[0]-b[0]}).map(function(x){return x[1]})}
function today(){return new Date().toLocaleDateString("en-CA")}
function updateDaily(){syncHearts();let d=today();if(state.lastDay!==d){state.quest=0;state.lastDay=d;save()}}
function iconFor(i){return ["🌱","👋","🍎","🏠","✈️","💬"][i]||"⭐"}
function heartBadge(n){return '<img class="heart-icon" src="assets/android-images/'+(Number(n)>0?'heart_active.svg':'heart_inactive.svg')+'" alt=""><b>'+Number(n)+'</b>'}
function courseFlagAsset(lid){const map={en:'en',ja:'ja',ko:'ko',de:'de',fr:'fr',es:'es',it:'it',pt:'pt',zs:'zs','zh-CN':'zs'};const f=map[lid]||map[(state.courseId||'').replace('DUOLINGO_','').replace('_ID','').toLowerCase()]||'en';return 'assets/android-images/course_flag_'+f+'.svg'}
function topbar(){syncHearts();const lid=(state.courseId||'DUOLINGO_EN_ID').replace('DUOLINGO_','').replace('_ID','').toLowerCase();const flagSrc=courseFlagAsset(lid);const streakOn=Number(state.streak||0)>0;const dot=serverStatusDot();return '<header class="topbar"><div class="toolbar-leading"><button class="course-picker" aria-label="Pilih kursus" onclick="openCoursePicker()"><span class="course-flag"><img src="'+flagSrc+'" alt="'+esc(state.course||"ENGLISH")+'"></span><span class="course-chevron" aria-hidden="true">▾</span></button><button class="server-pill" onclick="openSettings()" aria-label="Status server Duolingo" title="'+esc(serverStatusLabel())+'"><span class="server-dot" style="background:'+dot+'"></span></button></div><div class="stats"><span class="stat stat-streak '+(streakOn?'on':'off')+'" title="Streak"><img class="stat-icon" src="assets/android-images/'+(streakOn?'streak_flame.svg':'streak_flame_off.svg')+'" alt=""> <b>'+Number(state.streak||0)+'</b></span><span class="stat stat-gems" title="Permata"><img class="stat-icon" src="assets/android-images/gem.svg" alt=""> <b>'+Number(state.gems||0)+'</b></span><span class="stat stat-hearts" title="Hati"><img class="stat-icon heart-icon" src="assets/android-images/'+(Number(state.hearts)>0?'heart_active.svg':'heart_inactive.svg')+'" alt=""> <b>'+Number(state.hearts||0)+'</b></span></div></header>'}
function getCourseOptions(){
  // Base: courses for Indonesian learners (from_language_id == 'id') as seen in APK metadata
  // and confirmed by Duolingo public config (www.duolingo.com/2017-06-30/config).
  const base=[
    {"id":"DUOLINGO_EN_ID","name":"ENGLISH","flag":"🇺🇸","detail":"English for Indonesian speakers","lid":"en"},
    {"id":"DUOLINGO_ZH-CN_ID","name":"CHINESE","flag":"🇨🇳","detail":"Chinese for Indonesian speakers","lid":"zs"},
    {"id":"DUOLINGO_JA_ID","name":"JAPANESE","flag":"🇯🇵","detail":"Japanese for Indonesian speakers","lid":"ja"},
    {"id":"DUOLINGO_KO_ID","name":"KOREAN","flag":"🇰🇷","detail":"Korean for Indonesian speakers","lid":"ko"},
    {"id":"DUOLINGO_DE_ID","name":"GERMAN","flag":"🇩🇪","detail":"German for Indonesian speakers","lid":"de"},
    {"id":"DUOLINGO_FR_ID","name":"FRENCH","flag":"🇫🇷","detail":"French for Indonesian speakers","lid":"fr"},
    {"id":"DUOLINGO_ES_ID","name":"SPANISH","flag":"🇪🇸","detail":"Spanish for Indonesian speakers","lid":"es"},
    {"id":"DUOLINGO_IT_ID","name":"ITALIAN","flag":"🇮🇹","detail":"Italian for Indonesian speakers","lid":"it"},
    {"id":"DUOLINGO_PT_ID","name":"PORTUGUESE","flag":"🇧🇷","detail":"Portuguese for Indonesian speakers","lid":"pt"}
  ];
  // If we have live/snapshot config, keep only targets that exist there (real server truth).
  const fromId = (duoServer && Array.isArray(duoServer.coursesFromId) && duoServer.coursesFromId.length) ? duoServer.coursesFromId : null;
  if(!fromId) return base;
  const map = {en:'en','zh-CN':'zs',zh:'zs',ja:'ja',ko:'ko',de:'de',fr:'fr',es:'es',it:'it',pt:'pt'};
  return base.filter(function(x){ return fromId.indexOf(x.lid==='zs'?'zh':x.lid) !== -1 || fromId.indexOf(x.lid) !== -1; });
}
function openCoursePicker(){
 playSfx("cta_button_press_v4_l3.ogg");
 let overlay=document.getElementById("coursePickerOverlay");
 if(overlay){overlay.remove();}
 let options=getCourseOptions();
 overlay=document.createElement("div");
 overlay.id="coursePickerOverlay";
 overlay.className="course-picker-backdrop";
 const serverNote = '<p class="muted" style="margin:0 0 14px;font-size:12px;line-height:1.45">Daftar kursus (pembelajar Indonesia) sesuai metadata APK + config publik Duolingo. <span style="color:'+(serverStatusDot())+'">●</span> '+esc(serverStatusLabel())+'</p>';
 overlay.innerHTML='<section class="course-picker-drawer" role="dialog" aria-modal="true"><button class="popup-close" id="coursePickerClose" aria-label="Tutup">×</button><span class="page-kicker">KURSUS</span><h2>Pilih kursus</h2>'+serverNote+'<div class="course-options">'+options.map(function(x){const flagSrc=courseFlagAsset(x.lid||'en');return '<button class="course-option '+(x.id===(state.courseId||"DUOLINGO_EN_ID")?"active":"")+'" data-course="'+esc(x.name)+'" data-flag="'+esc(x.flag)+'" data-course-id="'+esc(x.id)+'"><span class="course-option-flag"><img src="'+flagSrc+'" alt=""></span><span class="course-option-copy"><b>'+esc(x.name)+'</b><small>'+esc(x.detail)+'</small></span><span class="course-option-check">✓</span></button>'}).join("")+'</div></section>';
 document.getElementById("app").appendChild(overlay);
 overlay.querySelector("#coursePickerClose").onclick=closeCoursePicker;
 overlay.querySelectorAll(".course-option").forEach(function(button){button.onclick=function(){chooseCourse(button.dataset.course,button.dataset.flag,button.dataset.courseId)}});
 overlay.onclick=function(event){if(event.target===overlay)closeCoursePicker()};
}
function closeCoursePicker(){let overlay=document.getElementById("coursePickerOverlay");if(overlay)overlay.remove()}

function openGuidebook(ui){
  playSfx('cta_button_press_v4_l3.ogg');
  const u = units[ui];
  if(!u) return;
  const rows = u.items.map(function(it){
    return '<div class="guide-row"><div class="guide-en"><b>'+esc(it.answer)+'</b><small>'+esc(it.kind==='choice'?'pilihan':'terjemahan/susun/dengar')+'</small></div><div class="guide-id">'+esc(it.prompt)+'</div></div>';
  }).join('');
  let overlay=document.getElementById('guidebookOverlay');
  if(overlay) overlay.remove();
  overlay=document.createElement('div');
  overlay.id='guidebookOverlay';
  overlay.className='course-picker-backdrop';
  overlay.innerHTML='<section class="course-picker-drawer guidebook-drawer" role="dialog" aria-modal="true"><button class="popup-close" id="guidebookClose" aria-label="Tutup">×</button><span class="page-kicker">GUIDEBOOK · UNIT '+(ui+1)+'</span><h2>'+esc(u.name)+'</h2><p class="muted" style="margin:0 0 14px;font-size:12px;line-height:1.45">Frasa kunci dari pelajaran demo lokal unit ini.</p><div class="guide-list">'+rows+'</div></section>';
  document.getElementById('app').appendChild(overlay);
  overlay.querySelector('#guidebookClose').onclick=closeGuidebook;
  overlay.onclick=function(e){ if(e.target===overlay) closeGuidebook(); };
}
function closeGuidebook(){ const o=document.getElementById('guidebookOverlay'); if(o) o.remove(); playSfx('cta_release_popup_close_quiet.wav'); }
function chooseCourse(name,flag,id){
  if(id!=="DUOLINGO_EN_ID"){
    alert("Kursus ini ada di daftar server Duolingo, tetapi konten pelajarannya dikirim dari server (android-api/www.duolingo.com) dan tidak ada di APK. Port lokal ini hanya punya konten demo ENGLISH.");
    return
  }
  state.course=name;state.courseFlag=flag;state.courseId=id;save();closeCoursePicker();home()
}
function bottomNav(active){return '<nav class="bottom-nav">'+
 '<button class="nav-btn '+(active==="learn"?"active":"")+'" aria-label="Belajar" onclick="playSfx(\'cta_button_press_v4_l3.ogg\');home()"><span class="nav-icon"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 14.5 16 6l10 8.5V26h-7v-7h-6v7H6z"/></svg></span><span class="nav-label">Belajar</span></button>'+
 '<button class="nav-btn '+(active==="practice"?"active":"")+'" aria-label="Latihan" onclick="playSfx(\'cta_button_press_v4_l3.ogg\');practice()"><span class="nav-icon"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 7h3v18H8zM14.5 11h3v14h-3zM21 5h3v20h-3z"/></svg></span><span class="nav-label">Latihan</span></button>'+
 '<button class="nav-btn '+(active==="leaderboard"?"active":"")+'" aria-label="Peringkat" onclick="playSfx(\'cta_button_press_v4_l3.ogg\');leaderboard()"><span class="nav-icon"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 7h16v4a8 8 0 0 1-16 0z"/><path d="M8 9H5v2a4 4 0 0 0 4 4m15-6h3v2a4 4 0 0 1-4 4M13 23h6M16 19v4"/></svg></span><span class="nav-label">Peringkat</span></button>'+
 '<button class="nav-btn '+(active==="quests"?"active":"")+'" aria-label="Misi" onclick="playSfx(\'cta_button_press_v4_l3.ogg\');quests()"><span class="nav-icon"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M10 5h12v18l-6-4-6 4z"/></svg></span><span class="nav-label">Misi</span></button>'+
 '<button class="nav-btn '+(active==="profile"?"active":"")+'" aria-label="Profil" onclick="playSfx(\'cta_button_press_v4_l3.ogg\');profile()"><span class="nav-icon"><img class="nav-avatar" src="assets/android-images/drawable-nodpi-v4/square_duo.png" alt=""></span><span class="nav-label">Profil</span></button></nav>'}
function home(){
 clearRive();
 updateDaily();
 let path=units.map(function(u,ui){
  let past=ui<state.unlocked||state.completed.includes(ui);
  let progress=Number((state.pathProgress||{})[ui]||0);
  let nodes=[0,1,2].map(function(n){
   let finished=past||n<progress;
   let current=!past&&ui===state.unlocked&&n===progress&&progress<3;
   let available=past||current;
   let label=n===0?"Pelajaran":n===1?"Latihan":"Tantangan";
   let symbol=finished?"✓":current?"★":"🔒";
   let ring=finished?"360deg":current?"72deg":"0deg";
   let stars=finished?"★★★":current?"★☆☆":"☆☆☆";
   let offset=n===1?"offset-left":n===2?"offset-right":"";
   return '<div class="path-node-row"><div class="node-wrap '+offset+'"><div class="node-ring" style="--ring:'+ring+'"><button class="node '+(finished?"done":current?"current":"locked")+'" '+(available?"":"disabled")+' onclick="openNode('+ui+','+n+')">'+symbol+'</button></div><div class="node-stars '+(finished?"done":current?"current":"")+'">'+stars+'</div><div class="node-label">'+label+'</div></div></div>';
  }).join("");
  let label=past?"Selesai":ui===state.unlocked?"In progress":"Terkunci";
  return '<section class="unit path-unit"><div class="unit-head" style="--unit-color:'+u.color+'"><div class="unit-head-main"><small>SECTION 1, UNIT '+(ui+1)+'</small><b>'+esc(u.name)+'</b></div><button class="guidebook" aria-label="Guidebook" onclick="openGuidebook('+ui+')">▤</button></div><div class="nodes">'+nodes+'</div></section>';
 }).join("");
 document.getElementById("app").innerHTML='<div class="shell path-shell">'+topbar()+'<main class="content path-content"><div class="path">'+path+'</div></main><div id="nodePopup" class="node-popup-backdrop" hidden></div>'+bottomNav("learn")+'</div>';
}
function closeNode(){
 let popup=document.getElementById("nodePopup");
 if(popup){
  let wasOpen=!popup.hidden;
  popup.hidden=true;
  popup.innerHTML="";
  if(wasOpen)playSfx("cta_release_popup_close_quiet.wav");
 }
}
function openNode(unitIndex,nodeIndex){
 if(unitIndex>state.unlocked||nodeIndex<0||nodeIndex>2)return;
 syncHearts();
 let progress=Number((state.pathProgress||{})[unitIndex]||0);
 if(unitIndex===state.unlocked&&nodeIndex>progress)return;
 let unit=units[unitIndex];
 playSfx("cta_node_press_v3_l3.ogg");
 let finished=unitIndex<state.unlocked||state.completed.includes(unitIndex)||nodeIndex<progress;
 let stars=finished?"★★★":(nodeIndex===progress?"★☆☆":"☆☆☆");
 let mode=nodeIndex===0?"Pelajaran":nodeIndex===1?"Latihan":"Tantangan";
 let popup=document.getElementById("nodePopup");
 if(!popup)return;
 if(state.hearts<=0){
  popup.innerHTML='<section class="node-popup energy-popup" role="dialog" aria-modal="true" aria-label="Energi"><button class="popup-close" aria-label="Tutup" onclick="closeNode()">×</button><div class="energy-sheet-grabber"></div><div id="energyAnimation" class="energy-animation" aria-hidden="true"></div><h2>Kamu butuh hati untuk mulai belajar</h2><p class="popup-detail">Isi ulang hati di toko (demo lokal), lalu coba lagi.</p><button class="primary popup-start" onclick="shop()">BUKA TOKO</button></section>';
  popup.hidden=false;
  popup.onclick=function(event){if(event.target===popup)closeNode()};
  clearRive();
  mountLottie("energyAnimation",window.__duoEnergyLottie,false);
  setTimeout(function(){playSfx("cta_node_release_popup_quiet.wav")},70);
  return;
 }
 let action='<button class="primary popup-start" onclick="startLesson('+unitIndex+','+nodeIndex+')">MULAI +10 XP</button>';
 popup.innerHTML='<section class="node-popup" role="dialog" aria-modal="true" aria-label="'+esc(unit.name)+'"><button class="popup-close" aria-label="Tutup" onclick="closeNode()">×</button><div class="popup-stars '+(finished?"done":"")+'">'+stars+'</div><span class="popup-kicker">UNIT '+(unitIndex+1)+'</span><h2>'+esc(unit.name)+'</h2><p class="popup-mode">'+mode+' · '+(finished?'Selesai':(nodeIndex===progress?'Siap':'Terkunci'))+'</p><button class="primary popup-start" onclick="startLesson('+unitIndex+','+nodeIndex+')">MULAI +10 XP</button></section>';
 popup.hidden=false;
 popup.onclick=function(event){if(event.target===popup)closeNode()};
 setTimeout(function(){playSfx("cta_node_release_popup_quiet.wav")},70);
}
function quitLesson(){
 if(!session||window.confirm("Keluar dari pelajaran? Kemajuan ronde ini tidak disimpan.")){session=null;home()}
}
function choicesFor(item){
 let all=[];
 units.forEach(function(u){u.items.forEach(function(x){if(x.answer!==item.answer)all.push(x.answer)})});
 return shuffle([item.answer].concat(shuffle(all).slice(0,3)))
}
function startLesson(unitIndex,nodeIndex){
 if(unitIndex>state.unlocked||nodeIndex<0||nodeIndex>2)return;
 syncHearts();
 let progress=Number((state.pathProgress||{})[unitIndex]||0);
 if(unitIndex===state.unlocked&&nodeIndex>progress)return;
 if(state.hearts<=0){openNode(unitIndex,nodeIndex);return}
 closeNode();
 playSfx("cta_startlesson_release_swell_quiet.mp3");
 session={unit:unitIndex,node:nodeIndex,index:0,correct:0,correctStreak:0,hearts:state.hearts,selected:"",words:[],used:[],checked:false};
 renderQuestion()
}
function renderQuestion(){
 clearRive();
 let item=units[session.unit].items[session.index%units[session.unit].items.length];
 session.item=item;session.selected="";session.used=[];session.checked=false;
 let activeSegments=Math.floor(session.index/units[session.unit].items.length*3);
 let body="";
 if(item.kind==="choice"){
  body='<h1 class="prompt">'+esc(item.prompt)+'</h1><div class="choice-grid">'+choicesFor(item).map(function(x){return '<button class="choice" aria-pressed="false" onclick="choose(this)">'+esc(x)+'</button>'}).join("")+'</div>'
 }else if(item.kind==="words"){
  session.words=shuffle(item.answer.split(" "));
  body='<h1 class="prompt">'+esc(item.prompt)+'</h1><div id="answerBox" class="answer-box empty">Pilih kata untuk membentuk kalimat</div><div class="word-bank" id="wordBank">'+session.words.map(function(x,j){return '<button class="word" id="word-'+j+'" onclick="toggleWord('+j+')">'+esc(x)+'</button>'}).join("")+'</div>'
 }else if(item.kind==="listen"){
  body='<div class="speaker-controls"><button class="audio-btn" aria-label="Putar audio" onclick="speakCurrent(1)">🔊</button><button class="audio-btn audio-btn-slow" aria-label="Putar audio pelan" onclick="speakCurrent(.72)">🔊</button></div><h1 class="prompt" style="text-align:center">Ketik apa yang kamu dengar</h1><input id="textAnswer" class="text-input" autocomplete="off" placeholder="Tulis jawaban di sini" oninput="setText(this.value)">'
 }else{
  body='<h1 class="prompt">'+esc(item.prompt)+'</h1><input id="textAnswer" class="text-input" autocomplete="off" placeholder="Tulis terjemahan bahasa Inggris" oninput="setText(this.value)">'
 }
 document.getElementById("app").innerHTML='<div class="lesson"><div class="lesson-top"><button class="close" onclick="quitLesson()">×</button><div class="progress segmented-progress" aria-label="Kemajuan pelajaran">'+[0,1,2].map(function(i){return '<span class="progress-segment '+(i<activeSegments?"filled":"")+'"></span>'}).join("")+'</div><div class="lesson-hearts">'+heartBadge(session.hearts)+'</div></div><main class="lesson-main"><div class="coach"><div id="coachAnimation" class="coach-animation" aria-label="Coach"></div></div><div class="prompt-kicker">'+esc(item.hint)+'</div>'+body+'</main><div id="feedback" class="feedback feedback-idle"><div class="feedback-inner"><span class="muted">Periksa jawabanmu</span><button class="primary" id="checkBtn" disabled onclick="checkAnswer()">PERIKSA</button></div></div></div>'
 mountCoach("normal");
}
function choose(button){
 if(session.checked)return;
 document.querySelectorAll(".choice").forEach(function(x){x.classList.remove("selected");x.setAttribute("aria-pressed","false")});
 button.classList.add("selected");button.setAttribute("aria-pressed","true");playSfx("cta_button_press_v4_l3.ogg");session.selected=button.textContent;enableCheck()
}
function setText(v){session.selected=v;enableCheck()}
function toggleWord(j){
 if(session.checked)return;
 playSfx("cta_button_press_v4_l3.ogg");
 let pos=session.used.indexOf(j);if(pos>=0)session.used.splice(pos,1);else session.used.push(j);
 session.selected=session.used.map(function(x){return session.words[x]}).join(" ");
 session.words.forEach(function(x,i){let el=document.getElementById("word-"+i);if(el)el.classList.toggle("used",session.used.includes(i))});
 let box=document.getElementById("answerBox");if(box){box.textContent=session.selected||"Pilih kata untuk membentuk kalimat";box.classList.toggle("empty",!session.selected)}
 enableCheck()
}
function enableCheck(){let b=document.getElementById("checkBtn");if(b)b.disabled=!norm(session.selected)}
function speakCurrent(rate){if("speechSynthesis"in window){let u=new SpeechSynthesisUtterance(session.item.answer);u.lang="en-US";u.rate=rate||1;window.speechSynthesis.cancel();window.speechSynthesis.speak(u)}}
function checkAnswer(){
 if(session.checked){session.index++;if(session.index>=units[session.unit].items.length||session.hearts<=0)finishLesson();else renderQuestion();return}
 playSfx("cta_button_v3_l3.ogg");
 session.checked=true;
 let ok=norm(session.selected)===norm(session.item.answer);
 if(ok){session.correct++;session.correctStreak++;let streak=session.correctStreak;if(streak%10===0)playSfx("correct_answer_10_in_a_row_lightning_v2.mp3");else if(streak%5===0)playSfx("correct_answer_5_in_a_row_lightning_v2.mp3");else playSfx("right_answer.mp3");clearRive();mountCoach("correct")}else{session.hearts--;session.correctStreak=0;playSfx("wrong_answer.mp3");clearRive();mountCoach("wrong")}
 let feedback=document.getElementById("feedback");
 feedback.className="feedback "+(ok?"good":"bad");
 feedback.style.background="";feedback.style.borderColor="";
 feedback.innerHTML='<div class="feedback-inner"><div><b>'+(ok?"Benar!":"Jawaban yang benar: "+esc(session.item.answer))+'</b><small>'+(ok?"Kerja bagus.":"Jangan menyerah, kamu makin dekat.")+'</small></div><button class="primary" onclick="checkAnswer()">LANJUTKAN</button></div>';
 document.querySelector(".lesson-hearts").innerHTML=heartBadge(session.hearts);
}
function finishLesson(){
 clearRive();
 let passed=session.hearts>0&&session.correct>=Math.ceil(units[session.unit].items.length*.6);
 if(passed){
  let progress=state.pathProgress||(state.pathProgress={});
  if(session.unit===state.unlocked){
   let reached=Number(progress[session.unit]||0);
   progress[session.unit]=Math.max(reached,session.node+1);
   if(progress[session.unit]>=3){
    if(!state.completed.includes(session.unit))state.completed.push(session.unit);
    if(session.unit<units.length-1){state.unlocked=session.unit+1;progress[state.unlocked]=Number(progress[state.unlocked]||0)}
   }
  }
  state.xp+=session.correct*10;state.gems+=5;state.quest=Math.min(3,state.quest+1);
  let lessonDay=today();
  if(state.lastLessonDay!==lessonDay){
   let yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
   state.streak=state.lastLessonDay===yesterday.toLocaleDateString("en-CA")?state.streak+1:Math.max(1,state.streak);
   state.lastLessonDay=lessonDay;
  }
 }
 state.hearts=Math.max(0,session.hearts);
 if(state.hearts<HEART_MAX&&!state.lastHeartAt)state.lastHeartAt=Date.now();
 if(state.hearts>=HEART_MAX)state.lastHeartAt=0;
 save();
 document.getElementById("app").innerHTML='<div class="lesson result"><div class="big"><img class="result-duo '+(passed?"happy":"sad")+'" src="assets/android-images/duo_'+(passed?"happy":"sad")+'.svg" alt=""><canvas id="resultRive" class="result-rive" aria-label="Animasi hasil pelajaran"></canvas></div><h1>'+(passed?"Pelajaran selesai!":"Tetap semangat!")+'</h1><p class="muted">'+(passed?(state.completed.includes(session.unit)?"Unit selesai (konten demo lokal)":"Kemajuan node tersimpan. Lanjutkan ke node berikutnya."):"Ulangi pelajaran untuk melanjutkan.")+'</p><div class="result-card"><div class="result-line"><span>Jawaban benar</span><b>'+session.correct+'/'+units[session.unit].items.length+'</b></div><div class="result-line"><span>XP diperoleh</span><b>'+(passed?session.correct*10:0)+' XP</b></div><div class="result-line"><span>Hearts tersisa</span><b>❤️ '+session.hearts+'</b></div></div><button class="primary" onclick="home()">KEMBALI KE JALUR</button></div>';
 mountRive("resultRive",passed?"lesson_complete_redesign_v72.riv":"duo_prev_mistake_v1_16_deliv.riv");
 if(passed&&session.correct===units[session.unit].items.length)playSfx("lessoncomplete_perfectlesson_finalaudio.mp3");else if(passed)playSfx("lessoncomplete_v6_l3.ogg");else playSfx("lesson_failed.mp3");
}
function practice(){clearRive();let target=Math.min(state.unlocked,units.length-1);let unit=units[target];let progress=Number((state.pathProgress||{})[target]||0);let node=Math.min(progress,2);document.getElementById("app").innerHTML='<div class="shell">'+topbar()+'<main class="content practice-page"><header class="page-actionbar"><button class="back-action" onclick="home()">‹</button><h1>Latihan</h1><span class="shop-gems">'+heartBadge(state.hearts)+'</span></header><section class="quest"><span class="page-kicker">LATIHAN</span><h2>Perkuat kemampuanmu</h2><p class="muted">Ulangi kosakata dari unit <b>'+esc(unit.name)+'</b> untuk mendapatkan XP tambahan.</p><button class="primary" onclick="startLesson('+target+','+node+')">MULAI LATIHAN</button></section><section class="quest"><div class="quest-head"><h2>Streak</h2><span>🔥 '+state.streak+' hari</span></div><p class="muted">Belajar hari ini untuk menjaga api belajarmu.</p></section></main>'+bottomNav("practice")+'</div>';}
function friends(){clearRive();document.getElementById("app").innerHTML='<div class="shell">'+topbar()+'<main class="content social-page"><header class="page-actionbar"><h1>Teman</h1><button class="action-icon" aria-label="Tambah teman" onclick="alert(&quot;Pencarian teman lokal belum terhubung ke akun (demo).&quot;)">＋</button></header><section class="social-hero friend-banner"><div class="social-hero-art">👋</div><div><span class="page-kicker">TEMAN</span><h2>Belajar bersama lebih seru</h2><p class="muted">Fitur sosial demo lokal (tidak terhubung akun Duolingo).</p></div></section><div class="social-tabs"><button class="active">AKTIVITAS</button><button onclick="alert(&quot;Tidak ada permintaan pertemanan (demo).&quot;)">PERMINTAAN</button></div><section class="social-empty"><div class="empty-icon">♧</div><h2>Belum ada aktivitas</h2><p class="muted">Belum ada data teman. Fitur sosial ini demo lokal tanpa akun/server Duolingo.</p><button class="secondary" onclick="alert(&quot;Pencarian teman lokal belum terhubung ke akun (demo).&quot;)">TAMBAH TEMAN</button></section></main>'+bottomNav("profile")+'</div>';}
function refillHearts(){if(state.hearts>=HEART_MAX)return;if(state.gems<50){alert("Permata lokal tidak cukup.");return}state.gems-=50;state.hearts=HEART_MAX;state.lastHeartAt=0;save();shop()}
function shop(){clearRive();let refillLabel=state.hearts>=HEART_MAX?"PENUH":"50 💎";let refillDisabled=state.hearts>=HEART_MAX||state.gems<50;let note=state.hearts>=HEART_MAX?'Energi kamu sudah penuh.':(state.gems<50?'Permata lokal tidak cukup untuk isi ulang.':'Pulihkan energi sampai penuh.');document.getElementById("app").innerHTML='<div class="shell">'+topbar()+'<main class="content shop-page"><header class="page-actionbar"><h1>Toko</h1><span class="shop-gems">💎 '+state.gems+'</span></header><section class="shop-hero"><div><span class="page-kicker">TOKO</span><h2>Gunakan permata untuk terus belajar</h2><p class="muted">Pulihkan hati dan lindungi streak-mu. (Toko demo lokal.)</p></div><div class="shop-hero-gem">💎</div></section><section class="shop-section"><h2>Energi</h2><div class="shop-item"><div class="shop-item-icon">❤️</div><div class="shop-item-copy"><b>Isi ulang hati</b><small>'+note+'</small></div><button class="secondary" '+(refillDisabled?'disabled':'')+' onclick="refillHearts()">'+refillLabel+'</button></div></section><section class="shop-section"><h2>Item lainnya</h2><div class="shop-item locked-item"><div class="shop-item-icon">🛡️</div><div class="shop-item-copy"><b>Pelindung streak</b><small>Item contoh dari toko (tidak terhubung pembelian).</small></div><span class="item-lock">DEMO</span></div></section></main>'+bottomNav("profile")+'</div>';}
function profile(){clearRive();let pct=Math.min(state.completed.length/units.length*100,100);document.getElementById("app").innerHTML='<div class="shell">'+topbar()+'<main class="content profile-page"><header class="page-actionbar"><button class="back-action" onclick="home()">‹</button><h1>Profil</h1><button class="action-icon" aria-label="Pengaturan" onclick="toggleTheme()">⚙</button></header><section class="profile-hero"><img src="assets/android-images/drawable-nodpi-v4/square_duo.png" alt="Avatar"><div class="profile-copy"><span class="page-kicker">PROFIL</span><h2>Pelajar</h2><p class="muted">🔥 '+state.streak+' hari · '+state.xp+' XP · '+heartBadge(state.hearts)+'</p><p class="muted" style="margin-top:8px;font-size:11px">Port demo lokal dari aset APK 6.106.5. Konten pelajaran/akun asli Duolingo ada di server (lihat Pengaturan/Info).</p></div><button class="secondary profile-edit" onclick="alert(&quot;Profil lokal demo (tanpa akun).&quot;)">EDIT</button></section><div class="profile-tabs"><button class="active">PROFIL</button><button onclick="friends()">TEMAN</button></div><section class="profile-stat-grid"><div><b>'+state.xp+'</b><small>XP TOTAL</small></div><div><b>'+state.completed.length+'</b><small>UNIT SELESAI</small></div><div><b>'+state.streak+'</b><small>STREAK</small></div></section><section class="quest profile-achievements"><div class="quest-head"><h2>Pencapaian</h2><b>'+state.completed.length+'/'+units.length+'</b></div><p class="muted">Unit yang sudah kamu selesaikan.</p><div class="quest-bar"><div class="quest-fill" style="width:'+pct+'%\"></div></div></section><section class="quest"><div class="quest-head"><h2>Server Duolingo</h2><span class="server-dot" style="background:'+serverStatusDot()+'"></span></div><p class="muted" data-server-status>'+esc(serverStatusLabel())+'</p><p class="muted" style="margin-top:8px;font-size:11px">Domain APK: android-api.duolingo.com · goals-api.duolingo.com · www.duolingo.com · stories/tts/simg/leaderboards/achievements.duolingo.com (lihat Pengaturan).</p><button class="secondary" onclick="openSettings()">LIHAT DETAIL</button></section><section class="quest"><div class="quest-head"><h2>Reset progres lokal</h2></div><p class="muted">Hapus progres demo di browser ini dan mulai dari awal.</p><button class="secondary" onclick="resetLocal()">RESET</button></section></main>'+bottomNav("profile")+'</div>';}
function feed(){clearRive();let activity=state.completed.length?'<section class="quest"><div class="quest-head"><h2>Perjalanan belajarmu</h2><span>🔥 '+state.streak+' hari</span></div><p class="muted">Kamu sudah menyelesaikan '+state.completed.length+' unit dan mengumpulkan '+state.xp+' XP.</p></section>':'<section class="quest feed-empty"><div class="quest-icon">👋</div><h2>Feed masih sepi</h2><p class="muted">Selesaikan pelajaran atau temukan teman untuk melihat aktivitas belajar di sini. (Feed demo lokal.)</p><button class="secondary" onclick="friends()">CARI TEMAN</button></section>';let tip='<section class="quest"><div class="quest-head"><h2>Info build</h2><span class="muted">APK 6.106.5</span></div><p class="muted">Domain server dari APK: <code>android-api.duolingo.com</code> (global) / <code>android-api.duolingo.cn</code> (CN), plus <code>www/api/goals/metrics/stories/simg/tts/leaderboards/achievements.duolingo.com</code>. Konten pelajaran asli dikirim server (tidak ada di APK) — build ini memakai 30 prompt demo lokal.</p></section>';document.getElementById("app").innerHTML='<div class="shell">'+topbar()+'<main class="content feed-content"><header class="feed-header"><h1>Feed</h1><span class="feed-ticker">🔥 '+state.streak+' hari</span></header><div class="feed-divider"></div>'+activity+tip+'</main>'+bottomNav("learn")+'</div>';}
function leaderboard(){clearRive();let target=1500;let pct=Math.min(state.xp/target*100,100);let rows=[{name:'Alex',xp:1240,note:'Rajin belajar'},{name:'Kamu',xp:state.xp,note:'Terus pertahankan posisi',me:true},{name:'Maya',xp:780,note:'Belajar setiap hari'},{name:'Dimas',xp:620,note:'Streak 4 hari'},{name:'Rina',xp:410,note:'Baru mulai'}].sort(function(a,b){return b.xp-a.xp});let list=rows.map(function(r,i){let medal=i===0?'gold':i===1?'silver':i===2?'bronze':'';return '<div class="league-row'+(r.me?' current':'')+'"><span class="league-rank '+medal+'">'+(i+1)+'</span><div><b>'+esc(r.name)+'</b><small>'+esc(r.note)+'</small></div><strong>'+r.xp+' XP</strong></div>'}).join('');document.getElementById("app").innerHTML='<div class="shell">'+topbar()+'<main class="content league-page"><header class="page-actionbar"><h1>Liga</h1><button class="action-icon" aria-label="Info" onclick="alert(&quot;Liga mingguan memakai XP lokal pada browser ini (demo).&quot;)">ⓘ</button></header><section class="league-banner"><div class="league-trophy">🏆</div><span class="page-kicker">LIGA MINGGUAN</span><h2>Bronze</h2><p>Kumpulkan XP untuk naik ke liga berikutnya.</p><div class="league-progress"><span style="width:'+pct+'%"></span></div><small>'+state.xp+' / '+target+' XP</small></section><section class="league-list"><div class="league-list-head"><b>Papan peringkat</b><span>Demo lokal</span></div>'+list+'</section></main>'+bottomNav("leaderboard")+'</div>';}
function quests(){clearRive();let pct=Math.min(state.quest/3*100,100);let done=state.quest>=3;document.getElementById("app").innerHTML='<div class="shell">'+topbar()+'<main class="content quests-page"><header class="page-actionbar"><button class="back-action" onclick="home()">‹</button><h1>Misi</h1><span class="shop-gems">🔥 '+state.streak+'</span></header><section class="quest"><div class="quest-head"><h2>Misi harian</h2><b>'+state.quest+'/3</b></div><div class="quest-row"><div class="quest-icon">⚡</div><div class="quest-copy"><b>Selesaikan 3 pelajaran</b><small>'+(done?'Selesai! Kembali besok untuk misi baru.':'Dapatkan progres harianmu')+'</small><div class="quest-bar"><div class="quest-fill" style="width:'+pct+'%"></div></div></div></div></section><section class="quest"><div class="quest-head"><h2>Streak</h2><span>🔥 '+state.streak+' hari</span></div><p class="muted">Belajar hari ini untuk menjaga api belajarmu.</p></section><section class="quest"><div class="quest-head"><h2>Energi</h2><span>'+heartBadge(state.hearts)+'</span></div><p class="muted">'+(state.hearts>=HEART_MAX?'Energi penuh.':'Energi pulih otomatis setiap 30 menit, atau isi ulang di toko.')+'</p><button class="secondary" onclick="shop()">BUKA TOKO</button></section></main>'+bottomNav("quests")+'</div>';}
updateDaily();home();