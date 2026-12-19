export function severity(rows,incomplete){
 if(incomplete)return 4
 if(rows.some(r=>['CRITICAL','DOWN','UNREACHABLE'].includes(r.state)))return 2
 if(rows.some(r=>r.state==='WARNING'))return 1
 return rows.length?3:0
}
