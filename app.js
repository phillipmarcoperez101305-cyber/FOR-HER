import {Garden} from './garden.js?v=2';
import {palettes,initial,lilies} from './flowers.js?v=2';
const $=id=>document.getElementById(id), species=['rose','lily','cosmos'];
const defaultNote="If I could tuck a little piece of this evening into your hands, it would be these flowers under a sky full of stars.\n\nI love you, Cyrell. Even on the most ordinary days, you’re my favorite part.";
const input=new URLSearchParams(location.hash.slice(1));
// Snapshots created before the type-drawn version keep their original look.
let ascii=input.get('s')==='ascii'||!input.has('b');
let stems=/^[rlc]{0,12}$/.test(input.get('b')??'-')?Array.from(input.get('b'),s=>species.find(name=>name[0]===s)):[...(ascii?lilies:initial)];
let palette=/^[0123]$/.test(input.get('p'))?+input.get('p'):0;
let message=input.get('m')?.trim().slice(0,500)||defaultNote;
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
  if(message!==defaultNote)data.set('m',message);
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
  $('count').textContent=stems.length+' / 12';
  $('undo').disabled=!stems.length&&!clearHistory;
  $('clear').disabled=!stems.length;
  $('undo').title=$('undo').ariaLabel=clearHistory?'Restore bouquet':'Undo last bloom';
  $('empty').hidden=!!stems.length;$('hint').hidden=!stems.length;
  $('message').textContent=message;
  [...$('palettes').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===palette)));
  [...$('species').children].forEach(b=>b.setAttribute('aria-disabled',String(stems.length>=12)));
}
species.forEach(type=>{
  const b=document.createElement('button');b.dataset.type=type;
  b.setAttribute('aria-label','Plant a '+type);
  b.innerHTML='<img alt="" draggable="false">'+type[0].toUpperCase()+type.slice(1)+icon('plus');
  b.onclick=()=>{
    if(stems.length>=12){toast('All 12 spots are full. Undo a bloom to plant another.');return}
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
let thumbnails=false;
function customize(open){
  scene.hold();
  if(open&&!thumbnails){scene.previews(species);thumbnails=true}
  $('dock').hidden=!open;
  $('customize').setAttribute('aria-expanded',String(open));
  $('customize').querySelector('span').textContent=open?'Done':'Customize';
  $('customize').querySelector('use').setAttribute('href',open?'#check-icon':'#sliders');
  document.body.classList.toggle('customizing',open);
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
  if(on){$('words').value=message;$('words').focus();$('words').select()}
}
$('note').onclick=()=>{scene.hold();editing(false);$('card').showModal()};
$('edit').onclick=()=>editing(true);
$('cancel').onclick=()=>editing(false);
$('words').oninput=()=>$('words').setCustomValidity('');
$('write').onsubmit=e=>{
  e.preventDefault();
  const text=$('words').value.trim();
  if(!text){$('words').setCustomValidity('Write a note for Cyrell.');$('words').reportValidity();return}
  message=text;$('message').textContent=text;editing(false);sync();$('edit').focus();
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

// Quiet, original music-box arpeggios. Nothing plays before a user gesture.
let audio,musicTimer,beat=0;
const chords=[[62,69,74,78,81,78,74,69],[59,66,71,74,78,81,78,74],[55,62,69,71,74,78,74,71],[57,64,69,74,76,73,69,64]];
function chime(){
  const index=beat%8;
  const midi=chords[Math.floor(beat++/8)%4][index];
  const t=audio.currentTime;
  for(const ratio of [1,2.003]){
    const osc=audio.createOscillator(),gain=audio.createGain();
    osc.frequency.value=440*2**((midi-69)/12)*ratio;
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime((index===0?.057:.036)/ratio**2,t+.038);
    gain.gain.exponentialRampToValueAtTime(.0001,t+3.5/ratio);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);osc.stop(t+3.6);
  }
}
$('music').onclick=async()=>{
  try{
    const playing=!musicTimer;
    if(playing){
      audio??=new AudioContext();await audio.resume();chime();musicTimer=setInterval(chime,540)
    }else{
      clearInterval(musicTimer);musicTimer=null;await audio.suspend()
    }
    $('music').setAttribute('aria-pressed',String(playing));$('music').querySelector('.meter').hidden=!playing;
    $('music').title=$('music').ariaLabel=playing?'Pause music':'Play music';
  }catch{toast('Music is unavailable in this browser.')}
};
