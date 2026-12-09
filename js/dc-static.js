/* dc-static.js — runtime minimo per le pagine statiche del portfolio.
   Collega gli eventi del template alla logica della pagina, gestisce
   le liste (data-dc-for) e i blocchi condizionali (data-dc-if). */
(function () {
  'use strict';
  if (!window.React) window.React = { createRef: function () { return { current: null }; } };

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch) {
      var prev = this.state;
      var next = typeof patch === 'function' ? patch(this.state, this.props) : patch;
      this.state = Object.assign({}, this.state, next);
      DC.update(this);
      if (this.componentDidUpdate) this.componentDidUpdate(this.props, prev);
    }
  }
  window.DCLogic = DCLogic;

  function vals(inst) { return inst.renderVals ? inst.renderVals() : {}; }

  function bindOne(el, inst, item, asName) {
    if (el._dcBound) return;
    el._dcBound = true;
    el.getAttribute('data-dc-on').split(' ').forEach(function (pair) {
      var i = pair.indexOf(':'), type = pair.slice(0, i), key = pair.slice(i + 1);
      el.addEventListener(type, function (e) {
        var fn;
        if (asName && key.indexOf(asName + '.') === 0) {
          var host = el.closest('[data-dc-item]'), it = (host && host._dcItem) || item;
          fn = it && it[key.slice(asName.length + 1)];
        } else fn = vals(inst)[key] || inst[key];
        if (typeof fn === 'function') fn.call(inst, e);
      });
    });
  }
  function bindEvents(scope, inst, item, asName) {
    var els = [].slice.call(scope.querySelectorAll('[data-dc-on]'));
    if (scope.matches && scope.matches('[data-dc-on]')) els.unshift(scope);
    els.forEach(function (el) {
      if (!item && el.closest('[data-dc-item]')) return;
      if (el.closest('template')) return;
      bindOne(el, inst, item, asName);
    });
  }

  function renderList(tpl, inst, v) {
    var list = v[tpl.getAttribute('data-dc-for')] || [], as = tpl.getAttribute('data-as') || 'item';
    var re = new RegExp('\\{\\{\\s*' + as + '\\.(\\w+)\\s*\\}\\}', 'g');
    var old = tpl._dcNodes || [];
    var fresh = list.map(function (item) {
      var box = document.createElement('div');
      box.innerHTML = tpl.innerHTML.replace(re, function (_, k) { return esc(item[k]); });
      var node = box.firstElementChild; node.setAttribute('data-dc-item', ''); node._dcItem = item;
      return node;
    });
    if (old.length === fresh.length && old.length) {
      // aggiorna sul posto (mantiene focus e nodi)
      old.forEach(function (o, i) {
        var n = fresh[i];
        [].slice.call(o.attributes).forEach(function (a) { if (!n.hasAttribute(a.name)) o.removeAttribute(a.name); });
        [].slice.call(n.attributes).forEach(function (a) { if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value); });
        if (o.innerHTML !== n.innerHTML) o.innerHTML = n.innerHTML;
        o._dcItem = n._dcItem;
      });
      return;
    }
    old.forEach(function (o) { o.remove(); });
    var anchor = tpl;
    fresh.forEach(function (n) { anchor.parentNode.insertBefore(n, anchor.nextSibling); anchor = n; bindEvents(n, inst, n._dcItem, as); });
    tpl._dcNodes = fresh;
  }

  var DC = window.DC = {
    update: function (inst) {
      var v = vals(inst);
      document.querySelectorAll('[data-dc-if]').forEach(function (el) {
        var k = el.getAttribute('data-dc-if');
        el.style.display = v[k] ? 'contents' : 'none';
      });
      document.querySelectorAll('template[data-dc-for]').forEach(function (t) { renderList(t, inst, v); });
    },
    mount: function (Comp, props) {
      var inst = new Comp(props || {});
      inst.props = props || {};
      if (!inst.state) inst.state = {};
      var v = vals(inst);
      document.querySelectorAll('[data-dc-ref]').forEach(function (el) {
        var k = el.getAttribute('data-dc-ref'), r = v[k] || inst[k];
        if (r && typeof r === 'object') r.current = el;
      });
      DC.update(inst);
      bindEvents(document, inst, null, null);
      if (inst.componentDidMount) inst.componentDidMount();
      return inst;
    }
  };
})();
