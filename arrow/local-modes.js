/* Local web rules; not a claim of original server parity. */
(()=>{
const day=()=>new Date().toISOString().slice(0,10);
const state=()=>pref.localModes??=( {daily:{},rushBest:0} );
const dailyIndex=()=>Math.floor(Date.now()/86400000)%PACKS.daily.count+1;
let rushDeadline=0,rushScore=0,rushActive=false,interval=0;
const panel=document.createElement('div');panel.style.cssText='position:absolute;top:12%;left:8%;right:8%;text-align:center;pointer-events:none;font-weight:bold';panel.hidden=true;app.append(panel);
const originalHome=home,originalStart=start,originalWin=recordProfileWin;
home=function(){rushActive=false;clearInterval(interval);panel.hidden=true;originalHome();};
start=async function(m='main',n=pref.level){clearInterval(interval);panel.hidden=true;await originalStart(m,n);if(!board||mode!==m)return;if(m==='daily'){panel.hidden=false;panel.textContent='Daily Challenge · '+day();}if(m==='rush'&&rushActive){panel.hidden=false;const tick=()=>{let left=Math.max(0,Math.ceil((rushDeadline-Date.now())/1000));panel.textContent='Thunder Rush · '+left+'s · '+rushScore+' cleared';if(!left){clearInterval(interval);rushActive=false;locked=true;clearTimeout(timer);dialog('Time up! Cleared: '+rushScore,home);$('no').onclick=home;}};tick();interval=setInterval(tick,250);}};
recordProfileWin=function(){originalWin();if(mode==='daily'){state().daily[day()]=true;save();}if(mode==='rush'&&rushActive){rushScore++;state().rushBest=Math.max(state().rushBest,rushScore);save();}};
const daily=document.createElement('button');daily.textContent='Daily Challenge';daily.dataset.localDaily='true';daily.style.cssText='position:absolute;bottom:calc(var(--nav-height) + 8px);left:25%;width:50%;min-height:32px;font-weight:bold;color:var(--blue)';$('home').append(daily);
daily.onclick=()=>start('daily',dailyIndex());
$('rushTab').onclick=()=>{rushScore=0;rushDeadline=Date.now()+120000;rushActive=true;start('rush',1);};
const oldHome=home;home=function(){if(rushActive&&Date.now()<rushDeadline&&board&&mode==='rush'&&!board.arrows.length){start('rush',number+1);return;}oldHome();daily.textContent=state().daily[day()]?'Daily Challenge ✓':'Daily Challenge';};
$('homeTab').onclick=()=>{rushActive=false;home()};$('back').onclick=()=>{rushActive=false;home()};$('continue').onclick=()=>home();$('play').onclick=()=>start();
})();
