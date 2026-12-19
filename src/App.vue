<script setup lang="ts">
import {ref,computed,watch} from 'vue'
import {invoke,isTauri} from '@tauri-apps/api/core'
import {coffeeUrl} from './coffee.mjs'
import {openUrl} from '@tauri-apps/plugin-opener'
import {parse} from '../status.mjs'
import {transitions,muted,muteKey} from './alerts.mjs'
import {severity} from './severity.mjs'

type Row={activeCheck?:boolean,host:string,name:string,state:string,info:string,ack:boolean,maintenance:boolean}
type Profile={base:string,user:string,db:boolean,remember:boolean}
type Server=Profile & {rows:Row[],error:string,active:boolean,time:string}
const states=['DOWN','CRITICAL','WARNING','UNKNOWN']
const servers=ref<Server[]>((JSON.parse(localStorage.profiles||'[]') as Profile[]).map(p=>({...p,rows:[],error:'',active:p.remember,time:''})))
const id=(s:Profile)=>JSON.stringify([s.base,s.user])
const secrets=new Map<string,string>()
const filter=ref(''), query=ref(''), hide=ref(false), scope=ref('')
const url=ref('')
const db=ref(localStorage.mod!=='monitoring'), user=ref(''), password=ref(''), remember=ref(false)
const modal=ref<HTMLDialogElement>(), error=ref(''), busy=ref(false), auto=ref(false)
const theme=ref(localStorage.theme||'system'), seconds=ref(Number(localStorage.seconds)||30)
const media=matchMedia('(prefers-color-scheme: dark)')
function paint(){
 localStorage.theme=theme.value
 document.documentElement.classList.toggle('dark',theme.value==='dark'||theme.value==='system'&&media.matches)
}
watch(theme,paint,{immediate:true}); media.onchange=paint
let timer:number
function schedule(){
 window.clearTimeout(timer)
 localStorage.seconds=String(seconds.value)
 timer=window.setTimeout(()=>refresh(true),seconds.value*1000)
}
watch(seconds,schedule)
const group=(r:Row)=>r.state==='UNREACHABLE'?'DOWN':r.state
const active=computed(()=>servers.value.filter(s=>s.active))
const selected=computed(()=>active.value.filter(s=>!scope.value||id(s)===scope.value))
const single=computed(()=>selected.value.length===1?selected.value[0]:null)
const rows=computed(()=>selected.value.flatMap(s=>s.rows.map(r=>({...r,server:s}))).sort((a,b)=>states.indexOf(group(a))-states.indexOf(group(b))))
const visible=computed(()=>rows.value.filter(r=>(!filter.value||group(r)===filter.value)&&
 (!hide.value||!(r.ack||r.maintenance))&&[r.host,r.name,r.info].join(' ').toLowerCase().includes(query.value.toLowerCase())))
