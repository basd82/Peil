import {parse} from './status.mjs'
import assert from 'node:assert/strict'
const host={name:'web',state:{soft_state:0}}
assert.deepEqual(parse([host],false),[])
assert.equal(parse([{...host,state:{soft_state:1}}],false)[0].state,'DOWN')
const svc={host:{name:'web'},name:'HTTP',state:{soft_state:'2',output:'timeout',is_acknowledged:true,in_downtime:'y'}}
assert.deepEqual(parse([svc],true),[{host:'web',name:'HTTP',state:'CRITICAL',info:'timeout',ack:true,maintenance:true}])
assert.equal(parse([{host_name:'web',host_state:1}],false)[0].state,'DOWN')
assert.throws(()=>parse([{}],false))
import {severity} from './src/severity.mjs'
assert.equal(severity([],false),0)
assert.equal(severity([{state:'UNKNOWN'}],false),3)
assert.equal(severity([{state:'WARNING'},{state:'UNKNOWN'}],false),1)
assert.equal(severity([{state:'WARNING'},{state:'DOWN'}],false),2)
assert.equal(severity([{state:'CRITICAL'}],true),4)
assert.equal(parse([{...svc,active_checks_enabled:true}],true)[0].activeCheck,true)
assert.equal(parse([{...svc,active_checks_enabled:false}],true)[0].activeCheck,false)
import {transitions} from './src/alerts.mjs'
const warning={host:'web',name:'http',state:'WARNING'}
const critical={...warning,state:'CRITICAL'}
const first=transitions(undefined,[warning])
assert.equal(first.alerts.size,0)
assert.equal(transitions(first.next,[warning]).alerts.size,0)
const escalated=transitions(first.next,[critical])
assert.deepEqual([...escalated.alerts],['CRITICAL'])
assert.equal(transitions(escalated.next,[warning]).alerts.size,0)
const recovered=transitions(escalated.next,[])
assert.deepEqual([...transitions(recovered.next,[warning]).alerts],['WARNING'])
assert.equal(transitions(new Map(),[{...critical,ack:true},{...warning,maintenance:true}]).alerts.size,0)
assert.deepEqual([...transitions(new Map(),[warning,{...critical,host:'db'}]).alerts],['WARNING','CRITICAL'])
import {muteKey,muted} from './src/alerts.mjs'
const key=muteKey('a','web','http')
const rules={[key]:100}
assert.equal(transitions(new Map(),[critical],rules,'a',99).alerts.size,0)
assert.equal(transitions(new Map(),[critical],rules,'a',100).alerts.size,1)
assert.equal(transitions(new Map(),[critical],rules,'b',99).alerts.size,1)
assert.equal(muted(rules,'a',{...critical,host:'other'},99),false)
assert.equal(muted(JSON.parse(JSON.stringify({[key]:null})),'a',critical,999999),true)
import {coffeeUrl} from './src/coffee.mjs'
for(const invalid of ['', 'http://paypal.me/demo','https://paypal.me.example.com/demo','https://paypal.me@other.example/demo','https://www.paypal.com/signin','javascript:alert(1)']){
 assert.equal(coffeeUrl(invalid),'')
}
for(const valid of ['https://paypal.me/demo','https://www.paypal.com/donate/?hosted_button_id=EXAMPLE','https://www.paypal.com/ncp/payment/EXAMPLE']){
 assert.equal(coffeeUrl(valid),valid)
}
