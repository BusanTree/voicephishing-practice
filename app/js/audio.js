/* 소리: 대사 재생(전화 음질 필터), 벨소리, 연결음, 대기음, 진동 */
(function () {
  const A = VP.audio = {};
  let ctx = null, master = null, phoneIn = null, sceneIn = null;
  const buffers = {};      // id -> AudioBuffer
  const pending = {};      // id -> Promise<AudioBuffer|null>
  let current = null;      // 지금 재생 중인 대사 {src, done}

  A.ctx = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
      // 전화 음질: 300~3400Hz 대역 + 약한 압축
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300; hp.Q.value = .7;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = .7;
      const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1700; pk.gain.value = 3; pk.Q.value = 1;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -24; comp.ratio.value = 4; comp.attack.value = .005; comp.release.value = .2;
      const g = ctx.createGain(); g.gain.value = 1.35;
      hp.connect(lp); lp.connect(pk); pk.connect(comp); comp.connect(g); g.connect(master);
      phoneIn = hp;
      sceneIn = ctx.createGain(); sceneIn.gain.value = 1; sceneIn.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  A.setMuted = (m) => { if (master) master.gain.value = m ? 0 : 1; };

  function b64ToBuf(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  function decode(ab) { return new Promise((res) => { try { const p = ctx.decodeAudioData(ab, res, () => res(null)); if (p && p.catch) p.catch(() => res(null)); } catch (e) { res(null); } }); }

  // 대사 파일 불러오기: 단일 파일 빌드에서는 VP_AUDIO(base64), 서버로 열 때는 audio/<id>.mp3
  A.load = (id) => {
    if (buffers[id]) return Promise.resolve(buffers[id]);
    if (pending[id]) return pending[id];
    if (!A.ctx()) return Promise.resolve(null);
    pending[id] = (async () => {
      let ab = null;
      try {
        if (window.VP_AUDIO && window.VP_AUDIO[id]) ab = b64ToBuf(window.VP_AUDIO[id]);
        else if (location.protocol !== 'file:') { const r = await fetch('audio/' + id + '.mp3'); if (r.ok) ab = await r.arrayBuffer(); }
      } catch (e) { ab = null; }
      const b = ab ? await decode(ab) : null;
      if (b) buffers[id] = b;
      return b;
    })();
    return pending[id];
  };
  A.has = (id) => !!(window.VP_AUDIO ? window.VP_AUDIO[id] : true);
  A.duration = (id) => buffers[id] ? buffers[id].duration : 0;
  A.buffer = (id) => buffers[id] || null;
  A.preload = (ids) => Promise.all(ids.map(A.load));

  // 대사 재생. 소리를 끈 경우나 파일이 없으면 글자 수로 시간을 잡는다.
  A.play = (id, opt = {}) => {
    A.stopLine();
    // 소리를 끈 때는 자막을 읽을 시간(글자당 0.15초)을 둔다
    const fallbackMs = VP.S.sound ? Math.max(1600, (opt.text || '').length * 95) : Math.max(2400, (opt.text || '').length * 150);
    let resolve; const done = new Promise(r => resolve = r);
    const fin = () => { if (current && current.done === done) current = null; resolve(); };
    if (!VP.S.sound) { const t = setTimeout(fin, fallbackMs); current = { stop: () => { clearTimeout(t); fin(); }, done }; return { done, ms: fallbackMs }; }
    const c = A.ctx();
    const go = (buf) => {
      if (c && c.state === 'suspended') { try { c.resume(); } catch (e) { } }
      if (!buf || !c) { const t = setTimeout(fin, fallbackMs); current = { stop: () => { clearTimeout(t); fin(); }, done }; return; }
      const src = c.createBufferSource(); src.buffer = buf;
      src.connect(opt.scene || !VP.S.phonefx ? sceneIn : phoneIn);
      src.onended = fin; src.start(c.currentTime + .05);
      // 소리 장치가 멈춰 있어도(화면 꺼짐·권한 문제) 진행이 멈추지 않게 길이만큼 기다리고 넘어간다
      const guard = setTimeout(fin, buf.duration * 1000 + 1200);
      current = { stop: () => { clearTimeout(guard); try { src.onended = null; src.stop(); } catch (e) { } fin(); }, done };
      done.then(() => clearTimeout(guard));
    };
    const b = buffers[id];
    let ms = fallbackMs;
    if (b) { go(b); ms = b.duration * 1000; } else { current = { stop: fin, done }; A.load(id).then(buf => { if (current && current.done === done) go(buf); }); }
    return { done, ms };
  };
  A.stopLine = () => { if (current) { const c = current; current = null; c.stop(); } };

  // ---- 합성음 ----
  function tone(f, t, d, v, type = 'sine', out) {
    const c = ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f; o.connect(g); g.connect(out || master);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.start(t); o.stop(t + d + .05);
  }
  let ringT = null, vibT = null;
  function ringOnce() {
    if (!VP.S.sound || !A.ctx()) return;
    const t = ctx.currentTime + .05; const notes = [784, 988, 1175, 988, 784, 988];
    notes.forEach((f, i) => { tone(f, t + i * .17, .55, .14); tone(f * 2, t + i * .17, .2, .025, 'triangle'); });
  }
  A.vibrate = (p) => { try { if (VP.S.vibrate && navigator.vibrate) navigator.vibrate(p); } catch (e) { } };
  A.startRing = () => {
    A.stopRing(); ringOnce(); A.vibrate([700, 400, 700]);
    ringT = setInterval(ringOnce, 2600); vibT = setInterval(() => A.vibrate([700, 400, 700]), 2600);
  };
  A.stopRing = () => { clearInterval(ringT); clearInterval(vibT); ringT = vibT = null; try { navigator.vibrate && navigator.vibrate(0); } catch (e) { } };
  // 거는 쪽 연결음 (뚜르르)
  A.ringback = (n = 2) => new Promise(res => {
    if (!VP.S.sound || !A.ctx()) { setTimeout(res, n * 1400); return; }
    const t0 = ctx.currentTime + .1;
    for (let i = 0; i < n; i++) { const t = t0 + i * 2.2; tone(440, t, 1, .05); tone(480, t, 1, .05); }
    setTimeout(res, n * 2200);
  });
  A.hold = () => { if (!VP.S.sound || !A.ctx()) return; const t = ctx.currentTime + .05; [0, .45, .9, 1.35].forEach(d => tone(660, t + d, .16, .05)); };
  A.click = () => { if (!VP.S.sound || !A.ctx()) return; tone(1400, ctx.currentTime + .01, .05, .03); };
  A.alert = () => { if (!VP.S.sound || !A.ctx()) return; const t = ctx.currentTime + .02; tone(880, t, .25, .08); tone(660, t + .2, .35, .08); };
  A.msg = () => { if (!VP.S.sound || !A.ctx()) return; const t = ctx.currentTime + .02; tone(1320, t, .18, .06); tone(1760, t + .12, .25, .05); };

  // 녹음 파형용: 버퍼를 n개 구간으로 나눈 크기
  A.peaks = (id, n) => {
    const b = buffers[id]; if (!b) return null;
    const d = b.getChannelData(0); const step = Math.max(1, Math.floor(d.length / n)); const out = [];
    for (let i = 0; i < n; i++) { let m = 0; for (let j = i * step; j < Math.min(d.length, (i + 1) * step); j += 8) { const v = Math.abs(d[j]); if (v > m) m = v; } out.push(m); }
    return out;
  };
})();