function save(){
 localStorage.profiles=JSON.stringify(servers.value.map(({base,user,db,remember})=>({base,user,db,remember})))
}
function light(){
 const all=active.value.flatMap(s=>s.rows)
 if(isTauri()&&!mobile)void invoke('indicator',{level:severity(all,!active.value.length||active.value.some(s=>s.error||!s.time)),count:all.length})
}
async function load(s:Server,pw?:string){
 const {base,user,db,remember}=s
 const [hosts,services]=await invoke<[unknown[],unknown[]]>('status',{base,user,db,remember,password:pw??secrets.get(id(s))??null})
 s.rows=[...parse(hosts,false),...parse(services,true)]
 s.error='';s.time=new Date().toLocaleTimeString('nl-NL')
}
const previous=new Map<string,Map<string,string>>()
const warningSound=ref(localStorage.warningSound!=='false')
const criticalSound=ref(localStorage.criticalSound!=='false')
watch(warningSound,v=>localStorage.warningSound=String(v))
watch(criticalSound,v=>localStorage.criticalSound=String(v))
const audioError=ref('')
let context:AudioContext|undefined
async function play(critical:boolean){
 audioError.value=''
 try{
  if(isTauri() && await invoke<boolean>('sound',{critical}))return
  context??=new AudioContext()
  await context.resume()
  for(const [i,hz] of (critical?[880,660,880]:[587]).entries()){
   const osc=context.createOscillator(),gain=context.createGain()
   const t=context.currentTime+i*0.19
   osc.frequency.value=hz
   gain.gain.setValueAtTime(0,t)
   gain.gain.linearRampToValueAtTime(0.14,t+0.01)
   gain.gain.exponentialRampToValueAtTime(0.001,t+0.18)
   osc.connect(gain).connect(context.destination)
   osc.start(t);osc.stop(t+0.19)
  }
 }catch{audioError.value='Geluid afspelen mislukt. Probeer de testknop in Instellingen.'}
}
type Target=Row & {server:Profile}
const mobile=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
const rules=ref<Record<string,number|null>>(JSON.parse(localStorage.mutes||'{}'))
const actionDialog=ref<HTMLDialogElement>(), target=ref<Target>()
const action=ref(''),comment=ref(''),start=ref(''),end=ref(''),notice=ref(''),custom=ref('')
const now=ref(Date.now())
function persist(){localStorage.mutes=JSON.stringify(rules.value)}
function prune(){
 now.value=Date.now()
 for(const [key,until] of Object.entries(rules.value))if(until!==null&&until<=now.value)delete rules.value[key]
 persist()
}
prune();window.setInterval(prune,15000)
function unmute(key:string){delete rules.value[key];persist()}
function keyFor(r:Target){return muteKey(r.server.base,r.host,r.name)}
function mute(minutes:number){
 if(!target.value)return
 const until=minutes===-1?new Date(custom.value).getTime():minutes?Date.now()+minutes*60000:null
 if(until!==null&&!(until>Date.now())){notice.value='Kies een tijd in de toekomst.';return}
 rules.value[keyFor(target.value)]=until;persist();actionDialog.value?.close()
}
function dateInput(offset:number){
 const d=new Date(Date.now()+offset*60000)
 return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
function menu(r:Target){
 target.value=r;action.value='';notice.value='';comment.value=''
 start.value=dateInput(1);end.value=dateInput(61);custom.value=dateInput(60)
 actionDialog.value?.showModal()
}
async function copyText(value:string){
 try{await navigator.clipboard.writeText(value);notice.value='Gekopieerd.'}catch{notice.value='Kopiëren is niet gelukt.'}
}
async function submitAction(){
 const r=target.value
 if(!r||busy.value)return
 if(action.value==='schedule-downtime'&&(!start.value||!end.value||end.value<=start.value)){notice.value='Controleer de begin- en eindtijd.';return}
 const s=r.server
 busy.value=true;notice.value='Bezig…'
 try{
  await invoke('object_action',{base:s.base,user:s.user,password:secrets.get(id(s))??null,target:{
   host:r.host,name:r.name,action:action.value,comment:comment.value,start:start.value,end:end.value}})
  actionDialog.value?.close();failed.value=false;feedback.value='Opdracht bevestigd door Icinga voor '+r.host+' '+r.name
  window.setTimeout(()=>refresh(true),3000)
 }catch(e){notice.value=String(e)}
 finally{busy.value=false;schedule()}
}

async function refresh(automatic=false){
 if(busy.value)return
 busy.value=true
 const alerts=new Set<string>()
 await Promise.all(active.value.map(async s=>{
  if(automatic && /HTTP (401|403)|wachtwoord|sleutelhanger/i.test(s.error))return
  try{
   await load(s)
   const result=transitions(previous.get(id(s)),s.rows,rules.value,s.base)
   previous.set(id(s),result.next)
   for(const state of result.alerts)alerts.add(state)
  }catch(e){s.rows=[];s.error=String(e)}
 }))
 if(criticalSound.value&&alerts.has('CRITICAL'))void play(true)
 else if(warningSound.value&&alerts.has('WARNING'))void play(false)
 busy.value=false;light();schedule()
}
function edit(s?:Server){
 error.value='';password.value=''
 user.value=s?.user||'';url.value=s?.base||''
 db.value=s?.db??(localStorage.mod!=='monitoring');remember.value=s?.remember??false
}
async function connect(){
 if(busy.value)return
 const u=new URL(url.value)
 if(u.protocol!=='https:'||u.username||u.password){error.value='Gebruik HTTPS zonder inloggegevens in het adres.';return}
 const base=u.origin+u.pathname.replace(/\/+$/,'').replace(/\/dashboard$/,'')
 const s:Server={base,user:user.value,db:db.value,remember:remember.value,rows:[],active:true,time:'',error:''}
 const old=servers.value.find(x=>id(x)===id(s))
 const pw=password.value
 busy.value=true;error.value=''
 try{
  await load(s,pw)
  if(old?.remember&&!s.remember)await invoke('forget',{base,user:s.user})
  if(s.remember)secrets.delete(id(s));else secrets.set(id(s),pw)
  previous.set(id(s),transitions(undefined,s.rows).next)
  if(old)Object.assign(old,s);else servers.value.push(s)
  save();scope.value='';filter.value='';query.value='';hide.value=false;modal.value?.close()
 }catch(e){error.value=String(e)}
 finally{busy.value=false;password.value='';light();schedule()}
}
async function disconnect(s:Server,remove:boolean){
 if(busy.value)return
 busy.value=true
 try{
  if(s.remember)await invoke('forget',{base:s.base,user:s.user})
  previous.delete(id(s))
  secrets.delete(id(s));s.remember=false;s.active=false;s.rows=[];s.time='';s.error=''
  if(remove)servers.value=servers.value.filter(x=>id(s)!==id(x))
  scope.value='';save();edit();light()
 }catch(e){error.value=String(e)}
 finally{busy.value=false;schedule()}
}
async function startup(enabled:boolean|null){
 try{auto.value=await invoke<boolean>('startup',{enabled})}
 catch(e){error.value=String(e)}
}
function detail(r:Row & {server:Profile}){
 const d=r.server.db
 const u=new URL(r.server.base+'/'+(d?'icingadb/':'monitoring/')+(r.name?'service':'host')+(d?'':'/show'))
 u.searchParams.set(d&&!r.name?'name':'host',r.host)
 if(r.name)u.searchParams.set(d?'name':'service',r.name)
 void openUrl(u.href)
}
const feedback=ref(''), failed=ref(false), checking=ref(false), cooldown=ref(false)
const targets=computed(()=>single.value?.rows.filter(r=>r.name&&r.activeCheck&&['WARNING','CRITICAL','UNKNOWN'].includes(r.state)).length||0)
watch(single,()=>{feedback.value=''})
async function checkAll(){
 const s=single.value
 if(!s?.db||s.error||busy.value||cooldown.value||!targets.value)return
 busy.value=true;checking.value=true;failed.value=false;feedback.value='Hercontrole aanvragen…'
 try{
  await invoke('check_all',{base:s.base,user:s.user,password:secrets.get(id(s))??null})
  feedback.value='Icinga heeft de hercontrole ingepland. Resultaten volgen bij het verversen.'
  window.setTimeout(()=>refresh(true),5000)
 }catch(e){failed.value=true;feedback.value=String(e)}
 finally{
  checking.value=false;busy.value=false;cooldown.value=true;schedule()
  window.setTimeout(()=>{cooldown.value=false},5000)
 }
}
const coffeeLink=coffeeUrl(import.meta.env.VITE_PAYPAL_URL)
const coffeeError=ref(false)
async function coffee(){
 if(!coffeeLink)return
 coffeeError.value=false
 try{
  if(isTauri())await openUrl(coffeeLink)
  else window.open(coffeeLink,'_blank','noopener,noreferrer')
 }catch{coffeeError.value=true}
}
function settings(){edit();modal.value?.showModal();if(isTauri()&&!mobile)void startup(null)}
if(isTauri()){light();void refresh()}
</script>
<template>
<header><strong><img src="./peil.png" alt="" width="34" style="border-radius:8px">Peil</strong><button :disabled="busy" @click="settings">Instellingen</button></header>
<main>
<p v-if="audioError" class="warn">{{audioError}}</p>
<div class="line"><h2>Problemen</h2><button :disabled="busy||!active.length" @click="refresh()">{{busy?'Ophalen…':'↻ Verversen'}}</button></div>
<select v-if="active.length>1" v-model="scope" :disabled="busy" aria-label="Server"><option value="">Alle servers</option><option v-for="s in active" :key="id(s)" :value="id(s)">{{s.user}} · {{s.base}}</option></select>
<p v-for="s in active" :key="id(s)" :class="{warn:s.error}">{{s.user}} · {{s.base}} · {{s.error||s.time||'Verbinden…'}}</p>
<section><button v-for="s in states" :key="s" :class="[s,{active:filter===s}]" @click="filter=filter===s?'':s"><b>{{selected.some(x=>x.time&&!x.error)?rows.filter(r=>group(r)===s).length:'—'}}</b>{{s}}</button></section>
<template v-if="active.length">
<div class="line filters"><input v-model="query" type="search" placeholder="Zoek host of service"><button class="primary" :disabled="busy||cooldown||!single?.db||!targets" @click="checkAll">{{checking?'Bezig…':'Check All ('+targets+')'}}</button></div>
<p role="status" v-if="feedback" :class="{warn:failed}">{{feedback}}</p>
<p v-if="single?.db">Direct alle actieve probleemservices op deze server controleren, ook verborgen, bevestigde en in onderhoud.</p>
<label><input type="checkbox" v-model="hide"> Verberg bevestigd en onderhoud</label>
<p v-if="selected.some(s=>s.time&&!s.error)">{{visible.length}} van {{rows.length}} problemen zichtbaar</p>
<article v-if="visible.length"><button v-for="r in visible" :key="JSON.stringify([id(r.server),r.host,r.name])" class="row" @contextmenu.prevent="menu(r)" @click="menu(r)">
<span :class="group(r)">{{r.state}}</span><div><strong>{{r.host}} {{r.name}} ⋯</strong><small v-if="muted(rules,r.server.base,r,now)">Geluid gedempt</small><small v-if="selected.length>1">{{r.server.base}}</small><p>{{r.ack?'Bevestigd · ':''}}{{r.maintenance?'Onderhoud · ':''}}{{r.info}}</p></div></button></article>
<p>{{single?(single.db?'':'Check All vereist Icinga DB Web.'):'Selecteer één server voor Check All.'}}</p>
</template>
<template v-else><p>Verbind een Icinga-server om hosts en services te volgen.</p><button class="primary" @click="settings">Verbinden met Icinga</button></template>
</main>
<dialog ref="actionDialog" @cancel="busy && $event.preventDefault()">
<template v-if="target">
<div class="line"><strong>{{target.host}} {{target.name}}</strong><button :disabled="busy" @click="actionDialog?.close()">Sluiten</button></div>
<p>{{target.server.base}}</p>
<p role="status">{{notice}}</p>
<div class="choices" v-if="!action">
<template v-if="target.name">
<button v-if="muted(rules,target.server.base,target,now)" @click="unmute(keyFor(target))">Geluid weer inschakelen</button>
<button @click="action='mute'">Geluid dempen…</button>
</template>
<template v-if="target.server.db">
<button :disabled="busy||target.activeCheck===false" @click="action='check-now';submitAction()">Opnieuw controleren</button>
<button :disabled="target.ack" @click="action='acknowledge'">Acknowledge met commentaar…</button>
<button @click="action='schedule-downtime'">Downtime inplannen…</button>
</template>
<button @click="detail(target)">Open in Icinga ↗</button>
<button @click="copyText(target.host)">Hostnaam kopiëren</button>
<button @click="copyText(target.info)">Foutmelding kopiëren</button>
</div>
<div class="choices" v-else-if="action==='mute'">
<h3>Geluid dempen</h3>
<p>Alleen deze service op deze host en server. De status blijft zichtbaar.</p>
<button v-for="n in [15,60,240,1440]" :key="n" @click="mute(n)">{{n===15?'15 minuten':n/60+' uur'}}</button>
<label>Tot en met<input type="datetime-local" v-model="custom"></label>
<button @click="mute(-1)">Dempen tot dit tijdstip</button>
<button @click="mute(0)">Permanent dempen</button>
</div>
<form v-else-if="action!=='check-now'" @submit.prevent="submitAction">
<h3>{{action==='acknowledge'?'Acknowledge':'Vaste downtime'}}</h3>
<template v-if="action==='schedule-downtime'">
<p>Gebruik de tijdzone van je Icinga Web-account. Alleen dit object.</p>
<label>Start<input required type="datetime-local" v-model="start"></label>
<label>Einde<input required type="datetime-local" v-model="end"></label>
</template>
<label>Commentaar<input required v-model="comment"></label>
<button class="primary" :disabled="busy||!comment.trim()">Bevestigen</button>
</form>
<button v-if="action" :disabled="busy" @click="action='';notice=''">Terug</button>
</template>
</dialog>
<dialog ref="modal" @close="password=''" @cancel="busy && $event.preventDefault()">
<div class="line"><h2>Instellingen</h2><button :disabled="busy" @click="modal?.close()">Sluiten</button></div>
<div class="line"><label>Thema<select v-model="theme"><option value="system">Systeem</option><option value="light">Licht</option><option value="dark">Donker</option></select></label>
<label>Verversen<select v-model="seconds"><option v-for="n in [15,30,60,120,300]" :key="n" :value="n">{{n}} seconden</option></select></label></div>
<label v-if="!mobile"><input type="checkbox" :checked="auto" @click.prevent="startup(!auto)"> Automatisch starten bij inloggen</label>
<h3>Geluid</h3>
<div class="line"><label><input type="checkbox" v-model="criticalSound"> Critical</label><button @click="play(true)">Test Critical</button></div>
<div class="line"><label><input type="checkbox" v-model="warningSound"> Warning</label><button @click="play(false)">Test Warning</button></div>
<p>Alleen bij nieuwe problemen of escalatie. Bevestigde services en onderhoud blijven stil.</p>
<p v-if="audioError" class="warn">{{audioError}}</p>
<h3 v-if="Object.keys(rules).length">Gedempte services</h3>
<div v-for="(until,key) in rules" :key="key"><p>{{JSON.parse(key).join(' · ')}}<br>{{until===null?'Permanent':'Tot '+new Date(until).toLocaleString('nl-NL')}}</p><button @click="unmute(key)">Geluid inschakelen</button></div>
<h3>Servers</h3>
<div v-for="s in servers" :key="id(s)"><p>{{s.user}} · {{s.base}} · {{s.active?'Actief':'Afgemeld'}}</p>
<div class="line"><button :disabled="busy" @click="edit(s)">Invullen</button><button v-if="s.active" :disabled="busy" @click="disconnect(s,false)">Afmelden</button><button :disabled="busy" @click="disconnect(s,true)">Verwijderen</button></div></div>
<form @submit.prevent="connect">
<h3>Verbinding</h3>
<label>Server<input v-model="url" required type="url" placeholder="https://voorbeeld.nl/icingaweb2"></label>
<label>Module<select v-model="db"><option :value="true">Icinga DB Web</option><option :value="false">Monitoring</option></select></label>
<label>Gebruikersnaam<input v-model="user" required></label><label>Wachtwoord<input v-model="password" type="password" required></label>
<label><input v-model="remember" type="checkbox"> Bewaren in sleutelhanger en automatisch verbinden</label>
<p>Afmelden verwijdert het opgeslagen wachtwoord.</p>
<p v-if="error" class="warn" role="alert">{{error}}</p>
<button class="primary" :disabled="busy">{{busy?'Bezig…':'Verbinden'}}</button>
</form>
<footer v-if="coffeeLink" class="coffee">
<button type="button" class="primary" @click="coffee">
<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 9h2a3 3 0 0 1 0 6h-2M3 22h15M6 3v2m4-3v3m4-2v2"/></svg>
Koop een kop koffie <span>PayPal ↗</span>
</button>
<p>Een vrijwillig bedankje voor de maker. Je kiest zelf het bedrag op PayPal. Alle functies blijven gratis.</p>
<p role="alert" v-if="coffeeError" class="warn">PayPal kon niet openen. <a :href="coffeeLink" target="_blank" rel="noopener noreferrer">Open de link</a></p>
</footer></dialog>
</template>
<style>
.coffee{margin-top:22px;border-top:1px solid #8797aa55;padding-top:18px}
.coffee button.primary{display:flex;align-items:center;gap:9px;padding:12px;width:100%;background:#ffcf61;color:#182a3d;font-size:14px}
.coffee button.primary:hover{background:#ffdf91;color:#17283d}
.coffee span{margin-left:auto;min-width:auto;color:inherit;white-space:nowrap}
.coffee p{margin-bottom:0}.coffee a{color:inherit}

body{padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}
.choices{display:grid;gap:7px;margin:12px 0}.choices button{text-align:left}.choices input{display:block;width:100%}dialog strong{overflow-wrap:anywhere;min-width:0;font-size:17px}

main{margin:18px auto}h2{margin:0}section{grid-template-columns:repeat(4,1fr);gap:6px;margin:14px 0}section button{padding:9px 5px;text-align:center;font-size:11px}b{font-size:23px}.row{width:100%;text-align:left;border:none;padding:12px}.filters{margin:16px 0;gap:6px}.filters input{flex:1;min-width:120px;width:50%}button:enabled:hover{background:#e2f1f1;color:#124c51}main>button{margin-top:22px;width:100%}
.DOWN{--c:#992349}.CRITICAL{--c:#c63333}.WARNING{--c:#975800}.UNKNOWN{--c:#6544a4}.warn{color:#c63333}
p{overflow-wrap:anywhere;font-size:13px}dialog{padding:18px;color:inherit}dialog button{font-size:13px;padding:8px}dialog .line label{flex:1;min-width:0}dialog select,main select{display:block;width:100%;margin:7px 0;padding:8px}form input[type=checkbox]{display:inline;width:auto;margin:0}dialog>.line:first-child{margin-bottom:14px}
.dark{color-scheme:dark}.dark body{background:#101b27;color:#e3edf8}.dark :is(dialog,article,button:not(.primary),input,select){background:#1b2b3c;border-color:#374659}.dark :is(p,label,small){color:#b4c7da}.dark .DOWN{--c:#ff8baa}.dark .CRITICAL{--c:#ff9786}.dark .WARNING{--c:#ffc45a}.dark .UNKNOWN{--c:#cbb6ff}.dark .warn{color:#ff9786}.dark button:enabled:hover{background:#295964;color:white}
</style>
