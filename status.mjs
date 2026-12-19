export function parse(data,service){
 const k=service?'service':'host'
 const fail=()=>{throw Error('Onbekend JSON-formaat voor '+k)}
 if(!Array.isArray(data))fail()
 return data.flatMap(r=>{
 const get=(...keys)=>keys.map(x=>r[x]??x.split('.').reduce((a,b)=>a?.[b],r)).find(v=>v!=null)
 const field=x=>get(k+'.state.'+x,'state.'+x,k+'_'+x,x)
 const host=get('host.name','host_name',service?'hostname':'name')
 const name=service?get('service.name','service_description','service_name','name'):''
 const raw=field('soft_state')??get(k+'_state','state')
 if(!host||service&&!name||raw==null||raw==='')fail()
 const s=String(raw).toUpperCase()
 const state=/^[0-3]$/.test(s)?(service?['OK','WARNING','CRITICAL','UNKNOWN']:['UP','DOWN','UNREACHABLE'])[+s]:s
 if(['OK','UP','PENDING','99'].includes(state))return []
 if(!['WARNING','CRITICAL','UNKNOWN','DOWN','UNREACHABLE'].includes(state))fail()
 const fieldActive=get("service.active_checks_enabled","active_checks_enabled")
 const yes=v=>['true','1','y','yes'].includes(String(v).toLowerCase())
 return [{...(service && fieldActive!==undefined?{activeCheck:yes(fieldActive)}:{}),host,name,state,info:String(field('output')??''),ack:yes(field('is_acknowledged')??field('acknowledged')),maintenance:yes(field('in_downtime'))}]
 })
}
