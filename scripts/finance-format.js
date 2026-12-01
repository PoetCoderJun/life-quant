/* Extracted unchanged for the consumer-report skill (xiaofei-yanbao). */
/* Presentation only. Shared precision and calendar labels; no financial calculations. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FinanceFormat=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const number=(v,min,max)=>Number.isFinite(v)?new Intl.NumberFormat('zh-CN',{minimumFractionDigits:min,maximumFractionDigits:max}).format(v):'—';
 return Object.freeze({amount:v=>number(v,2,2),axis:v=>Number.isFinite(v)?new Intl.NumberFormat('zh-CN',{useGrouping:false,maximumFractionDigits:2}).format(v):'—',summary:v=>number(v,0,0),compact:v=>!Number.isFinite(v)?'—':Math.abs(v)>=1e8?(v/1e8).toFixed(1)+'亿':Math.abs(v)>=1e4?(v/1e4).toFixed(1)+'万':number(v,0,0),percent:v=>Number.isFinite(v)?number(v,1,1)+'%':'—',date:v=>/^\d{4}-\d\d-\d\d$/.test(String(v))?String(v):'—',month:v=>/^\d{4}-\d\d$/.test(String(v))?String(v):'—'});
});
