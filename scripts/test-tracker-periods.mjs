import vm from "node:vm";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync("tracker.js","utf8");
const nodes={};
const history=JSON.parse(readFileSync("data/rapid-history.json","utf8"));
const ctx={document:{getElementById:id=>nodes[id]??={addEventListener(){}},addEventListener(){}},
  navigator:{},setInterval(){},setTimeout,clearTimeout,AbortController,URLSearchParams,console};
let loads=0;
ctx.fetch=async url=>{
  if(url.startsWith("./")){loads++;return {ok:true,json:async()=>history};}
  const id=new URL(url).searchParams.get("playerid");
  if(id==="809653737")return {ok:false,status:404};
  return {ok:true,json:async()=>({id,userId:id==="1009347010676"?"1020588410676":"1013402210041",
    modes:{"Rapid Royale":{wins:123,losses:456,kills:1234,deaths:456}}})};
};
vm.runInNewContext(source.replace(/  refreshAll\(\);\s*\}\)\(\);\s*$/, `
  Object.assign(globalThis,{periodStats,periodWindow,refreshAll,loadServerHistory,setHistory:h=>serverHistory=h});
})();`),ctx);
await Promise.all([ctx.refreshAll(),ctx.loadServerHistory()]);
assert.equal(loads,1);
assert.match(nodes["api-feedback"].textContent,/RockmasterR/);
assert.equal(nodes["auto-wins"].textContent,"123");
const t=Date.parse("2026-12-21T06:00:00Z");
for(const days of [1,3,7]){
  const w=ctx.periodWindow(days,t);
  assert.equal(w.start,t-(days-1)*86400000);
  assert.equal(w.end,t+86400000);
  assert.equal(ctx.periodWindow(days,t-1).end,t);
}
for(const [date,hours] of [["2026-03-28",23],["2026-10-24",25]]){
  const w=ctx.periodWindow(7,Date.parse(date+"T12:00Z"));
  assert.equal(w.end-w.start,(144+hours)*3600000);
}
const point=(minutes,n)=>({ts:t+minutes*60000,values:{wins:n,losses:n,kills:n,deaths:n}});
function result(...points){
  ctx.setHistory({players:{test:{points}}});
  return ctx.periodStats("test",1,t+5*3600000);
}
assert.equal(result(point(10,4)),null);
assert.equal(result(point(-260,4),point(114,4)).coverage,"stable");
assert.equal(result(point(-260,4),point(114,5),point(120,7)).wins,2);
assert.equal(result(point(-260,4),point(114,5),point(120,7)).coverage,"partial");
assert.equal(result(point(0,5),point(120,4)),null);
assert.equal(result(point(0,4),point(120,5)).coverage,"complete");
console.log("Tracker refresh, error handling and time windows passed.");
