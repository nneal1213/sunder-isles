// Every sound is made by code. Same as Classic.
import { S, $ } from './state.js';
import { TUNE } from './settings.js';
let AC=null,muted=false;
export function noise(len,freq,vol){if(muted)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();AC.resume();const n=AC.sampleRate*len|0,b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**2;const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=freq;g.gain.value=vol;s.connect(f).connect(g).connect(AC.destination);s.start()}catch{}}
// a splash in four parts: the plunge, the slap of water, the spray falling back, then stray drops
export function splashOn(A,dest){
  const out=A.createBiquadFilter();out.type='lowpass';out.frequency.value=1500;out.Q.value=.3;out.connect(dest);
  const t=A.currentTime+.01,env=(g,at,peak,rise,fall)=>{g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(peak,at+rise);g.gain.exponentialRampToValueAtTime(.0001,at+rise+fall)};
  const tone=(at,f0,f1,len,peak)=>{const o=A.createOscillator(),g=A.createGain();o.frequency.setValueAtTime(f0,at);o.frequency.exponentialRampToValueAtTime(f1,at+len);env(g,at,peak,.008,len);o.connect(g).connect(out);o.start(at);o.stop(at+len+.05)};
  const n=A.sampleRate*1.8|0,b=A.createBuffer(1,n,A.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
  const wash=(at,f0,f1,q,rise,fall,peak)=>{const s=A.createBufferSource(),f=A.createBiquadFilter(),g=A.createGain();s.buffer=b;f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(f0,at);f.frequency.exponentialRampToValueAtTime(f1,at+rise+fall);env(g,at,peak,rise,fall);s.connect(f).connect(g).connect(out);s.start(at);s.stop(at+rise+fall+.05)};
  tone(t,170,55,.32,.42);wash(t,850,260,.6,.04,.55,.5);wash(t+.12,1500,520,.4,.24,1.1,.24);
  for(let i=0;i<9;i++){const f=420+Math.random()*520;tone(t+.35+Math.random()*.95,f,f*1.7,.05+Math.random()*.04,.03+Math.random()*.04)}
}
export function splash(){if(muted)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();AC.resume();splashOn(AC,AC.destination)}catch{}}
// the sea and the wind, always there but quiet; the wind you hear is as strong as the wind you aim against
let amb=null,creakAt=0;
export function ambience(){
  if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch{return}}
  AC.resume();
  if(!amb){const n=AC.sampleRate*5|0,b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
    const all=AC.createGain();all.gain.value=0;all.connect(AC.destination);
    const layer=(type,freq,q,rate,sway,vol,swell)=>{const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain(),l=AC.createOscillator(),lf=AC.createGain(),lg=AC.createGain();
      s.buffer=b;s.loop=true;f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=vol;l.frequency.value=rate;lf.gain.value=sway;lg.gain.value=swell;l.connect(lf).connect(f.frequency);l.connect(lg).connect(g.gain);s.connect(f).connect(g).connect(all);s.start(0,Math.random()*4);l.start();return g};
    layer('lowpass',380,.3,.11,120,.075,.045);layer('lowpass',620,.3,.071,160,.03,.022);
    amb={all,wind:layer('bandpass',430,1.6,.19,130,.02,.008)}}
  const t=AC.currentTime,war=['map','aim','fly'].includes(S.G.phase),near=S.G.phase=='map'?.55:1;
  amb.all.gain.setTargetAtTime(muted?0:war?near:.4,t,.6);amb.wind.gain.setTargetAtTime(.012+.075*Math.hypot(...S.G.wind)/TUNE.windMax,t,1);
}
export function pitch(type,f0,f1,len,vol,cut,delay=0){if(muted||!AC)return;const t=AC.currentTime+.01+delay,o=AC.createOscillator(),f=AC.createBiquadFilter(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);f.type='lowpass';f.frequency.value=cut;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+len*.25);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(f).connect(g).connect(AC.destination);o.start(t);o.stop(t+len+.03)}
export function creak(){const p=S.aim.pull;if(Math.abs(p-creakAt)<.045)return;creakAt=p;const f=62+p*46+Math.random()*10;pitch('sawtooth',f,f*1.22,.09,.05,520);if(Math.random()<.4)pitch('sawtooth',f*2.1,f*1.8,.05,.018,900,.04)}
export function gullCry(){const f=1150+Math.random()*250;for(let i=0;i<2+(Math.random()*2|0);i++)pitch('triangle',f,f*.62,.26,.014,1700,i*.34)}
export function horn(){for(const[f,d,l]of[[147,0,.55],[196,.42,1.5]]){pitch('sawtooth',f,f*1.005,l,.07,620,d);pitch('sawtooth',f*1.5,f*1.507,l,.03,620,d)}}
export const live=()=>!!AC;
addEventListener('pointerdown',()=>{if(S.G)ambience()});
document.addEventListener('visibilitychange',()=>{if(AC)document.hidden?AC.suspend():AC.resume()});
$('mute').onclick=()=>{muted=!muted;setTimeout(ambience);$('mute').textContent=muted?'Sound off':'Sound on';$('mute').setAttribute('aria-pressed',muted)};
