import { read, save, dayLabel, awardGems } from './progress.mjs';
const format=d=>d.toISOString().slice(0,10);
export function periodKeys(today=dayLabel()){
 const date=new Date(today+'T00:00:00Z');if(!Number.isFinite(date.getTime())||format(date)!==today)throw new TypeError('Invalid study date');
 const monday=new Date(date);monday.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));
 return {daily:today,weekly:format(monday),monthly:today.slice(0,7)+'-01'};
}
export const OBJECTIVES=Object.freeze([
 {id:'daily-sessions',period:'daily',title:'Mulai petualangan',description:'Selesaikan 2 sesi belajar hari ini.',metric:'sessions',target:2,reward:10},
 {id:'daily-modes',period:'daily',title:'Jelajahi cara belajar',description:'Gunakan 2 jenis latihan hari ini.',metric:'modes',target:2,reward:15},
 {id:'weekly-sessions',period:'weekly',title:'Weekly explorer',description:'Selesaikan 10 sesi dalam satu minggu.',metric:'sessions',target:10,reward:35},
 {id:'weekly-days',period:'weekly',title:'Konsisten belajar',description:'Belajar pada 5 hari berbeda minggu ini.',metric:'days',target:5,reward:50},
 {id:'monthly-days',period:'monthly',title:'Monthly champion',description:'Belajar pada 15 hari berbeda bulan ini.',metric:'days',target:15,reward:100}
]);
export function getChallenges(today=dayLabel()){
 const keys=periodKeys(today);const raw=read('studySessions',{});const history=raw&&typeof raw==='object'?raw:{};const claims=read('challengeClaims',{});const claimed=claims&&typeof claims==='object'?claims:{};
 return OBJECTIVES.map(objective=>{const start=keys[objective.period];const days=Object.keys(history).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=start&&d<=today&&Array.isArray(history[d])&&history[d].length);const sessions=days.flatMap(d=>[...new Set(history[d].filter(id=>typeof id==='string'&&id.includes(':')))]);const modes=new Set(sessions.map(id=>id.split(':')[0]));const counts={days:days.length,sessions:sessions.length,modes:modes.size};const progress=Math.min(objective.target,counts[objective.metric]);const key=objective.id+'@'+start;return {...objective,start,key,progress,complete:progress>=objective.target,claimed:claimed[key]===true};});
}
export function claimChallenge(id,today=dayLabel()){
 const item=getChallenges(today).find(c=>c.id===id);if(!item||!item.complete||item.claimed)return {success:false,reward:0};
 const raw=read('challengeClaims',{});const claims=raw&&typeof raw==='object'&&!Array.isArray(raw)?{...raw}:{};claims[item.key]=true;save('challengeClaims',claims);awardGems(item.reward);return {success:true,reward:item.reward};
}
