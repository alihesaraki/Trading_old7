import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFragments } from '../../../tests/helpers/load-fragments.mjs';

test('live ticks and rollovers match historical body, border and wick colours', () => {
  let listener, live, history, syncs = 0;
  const part = name => ({on:true, up:name+'Up', dn:name+'Down', upO:80, dnO:60});
  const state = {chartAlts:[], data:[]};
  const { exposed } = loadFragments({bundle:'app',files:['features/chart/chart-type.js'],globals:{
    state, store:{get:(_,d)=>d}, KEYS:{}, $:()=>({setAttribute(){}}), candleIcon:'',
    window:{candleCfg:{body:part('body'), border:part('border'), wick:part('wick')}},
    rgbaC:(c,o)=>c+o, syncFut(){syncs++;},
    APP_EVENTS:{BAR_UPDATED:'bar', HEADER_VALUES_DIRTY:'header'},
    appEvents:{on(k,f){if(k==='bar') listener=f;},emit(k){assert.equal(k,'header');}},
    series:{setData(d){history=d.at(-1);}, update(b){live=b;}}
  }, expose:['setBars']});
  for (const tf of ['1m','1h','1d']) {
    state.tf=tf;
    state.data=[];
    for (const [time,close,isUpdate] of [[1,12,false],[1,9,true],[2,10,false]]) {
      const candle={time,open:10,high:12,low:9,close};
      state.data[time-1]=candle;
      listener({candle,isUpdate});
      exposed.setBars(state.data);
      assert.deepEqual(live,history);
      const suffix=close>=10?'Up80':'Down60';
      assert.deepEqual([live.color,live.borderColor,live.wickColor],['body','border','wick'].map(k=>k+suffix));
    }
  }
  assert.equal(syncs,6);
});
