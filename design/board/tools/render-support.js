// Minimal local renderer for .dc.html artboards (screenshots only; no events).
(function () {
  class DCLogic { constructor(props) { this.props = props || {}; this.state = {}; } setState(p) { Object.assign(this.state, typeof p === 'function' ? p(this.state) : p); } forceUpdate() {} }
  window.DCLogic = DCLogic;
  const cache = {};
  async function load(name) {
    if (cache[name]) return cache[name];
    const txt = await (await fetch(name + '.dc.html')).text();
    return (cache[name] = parseDoc(txt));
  }
  function parseDoc(txt) {
    const doc = new DOMParser().parseFromString(txt, 'text/html');
    const x = doc.querySelector('x-dc');
    const sc = doc.querySelector('script[data-dc-script]');
    let defaults = {};
    try { const dp = JSON.parse(sc.getAttribute('data-props') || '{}'); for (const k in dp) if (k[0] !== '$' && 'default' in dp[k]) defaults[k] = dp[k].default; } catch (e) {}
    const Comp = new Function('DCLogic', sc.textContent + '\nreturn Component;')(DCLogic);
    return { x, Comp, defaults };
  }
  const look = (scopes, path) => {
    path = path.trim();
    if (path === 'true') return true; if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return +path;
    const parts = path.split('.');
    for (const sc of scopes) if (sc && parts[0] in sc) { let v = sc; for (const p of parts) v = v == null ? undefined : v[p]; return v; }
    return undefined;
  };
  const interp = (s, scopes) => {
    const whole = s.match(/^\{\{([^}]+)\}\}$/);
    if (whole) return look(scopes, whole[1]);
    return s.replace(/\{\{([^}]+)\}\}/g, (_, p) => { const v = look(scopes, p); return v == null ? '' : String(v); });
  };
  async function renderNodes(nodes, scopes, out) {
    for (const n of nodes) await renderNode(n, scopes, out);
  }
  async function renderNode(n, scopes, out) {
    if (n.nodeType === 3) { out.appendChild(document.createTextNode(interp(n.textContent, scopes) ?? '')); return; }
    if (n.nodeType !== 1) return;
    const tag = n.tagName.toLowerCase();
    if (tag === 'helmet') { for (const c of n.children) document.head.appendChild(c.cloneNode(true)); return; }
    if (tag === 'sc-for') {
      const list = interp(n.getAttribute('list'), scopes) || []; const as = n.getAttribute('as') || 'item';
      let i = 0; for (const it of list) { await renderNodes(n.childNodes, [{ [as]: it, $index: i++ }, ...scopes], out); } return;
    }
    if (tag === 'sc-if') { if (interp(n.getAttribute('value'), scopes)) await renderNodes(n.childNodes, scopes, out); return; }
    if (tag === 'dc-import') {
      const props = {};
      for (const a of n.attributes) { if (a.name === 'name' || a.name.startsWith('hint-')) continue; props[a.name.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = interp(a.value, scopes); }
      const holder = document.createElement('div'); holder.style.display = 'contents';
      await renderComponent(n.getAttribute('name'), props, holder); out.appendChild(holder); return;
    }
    const isSvg = n.namespaceURI === 'http://www.w3.org/2000/svg';
    const el = isSvg ? document.createElementNS('http://www.w3.org/2000/svg', n.localName) : document.createElement(tag);
    for (const a of n.attributes) {
      if (/^on[A-Z]/.test(a.name) || /^on[a-z]+$/.test(a.name)) continue;
      const v = interp(a.value, scopes);
      if (v === undefined || v === null || typeof v === 'function' || typeof v === 'object') continue;
      try { el.setAttribute(a.name, String(v)); } catch (e) {}
    }
    await renderNodes(n.childNodes, scopes, el);
    out.appendChild(el);
  }
  async function renderComponent(name, props, out) {
    const { x, Comp, defaults } = await load(name);
    const inst = new Comp({ ...defaults, ...props });
    if (!inst.props) inst.props = { ...defaults, ...props };
    let vals = {}; try { vals = inst.renderVals() || {}; } catch (e) { console.error(name, e); }
    await renderNodes(x.childNodes, [vals], out);
  }
  window.addEventListener('DOMContentLoaded', async () => {
    const x = document.querySelector('x-dc'); const sc = document.querySelector('script[data-dc-script]');
    const name = location.pathname.split('/').pop().replace('.dc.html', '');
    const out = document.createElement('div');
    await renderComponent(name, {}, out);
    x.replaceWith(out);
    document.body.setAttribute('data-rendered', '1');
  });
})();
