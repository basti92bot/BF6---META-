import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../tracker.js',import.meta.url),'utf8');
const begin=source.indexOf('  function diffCounts(');
const end=source.indexOf('  function unchangedSince(');
let points=[];
let shared=null;
const context={getPoints:()=>points,getSharedPoints:()=>shared||points,serverHistory:{dailyBaselines:{}}};
vm.createContext(context);
vm.runInContext(source.slice(begin,end)+'\nglobalThis.test={periodStats,dailyWindow};',context);
const {periodStats,dailyWindow}=context.test;
const at=s=>Date.parse(s);
const point=(time,wins,losses,kills,deaths,series='rapid-royale|')=>({ts:at(time),series,values:{wins,losses,kills,deaths}});
const now=at('2026-12-12T11:16:00+01:00');
points=[point('2026-12-12T03:44:00+01:00',67,235,1123,820),point('2026-12-12T11:16:00+01:00',68,236,1133,826)];
let daily=periodStats('demo',1,now);
assert.equal(daily.wins,0);assert.equal(daily.losses,0);assert.equal(daily.kills,0);assert.equal(daily.deaths,0);
assert.equal(daily.from,now);assert.equal(daily.coverage,'partial');
const weekly=periodStats('demo',7,now);
assert.equal(weekly.wins,1);assert.equal(weekly.losses,1);assert.equal(weekly.kills,10);
points.push(point('2026-12-12T11:30:00+01:00',69,236,1138,828));
daily=periodStats('demo',1,at('2026-12-12T11:30:00+01:00'));
assert.equal(daily.wins,1);assert.equal(daily.losses,0);assert.equal(daily.kills,5);assert.equal(daily.deaths,2);
assert.equal(periodStats('demo',1,at('2026-12-13T07:00:00+01:00')),null);
points.push(point('2026-12-13T07:00:00+01:00',69,236,1138,828));
daily=periodStats('demo',1,at('2026-12-13T07:00:00+01:00'));
assert.equal(daily.wins,0);assert.equal(daily.coverage,'complete');
assert.equal(dailyWindow(at('2026-12-13T06:59:59+01:00')).start,at('2026-12-12T07:00:00+01:00'));
assert.equal(dailyWindow(at('2026-12-13T07:00:00+01:00')).start,at('2026-12-13T07:00:00+01:00'));
const spring=dailyWindow(at('2026-03-28T12:00:00+01:00'));
const autumn=dailyWindow(at('2026-10-24T12:00:00+02:00'));
assert.equal(spring.end-spring.start,23*3600000);
assert.equal(autumn.end-autumn.start,25*3600000);

// Even unchanged counters must establish a new baseline just after 07:00.
let stored=[{...point('2026-12-13T06:59:00+01:00',69,236,1138,828),fetchPlatform:'ea'}];
const snapContext={state:{snapshots:{demo:stored}},parseSnapshot:()=>point('2026-12-13T07:01:00+01:00',69,236,1138,828),playerKey:()=>'demo',dailyWindow,save:()=>{},Date:class extends Date {static now(){return at('2026-12-13T07:01:00+01:00');}}};
vm.createContext(snapContext);
vm.runInContext(source.slice(source.indexOf('  function recordSnapshot('),source.indexOf('  function kdValue('))+'\nglobalThis.record=recordSnapshot;',snapContext);
snapContext.record({}, {}, {modeTitle:'Rapid Royale'}, 'ea');
assert.equal(snapContext.state.snapshots.demo.length,2);
console.log('Daily Ops: boundary, screenshot regression, increments, weekly preservation, DST and new-day snapshot passed.');

shared=[point('2026-12-13T11:29:00+01:00',97,309,3524,1117)];
const endpoint=point('2026-12-13T11:43:00+01:00',97,309,3524,1117);
points=[point('2026-12-13T10:35:00+01:00',96,306,3493,1110),...shared,endpoint];
const phoneA=periodStats('demo',1,endpoint.ts);
points=[point('2026-12-13T11:14:00+01:00',97,307,3516,1112),...shared,endpoint];
const phoneB=periodStats('demo',1,endpoint.ts);
assert.equal(JSON.stringify(phoneA),JSON.stringify(phoneB));
assert.equal(phoneA.from,shared[0].ts);
// An independently recorded earlier shared point restores both devices equally.
shared.unshift(point('2026-12-13T07:00:00+01:00',96,306,3493,1110));
const restored=periodStats('demo',1,endpoint.ts);
assert.equal(restored.wins,1);assert.equal(restored.losses,3);assert.equal(restored.kills,31);assert.equal(restored.deaths,7);
shared=[];
assert.equal(periodStats('demo',1,endpoint.ts),null);
console.log('Shared baseline: two different device histories produce identical totals; absent shared start never uses local data.');

shared=[point('2026-12-13T11:29:00+01:00',97,309,3524,1117)];
const start=dailyWindow(endpoint.ts).start;
context.serverHistory.dailyBaselines[String(start)]={demo:{method:"confirmed_no_play",sourceTs:at('2026-12-13T02:34:00+01:00'),series:'rapid-royale|',values:{wins:96,losses:306,kills:3493,deaths:1110}}};
const confirmed=periodStats('demo',1,endpoint.ts);
assert.equal(confirmed.from,start);assert.equal(confirmed.wins,1);assert.equal(confirmed.losses,3);assert.equal(confirmed.kills,31);assert.equal(confirmed.deaths,7);
assert.equal(periodStats('demo',1,at('2026-12-14T07:00:00+01:00')),null);
console.log('Confirmed overnight baseline restores today only; actual measurement timestamps remain unchanged.');
