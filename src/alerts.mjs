// Each server has its own previous successful snapshot. A failed poll never resets it.
export function transitions(previous, rows, rules={}, base="", now=Date.now()) {
 const next = new Map()
 const alerts = new Set()
 for (const row of rows) {
  const key = JSON.stringify([row.host,row.name])
  next.set(key,row.state)
  if (!previous || muted(rules,base,row,now) || row.ack || row.maintenance || !row.name) continue
  const old = previous.get(key)
  if (row.state === 'CRITICAL' && old !== 'CRITICAL') alerts.add('CRITICAL')
  if (row.state === 'WARNING' && old !== 'WARNING' && old !== 'CRITICAL') alerts.add('WARNING')
 }
 return {next, alerts}
}

export function muteKey(base,host,name){
 return JSON.stringify([base,host,name])
}
export function muted(rules,base,row,now=Date.now()){
 const until=rules[muteKey(base,row.host,row.name)]
 return until===null || until>now
}
