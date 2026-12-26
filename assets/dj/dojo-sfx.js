/*! Dojo Standard: dojo-sfx.js v1 (2026-12-25). Sound + motion + toast module for every Dojo Studios web project.
 * Zero dependencies, no audio files (Web Audio synth), ~6 KB. Pairs with dojo-standard.css.
 * Rules it enforces: silent until the first user gesture; header mute saved per device; prefers-reduced-motion = no motion;
 * no JS = final content shown (CSS only hides .rv/.lift/.slide when <html class="fx"> is set by this script's head snippet).
 *
 * Usage:
 *   <script>document.documentElement.classList.add("fx")</script>   (in <head>, before CSS paints)
 *   <script src="dojo-sfx.js" defer></script>
 *   <script>addEventListener("DOMContentLoaded",()=>DojoSFX.init({ key: "myapp-sfx" }))</script>
 * API:
 *   DojoSFX.init(opts)      opts: key (localStorage key, default "dojo-sfx"), toggle (selector, default "#fx-snd"),
 *                           press (selector that clicks on pointerdown, default ".btn,.dj-btn,nav a,.chips span,.seg a,.tgroup>a,.tgroup button"),
 *                           auto (true: reveals, count-ups, copy buttons, details toggles, chip ticks)
 *   DojoSFX.play(name)      "click" | "tick" | "blip" | "pop" | "close" | "chime" | "send" | "error"
 *   DojoSFX.toast(text)     bottom pill toast with gold tick (role=status)
 *   DojoSFX.countUp(el)     animate el's integer text from 0 to its value
 *   DojoSFX.reveal(root)    observe .rv/.lift/.slide inside root and add .in when on screen
 *   DojoSFX.pop(el)         star/heart pop on a button (adds .dj-popping for 600 ms) + pop+chime
 *   DojoSFX.muted()         true when the user muted sound on this device
 */
