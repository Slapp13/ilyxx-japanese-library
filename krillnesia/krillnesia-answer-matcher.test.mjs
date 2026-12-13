import test from 'node:test';
import assert from 'node:assert/strict';
import { matchAnswer, normalize } from './rules.mjs';
import { BANK } from './bank-active.mjs';
const fixture=(...names)=>names.map(answer=>({answer,aliases:[],tier:'plankton'}));
const sea=()=>BANK.find(q=>q.id==='id-0131').answers;
const exact=(input,answers,expected)=>{const hit=matchAnswer(input,answers);assert.equal(hit?.answer,expected,input);assert.equal(hit?.correction,false,input);};
const corrected=(input,answers,expected)=>{const hit=matchAnswer(input,answers);assert.equal(hit?.answer,expected,input);assert.equal(hit?.correction,true,input);};

test('real V3 sea question accepts short names and equivalents directly',()=>{
  for(const word of ['Hindia','hindia','HINDIA!','Samudera Hindia','Indian Ocean','jawaban saya adalah Hindia','Hindia aja'])exact(word,sea(),'Samudra Hindia');
  for(const [input,expected] of [['Pasifik','Samudra Pasifik'],['Atlantik','Samudra Atlantik'],['Arktik','Samudra Arktik'],['Jawa','Laut Jawa'],['Banda','Laut Banda'],['Mediterania','Laut Mediterania'],['Laut Tiongkok Selatan','Laut Cina Selatan'],['South China Sea','Laut Cina Selatan']])exact(input,sea(),expected);
});
test('real V3 sea question recognizes swapped letters and typos',()=>{
  for(const word of ['hindai','hindya','samudra hindai'])corrected(word,sea(),'Samudra Hindia');
});
test('wrong category, negation, multiple answers and generic fragments are not auto-accepted',()=>{
  for(const word of ['samudra','laut','selatan','Hindia dan Pasifik','bukan Hindia','jawabannya adalah bukan Hindia','Gunung Hindia','Laut Hindia','zzzzzzzz','hind'])assert.equal(matchAnswer(word,sea()),null,word);
});
test('short form collision is rejected; full labels remain accepted',()=>{
  const options=fixture('Selat Sunda','Laut Sunda','Gunung Salak');
  assert.equal(matchAnswer('Sunda',options),null);
  exact('Selat Sunda',options,'Selat Sunda');exact('Laut Sunda',options,'Laut Sunda');exact('Salak',options,'Gunung Salak');
  assert.equal(matchAnswer('Sundaa',options),null);
});
test('registered exact answer and aliases take precedence over inferred forms',()=>{
  const options=fixture('Ural','Pegunungan Ural');
  exact('Ural',options,'Ural');exact('Pegunungan Ural',options,'Pegunungan Ural');
  assert.equal(matchAnswer('shared',[{answer:'Alpha',aliases:['shared']},{answer:'Beta',aliases:['shared']}]),null);
});
test('ordinary short words and verified synonyms keep the original canonical score',()=>{
  const q=BANK.find(q=>q.id==='id-0105');
  for(const word of ['tisu','tissue','tisu kering','jawabannya tisu','tisu aja'])exact(word,q.answers,'Tisu');
  const full=matchAnswer('Samudra Hindia',sea()),short=matchAnswer('Hindia',sea());
  assert.equal(normalize(full.answer),normalize(short.answer));assert.equal(full.tier,short.tier);
  exact('broom',q.answers,'Sapu');
  exact('Jabar',fixture('Jawa Barat','Jawa Timur'),'Jawa Barat');
  exact('Provinsi Jawa Barat',fixture('Jawa Barat','Jawa Timur'),'Jawa Barat');
  exact('USA',fixture('Amerika Serikat','Kanada'),'Amerika Serikat');
  exact('biner',fixture('Binary search','Linear search'),'Binary search');
  exact('linear',fixture('Binary search','Linear search'),'Linear search');
});
test('numbers, codes and one-to-three-letter unknown inputs are exact-only',()=>{
  const options=fixture('1234','1235','Vitamin B12','Vitamin B2','C++','C#','Go','JavaScript');
  for(const word of ['1236','123','Vitamin B13','Vitamin B1','G','Jav','C'])assert.equal(matchAnswer(word,options),null,word);
  exact('1234',options,'1234');exact('C++',options,'C++');exact('C#',options,'C#');exact('Go',options,'Go');
  corrected('Javascrip',options,'JavaScript');
});
test('fuzzy ambiguity is rejected rather than awarding an arbitrary answer',()=>{
  assert.equal(matchAnswer('jango',fixture('mango','tango')),null);
});
test('all V3 existing exact spellings preserve canonical answer, tier and direct acceptance',()=>{
  assert.equal(BANK.length,429);let checked=0;
  for(const q of BANK)for(const a of q.answers)for(const word of [a.answer,...(a.aliases||[])]){
    const hit=matchAnswer(word,q.answers);assert.equal(hit?.answer,a.answer,q.id+': '+word);
    assert.equal(hit?.tier,a.tier,q.id+': '+word);assert.equal(hit?.correction,false,q.id+': '+word);checked++;
  }
  assert.ok(checked>=20000);console.log('Exact canonical/alias regression:',checked);
});
