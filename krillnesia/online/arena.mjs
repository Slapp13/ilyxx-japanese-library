import { Ocean } from '../ocean.mjs';
import { Sound } from '../sound.mjs';
import { TIERS } from '../rules.mjs';
import { iconFor } from '../presentation.mjs';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>(Number(v)||0).toLocaleString('id-ID');
const asset=n=>new URL('../assets/'+n+'.svg',import.meta.url).href;
const avatars=['krill','schooler','rare','deepcut','evil'];
const settings=()=>{try{return JSON.parse(localStorage.getItem('ily:selam:v1:settings')||'{}')||{}}catch{return {}}};
export function arenaClock(s,id,now,connected){
 const duel=s?.gameType==='duel',own=s?.players?.find(p=>p.id===id),deadline=duel?s?.roundEndsAt:s?.fuseEndsAt,duration=duel?s?.roundMs||25000:30000;
 const playing=s?.status==='playing'&&Number.isFinite(deadline),remaining=playing?Math.max(0,deadline-now):0,preview=!!(playing&&duel&&now<s.roundStartAt),countdown=preview?Math.max(1,Math.ceil((s.roundStartAt-now)/1000)):0;
 const eligible=!!(playing&&own?.alive&&remaining>0&&!preview&&(duel?!own.answered:s.currentHolderId===id));
 return {duel,own,playing:!!playing,remaining,duration,preview,countdown,eligible,canAnswer:eligible&&connected,ratio:playing?Math.max(0,Math.min(1,remaining/duration)):0};
}
export function arenaPhase(s){return ['playing','finished','expired'].includes(s?.status)?s.status:'lobby'}
export class MultiplayerArena{
 constructor(){
  this.root=$('multiplayer-arena');this.hub=$('online-hub');this.room=$('party-room');this.home=$('party-room-home');this.slot=$('arena-room-slot');this.sound=new Sound();this.sound.mute(!!settings().muted);this.active=false;this.scene=null;this.last=null;this.lastCountdown=null;this.lastCanAnswer=false;this.feedbackTimeout=null;this.lastEventKey='';this.setMuteLabel();
  $('arena-mute').addEventListener('click',()=>{const muted=!this.sound.muted;this.sound.mute(muted);try{localStorage.setItem('ily:selam:v1:settings',JSON.stringify({...settings(),muted}))}catch{}this.setMuteLabel();if(!muted)void this.sound.init()});
  const unlock=()=>{if(!this.sound.muted)void this.sound.init()};document.addEventListener('pointerdown',unlock,{once:true});document.addEventListener('keydown',unlock,{once:true});
  window.addEventListener('hashchange',()=>{if(this.active&&location.hash!=='#arena')history.replaceState(history.state,'',location.pathname+location.search+'#arena')});
 }
 setMuteLabel(){const b=$('arena-mute');b.textContent=this.sound.muted?'SUARA OFF':'SUARA ON';b.setAttribute('aria-pressed',String(this.sound.muted));b.setAttribute('aria-label',this.sound.muted?'Nyalakan suara':'Matikan suara')}
 enter(s){
  if(this.active)return;this.active=true;this.slot.append(this.room);this.hub.hidden=true;this.root.hidden=false;document.body.classList.add('arena-active');history.replaceState(history.state,'',location.pathname+location.search+'#arena');window.scrollTo(0,0);
  const config=settings(),a=window.IlyxxID?.get?.()?.avatar;$('arena-mascot').querySelector('img').src=asset(avatars.includes(a)?a:avatars.includes(config.buddy)?config.buddy:'krill');
  try{if(!this.scene)this.scene=new Ocean($('arena-ocean'),$('arena-mascot'));this.scene.suspended=false;this.scene.lowPower=!!config.lowPower;this.scene.setPhase('answering');this.scene.resize()}catch(e){console.warn('Arena ocean fallback',e)}
  this.root.classList.toggle('arena-low-power',!!config.lowPower);this.root.classList.toggle('arena-colorblind',!!config.colorblind);$('arena-title').focus({preventScroll:true});if(s.status==='playing')this.sound.event('begin');
 }
 exit(){
  if(this.active){this.active=false;if(this.scene)this.scene.suspended=true;this.home.append(this.room);this.root.hidden=true;this.hub.hidden=false;document.body.classList.remove('arena-active');window.scrollTo(0,$('pesta').offsetTop)}
  if(location.hash==='#arena')history.replaceState(history.state,'',location.pathname+location.search+'#pesta');clearTimeout(this.feedbackTimeout);$('arena-feedback').hidden=true;$('arena-result').hidden=true;this.last=null;this.lastEventKey='';this.lastCanAnswer=false;this.lastCountdown=null;this.root.removeAttribute('data-state');
 }
 playerCards(s,id){const duel=s.gameType==='duel',a=window.IlyxxID?.get?.()?.avatar,b=settings().buddy;return [...s.players].sort((x,y)=>Number(y.id===id)-Number(x.id===id)).map((p,i)=>{
  const own=p.id===id,holder=!duel&&p.id===s.currentHolderId,avatar=own?(avatars.includes(a)?a:avatars.includes(b)?b:'krill'):duel?'schooler':avatars[(i+1)%avatars.length],hearts=Math.min(5,Math.max(0,Number(p.hearts)||0));
  const state=!p.online?'Terputus':!p.alive?'Tersingkir':duel?(p.answered?'Sudah menjawab':'Belum menjawab'):holder?'Memegang buntal':'Menunggu giliran';
  const cls=['arena-player','pixel-frame',own?'own':'',holder?'current':'',duel&&p.answered?'answered':'',!p.alive?'dead':''].filter(Boolean).join(' ');
  return '<article class="'+cls+'"><div class="arena-player-identity"><img src="'+asset(avatar)+'" alt="" width="44" height="44"><div><small class="arena-player-role">'+(own?'KAMU':duel?'LAWAN':p.id===s.hostId?'HOST':'PENYELAM')+'</small><strong>'+esc(p.name)+'</strong></div></div><div class="arena-player-metrics"><strong>'+num(p.score)+' <small>PTS</small></strong>'+(duel?'<span>'+num(p.score*10)+'m</span>':'<span class="arena-hearts" aria-label="'+hearts+' hati">'+'♥'.repeat(hearts)+'<i>'+'♡'.repeat(5-hearts)+'</i></span>')+'</div><small class="arena-player-state">'+esc(state)+'</small></article>'}).join('')}
 feedback(title,detail,tier){const box=$('arena-feedback');clearTimeout(this.feedbackTimeout);box.style.setProperty('--feedback-color',TIERS[tier]?.color||'#b7d6ea');$('arena-feedback-title').textContent=title;$('arena-feedback-detail').textContent=detail;const img=$('arena-feedback-icon');img.hidden=!iconFor(tier);if(!img.hidden)img.src=asset(iconFor(tier));box.hidden=false;box.classList.remove('arena-pop');void box.offsetWidth;box.classList.add('arena-pop');this.feedbackTimeout=setTimeout(()=>{box.hidden=true;box.classList.remove('arena-pop')},2600)}
 render(s,id){
  const phase=arenaPhase(s);if(phase==='lobby'){this.exit();return}this.enter(s);
  const duel=s.gameType==='duel',own=s.players.find(p=>p.id===id),holder=s.players.find(p=>p.id===s.currentHolderId),previous=this.last,prevOwn=previous?.players.find(p=>p.id===id);
  this.root.dataset.mode=duel?'duel':'party';this.root.dataset.state=phase;$('arena-title').textContent=duel?'DUEL ONLINE':'PESTA IKAN BUNTAL';$('arena-match-mode').textContent=duel?'1 VS 1 · 7 SOAL':s.players.length+' PENYELAM · '+(s.mode==='rated'?'BERPERINGKAT':'SANTAI');
  $('arena-round-label').textContent=duel?'SOAL '+Math.min(7,s.round)+' DARI 7':'SOAL '+s.round;$('arena-round-dots').hidden=!duel;$('arena-round-dots').innerHTML=duel?Array.from({length:7},(_,i)=>'<i class="'+(i<(s.duelHistory?.length||0)?'done':i===s.round-1?'active':'')+'"></i>').join(''):'';
  $('arena-depth').textContent=num((own?.score||0)*10)+'m';$('arena-turn').textContent=duel?(own?.answered?'Jawaban terkunci · menunggu lawan':'Selami jawaban yang langka'):!own?.alive?'Kamu tersingkir · mode penonton':holder?.id===id?'GILIRANMU! Jawab dan oper buntal.':(holder?.name||'Penyelam')+' memegang buntal';$('arena-puffer').hidden=duel;$('arena-puffer').classList.toggle('holding',holder?.id===id);
  $('party-players').innerHTML=this.playerCards(s,id);
  if(this.scene&&(!previous||prevOwn?.score!==own?.score)){const depth=(own?.score||0)*10;this.scene.setDepth(depth);this.scene.roundIndex=s.round;this.scene.moveCamera(depth+80,previous?950:1)}
  const event=s.lastEvent,key=event?[event.type,event.at,event.playerId,event.eliminatedId,s.round].join(':'):'',fresh=previous&&key&&this.lastEventKey!==key,h=s.duelHistory||[];
  if(previous&&duel&&h.length>(previous.duelHistory?.length||0)){const r=h.at(-1)?.results?.find(p=>p.playerId===id);if(r){this.feedback(r.tier?TIERS[r.tier]?.name.toUpperCase()||'JAWABAN DITERIMA':'WAKTU HABIS',r.answer?r.answer+' · +'+r.score+' poin':'Tidak ada jawaban',r.tier);if(!(prevOwn?.answered&&r.score>0))this.sound.event(r.tier||'miss');if(r.tier&&r.score>=60)this.scene?.burst(TIERS[r.tier]?.color,18)}}
  else if(fresh&&!duel&&event.type==='answer-accepted'){const name=s.players.find(p=>p.id===event.playerId)?.name||'Penyelam';this.feedback(event.playerId===id?(TIERS[event.tier]?.name.toUpperCase()||'JAWABAN DITERIMA'):name+' mengoper buntal',event.answer+' · +'+event.score+' poin'+(event.extraHeart?' · +1 hati':''),event.tier);if(event.playerId===id){this.sound.event(event.tier||'submit');this.scene?.burst(TIERS[event.tier]?.color,12)}}
  else if(fresh&&!duel&&event.type==='fuse-popped'){const hit=s.players.find(p=>p.id===event.eliminatedId);this.feedback('BUNTAL MELETUS!',hit?hit.name+(hit.alive?' kehilangan 1 hati':' tersingkir'):'Giliran berubah',null);this.sound.event('miss')}
  else if(previous&&duel&&own?.answered&&!prevOwn?.answered&&own.score>prevOwn.score){const pts=own.score-prevOwn.score,tier=Object.keys(TIERS).find(k=>TIERS[k].score===pts);this.feedback(tier?TIERS[tier].name.toUpperCase():'JAWABAN DITERIMA','+'+pts+' poin · '+num(pts*10)+'m',tier);this.sound.event(tier||'submit');if(pts>=60)this.scene?.burst(TIERS[tier]?.color,18)}
  if(previous&&previous.round!==s.round)this.lastCountdown=null;this.lastEventKey=key;this.last=s;
  $('arena-result').hidden=phase==='playing';if(phase!=='playing'){const winner=s.players.find(p=>p.id===s.winnerId);$('arena-result-label').textContent=phase==='expired'?'RUANG BERAKHIR':winner?.id===id?'KAMU MENANG!':winner?'SELAM SELESAI':'HASIL SERI';$('arena-result-name').textContent=phase==='expired'?'Ruang kedaluwarsa':winner?winner.name+' menang':'Tidak ada pemenang';$('arena-result-score').textContent=num(own?.score)+' poin · '+num((own?.score||0)*10)+'m';$('arena-rematch').hidden=phase==='expired';if(!previous||previous.status!==phase){this.sound.event('surface');$('arena-result-label').focus({preventScroll:true})}}
 }
 tick(clock,connected){if(!this.active||!this.last)return;const connection=$('arena-connection');connection.textContent=connected?'● TERHUBUNG':'○ MENYAMBUNG ULANG';connection.classList.toggle('offline',!connected);$('arena-countdown').hidden=!clock.preview;if(clock.preview){$('arena-countdown').textContent=String(clock.countdown);if(this.lastCountdown!==clock.countdown){this.lastCountdown=clock.countdown;this.sound.event('tick')}}else this.lastCountdown=null;
 this.root.classList.toggle('arena-urgent',clock.playing&&!clock.preview&&clock.remaining<8000);$('arena-waiting').hidden=!clock.playing||clock.preview||clock.canAnswer;$('arena-waiting').textContent=!connected?'Koneksi terputus. Jawaban dinonaktifkan sementara.':clock.remaining<=0?'Menunggu ronde berikutnya...':clock.duel?'Jawaban terkunci. Menunggu lawan...':clock.own?.alive?'Tunggu giliranmu...':'Saksikan penyelam yang tersisa.';
 if(clock.canAnswer&&!this.lastCanAnswer&&matchMedia('(pointer:fine)').matches&&!document.hidden)$('party-answer').focus({preventScroll:true});this.lastCanAnswer=clock.canAnswer;
 }
 rejected(){if(this.active){this.sound.event('reject');const i=$('party-answer');i.classList.remove('shake');void i.offsetWidth;i.classList.add('shake')}}
 submitted(){if(this.active)this.sound.event('submit')}
}
