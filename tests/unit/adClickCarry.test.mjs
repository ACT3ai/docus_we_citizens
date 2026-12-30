// Unit tests for the ad click carry core. Spec: pm/ad_click_carry.mdx. Run: npm run test:unit
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  carryOnLoad,
  decorateHref,
  isAppHost,
  normalizeBase,
  parseLanding,
  pickStore,
  readRecord,
  STORE_KEY,
} from '../../src/clientModules/adClickCarry/core.mjs';

const CLID = 't2_AbCdEfGhIjKlMnOp';
const CLID2 = 't2_ZyXwVuTsRqPoNmLk';

class MemStore {
  constructor() {
    this.m = new Map();
    this.writes = 0;
  }
  getItem(k) {
    return this.m.has(k) ? this.m.get(k) : null;
  }
  setItem(k, v) {
    this.writes++;
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.writes++;
    this.m.delete(k);
  }
}

// A cookie jar that behaves like document.cookie (set one at a time, max-age=0 deletes).
function fakeDoc() {
  const jar = new Map();
  const log = [];
  return {
    log,
    jar,
    get cookie() {
      return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    },
    set cookie(s) {
      log.push(s);
      const [kv, ...attrs] = s.split(';').map((x) => x.trim());
      const i = kv.indexOf('=');
      const k = kv.slice(0, i);
      const ma = attrs.find((a) => a.startsWith('max-age='));
      if (ma && Number(ma.slice(8)) <= 0) jar.delete(k);
      else jar.set(k, kv.slice(i + 1));
    },
  };
}

function fakeEnv({url = 'https://wethecitizens.io/', gpc = false} = {}) {
  const u = new URL(url);
  const replaced = [];
  return {
    replaced,
    document: fakeDoc(),
    localStorage: new MemStore(),
    sessionStorage: new MemStore(),
    navigator: gpc ? {globalPrivacyControl: true} : {},
    location: {protocol: u.protocol, pathname: u.pathname, search: u.search, hash: u.hash},
    history: {state: null, replaceState: (_s, _t, to) => replaced.push(to)},
    now: 1_800_000_000_000,
  };
}

test('parseLanding: validates and cleans', () => {
  assert.equal(parseLanding(''), null);
  assert.equal(parseLanding('?a=1'), null);
  assert.deepEqual(parseLanding(`?a=1&wtc_clid=${CLID}&wtc_ref=pod_07&b=2`), {clid: CLID, ref: 'pod_07', cleaned: '?a=1&b=2'});
  assert.deepEqual(parseLanding('?wtc_clid=short&wtc_ref=x'), {clid: '', ref: '', cleaned: ''});
  assert.deepEqual(parseLanding(`?wtc_clid=${CLID}%3Cscript%3E`), {clid: '', ref: '', cleaned: ''});
});

test('pickStore: session under GPC', () => {
  assert.equal(pickStore({globalPrivacyControl: true}), 'session');
  assert.equal(pickStore({globalPrivacyControl: false}), 'persistent');
  assert.equal(pickStore({}), 'persistent');
  assert.equal(pickStore(undefined), 'persistent');
});

