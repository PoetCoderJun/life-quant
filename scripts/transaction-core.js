/* Extracted unchanged for the consumer-report skill (xiaofei-yanbao). */
/* Shared transaction presentation semantics. No canonical writes or invented budgets. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./analysis-core.js'),require('./workspace-core.js'));else root.FinanceTransactions=factory(root.FinancialAnalysis,root.FinanceWorkspace);})(typeof globalThis!=='undefined'?globalThis:this,function(A,W){
'use strict';
function values(r){return r.display||r.details?.values||{};}
function describe(r){const d=values(r);return {name:d.merchant_name||r.counterparty||'未提供交易对手',merchant:d.merchant_name||null,paymentChannel:d.payment_channel||null,accountLabel:d.account_name||r.account||null,institution:d.institution||null,category:r.category||'未分类',categoryGroup:d.category_group||null,tags:d.tags||[],recurring:d.recurring||null};}
function select(book,f={}){
 const query=String(f.query||'').trim().toLocaleLowerCase(),base=A.select(book.transactions,{...f,query:undefined,account:f.accounts?.length?undefined:f.account,category:f.categories?.length?undefined:f.category});
 return base.filter(r=>{const d=describe(r);return (!f.accounts?.length||f.accounts.includes(r.account||'__missing__'))&&(!f.categories?.length||f.categories.includes(r.category))&&(!f.types?.length||f.types.includes(r.type))&&(!Number.isFinite(f.minAmount)||Number.isFinite(r.amount)&&Math.abs(r.amount)>=f.minAmount)&&(!Number.isFinite(f.maxAmount)||Number.isFinite(r.amount)&&Math.abs(r.amount)<=f.maxAmount)&&(!query||[r.transaction_id,r.date,r.counterparty,r.category,r.type,d.name,d.paymentChannel,d.accountLabel,d.institution,d.categoryGroup,...d.tags,f.labelLookup?.[r.category],f.labelLookup?.[r.type]].join(' ').toLocaleLowerCase().includes(query));});
}
function sorted(rows,order='date-desc'){const rs=[...rows],number=r=>Number.isFinite(r.amount)?r.amount:null;return rs.sort((a,b)=>{if(order.startsWith('amount')){const x=number(a),y=number(b);if(x===null||y===null)return x===y?0:x===null?1:-1;return order==='amount-asc'?x-y:order==='amount-absolute'?Math.abs(y)-Math.abs(x):y-x;}return (order==='date-asc'?1:-1)*String(a.date||'').localeCompare(String(b.date||''))||String(a.transaction_id).localeCompare(String(b.transaction_id));});}
function summary(rows){return A.totals(rows);}
function groups(rows,by='date'){
 const map=new Map();for(const row of rows){const d=describe(row),key=by==='category'?JSON.stringify([d.categoryGroup,d.category]):by==='month'?row.date?.slice(0,7)||'未提供日期':row.date||'未提供日期';if(!map.has(key))map.set(key,{key,label:by==='category'?d.category:key,parent:by==='category'?d.categoryGroup:null,rows:[]});map.get(key).rows.push(row);}
 return [...map.values()].map(g=>({...g,count:g.rows.length,totals:A.totals(g.rows)}));
}
function repeating(book){
 const rows=book.transactions.filter(r=>{const d=describe(r);return !(d.paymentChannel&&!d.merchant&&d.paymentChannel===r.counterparty);}).map(r=>({...r,counterparty:describe(r).name}));
 return W.recurringCandidates({...book,transactions:rows}).map(c=>({...c,kind:'observed_pattern',nextDate:null}));
}
function context(book,row,{start,end}={}){
 const description=describe(row),same=book.transactions.filter(r=>describe(r).name===description.name),categoryRows=book.transactions.filter(r=>r.category===row.category),observed=[...new Set(book.transactions.map(r=>r.date?.slice(0,7)).filter(Boolean))].sort(),months=observed.length?W.monthRange(observed[0],observed.at(-1)):[],range=rs=>A.select(rs,{start,end}),pattern=repeating(book).find(p=>p.transactionIds.includes(row.transaction_id));
 const metric=row.type==='income'?'income':['expense','refund'].includes(row.type)?'net':'movement';function monthly(rs){return months.map(month=>{const selected=A.select(rs,{month}),totals=A.totals(selected);return {month,value:!observed.includes(month)?null:metric==='movement'?(selected.some(r=>!Number.isFinite(r.amount))?null:A.round(selected.reduce((n,r)=>n+r.amount,0))):totals[metric]};});}
 const links=[],seen=new Set(),unresolvedReferences=[];const addLink=(record,relation)=>{if(record&&record.transaction_id!==row.transaction_id&&!seen.has(record.transaction_id)){links.push({transaction:record,relation});seen.add(record.transaction_id);}};
 if(row.related_transaction_id){const original=book.transactions.find(r=>r.transaction_id===row.related_transaction_id&&r.transaction_id!==row.transaction_id);if(original)addLink(original,row.type==='refund'?'refund_original':'related');else unresolvedReferences.push({kind:'transaction',id:row.related_transaction_id});}
 for(const other of book.transactions){if(other.related_transaction_id===row.transaction_id)addLink(other,other.type==='refund'?'refund_credit':'related');if(row.transfer_id&&other.transfer_id===row.transfer_id)addLink(other,'transfer_peer');}
 const fx=row.fx_id?(book.fx||[]).find(f=>f.fx_id===row.fx_id)||null:null;if(row.fx_id&&!fx)unresolvedReferences.push({kind:'fx',id:row.fx_id});
 return {metric,description,links,fx,unresolvedReferences,related:sorted(range(same)),merchantTotals:A.totals(range(same)),merchantTrend:monthly(same),categoryRows:sorted(range(categoryRows)),categoryTotals:A.totals(range(categoryRows)),categoryTrend:monthly(categoryRows),pattern:pattern||null,explicitRecurring:description.recurring};
}
return {describe,select,sorted,summary,groups,repeating,context};
});
