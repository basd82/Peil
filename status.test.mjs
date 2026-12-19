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