test('carryOnLoad: keeps ids in a cookie + localStorage mirror, cleans the address bar', () => {
  const env = fakeEnv({url: `https://wethecitizens.io/r/overview/?x=1&wtc_clid=${CLID}&wtc_ref=pod_07#top`});
  const rec = carryOnLoad(env);
  assert.deepEqual(rec, {clid: CLID, ref: 'pod_07'});
  assert.deepEqual(env.replaced, ['/r/overview/?x=1#top']);
  assert.equal(env.document.jar.get('wtc_clid'), CLID);
  assert.equal(env.document.jar.get('wtc_ref'), 'pod_07');
  const c = env.document.log.find((s) => s.startsWith('wtc_clid='));
  assert.match(c, /path=\//);
  assert.match(c, /max-age=2592000/);
  assert.match(c, /SameSite=Lax/);
  assert.match(c, /Secure/);
  assert.equal(JSON.parse(env.localStorage.getItem(STORE_KEY)).clid, CLID);
  assert.equal(env.sessionStorage.writes, 0);
});

test('carryOnLoad: no Secure flag on http', () => {
  const env = fakeEnv({url: `http://io.localhost:3849/?wtc_clid=${CLID}`});
  carryOnLoad(env);
  assert.doesNotMatch(env.document.log[0], /Secure/);
});

test('carryOnLoad: survives navigation (read back with no params)', () => {
  const env = fakeEnv({url: `https://wethecitizens.io/?wtc_clid=${CLID}`});
  carryOnLoad(env);
  env.location = {protocol: 'https:', pathname: '/d/overview/', search: '', hash: ''};
  assert.deepEqual(carryOnLoad(env), {clid: CLID, ref: ''});
  // localStorage mirror alone also works (cookie cleared)
  env.document.jar.clear();
  assert.deepEqual(readRecord(env), {clid: CLID, ref: ''});
});

test('carryOnLoad: last click wins (new clid replaces old clid and old ref)', () => {
  const env = fakeEnv({url: `https://wethecitizens.io/?wtc_clid=${CLID}&wtc_ref=pod_07`});
  carryOnLoad(env);
  env.location = {protocol: 'https:', pathname: '/', search: `?wtc_clid=${CLID2}`, hash: ''};
  assert.deepEqual(carryOnLoad(env), {clid: CLID2, ref: ''});
  assert.equal(env.document.jar.has('wtc_ref'), false);
});

test('carryOnLoad: GPC keeps session only, no cookie, drops persistent copies', () => {
  const env = fakeEnv({url: `https://wethecitizens.io/?wtc_clid=${CLID}`});
  carryOnLoad(env); // before GPC: persistent
  env.navigator = {globalPrivacyControl: true};
  env.location = {protocol: 'https:', pathname: '/', search: `?wtc_clid=${CLID2}`, hash: ''};
  const rec = carryOnLoad(env);
  assert.deepEqual(rec, {clid: CLID2, ref: ''});
  assert.equal(env.document.jar.size, 0);
  assert.equal(env.localStorage.getItem(STORE_KEY), null);
  assert.equal(JSON.parse(env.sessionStorage.getItem(STORE_KEY)).clid, CLID2);

  const fresh = fakeEnv({url: `https://wethecitizens.io/?wtc_clid=${CLID}`, gpc: true});
  carryOnLoad(fresh);
  assert.equal(fresh.document.log.length, 0);
  assert.equal(fresh.localStorage.writes, 0);
});

test('carryOnLoad: expired mirror is ignored', () => {
  const env = fakeEnv();
  env.localStorage.setItem(STORE_KEY, JSON.stringify({clid: CLID, ref: '', at: env.now - 31 * 86400000}));
  assert.equal(readRecord(env), null);
});

test('INERT: no params and nothing stored writes nothing and changes no link', () => {
  const env = fakeEnv({url: 'https://wethecitizens.io/get_started/overview/?q=1#x'});
  const rec = carryOnLoad(env);
  assert.equal(rec, null);
  assert.equal(env.document.log.length, 0);
  assert.equal(env.localStorage.writes, 0);
  assert.equal(env.sessionStorage.writes, 0);
  assert.equal(env.replaced.length, 0);
  for (const href of ['https://app.WeTheCitizens.io/', 'https://app.WeTheCitizens.io/plan', '/r/overview', 'https://x.com/a']) {
    assert.equal(decorateHref(href, rec, null), href); // same string, byte-identical
  }
});

test('cref: the Ad Center\'s tracked link lands with it; it is kept as the click id, wins over wtc_clid and leaves the address', () => {
  assert.deepEqual(parseLanding(`?a=1&cref=${CLID}`), {clid: CLID, ref: '', cleaned: '?a=1'});
  assert.equal(parseLanding(`?wtc_clid=${CLID2}&cref=${CLID}`).clid, CLID);
  assert.equal(parseLanding(`?wtc_clid=${CLID2}&cref=short`).clid, CLID2);
  const env = fakeEnv({url: `https://wethecitizens.io/?cref=${CLID}#x`});
  assert.deepEqual(carryOnLoad(env), {clid: CLID, ref: ''});
  assert.equal(decorateHref('https://app.WeTheCitizens.io/', readRecord(env), null), `https://app.wethecitizens.io/?wtc_clid=${CLID}&cref=${CLID}`);
});

test('decorateHref: adds params, keeps query and hash, never duplicates', () => {
  const rec = {clid: CLID, ref: 'pod_07'};
  assert.equal(decorateHref('https://app.WeTheCitizens.io/plan', rec, null), `https://app.wethecitizens.io/plan?wtc_clid=${CLID}&cref=${CLID}&wtc_ref=pod_07`);
  assert.equal(
    decorateHref('https://app.wethecitizens.io/game?mode=a#play', rec, null),
    `https://app.wethecitizens.io/game?mode=a&wtc_clid=${CLID}&cref=${CLID}&wtc_ref=pod_07#play`,
  );
  const once = decorateHref('https://app.WeTheCitizens.io/', rec, null);
  assert.equal(decorateHref(once, rec, null), once);
  assert.equal(decorateHref(`https://app.wethecitizens.io/?wtc_clid=${CLID2}`, {clid: CLID, ref: ''}, null), `https://app.wethecitizens.io/?wtc_clid=${CLID}&cref=${CLID}`);
});

test('decorateHref: party-door app editions are decorated, non-app hosts untouched', () => {
  const rec = {clid: CLID, ref: ''};
  assert.equal(decorateHref('https://wecitizensr.com', rec, null), `https://wecitizensr.com/?wtc_clid=${CLID}&cref=${CLID}`);
  assert.equal(decorateHref('https://www.WeCitizensSocialism.com/x', rec, null), `https://www.wecitizenssocialism.com/x?wtc_clid=${CLID}&cref=${CLID}`);
  for (const href of ['https://wethecitizens.io/plan', '/r/overview/', 'https://github.com/ACT3ai', 'mailto:a@b.c', '#top', 'https://notapp.wethecitizens.io/']) {
    assert.equal(decorateHref(href, rec, null), href);
  }
  assert.equal(isAppHost('APP.WeTheCitizens.IO', null), true);
  assert.equal(isAppHost('evil-app.wethecitizens.io', null), false);
});

test('base URL: rewrites the production app origin, keeps path, decorates the test host', () => {
  const base = normalizeBase('http://app.io.localhost:4444');
  assert.deepEqual(base, {origin: 'http://app.io.localhost:4444', host: 'app.io.localhost:4444', path: ''});
  assert.equal(decorateHref('https://app.WeTheCitizens.io/plan?a=1#h', null, base), 'http://app.io.localhost:4444/plan?a=1#h');
  assert.equal(decorateHref('https://app.WeTheCitizens.io/game', {clid: CLID, ref: 'pod_07'}, base), `http://app.io.localhost:4444/game?wtc_clid=${CLID}&cref=${CLID}&wtc_ref=pod_07`);
  assert.equal(decorateHref('http://app.io.localhost:4444/signup', {clid: CLID, ref: ''}, base), `http://app.io.localhost:4444/signup?wtc_clid=${CLID}&cref=${CLID}`);
  assert.equal(decorateHref('https://wecitizensr.com/', null, base), 'https://wecitizensr.com/');
  assert.equal(decorateHref('https://app.WeTheCitizens.io/', null, normalizeBase('https://t.example/app/')), 'https://t.example/app/');
  assert.equal(normalizeBase(''), null);
  assert.equal(normalizeBase('javascript:alert(1)'), null);
  assert.equal(normalizeBase('not a url'), null);
});

test('never throws: blocked storage, broken cookie, malformed input', () => {
  const thrower = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  const env = fakeEnv({url: `https://wethecitizens.io/?wtc_clid=${CLID}`});
  env.localStorage = thrower;
  env.sessionStorage = thrower;
  Object.defineProperty(env.document, 'cookie', {
    get() {
      throw new Error('no');
    },
    set() {
      throw new Error('no');
    },
  });
  env.history = {replaceState() {
    throw new Error('no');
  }};
  assert.doesNotThrow(() => carryOnLoad(env));
  assert.doesNotThrow(() => carryOnLoad({}));
  assert.equal(decorateHref('http://[bad', {clid: CLID, ref: ''}, null), 'http://[bad');
  assert.equal(decorateHref(undefined, {clid: CLID, ref: ''}, null), undefined);
});
