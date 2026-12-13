import {Garden} from './garden.js?v=4';
import {palettes,initial,lilies} from './flowers.js?v=4';
const $=id=>document.getElementById(id), species=['rose','lily','cosmos'];
const maxFlowers=30;
const input=new URLSearchParams(location.hash.slice(1));
const originalName=$('recipient').textContent,originalDedication=$('dedication').textContent;
// A shared card is a snapshot. Only the plain address opens the local card.
const cardKey='FOR-HER:card:v1';
let savedCard=null;
try{
  const card=JSON.parse(localStorage.getItem(cardKey));
  if(card&&['m','n','d'].every(key=>typeof card[key]==='string'))savedCard=card;
}catch{}
const cardValue=key=>input.get(key)??(!location.hash?savedCard?.[key]:undefined);
const field=(key,id)=>cardValue(key)?.replace(/[\r\n]+/g,' ').slice(0,$(id).maxLength).trim();
let recipient=field('n','nameInput')||originalName;
let dedication=field('d','dedicationInput')||originalDedication;
const defaultNote=()=>"If I could tuck a little piece of this evening into your hands, it would be these flowers under a sky full of stars.\n\nI love you, "+recipient+". Even on the most ordinary days, you’re my favorite part.";
// Snapshots created before the type-drawn version keep their original look.
let ascii=input.get('s')==='ascii'||!input.has('b');
const order=input.get('b');
let stems=order!==null&&order.length<=maxFlowers&&/^[rlc]*$/.test(order)
  ?Array.from(order,s=>species.find(name=>name[0]===s)):[...(ascii?lilies:initial)];
let palette=/^[0123]$/.test(input.get('p'))?+input.get('p'):0;
let message=cardValue('m')?.trim().slice(0,500)||'';
const startAngle= (+input.get('a')%360||0)*Math.PI/180;
let clearHistory,toastTimer;
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'-icon"/></svg>';
function toast(words){
  $('toast').textContent=words;$('toast').classList.add('show');clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2300);
}
function url(){
  const link=new URL(location.pathname,location.origin);
  const data=new URLSearchParams({b:stems.map(f=>f[0]).join(''),p:palette});
  if(ascii)data.set('s','ascii');
  if(recipient!==originalName)data.set('n',recipient);
  if(dedication!==originalDedication)data.set('d',dedication);
  if(message)data.set('m',message);
  const rotation=Math.round((scene.angle*180/Math.PI)%360);
  const tilt=Math.round(scene.pitch*180/Math.PI);
  if(rotation)data.set('a',rotation);
  if(tilt)data.set('t',tilt);
  link.hash=data.toString();
  return link.href;
}
function sync(){
  try{history.replaceState(null,'',url())}catch{}
}
function update(animate=false){
  if(ascii!==scene.ascii)scene.setStyle(ascii);
  scene.set(stems,palette,animate);
  $('asciiMode').setAttribute('aria-pressed',String(ascii));
  $('classicMode').setAttribute('aria-pressed',String(!ascii));
  $('replay').disabled=!stems.length;
  $('count').textContent=stems.length+' / '+maxFlowers;
  $('undo').disabled=!stems.length&&!clearHistory;
  $('clear').disabled=!stems.length;
  $('undo').title=$('undo').ariaLabel=clearHistory?'Restore bouquet':'Undo last flower';
  $('empty').hidden=!!stems.length;$('hint').hidden=!stems.length;
  [...$('palettes').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===palette)));
  [...$('species').children].forEach(b=>b.setAttribute('aria-disabled',String(stems.length>=maxFlowers)));
}
species.forEach(type=>{
  const b=document.createElement('button');b.dataset.type=type;
  b.setAttribute('aria-label','Plant a '+type);
  b.innerHTML='<img alt="" draggable="false">'+type[0].toUpperCase()+type.slice(1)+icon('plus');
  b.onclick=()=>{
    if(stems.length>=maxFlowers){toast('All '+maxFlowers+' spots are full. Undo a flower to plant another.');return}
    clearHistory=null;stems.push(type);update(true);sync();
  };
  $('species').append(b)
});
palettes.forEach(({name},i)=>{
  const b=document.createElement('button');
  b.innerHTML='<span class="swatch">'+icon('check')+'</span>'+name;
  b.onclick=()=>{if(i!==palette){palette=i;update();sync()}};
  $('palettes').append(b)
});

const scene=new Garden($('flowers'),startAngle,sync);
scene.pitch=Math.min(.68,Math.max(-.75,(+input.get('t')||0)*Math.PI/180));
update();
scene.present();
function fitHeading(){
  const line=$('recipient').parentElement;
  line.style.fontSize='';
  const em=parseFloat(getComputedStyle(line).fontSize);
  const available=$('editHeading').clientWidth-8;
  const factor=Math.min(1,available/(line.offsetWidth+1.24*em));
  if(factor<1)line.style.fontSize=(em*factor)+'px';
}
function saveCard(){
  const card={n:recipient,d:dedication,m:message};
  try{
    localStorage.setItem(cardKey,JSON.stringify(card));
    savedCard=card;
    return true;
  }catch{return false}
}
function updateHeading(){
  $('dedication').textContent=$('cardDedication').textContent=dedication;
  $('recipient').textContent=$('cardName').textContent=recipient;
  $('editHeading').ariaLabel='Edit dedication, '+dedication+' '+recipient;
  $('message').textContent=message||defaultNote();
  document.title=dedication+' '+recipient+' ♡';
  fitHeading();
}
updateHeading();
document.fonts.ready.then(fitHeading);
window.addEventListener('resize',fitHeading);
$('editHeading').onclick=event=>{
  scene.hold();
  $('nameInput').value=recipient;
  $('dedicationInput').value=dedication;
  $('headingDialog').showModal();
  const selected=event.target.closest('.name')?$('nameInput'):$('dedicationInput');
  selected.focus();
  selected.select();
};
$('headingForm').onsubmit=event=>{
  event.preventDefault();
  for(const id of ['dedicationInput','nameInput']){
    const el=$(id);
    if(!el.value.trim()){
      el.focus();
      el.value='';
      el.reportValidity();
      return;
    }
  }
  recipient=$('nameInput').value.trim();
  dedication=$('dedicationInput').value.trim();
  updateHeading();
  if(savedCard&&message===savedCard.m)saveCard();
  sync();
  $('headingDialog').close();
};

