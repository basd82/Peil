const $=id=>document.getElementById(id)
const sample=[
 {host:'edge-01',name:'',state:'DOWN',info:'Geen antwoord op ping'},
 {host:'db-02',name:'Disk /data',state:'CRITICAL',info:'Nog 2,1% vrije ruimte'},
 {host:'web-03',name:'HTTPS',state:'WARNING',info:'Certificaat verloopt over 12 dagen'},
 {host:'mail-01',name:'Queue',state:'WARNING',info:'182 wachtende berichten',ack:true},
 {host:'nas-01',name:'Backup',state:'UNKNOWN',info:'Agent onbereikbaar',maintenance:true}]
let rows=sample,filter='',session=null,seq=0
const groups=['DOWN','CRITICAL','WARNING','UNKNOWN'], colors=['#982247','#c53426','#945900','#60529b']
const group=r=>r.state==='UNREACHABLE'?'DOWN':r.state
function el(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function render(){
 $('all').disabled=!!session && (!rows || session.mod!=='db' || !rows.some(r=>r.name))
 const data=rows?.filter(r=>!$('hide').checked||!(r.ack||r.maintenance))
 $('counts').replaceChildren()
 groups.forEach((g,i)=>{
 const b=el('button',['Hosts down','Critical','Warning','Unknown'][i])
 b.style.setProperty('--c',colors[i])
 b.prepend(el('b',data?data.filter(r=>group(r)===g).length:'—'))
 b.classList.toggle('active',g===filter)
 b.onclick=()=>{filter=g===filter?'':g;render()}
 $('counts').append(b)
 })
 const list=$('list')
 list.replaceChildren()
 const visible=(data||[]).filter(r=>(!filter||group(r)===filter)&&[r.host,r.name,r.info].join(' ').toLowerCase().includes($('search').value.toLowerCase())).sort((a,b)=>groups.indexOf(group(a))-groups.indexOf(group(b)))
 for(const r of visible){
 const a=document.createElement(session?'a':'div')
 if(session){
 const u=new URL(session.base+'/'+(session.mod==='db'?'icingadb/':'monitoring/')+(r.name?'service':'host')+(session.mod==='db'?'':'/show'))
 u.searchParams.set(session.mod==='db'&&!r.name?'name':'host',r.host)
 if(r.name)u.searchParams.set(session.mod==='db'?'name':'service',r.name)
 a.href=u.href;a.target='_blank';a.rel='noreferrer'
 }
 a.className='row'
 const d=el('div',null)
 d.append(el('strong',r.host+(r.name?' / '+r.name:'')),el('p',[r.ack&&'Bevestigd',r.maintenance&&'Onderhoud',r.info].filter(Boolean).join(' · ')))
 a.style.setProperty('--c',colors[groups.indexOf(group(r))])
 a.append(el('span',r.state),d);list.append(a)
 }
 list.hidden=!visible.length
 $('foot').textContent=data?visible.length+' van '+rows.length+' problemen zichtbaar':'Geen actuele gegevens'
 document.title='Peil · '+(session?'':'Demo · ')+(rows?.length??'?')
}
function message(t,err=false){$('message').textContent=t;$('message').className=err?'error':''}
async function refresh(){
 const n=++seq
 $('source').textContent=session?new URL(session.base).host:'DEMO · ICINGA WEB 2'
 if(!session){rows=sample;message('Voorbeeldgegevens · Kies Verbinding voor live status.');render();return}
 message('Status ophalen…')
 try{
 const r=await fetch('/status',{method:'POST',headers:{'X-Peil':'1','X-URL':encodeURIComponent(session.base),'X-Module':session.mod,Authorization:session.auth},signal:AbortSignal.timeout(25000)})
 if(!r.ok)throw Error(await r.text())
 const data=await r.json()
 if(n!==seq)return
 rows=data;session.live=true
 message('Bijgewerkt om '+new Date().toLocaleTimeString('nl-NL')+' · elke 30 seconden')
 }catch(e){if(n!==seq)return;rows=null;session.live=false;message(e.message+' · Automatisch verversen gepauzeerd.',true)}
 render()
}
$('settings').onclick=()=>{
 $('url').value=localStorage.base||''
 $('module').value=localStorage.mod||'db'
 $('modal').showModal()
}
$('cancel').onclick=()=>$('modal').close()
$('modal').onclose=()=>{$('pass').value='';$('user').value=''}
$('demo').onclick=()=>{session=null;filter='';$('modal').close();refresh()}
$('form').onsubmit=e=>{
 e.preventDefault()
 const u=new URL($('url').value)
 if(u.protocol!=='https:'||u.username||u.password||!u.hostname)return alert('Vul een HTTPS-adres zonder inloggegevens in.')
 const base=u.origin+u.pathname.replace(/\/+$/,'').replace(/\/dashboard$/,'')
 const mod=$('module').value
 const auth='Basic '+btoa(String.fromCharCode(...new TextEncoder().encode($('user').value+':'+$('pass').value)))
 localStorage.base=base;localStorage.mod=mod
 session={base,mod,auth};rows=null;filter='';$('search').value=''
 $('modal').close();render();refresh()
}
$('search').oninput=$('hide').onchange=render
$('refresh').onclick=refresh
setInterval(()=>{if(session?.live&&!document.hidden)refresh()},30000)
document.onvisibilitychange=()=>{if(session?.live&&!document.hidden)refresh()}
refresh()
navigator.serviceWorker?.register('/sw.js')

$('all').onclick=()=>{
 const description='Alle actieve services met Warning, Critical of Unknown, ook als ze verborgen, bevestigd of in onderhoud zijn. Hosts vallen buiten de selectie.'
 if(!session)return alert('Demo · '+description+' In de live versie bevestig je de hercontrole in Icinga Web 2.')
 if(session.mod!=='db'||!rows)return
 if(confirm(description+'\n\nOpen het formulier in Icinga Web 2? Controleer daar de actuele selectie voordat je bevestigt.')){
 window.open(session.base+'/icingadb/services/schedule-check?service.state.soft_state!=0&service.state.soft_state!=99&service.active_checks_enabled=y','_blank','noopener,noreferrer')
 }
}