(function (W, D) {
  "use strict";
  var mq = W.matchMedia, RM = !!(mq && mq("(prefers-reduced-motion: reduce)").matches);
  var KEY = "dojo-sfx", on = true, ctx = null, armed = false, last = {}, nb = null, tw = null, tt = 0, inited = false;

  function ac() {
    if (!armed) return null;
    if (!ctx) { var A = W.AudioContext || W.webkitAudioContext; if (!A) return null; try { ctx = new A(); } catch (e) { return null; } }
    if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }
  function tone(c, t, f1, f2, dur, g, type) {
    var o = c.createOscillator(), v = c.createGain(); o.type = type || "sine";
    o.frequency.setValueAtTime(f1, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.006); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(v); v.connect(c.destination); o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(c) { if (nb) return nb; var n = c.sampleRate * 0.35 | 0; nb = c.createBuffer(1, n, c.sampleRate); var d = nb.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return nb; }

  // The sound palette. Volumes are deliberately low (0.014 to 0.06): UI sounds should be felt, not heard across a room.
  function play(k) {
    if (!on || !armed) return;
    var now = Date.now(); if (last[k] && now - last[k] < (k === "tick" || k === "blip" ? 80 : 140)) return; last[k] = now;
    var c = ac(); if (!c) return; var t = c.currentTime + 0.01;
    if (k === "click") tone(c, t, 1400, 700, 0.05, 0.06, "triangle");
    else if (k === "tick") tone(c, t, 2600, 0, 0.025, 0.02);
    else if (k === "blip") tone(c, t, 1046.5, 1318.5, 0.09, 0.03);
    else if (k === "pop") tone(c, t, 520, 880, 0.09, 0.045, "triangle");
    else if (k === "close") tone(c, t, 880, 520, 0.09, 0.035, "triangle");
    else if (k === "error") { tone(c, t, 330, 260, 0.12, 0.04, "triangle"); tone(c, t + 0.11, 300, 230, 0.14, 0.035, "triangle"); }
    else if (k === "chime") { tone(c, t, 659.25, 0, 0.9, 0.05); tone(c, t + 0.09, 987.77, 0, 0.9, 0.04); tone(c, t + 0.18, 1318.5, 0, 0.8, 0.03); tone(c, t + 0.27, 1975.5, 0, 0.6, 0.014); }
    else if (k === "send") {
      var s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(); s.buffer = noise(c); f.type = "bandpass"; f.Q.value = 1.1;
      f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.22);
      v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(0.06, t + 0.05); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      s.connect(f); f.connect(v); v.connect(c.destination); s.start(t); s.stop(t + 0.3); tone(c, t + 0.12, 1318.5, 0, 0.35, 0.03);
    }
  }
  function arm() {
    if (armed) return; armed = true; ac();
    try { var b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) {}
  }
  function toast(msg) {
    if (!tw) { tw = D.createElement("div"); tw.className = "dj-toast"; tw.setAttribute("role", "status"); tw.setAttribute("aria-live", "polite"); D.body.appendChild(tw); }
    tw.innerHTML = '<i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><span></span>';
    tw.lastChild.textContent = msg; void tw.offsetWidth; tw.classList.add("on");
    clearTimeout(tt); tt = setTimeout(function () { tw.classList.remove("on"); }, 2200);
  }
  function countUp(el) {
    var to = parseInt(el.getAttribute("data-count") || el.textContent, 10); if (RM || !to || !el.firstChild) return;
    var dur = 900, t0 = null; el.firstChild.nodeValue = "0";
    (function f(ts) { if (!ts) return requestAnimationFrame(f); if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.firstChild.nodeValue = String(Math.round(to * e)); if (p < 1) requestAnimationFrame(f); else play("tick"); })();
  }
  function reveal(root) {
    var els = (root || D).querySelectorAll(".rv,.lift,.slide"), i = 0;
    [].forEach.call(els, function (e) { if (!e.style.getPropertyValue("--d")) e.style.setProperty("--d", (Math.min(i++, 6) * 0.07) + "s"); });
    if (RM || !("IntersectionObserver" in W)) { [].forEach.call(els, function (e) { e.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -4% 0px", threshold: 0.04 });
    [].forEach.call(els, function (e) { io.observe(e); });
  }
  function pop(el) { if (!el) return; el.classList.add("dj-popping"); play("pop"); setTimeout(function () { play("chime"); }, 120); setTimeout(function () { el.classList.remove("dj-popping"); }, 600); }

  function init(o) {
    if (inited) return; inited = true; o = o || {};
    KEY = o.key || KEY; try { on = localStorage.getItem(KEY) !== "0"; } catch (e) {}
    ["pointerdown", "keydown", "touchend"].forEach(function (ev) { D.addEventListener(ev, arm, { capture: true, passive: true }); });
    var tg = D.querySelector(o.toggle || "#fx-snd");
    function paint() { if (!tg) return; tg.setAttribute("aria-pressed", on ? "true" : "false"); tg.setAttribute("aria-label", on ? "Sound effects on. Turn off" : "Sound effects off. Turn on"); tg.title = on ? "Sound on" : "Sound off"; }
    paint();
    if (tg) tg.addEventListener("click", function () { on = !on; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {} paint(); if (on) play("pop"); });
    var PRESS = o.press || ".btn,.dj-btn,nav a,.chips span,.seg a,.tgroup>a,.tgroup button";
    D.addEventListener("pointerdown", function (e) { var t = e.target.closest && e.target.closest(PRESS); if (t && !t.closest("#fx-snd")) play("click"); }, true);
    if (o.auto === false) return;
    D.addEventListener("toggle", function (e) { if (e.target.tagName === "DETAILS") play(e.target.open ? "pop" : "close"); }, true);
    D.addEventListener("change", function (e) { if (e.target.matches && e.target.matches(".chips input,input[type=checkbox],input[type=radio]")) play("tick"); }, true);
    D.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-copy]"); if (!b) return;
      var src = D.getElementById(b.getAttribute("data-copy")), v = src ? (src.value || src.textContent) : b.getAttribute("data-copy-text"); if (!v) return;
      var done = function () { play("tick"); setTimeout(function () { play("blip"); }, 90); toast(b.getAttribute("data-copy-msg") || "Copied"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, function () { toast("Press and hold to copy"); });
      else toast("Press and hold to copy");
    });
    reveal(D);
    var cs = D.querySelectorAll("[data-count]");
    if (cs.length && "IntersectionObserver" in W && !RM) { var io2 = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { countUp(e.target); io2.unobserve(e.target); } }); }, { threshold: 0.5 }); [].forEach.call(cs, function (e) { io2.observe(e); }); }
  }
  W.DojoSFX = { init: init, play: play, toast: toast, countUp: countUp, reveal: reveal, pop: pop, muted: function () { return !on; } };
})(window, document);