let thumbnails=false;
function customize(open){
  scene.hold();
  if(open&&!thumbnails){scene.previews(species);thumbnails=true}
  $('dock').hidden=!open;
  $('customize').setAttribute('aria-expanded',String(open));
  $('customize').querySelector('span').textContent=open?'Done':'Customize';
  $('customize').querySelector('use').setAttribute('href',open?'#check-icon':'#sliders');
  document.body.classList.toggle('customizing',open);
  fitHeading();
  scene.resize();
}
function switchMode(next){
  if(next===ascii)return;
  scene.hold();
  const old=ascii?lilies:initial;
  if(old.join()===stems.join())stems=[...(next?lilies:initial)];
  ascii=next;
  update();sync();
}
$('customize').onclick=()=>customize($('dock').hidden);
$('replay').onclick=()=>scene.replay();
$('classicMode').onclick=()=>switchMode(false);
$('asciiMode').onclick=()=>switchMode(true);
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!$('dock').hidden&&!document.querySelector('dialog[open]')){
    customize(false);$('customize').focus();
  }
});
$('undo').onclick=()=>{
  if(clearHistory){stems=clearHistory;clearHistory=null}else stems.pop();
  update();sync()
};
$('clear').onclick=()=>$('confirm').showModal();
$('clearAll').onclick=()=>{
  $('confirm').close();clearHistory=stems;stems=[];scene.angle=scene.pitch=scene.velocity=0;update();sync()
};
document.querySelectorAll('.close').forEach(el=>el.onclick=()=>el.closest('dialog').close());
document.querySelectorAll('dialog').forEach(dialog=>dialog.onclick=e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
});
function editing(on){
  $('read').hidden=on;$('write').hidden=!on;
  $('noteStatus').textContent='';
  if(on){
    $('words').setCustomValidity('');
    $('words').value=message||defaultNote();
    $('restoreNote').hidden=!savedCard?.m||savedCard.m===message;
    $('words').focus();$('words').select();
  }
}
$('note').onclick=()=>{scene.hold();editing(false);$('card').showModal()};
$('edit').onclick=()=>editing(true);
$('restoreNote').onclick=()=>{
  $('words').value=savedCard.m;
  $('words').setCustomValidity('');
  $('words').focus();
};
$('cancel').onclick=()=>editing(false);
$('words').oninput=()=>$('words').setCustomValidity('');
$('write').onsubmit=e=>{
  e.preventDefault();
  const text=$('words').value.trim();
  if(!text){$('words').setCustomValidity('Write a note for '+recipient+'.');$('words').reportValidity();return}
  message=text===defaultNote()?'':text;
  $('message').textContent=text;
  editing(false);sync();$('edit').focus();
  $('noteStatus').textContent=saveCard()?'Saved in this browser. Share a new link to send this version.':'Browser storage is unavailable. Copy the share link to keep this note.';
};

$('share').onclick=()=>{
  scene.hold();scene.velocity=0;$('url').value=url();
  $('copy').innerHTML=icon('copy')+'Copy link';$('copyStatus').textContent='';
  $('native').hidden=!navigator.share;$('sharing').showModal();
};
$('url').onclick=()=>$('url').select();
$('native').onclick=async()=>{
  try{await navigator.share({title:document.title,url:$('url').value})}
  catch(e){if(e.name!=='AbortError')$('copyStatus').textContent='Use Copy link to share this bouquet.'}
};
$('copy').onclick=async()=>{
  let ok=false;
  try{await navigator.clipboard.writeText($('url').value);ok=true}
  catch{
    $('url').select();try{ok=document.execCommand('copy')}catch{}
  }
  if(ok)$('copy').innerHTML=icon('check')+'Link copied';
  else $('copyStatus').textContent='Select and copy the link above.';
};

// Browsers that block audible autoplay can start the same track on a
// visitor's first gesture. An explicit pause always takes priority.
const music=$('music'),song=$('soundtrack');
const unlock=new AbortController();
song.volume=.36;
function musicState(on){
  music.setAttribute('aria-pressed',String(on));
  music.querySelector('.meter').hidden=!on;
  music.title=music.ariaLabel=(on?'Pause':'Play')+' Thinkin Bout You by Frank Ocean';
}
async function playSong(explicit=false){
  try{
    if(song.error)song.load();
    await song.play();
  }catch(error){
    if(explicit&&error.name!=='AbortError')toast('Couldn’t play the song. Tap the music button to retry.');
  }
}
song.addEventListener('playing',()=>{unlock.abort();musicState(true)});
song.addEventListener('pause',()=>musicState(false));
song.addEventListener('error',()=>musicState(false));
music.onclick=()=>{
  unlock.abort();
  if(song.paused)playSong(true);
  else song.pause();
};
function startOnGesture(event){
  if(music.contains(event.target)||!song.paused)return;
  if(event.type==='keydown'&&!['Enter',' ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
  playSong();
}
for(const type of ['pointerup','click','keydown']){
  document.addEventListener(type,startOnGesture,{capture:true,signal:unlock.signal});
}
playSong();
