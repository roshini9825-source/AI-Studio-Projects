/* GameVerse bridge – injected into every integrated game (classic script, runs before game code).
 * 1. Namespaces localStorage per game (key prefix "gv:<gameId>:") so one game can never overwrite another's save.
 * 2. Reports saves, readiness and runtime errors to the hub via postMessage.
 * No network access, no eval. */
(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  var gameId = (params.get('gv_game') || '').replace(/[^a-z0-9-]/gi, '') || 'unknown';
  var prefix = 'gv:' + gameId + ':';
  var embedded = window.parent && window.parent !== window;

  function post(msg) {
    if (!embedded) return;
    msg.source = 'gameverse'; msg.game = gameId;
    try { window.parent.postMessage(msg, '*'); } catch (e) { /* ignore */ }
  }

  try {
    var ls = window.localStorage;
    var P = Storage.prototype;
    var o = { get: P.getItem, set: P.setItem, rem: P.removeItem, clear: P.clear };
    P.getItem = function (k) { return this === ls ? o.get.call(this, prefix + k) : o.get.call(this, k); };
    P.setItem = function (k, v) {
      if (this !== ls) return o.set.call(this, k, v);
      o.set.call(this, prefix + k, v);
      post({ type: 'save', key: String(k), value: String(v) });
    };
    P.removeItem = function (k) {
      if (this !== ls) return o.rem.call(this, k);
      o.rem.call(this, prefix + k);
      post({ type: 'save', key: String(k), value: null });
    };
    P.clear = function () {
      if (this !== ls) return o.clear.call(this);
      var del = [];
      for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k && k.indexOf(prefix) === 0) del.push(k); }
      del.forEach(function (k) { o.rem.call(ls, k); });
    };
    // Hub asks for a snapshot of this game's saves (used for cloud sync / backup).
    window.addEventListener('message', function (ev) {
      if (!embedded || ev.source !== window.parent) return;
      var d = ev.data || {};
      if (d.source !== 'gameverse-hub') return;
      if (d.type === 'snapshot') {
        var out = {};
        for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k && k.indexOf(prefix) === 0) out[k.slice(prefix.length)] = o.get.call(ls, k); }
        post({ type: 'snapshot', data: out });
      } else if (d.type === 'restore' && d.data && typeof d.data === 'object') {
        Object.keys(d.data).forEach(function (k) { if (typeof d.data[k] === 'string') o.set.call(ls, prefix + k, d.data[k]); });
        post({ type: 'restored' });
      }
    });
  } catch (e) { /* storage blocked: game still runs, just without persistence */ }

  // Master volume: every game synthesises audio with WebAudio and connects to ctx.destination.
  // We hand games a per-context GainNode instead, so the hub's volume/mute setting applies to all of them.
  try {
    var BAC = window.BaseAudioContext || window.AudioContext;
    var dd = Object.getOwnPropertyDescriptor(BAC.prototype, 'destination');
    var masters = [];
    window.__gvVolume = parseFloat(params.get('gv_volume') || '1');
    if (isNaN(window.__gvVolume)) window.__gvVolume = 1;
    Object.defineProperty(BAC.prototype, 'destination', {
      configurable: true,
      get: function () {
        if (!this.__gvMaster) {
          var real = dd.get.call(this);
          var g = this.createGain();
          g.gain.value = window.__gvVolume;
          g.connect(real);
          this.__gvMaster = g; masters.push(g);
        }
        return this.__gvMaster;
      }
    });
    window.addEventListener('message', function (ev) {
      if (!embedded || ev.source !== window.parent) return;
      var d = ev.data || {};
      if (d.source === 'gameverse-hub' && d.type === 'volume' && typeof d.value === 'number') {
        window.__gvVolume = Math.max(0, Math.min(1, d.value));
        masters.forEach(function (g) { g.gain.value = window.__gvVolume; });
      }
    });
  } catch (e) { /* audio hook unavailable: games keep their own volume */ }

  window.addEventListener('error', function (e) { post({ type: 'error', message: String(e && e.message || 'error') }); });
  window.addEventListener('unhandledrejection', function (e) { post({ type: 'error', message: String(e && e.reason || 'rejection') }); });
  window.addEventListener('DOMContentLoaded', function () { post({ type: 'ready' }); });
})();
