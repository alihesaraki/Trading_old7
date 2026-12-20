import test from 'node:test';
import assert from 'node:assert/strict';
import {loadFragments} from '../../../tests/helpers/load-fragments.mjs';

test('scroll preserves visible canvases and paints entering logos synchronously', async () => {
  let badges = [], draws = 0;
  const el = {
    addEventListener(){}, querySelectorAll:()=>badges,
    scrollTop:0, clientHeight:10, style:{},
    set innerHTML(html) {
      badges = [...html.matchAll(/data-logo="([^"]+)"/g)].map(([,logo])=>({dataset:{logo}, getBoundingClientRect:()=>({width:16}),
        replaceChildren(node){this.firstChild=node;}}));
    },
    createElement:()=>({dataset:{},getContext:()=>({drawImage(){draws++;}})})
  };
  const {exposed:w}=loadFragments({bundle:'app',files:['features/watchlist/sections.js'],globals:{
    bindWatchlistInteractions(){},ord:[], $:()=>el, document:el,addEventListener(){},appEvents:{on(){}},APP_EVENTS:{},
    ROW:10,rows:['BTC','ETH','SOL','UNKNOWN'].map(s=>({s,b:s})),flags:{},map:{},esc:x=>x,FLAG:'',fmtList:()=>'',setTimeout:()=>1,syncWS(){},
    navigator:{},setInterval:()=>1,logoIndex:async()=>({columns:3,tile:([s])=>({BTC:0,ETH:1,SOL:2})[s]}),
    pruneSheets(){},selectSheet:()=>({size:16,file:'sheet'}),loadSheet:async()=>({})
  },expose:['render']});
  w.render();
  await new Promise(resolve=>setImmediate(resolve));
  const eth=badges[1].firstChild;
  el.scrollTop=30;
  w.render();
  assert.equal(badges[0].firstChild,eth);
  assert.equal(badges[1].firstChild.dataset.tile,'sheet:2');
  assert.equal(badges[2].firstChild,undefined);
  assert.equal(draws,3);
});

// Keep manual order independent from market-cap sorting and recover gracefully when a saved group no longer exists.
test('manual positions precede unranked symbols; stale section ids fall back to the top group',()=>{
  const el={addEventListener(){}}, {exposed:w}=loadFragments({bundle:'app',files:['features/watchlist/sections.js'],globals:{bindWatchlistInteractions(){},ord:['ETHUSDT'],secs:[{id:'a'}],secOf:{ETHUSDT:'a',BTCUSDT:'deleted'},sortKey:null,byCapDesc:(a,b)=>b.cap-a.cap,$:()=>el,document:el,addEventListener(){},appEvents:{on(){}},APP_EVENTS:{}},expose:['gidOf','sortList']});
  const rows=[{s:'SOLUSDT',cap:2},{s:'BTCUSDT',cap:3},{s:'ETHUSDT',cap:1}];
  assert.deepEqual(w.sortList(rows).map(r=>r.s),['ETHUSDT','BTCUSDT','SOLUSDT']);
  assert.equal(w.gidOf('ETHUSDT'),'a'); assert.equal(w.gidOf('BTCUSDT'),0); assert.equal(w.gidOf('SOLUSDT'),0);
});
