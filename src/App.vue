<script setup lang="ts">
import {ref,computed} from 'vue'
import {invoke,isTauri} from '@tauri-apps/api/core'
import {openUrl} from '@tauri-apps/plugin-opener'
import {parse} from '../status.mjs'

type Row={host:string,name:string,state:string,info:string,ack:boolean,maintenance:boolean}
const states=['DOWN','CRITICAL','WARNING','UNKNOWN']
const colors=['#992349','#c63333','#975800','#6544a4']
const rows=ref<Row[]>([]), filter=ref(''), query=ref(''), hide=ref(false)
const url=ref(localStorage.base||import.meta.env.VITE_ICINGA_URL || '')
const db=ref(localStorage.mod!=='monitoring'), user=ref(''), password=ref('')
const msg=ref('Meld je aan om actuele problemen te bekijken.'), busy=ref(false), live=ref(false)
const modal=ref<HTMLDialogElement>(), error=ref('')
let session:{base:string,user:string,password:string,db:boolean}|undefined
const group=(r:Row)=>r.state==='UNREACHABLE'?'DOWN':r.state
const visible=computed(()=>rows.value.filter(r=>(!filter.value||group(r)===filter.value)&&
  (!hide.value||!(r.ack||r.maintenance))&&[r.host,r.name,r.info].join(' ').toLowerCase().includes(query.value.toLowerCase())))
function light(level=4){
 if(isTauri())void invoke('indicator',{level,count:rows.value.length})
}
light()
function connect(){
 const u=new URL(url.value)
 if(u.protocol!=='https:'||u.username||u.password){error.value='Gebruik een HTTPS-adres zonder inloggegevens.';return}
 const base=u.origin+u.pathname.replace(/\/+$/,'').replace(/\/dashboard$/,'')
 localStorage.base=base
 localStorage.mod=db.value?'db':'monitoring'
 session={base,user:user.value,password:password.value,db:db.value}
 password.value='';modal.value?.close();rows.value=[];filter.value='';query.value='';hide.value=false
 void refresh()
}
async function refresh(){
 if(!session||busy.value)return
 busy.value=true
 msg.value='Status ophalen…'
 try{
 const [hosts,services]=await invoke<[unknown[],unknown[]]>('status',session)
 rows.value=[...parse(hosts,false),...parse(services,true)].sort((a,b)=>states.indexOf(group(a))-states.indexOf(group(b)))
 live.value=true
 light(rows.value.some(r=>['DOWN','CRITICAL'].includes(group(r)))?2:rows.value.some(r=>r.state==='WARNING')?1:rows.value.length?3:0)
 msg.value=new URL(session.base).host+' · '+new Date().toLocaleTimeString('nl-NL')
 }catch(e){rows.value=[];live.value=false;light();msg.value=String(e)}
 finally{busy.value=false}
}
function logout(){
 session=undefined;rows.value=[];live.value=false;user.value='';password.value='';msg.value='Afgemeld';light();modal.value?.close()
}
function detail(r:Row){
 if(!session)return
 const d=session.db
 const u=new URL(session.base+'/'+(d?'icingadb/':'monitoring/')+(r.name?'service':'host')+(d?'':'/show'))
 u.searchParams.set(d&&!r.name?'name':'host',r.host)
 if(r.name)u.searchParams.set(d?'name':'service',r.name)
 void openUrl(u.href)
}
function checkAll(){
 if(session?.db&&live.value)void openUrl(session.base+'/icingadb/services/schedule-check?service.state.soft_state!=0&service.state.soft_state!=99&service.active_checks_enabled=y')
}
setInterval(()=>{if(live.value)void refresh()},30000)
</script>
<template>
<header><strong>Peil</strong><button :disabled="busy" @click="error='';modal?.showModal()">Verbinding</button></header>
<main>
<div class="line"><h2>Problemen</h2><button :disabled="busy||!session" @click="refresh">↻ Verversen</button></div>
<p role="status">{{msg}}</p>
<section><button v-for="(s,i) in states" :key="s" :class="{active:filter===s}" :style="{'--c':colors[i]}" @click="filter=filter===s?'':s"><b>{{live?rows.filter(r=>group(r)===s).length:'—'}}</b>{{s}}</button></section>
<div class="line filters"><input v-model="query" type="search" placeholder="Zoek host of service"><button class="primary" :disabled="!live||!session?.db||!rows.some(r=>r.name)" @click="checkAll">Check All ↗</button></div>
<label><input type="checkbox" v-model="hide"> Verberg bevestigd en onderhoud</label>
<p v-if="live">{{visible.length}} van {{rows.length}} problemen zichtbaar</p>
<article v-if="visible.length"><button v-for="r in visible" :key="JSON.stringify([r.host,r.name])" class="row" :style="{'--c':colors[states.indexOf(group(r))]}" @click="detail(r)">
<span>{{r.state}}</span><div><strong>{{r.host}} {{r.name}}</strong><p>{{r.ack?'Bevestigd · ':''}}{{r.maintenance?'Onderhoud · ':''}}{{r.info}}</p></div></button></article>
<p v-if="live&&session?.db">Check All opent Icinga voor bevestiging van alle actieve probleemservices, inclusief verborgen resultaten.</p>
<button v-if="!session" class="primary" @click="modal?.showModal()">Verbinden met Icinga</button>
</main>
<dialog ref="modal" @close="password=''"><form @submit.prevent="connect">
<h2>Icinga Web 2</h2><label>Server<input v-model="url" required type="url"></label>
<label>Module<select v-model="db"><option :value="true">Icinga DB Web</option><option :value="false">Monitoring</option></select></label>
<label>Gebruikersnaam<input v-model="user" required></label><label>Wachtwoord<input v-model="password" type="password" required></label>
<p>{{error||'Alleen de URL en module worden opgeslagen.'}}</p>
<div class="line"><button type="button" @click="modal?.close()">Terug</button><button class="primary">Verbinden</button></div>
<button v-if="session" type="button" @click="logout">Afmelden</button>
</form></dialog>
</template>
<style>
main{margin:18px auto}h2{margin:0}section{grid-template-columns:repeat(4,1fr);gap:6px;margin:14px 0}section button{padding:9px 5px;text-align:center;font-size:11px}b{font-size:23px}.row{width:100%;text-align:left;border:none;padding:12px}.filters{margin:16px 0;gap:6px}.filters input{flex:1;min-width:120px;width:50%}button:enabled:hover{background:#e2f1f1;color:#124c51}main>button{margin-top:22px;width:100%}
</style>
