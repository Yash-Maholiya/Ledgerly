export const key=s=>s.trim().replace(/\s+/g,' ').toLowerCase()
export function money(s){
 const v=String(s).trim().replace(/^\u20b9\s*/,'')
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d\d)*,\d{3})(?:\.\d{1,2})?$/.test(v))throw Error('Check the amount. Use up to two decimal places.')
 const n=Math.round(Number(v.replaceAll(',',''))*100)
 if(!n||n>999999999999)throw Error('Enter a positive amount below \u20b910 billion.')
 return n
}
export function validate(r){
 if(!key(r.name)||!['Debit','Credit'].includes(r.type)||!Number.isSafeInteger(r.amount)||r.amount<1||!r.id||!(/^\d{4}-\d\d-\d\d$/.test(r.date))||isNaN(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date)throw Error('Check each customer, date, type and amount.')
 return r
}
export function totals(rows){
 let Credit=0,Debit=0
 for(const r of rows)r.type==='Credit'?Credit+=r.amount:Debit+=r.amount
 if(!Number.isSafeInteger(Credit+Debit))throw Error('Ledger exceeds safe calculation limit.')
 return {Credit,Debit,net:Credit-Debit}
}
export function statement(rows,start,end,name=''){
 const base=rows.filter(r=>!name||key(r.name)===key(name))
 const opening=totals(base.filter(r=>r.date<start)).net
 const items=base.filter(r=>r.date>=start&&(!end||r.date<=end)).sort((a,b)=>a.date.localeCompare(b.date))
 const sum=totals(items)
 return {...sum,opening,closing:opening+sum.net,items}
}
export function csv(rows){
 const quote=x=>'"'+String(x).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"'
 return ['Date,Customer,Type,Amount,Note,ID',...rows.map(r=>[r.date,r.name,r.type,(r.amount/100).toFixed(2),r.note,r.id].map(quote).join(','))].join('\r\n')
}
export function parse(text){
 const lines=[];let row=[],s='',q=false
 for(let i=0;i<=text.length;i++){
 const c=text[i]??'\n'
 if(c==='"'){if(q&&text[i+1]==='"'){s+='"';i++}else q=!q}
 else if(!q&&(c===','||c==='\n')){row.push(s.trim());s='';if(c==='\n'){if(row.some(Boolean))lines.push(row);row=[]}}
 else s+=c
 }
 if(q||lines.length<2)throw Error('Expected a CSV header and at least one complete row.')
 const h=lines.shift().map(key)
 return lines.flatMap((a,i)=>{
 const get=k=>a[h.indexOf(k)]||''
 const types=h.includes('amount')?[key(get('type'))]:['credit','debit'].filter(k=>get(k)&&Number(get(k))!==0)
 if(!types.length||a.length!==h.length)throw Error('Check CSV row '+(i+2))
 return types.map(t=>({date:get('date'),name:get('customer')||get('name'),type:t==='credit'?'Credit':t==='debit'?'Debit':'',value:get('amount')||get(t),note:get('note'),id:get('id')}))
 })
}
export function readLines(text,type,date){
 return text.split(/\n/).filter(s=>s.trim()).map(line=>{
 const m=line.trim().match(/^(.*?)\s*[\u20b9]?\s*([\d,]+(?:\.\d{1,2})?)$/)
 return {date,type,name:m?m[1].trim():line.trim(),value:m?m[2]:'',note:''}
 })
}
