import fs from 'node:fs';
const IN = process.env.MAKEFUN_INPUT_DIR ?? '/input', OU = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const EP = Date.UTC(1899, 11, 30);
const Q = { e: '#VALUE!' }, W = { e: '#NUM!' }, X = { e: '#DIV/0!' }, Y = { e: '#N/A' }, Z = { e: '#REF!' }, J = { e: '#CIRC!' }, K = { e: '#NAME?' };
const TOK = /\s*(?:(\d+(?:\.\d+)?)|("(?:[^"]|"")*")|(\$?[A-Z]\$?[1-9]\d*(?::\$?[A-Z]\$?[1-9]\d*)?)(?![\w.(])|([A-Za-z_][A-Za-z0-9_.]*)|(<>|<=|>=|[-+*/^&=<>%(),]))/y;
const at = (s) => [s.charCodeAt(0) - 64, +s.slice(1)];
const must = (c, e) => { if (!c) throw e; };
function parse(src) {
  const ts = [];
  let m, i = 0;
  TOK.lastIndex = 0;
  while (TOK.lastIndex < src.length && (m = TOK.exec(src))) ts.push(m);
  const op = (v) => ts[i]?.[5] === v;
  const bn = (nx, os) => () => { let a = nx(); while (ts[i] && os.includes(ts[i][5])) a = ['b', ts[i++][5], a, nx()]; return a; };
  const pr = () => {
    const t = ts[i++];
    if (t[1]) return ['l', +t[1]];
    if (t[2]) return ['l', t[2].slice(1, -1).replaceAll('""', '"')];
    if (t[3]) { const [p, q = p] = t[3].replaceAll('$', '').split(':').map(at); return ['g', p[0], p[1], q[0], q[1]]; }
    if (t[4]) {
      const w = t[4].toUpperCase();
      if (op('(')) { const a = []; for (i++; !op(')'); op(',') && i++) a.push(cm()); i++; return ['f', w, a]; }
      return w === 'TRUE' ? ['l', true] : w === 'FALSE' ? ['l', false] : ['m', w];
    }
    const x = cm(); i++; return x;
  };
  const un = () => (op('-') || op('+') ? ['n', ts[i++][5], un()] : pr());
  const pc = () => { let a = un(); while (op('%')) a = ['p', a], i++; return a; };
  const cm = bn(bn(bn(bn(bn(pc, ['^']), ['*', '/']), ['+', '-']), ['&']), ['=', '<>', '<', '>', '<=', '>=']);
  return cm();
}
function wb(text) {
  const cells = new Map(), forms = [];
  for (const line of text.split('\n')) {
    if (!line) continue;
    const [ref, s] = line.split('\t'), [c, r] = at(ref), x = { c, r, ref };
    if (s[0] === '=') { x.ast = parse(s.slice(1)); forms.push(x); }
    else x.v = s[0] === "'" ? s.slice(1) : s === 'TRUE' ? true : s === 'FALSE' ? false : +s === +s ? +s : s;
    cells.set(r * 32 + c, x);
  }
  const valRaw = (c, r) => {
    const x = cells.get(r * 32 + c);
    if (!x) return null;
    if (!x.ast) return x.v;
    if (x.busy) throw J;
    if (!x.done) { x.busy = true; try { x.v = ev(x.ast); } catch (err) { x.v = err; } x.busy = false; x.done = true; }
    return x.v;
  };
  const val = (c, r) => { const v = valRaw(c, r); if (v?.e) throw v; return v; };
  const N = (v) => (typeof v === 'number' ? v : 0), S = (v) => (v == null ? '' : String(v));
  const G = (n) => Math.trunc(N(ev(n)));
  const rect = (n) => (n[0] === 'g' ? n : null);
  const all = (q, raw) => {
    const o = [];
    for (let r = q[2]; r <= q[4]; r++) for (let c = q[1]; c <= q[3]; c++) o.push(raw ? valRaw(c, r) : val(c, r));
    return o;
  };
  const nums = (a) => a.flatMap((n) => (rect(n) ? all(rect(n)).filter((v) => typeof v === 'number') : [N(ev(n))]));
  const ext = (x, hi) => x.reduce((m, y) => ((hi ? y > m : y < m) ? y : m), x.length ? x[0] : 0);
  const look = (v, l, t) => (t === 0 ? l.findIndex((x) => x === v) : l.findLastIndex((x) => typeof x === typeof v && (t > 0 ? x <= v : x >= v)));
  const side = (a, left) => {
    const t = S(ev(a[0])), n = a.length === 2 ? G(a[1]) : 1;
    return left ? t.slice(0, n) : n === 0 ? '' : t.slice(-n);
  };
  const part = (a, k) => {
    const d = new Date(EP + G(a[0]) * 864e5);
    return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()][k];
  };
  const F = {
    SUM: (a) => nums(a).reduce((s, y) => s + y, 0),
    AVERAGE: (a) => { const x = nums(a); if (!x.length) throw X; return x.reduce((s, y) => s + y, 0) / x.length; },
    MIN: (a) => ext(nums(a), 0),
    MAX: (a) => ext(nums(a), 1),
    COUNT: (a) => a.reduce((n, x) => n + (rect(x) ? all(rect(x), 1).filter((v) => typeof v === 'number').length : +(typeof ev(x) === 'number')), 0),
    IF: (a) => (ev(a[0]) ? ev(a[1]) : a.length === 3 ? ev(a[2]) : false),
    VLOOKUP: (a, v = ev(a[0]), q = rect(a[1]), col = G(a[2]), ap = a.length === 4 ? ev(a[3]) : true, k = look(v, all(['g', q[1], q[2], q[1], q[4]], 1), ap ? 1 : 0)) => (must(v !== null, Y), must(q !== null, Q), must(col >= 1, Q), must(col <= q[3] - q[1] + 1, Z), must(k >= 0, Y), val(q[1] + col - 1, q[2] + k)),
    INDEX: (a, q = rect(a[0]), row = G(a[1]), col = a.length === 3 ? G(a[2]) : 1) => (must(q !== null, Q), must(row >= 1 && col >= 1, Q), must(row <= q[4] - q[2] + 1 && col <= q[3] - q[1] + 1, Z), val(q[1] + col - 1, q[2] + row - 1)),
    MATCH: (a, v = ev(a[0]), q = rect(a[1]), t = a.length === 3 ? Math.sign(G(a[2])) : 1, k = look(v, all(q, 1), t)) => (must(v !== null, Y), must(q !== null, Q), must(k >= 0, Y), k + 1),
    CONCAT: (a) => a.map((n) => (rect(n) ? all(rect(n)).map(S).join('') : S(ev(n)))).join(''),
    LEFT: (a) => side(a, true),
    RIGHT: (a) => side(a, false),
    LEN: (a) => S(ev(a[0])).length,
    DATE: (a) => {
      const y = G(a[0]), m = G(a[1]), d = G(a[2]);
      if (y < 1900) throw W;
      return (Date.UTC(y, m - 1, d) - EP) / 864e5;
    },
    YEAR: (a) => part(a, 0),
    MONTH: (a) => part(a, 1),
    DAY: (a) => part(a, 2),
  };
  const B = {
    '+': (a, b) => N(a) + N(b), '-': (a, b) => N(a) - N(b), '*': (a, b) => N(a) * N(b),
    '/': (a, b) => (must(N(b) !== 0, X), N(a) / N(b)),
    '^': (a, b) => { const x = N(a), y = N(b); must(x !== 0 || y > 0, y ? X : W); const p = Math.pow(x, y); must(p === p, W); return p; },
    '&': (a, b) => S(a) + S(b),
    '=': (a, b) => a === b, '<>': (a, b) => a !== b, '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b,
  };
  function ev(n) {
    const [k, a, b, c] = n;
    if (k === 'l') return a;
    if (k === 'g') return (must(a === c && b === n[4], Q), val(a, b));
    if (k === 'n') return a === '+' ? ev(b) : -N(ev(b));
    if (k === 'p') return N(ev(a)) / 100;
    if (k === 'f') { if (!Object.hasOwn(F, a)) throw K; return F[a](b); }
    return B[a](ev(b), ev(c));
  }
  const fmt = (v) => (v?.e ?? (typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : typeof v === 'string' ? JSON.stringify(v) : v === null ? '0' : String(v)));
  return forms.map((x) => `${x.ref}\t${fmt(valRaw(x.c, x.r))}\n`).join('');
}
for (const id of fs.readdirSync(IN))
  fs.mkdirSync(OU + '/' + id, { recursive: true }), fs.writeFileSync(OU + '/' + id + '/values.txt', wb(fs.readFileSync(IN + '/' + id + '/workbook.txt', 'utf8')));
