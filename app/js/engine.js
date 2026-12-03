/* 시나리오 엔진: 상황 스크립트가 부르는 화면·대사·선택 API와 복기 화면 */
(function () {
  const U = VP.ui, A = VP.audio, ic = U.ic;

  class HangUp extends Error { constructor(by) { super('hangup'); this.by = by; } }
  class Declined extends Error { constructor() { super('declined'); } }
  class Quit extends Error { constructor() { super('quit'); } }
  VP.HangUp = HangUp; VP.Declined = Declined; VP.Quit = Quit;

  // 대사 찾기 (가족 호칭 버전 반영)
  VP.line = (id) => {
    const L = VP.LINES[id]; if (!L) throw new Error('no line ' + id);
    const dad = VP.S.family === 'dad' && L.alt && L.alt.dad;
    const r = (dad && dad.r) || L.r;
    return { id, r, role: VP.ROLES[r], t: dad ? dad.t : L.t, aid: dad ? id + '.dad' : id };
  };

  class Engine {
    constructor(sc) {
      this.sc = sc; this.log = []; this.flags = new Set(); this.numbers = [];
      this.t0 = Date.now(); this.talk = null; this.call = null; this.finished = false; this.callCount = 0;
      this.resetAbort();
      U.onBack = () => this.askQuit();
      // 화면이 다시 켜지면 화면 꺼짐 방지를 다시 건다
      this._vis = () => { if (document.visibilityState === 'visible' && !this.finished && this._wl === null) this.wake(); };
      document.addEventListener('visibilitychange', this._vis);
    }
    resetAbort() { this.hung = false; this._abort = new Promise((_, rej) => { this._rej = rej; }); this._abort.catch(() => { }); }
    race(p) { return Promise.race([p, this._abort]); }
    check() { if (this.finished) throw new Quit(); }
    now() { return (Date.now() - this.t0) / 1000; }
    wait(ms) { return this.race(U.sleep(ms)); }
    flag(f) { if (f) this.flags.add(f); }
    note(text, o = {}) { this.log.push({ t: this.now(), k: 'sys', text, flag: o.flag }); this.flag(o.flag); }
    msgLog(from, text, o = {}) { this.log.push({ t: this.now(), k: 'msg', name: from, text, flag: o.flag }); this.flag(o.flag); }

    async askQuit() {
      if (this._asking || this.finished) return; this._asking = true;
      const i = await U.dialog({ title: '연습을 그만할까요?', body: '지금까지 한 내용은 저장되지 않아요.', buttons: ['계속하기', '그만하기'], danger: 1 });
      this._asking = false;
      if (i === 1) this.quit();
    }
    quit() { if (this.finished) return; this.stopAll(); this.finished = true; U.onBack = null; this._rej(new Quit()); VP.app.home(); }
    stopAll() { A.stopLine(); A.stopRing(); clearInterval(this._timer); this.releaseWake(); document.removeEventListener('visibilitychange', this._vis); }
    async wake() { try { if (navigator.wakeLock && !this._wl) { this._wl = await navigator.wakeLock.request('screen'); this._wl.addEventListener('release', () => { this._wl = null; }); } } catch (e) { } }
    releaseWake() { try { this._wl && this._wl.release(); } catch (e) { } this._wl = null; }

    /* ---------- 이야기 카드 ---------- */
    prologue({ kicker, title, text, button = '계속' }) {
      this.check();
      const el = U.h(`<section class="white"><div class="appbar"><button class="ib" data-x aria-label="그만하기">${ic.x}</button></div>
        <div class="prologue"><small>${kicker || ''}</small><h3>${title}</h3>${text ? `<p>${text}</p>` : ''}</div>
        <div class="bbar"><button class="pri" data-go>${button}</button></div></section>`);
      U.show(el, U.top() && U.top().classList.contains('home') ? 'push' : 'replace');
      return this.race(new Promise(res => { el.querySelector('[data-go]').onclick = () => res(); el.querySelector('[data-x]').onclick = () => this.askQuit(); }));
    }

    /* ---------- 걸려오는 전화 ---------- */
    incoming({ name, number, sub = '휴대전화', delay = 900 }) {
      this.check();
      const el = U.h(`<section class="dark incoming"><div class="practice"><i></i>연습 중</div>
        <div class="who"><div class="nm">${name}</div><div class="nb">${name === number ? sub : U.esc(number) + ' · ' + sub}</div></div>
        <div class="ans"><button class="no" data-no><span class="c">${ic.phone}</span>거절</button><button class="yes" data-yes><span class="c">${ic.phone}</span>받기</button></div></section>`);
      const fromHome = U.top() && U.top().classList.contains('home');
      U.show(el, fromHome ? 'push' : 'fade');
      this.wake();
      if (number && !this.numbers.includes(number)) this.numbers.push(number);
      return this.race(new Promise((res, rej) => {
        const t = setTimeout(() => A.startRing(), delay);
        el.querySelector('[data-yes]').onclick = () => { clearTimeout(t); A.stopRing(); this.note(`${name} 전화를 받았어요`); res(); };
        el.querySelector('[data-no]').onclick = () => { clearTimeout(t); A.stopRing(); this.note(`${name} 전화를 거절했어요`); rej(new Declined()); };
      }));
    }

    /* ---------- 통화 화면 ---------- */
    callStart({ name, number, sub, connecting = false }) {
      this.check();
      this.callCount++;
      const el = U.h(`<section class="dark oncall"><div class="practice"><i></i>연습 중</div>
        <div class="who"><div class="nm"></div><div class="nb"></div></div>
        <div class="caps" aria-live="polite"><div class="lbl">통화 자막</div></div>
        <div class="ctrl"><button data-replay><span class="cc">${ic.replay}</span>다시 듣기</button><button disabled><span class="cc">${ic.keypad}</span>키패드</button><button data-spk><span class="cc">${ic.speaker}</span>스피커</button></div>
        <div class="endrow"><button class="endbtn" data-end aria-label="전화 끊기">${ic.phone}</button></div>
        <div class="answer" role="dialog" aria-label="대답 고르기"></div></section>`);
      const talk = this.makeTalk(el, 'call');
      talk.setName(name); talk.setSub(connecting ? '연결 중...' : '00:00');
      if (number && !this.numbers.includes(number)) this.numbers.push(number);
      this.call = { name, number, start: Date.now(), connecting };
      clearInterval(this._timer);
      this._timer = setInterval(() => { if (this.call && !this.call.connecting && this.talk === talk) talk.setSub(U.mmss((Date.now() - this.call.start) / 1000)); }, 500);
      const t = U.top();
      U.show(el, t && t.classList.contains('home') ? 'push' : 'fade');
      this.talk = talk;
      el.querySelector('[data-spk]').classList.toggle('on', VP.S.sound);
      return talk;
    }
    connected() { if (this.call) { this.call.connecting = false; this.call.start = Date.now(); } }
    // 상대가 스스로 밝힌 신분. 진짜 폰처럼 통화 화면에는 번호만 두고(힌트가 되지 않게), 기록에만 남긴다
    rename(name) { if (this.call) this.call.alias = name; }
    sub(t) { if (this.talk) this.talk.setSub(t); }

    // 통화 화면과 은행 창구 장면이 함께 쓰는 '말하는 화면'
    makeTalk(el, type) {
      const caps = el.querySelector('.caps'), panel = el.querySelector('.answer');
      const self = this;
      const talk = {
        el, type,
        setName(n) { const e = el.querySelector('.nm'); if (e) e.textContent = n; },
        setSub(s) { const e = el.querySelector('.nb'); if (e) e.textContent = s; },
        bubble(text, cls = '', ms = 0) {
          caps.querySelectorAll('.bub').forEach((b, i, all) => { if (i < all.length - 2) b.remove(); else b.classList.add('old'); });
          const b = U.h(`<div class="bub ${cls}"></div>`); caps.appendChild(b);
          if (ms > 600 && !cls) {
            const words = text.split(/(\s+)/); let k = 0; const per = (ms * .82) / Math.max(1, words.length);
            const step = () => { if (k >= words.length) return; k++; b.innerHTML = U.nw(words.slice(0, k).join('')); if (k < words.length) b._t = setTimeout(step, per); };
            step();
          } else b.innerHTML = U.nw(text);
          return b;
        },
        // 대답 창이 올라오면 마지막 자막이 가려지지 않게 자막을 위로 올린다
        lift(on) {
          if (!on) { caps.style.paddingBottom = ''; return; }
          const er = el.getBoundingClientRect(), cr = caps.getBoundingClientRect();
          const overlap = cr.bottom - (er.bottom - panel.offsetHeight);
          caps.style.paddingBottom = Math.max(12, overlap + 12) + 'px';
        },
        answers(opts, title = '대답하기') {
          panel.innerHTML = `<h4>${title}</h4>${U.shuffled(opts.length).map(i => `<button class="o" data-i="${i}">${opts[i]}</button>`).join('')}${type === 'call' ? '<button class="o hg" data-hang>전화 끊기</button>' : ''}`;
          panel.classList.add('on'); A.vibrate(10); talk.lift(true);
          return new Promise(res => {
            panel.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { panel.classList.remove('on'); talk.lift(false); res(+b.dataset.i); });
            const h = panel.querySelector('[data-hang]'); if (h) h.onclick = () => self.hangup();
          });
        },
        closeAnswers() { panel.classList.remove('on'); talk.lift(false); },
      };
      const end = el.querySelector('[data-end]'); if (end) end.onclick = () => this.hangup();
      const rp = el.querySelector('[data-replay]');
      if (rp) rp.onclick = () => {
        if (this._speaking) { U.toast('말이 끝나면 다시 들을 수 있어요'); return; }
        const l = [...this.log].reverse().find(x => x.k === 'line'); if (l && !this.hung) { A.play(l.audio, { text: l.text, scene: l.scene }); }
      };
      const spk = el.querySelector('[data-spk]');
      if (spk) spk.onclick = () => { VP.setS({ sound: !VP.S.sound }); spk.classList.toggle('on', VP.S.sound); if (!VP.S.sound) A.stopLine(); U.toast(VP.S.sound ? '소리를 켰어요' : '소리를 껐어요. 자막만 나와요'); };
      return talk;
    }

    async say(id, o = {}) {
      this.check(); if (this.hung) throw new HangUp('user');
      const L = VP.line(id);
      const entry = { t: this.now(), k: 'line', name: L.role.name, text: L.t, audio: L.aid, flag: o.flag, scene: !!L.role.scene };
      this.log.push(entry); this.flag(o.flag);
      const p = A.play(L.aid, { text: L.t, scene: L.role.scene });
      if (this.talk) this.talk.bubble(L.t, '', p.ms);
      this._speaking = true;
      try { await this.race(p.done); } finally { this._speaking = false; }
      await this.wait(o.gap ?? 380);
    }
    async choose(opts, o = {}) {
      this.check(); if (this.hung) throw new HangUp('user');
      const i = await this.race(this.talk.answers(opts, o.title));
      const text = opts[i];
      this.log.push({ t: this.now(), k: 'me', text: text.replace(/<[^>]+>/g, ''), flag: o.flags && o.flags[i] });
      if (o.flags) this.flag(o.flags[i]);
      this.talk.bubble(text, 'me'); A.click();
      await this.wait(o.gap ?? 650);
      return i;
    }
    hangup() {
      if (this.hung || this.finished) return;
      this.hung = true; this.lastHang = 'user'; A.stopLine(); if (this.talk) this.talk.closeAnswers();
      this.note('내가 전화를 끊었어요');
      this._rej(new HangUp('user'));
    }
    // 화면 밖 행동(메신저에서 전화 버튼 등)으로 진행을 끊고 다른 길로 간다
    interrupt(by) { if (this.hung || this.finished) return; this.hung = true; this.lastHang = by; A.stopLine(); this._rej(new HangUp(by)); }
    // 스크립트가 끝낸 통화(상대가 끊거나, 대답으로 끊기로 한 경우)
    async endCall(text = '통화 종료', who = '') {
      this.check(); A.stopLine(); clearInterval(this._timer);
      if (who) this.note(who);
      const dur = this.call ? U.mmss((Date.now() - this.call.start) / 1000) : '';
      const el = U.h(`<section class="dark ended"><div class="who"><div class="nm" style="font-size:1.5rem">${this.call ? this.call.name : ''}</div><div class="st">${text}${dur ? ' · ' + dur : ''}</div></div></section>`);
      U.show(el, 'fade'); A.vibrate(40);
      this.talk = null; this.call = null;
      await U.sleep(1500);
    }
    hold(ms = 2200) { this.sub('연결 중...'); if (this.call) this.call.connecting = true; A.hold(); return this.wait(ms).then(() => this.connected()); }

    /* ---------- 키패드로 걸기 ---------- */
    dial(number, { hint = '통화 버튼을 누르면 걸려요', label = '' } = {}) {
      this.check();
      const el = U.h(`<section class="white"><div class="appbar"><button class="ib" data-x aria-label="취소">${ic.x}</button><div class="t"></div></div>
        <div class="dial"><div class="practice lightp"><i></i>연습 중</div><div class="num">${number}</div><div class="hint">${label ? label + ' · ' : ''}${hint}</div>
        <div class="keys" aria-hidden="true">${U.keys()}</div><button class="go" data-go aria-label="전화 걸기">${ic.phone}</button></div></section>`);
      U.show(el, 'fade');
      el.querySelectorAll('.keys span').forEach(k => k.onclick = () => A.click());
      return this.race(new Promise(res => { el.querySelector('[data-go]').onclick = () => res(true); el.querySelector('[data-x]').onclick = () => res(false); }));
    }
    async outgoing(number, name, flag) {
      this.callStart({ name: name || number, number, connecting: true });
      this.note(`${name && name !== number ? name + '(' + number + ')' : number}에 내가 직접 걸었어요`, { flag });
      await this.race(A.ringback(2)); this.connected();
    }

    /* ---------- 다른 앱 화면 공통: 통화 중 표시줄 ---------- */
    pill() { return this.call ? `<button class="callpill" data-pill>${ic.phone}통화 중 · 눌러서 돌아가기</button>` : ''; }
    bindPill(el, res) { const p = el.querySelector('[data-pill]'); if (p) p.onclick = () => res({ type: 'call' }); }
    backToCall() { let n = 0; while (this.talk && U.top() !== this.talk.el && U.depth() > 1 && n++ < 6) U.back(); }

    /* ---------- 문자 ---------- */
    sms({ from, number, msgs, day = '오늘' }) {
      this.check();
      const body = msgs.map(m => `<div class="msg ${m.me ? 'me' : ''}">${m.html}<span class="tm">${m.time || '오후 2:14'}</span></div>`).join('');
      const el = U.h(`<section class="white" data-bar="light">${this.pill()}<div class="appbar"><button class="ib" data-x aria-label="뒤로">${ic.back}</button><div class="t">${from}</div>${U.pchip}</div>
        <div class="thread"><div class="day">${day}</div>${body}</div><div class="composer"><span>메시지 입력</span></div></section>`);
      U.show(el, 'push');
      msgs.forEach(m => !m.me && this.msgLog(from, m.html.replace(/<br>/g, ' ').replace(/<[^>]+>/g, ''), { flag: m.flag }));
      return this.race(new Promise(res => {
        // 링크나 번호가 든 말풍선은 어느 곳을 눌러도 열리게 (손가락이 두꺼워도 눌리도록)
        el.querySelectorAll('.msg').forEach(m => { const a = m.querySelector('[data-act]'); if (a) { m.style.cursor = 'pointer'; m.onclick = (e) => { e.preventDefault(); res({ type: a.dataset.act }); }; } });
        el.querySelector('[data-x]').onclick = () => res({ type: 'back' });
        this.bindPill(el, res);
      }));
    }

    /* ---------- 웹 페이지 ---------- */
    web({ url, html }) {
      this.check();
      const el = U.h(`<section class="white">${this.pill()}<div class="urlbar"><button class="ib" data-x aria-label="닫기">${ic.x}</button><div class="u">${ic.tune}<span>${url}</span></div>${U.pchip}</div><div class="web">${html}</div></section>`);
      U.show(el, 'push');
      this.note(`링크를 눌러 ${url} 를 열었어요`);
      return this.race(new Promise(res => {
        el.querySelectorAll('[data-act]').forEach(a => a.onclick = () => res({ type: a.dataset.act }));
        el.querySelector('[data-x]').onclick = () => res({ type: 'close' });
        this.bindPill(el, res);
      }));
    }

    /* ---------- 앱 설치 (스토어) ---------- */
    store({ name, dev, desc, rating = '4.3', count = '1천만+' }) {
      this.check();
      const el = U.h(`<section class="white">${this.pill()}<div class="appbar"><button class="ib" data-x aria-label="뒤로">${ic.back}</button><div class="t">앱 스토어</div>${U.pchip}</div>
        <div class="store"><div class="hd"><div class="ico">${ic.shield}</div><div><h3>${name}</h3><div class="dev">${dev}</div></div></div>
        <div class="stats"><div><b>${rating}★</b>리뷰</div><div><b>${count}</b>다운로드</div><div><b>전체이용가</b>등급</div></div>
        <button class="inst" data-inst>설치</button><div class="bar" style="display:none"><i></i></div><div class="desc">${desc}</div></div></section>`);
      U.show(el, 'push');
      return this.race(new Promise(res => {
        const btn = el.querySelector('[data-inst]'), bar = el.querySelector('.bar');
        btn.onclick = () => {
          if (btn.dataset.open) { res({ type: 'open' }); return; }
          btn.style.display = 'none'; bar.style.display = 'block'; requestAnimationFrame(() => bar.querySelector('i').style.width = '100%');
          this.note(`${name} 앱을 설치했어요`);
          setTimeout(() => { bar.style.display = 'none'; btn.style.display = ''; btn.textContent = '열기'; btn.dataset.open = 1; }, 2400);
        };
        el.querySelector('[data-x]').onclick = () => res({ type: 'back' });
        this.bindPill(el, res);
      }));
    }

    /* ---------- 가짜 앱 화면 ---------- */
    fakeApp({ html, bar = '' }) {
      this.check();
      const el = U.h(`<section class="white">${bar}${this.pill()}<div class="fapp">${html}</div></section>`);
      U.show(el, 'push');
      return this.race(new Promise(res => { el.querySelectorAll('[data-act]').forEach(a => a.onclick = () => res({ type: a.dataset.act })); this.bindPill(el, res); }));
    }

    /* ---------- 은행 송금 ---------- */
    bank({ to, amount, memo, from = '내 입출금 통장', account = '연습은행 110-***-482910', warn, shared = false }) {
      this.check();
      const el = U.h(`<section class="white bank">${shared ? '<div class="sharebar">화면 공유 중 · 퀵서포트 원격지원</div>' : ''}${this.pill()}
        <div class="appbar"><button class="ib" data-x aria-label="닫기">${ic.x}</button><div class="t" style="text-align:center">연습은행</div>${U.pchip}</div>
        <div class="scroll"><div class="who2"><div class="bav">${to[0]}</div><div class="to">${to} 님에게</div><div class="amt">${U.won(amount)}을<br>보낼까요?</div></div>
        <div class="kv2"><div><span>받는 계좌</span><b class="nw">${account}</b></div><div><span>받는 분에게 표시</span><b>${memo}</b></div><div><span>출금 계좌</span><b>${from}</b></div></div></div>
        <p class="fine">연습 화면이에요. 실제로 돈이 나가지 않아요.</p><button class="send" data-send>보내기</button></section>`);
      U.show(el, 'push');
      this.note(`은행 앱에서 ${to} 님에게 ${U.wonShort(amount)} 보내기 화면을 열었어요`);
      return this.race(new Promise(res => {
        el.querySelector('[data-x]').onclick = () => { this.note('송금 화면을 닫았어요'); res('closed'); };
        this.bindPill(el, () => res('closed'));
        el.querySelector('[data-send]').onclick = async () => {
          if (warn) {
            A.alert();
            const i = await U.dialog({ title: warn.title, body: warn.body, buttons: ['송금 멈추기', '보내기'], danger: 0, dismissable: false });
            if (i === 0) { this.note('은행 경고를 보고 송금을 멈췄어요'); res('stopped'); return; }
          }
          this.note(`${U.wonShort(amount)}을 보냈어요`, { flag: 'sent' });
          const d = U.h(`<section class="white"><div class="done"><div class="ck">${ic.check}</div><h3>${to} 님에게<br>${U.won(amount)}을 보냈어요</h3><p>${account}</p></div></section>`);
          U.show(d, 'fade'); A.vibrate([200, 100, 200]);
          await U.sleep(1800); res('sent');
        };
      }));
    }

    /* ---------- 대면 장면 (은행 창구) ---------- */
    scene({ place, title, pocket = '' }) {
      this.check();
      const el = U.h(`<section class="scene"><div class="place">${place}<b>${title}</b></div>${pocket ? `<div class="pocket">${ic.phone.replace('<svg', '<svg width="14" height="14" fill="#2DBE60"')} ${pocket}</div>` : ''}
        <div class="caps" aria-live="polite"><div class="lbl">말소리 자막</div></div><div style="height:30vh;flex:none"></div><div class="answer" role="dialog"></div></section>`);
      this.talk = this.makeTalk(el, 'scene');
      U.show(el, 'fade');
      return this.talk;
    }

    /* ---------- 메신저 ---------- */
    chat({ name, initial, history = [] }) {
      this.check();
      const row = (m) => m.me ? `<div class="msg me">${U.nw(m.html)}<span class="tm">${m.time || ''}</span></div>` : `<div class="crow"><div class="chat-av">${initial}</div><div><div class="who">${name}</div><div class="msg">${U.nw(m.html)}<span class="tm">${m.time || ''}</span></div></div></div>`;
      const el = U.h(`<section class="white chatbg"><div class="appbar" style="background:#E6EAEF"><button class="ib" data-x aria-label="뒤로">${ic.back}</button><div class="t">${name}</div>${U.pchip}<button class="ib" data-callf aria-label="전화 걸기">${ic.phone.replace('<svg', '<svg fill="#333"')}</button></div>
        <div class="thread">${history.map(m => (m.day ? `<div class="day">${m.day}</div>` : '') + row(m)).join('')}</div><div class="reply" style="display:none"></div><div class="composer"><span>메시지 입력</span></div></section>`);
      U.show(el, 'push');
      const th = el.querySelector('.thread'), rp = el.querySelector('.reply'); const self = this;
      const scroll = () => { th.scrollTop = th.scrollHeight; };
      scroll();
      const api = {
        el,
        async recv(html, o = {}) {
          self.check();
          const t = U.h('<div class="crow"><div class="chat-av">' + initial + '</div><div class="typing"><i></i><i></i><i></i></div></div>'); th.appendChild(t); scroll();
          await self.wait(o.typing || 1300); t.remove();
          th.appendChild(U.h(row({ html, time: o.time || '오후 3:02' }))); scroll(); A.msg();
          self.msgLog(name, html.replace(/<[^>]+>/g, ''), o);
        },
        me(text) { th.appendChild(U.h(row({ me: true, html: text, time: '오후 3:03' }))); scroll(); self.log.push({ t: self.now(), k: 'me', text }); },
        choose(opts, title = '답장하기') {
          rp.innerHTML = `<h4>${title}</h4>` + U.shuffled(opts.length).map(i => `<button class="o" data-i="${i}">${opts[i]}</button>`).join(''); rp.style.display = '';
          scroll();
          return self.race(new Promise(res => {
            rp.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { rp.style.display = 'none'; res(+b.dataset.i); });
          }));
        },
        onCall(fn) { el.querySelector('[data-callf]').onclick = fn; },
      };
      el.querySelector('[data-x]').onclick = () => this.askQuit();
      return api;
    }

    /* ---------- 종이 안내문 / 카메라 ---------- */
    paper({ html, opts, title = '어떻게 할까요?' }) {
      this.check();
      const el = U.h(`<section><div class="appbar"><button class="ib" data-x aria-label="그만하기">${ic.x}</button><div class="t">현관문</div>${U.pchip}</div><div class="door">${html}</div><div class="reply"><h4>${title}</h4>${U.shuffled(opts.length).map(i => `<button class="o" data-i="${i}">${opts[i]}</button>`).join('')}</div></section>`);
      U.show(el, U.top() && U.top().classList.contains('home') ? 'push' : 'fade');
      const cv = el.querySelector('canvas'); if (cv) U.fakeQR(cv);
      return this.race(new Promise(res => { el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => res(+b.dataset.i)); el.querySelector('[data-x]').onclick = () => this.askQuit(); }));
    }
    camera({ html, url }) {
      this.check();
      const el = U.h(`<section class="dark"><div class="camtop"><button class="ib" data-x aria-label="닫기">${ic.x}</button><span>카메라</span><span style="width:48px"></span></div><div class="cam">${html}<div class="scan"></div><button class="chip" data-open>${ic.link}<span>${url} 열기</span></button></div></section>`);
      U.show(el, 'fade');
      const cv = el.querySelector('canvas'); if (cv) U.fakeQR(cv);
      return this.race(new Promise(res => { el.querySelector('[data-open]').onclick = () => res('open'); el.querySelector('[data-x]').onclick = () => res('close'); }));
    }

    /* ---------- 끝: 복기 화면 ---------- */
    defaultKind() { const deep = this.sc.deep || []; return [...this.flags].some(f => deep.includes(f)) ? 'late' : 'safe'; }
    finish(kind, o = {}) {
      if (this.finished) return; this.finished = true;
      this.stopAll(); U.onBack = null;
      const sec = Math.round(this.now());
      VP.saveResult(this.sc.id, { kind, sec, at: Date.now() });
      showDetail(this, kind, o);
    }
  }

  const VERDICT = {
    safe: { cls: 'ok', k: '잘 넘기셨어요', t: '피해 없이 끝났어요' },
    late: { cls: 'mid', k: '끊긴 했지만', t: '꽤 깊이 들어갔다 나오셨어요' },
    stopped: { cls: 'mid', k: '송금 직전에 멈추셨어요', t: '마지막 순간에 멈췄어요' },
    lost: { cls: 'bad', k: '실제였다면 피해를 입었어요', t: '여기까지 오면 되돌리기 어려워요' },
    declined: { cls: 'ok', k: '받지 않으셨어요', t: '모르는 번호는 안 받아도 돼요' },
  };

  function showDetail(E, kind, o) {
    const sc = E.sc, v = Object.assign({}, VERDICT[kind], (sc.verdicts || {})[kind] || {}, o);
    const isHit = (l) => l.flag && sc.flags && sc.flags[l.flag];
    const hits = E.log.map((l, i) => ({ l, i })).filter(x => isHit(x.l));
    const audioLines = E.log.filter(l => l.k === 'line' && A.buffer(l.audio));
    const recSec = audioLines.reduce((s, l) => s + A.duration(l.audio), 0);
    // 파형: 대사마다 길이에 비례한 막대, 끊을 수 있던 대사는 빨강
    const N = 64; let bars = '';
    if (recSec > 0) {
      audioLines.forEach(l => {
        const n = Math.max(2, Math.round(N * A.duration(l.audio) / recSec)); const pk = A.peaks(l.audio, n) || [];
        bars += pk.map(p => '<i class="' + (isHit(l) ? 'r' : '') + '" style="height:' + Math.max(8, Math.min(100, p * 140)).toFixed(0) + '%"></i>').join('');
      });
    }
    const who = (l) => l.k === 'line' ? l.name : l.k === 'msg' ? l.name + ' (메시지)' : l.k === 'me' ? '나' : '';
    const row = (l, i, withWhy) => {
      const hit = isHit(l);
      const cls = (l.k === 'me' ? 'me' : l.k === 'sys' ? 'sys' : '') + (hit ? ' hit' : '');
      const w = who(l);
      return '<button class="row ' + cls + '" data-i="' + i + '"' + (l.k === 'line' ? '' : ' tabindex="-1"') + '><time>' + (l.k === 'sys' ? '' : U.mmss(l.t)) + '</time><span>' + (w ? '<span class="who3">' + w + '</span>' : '') + '<span class="tx">' + U.nw(l.text) + '</span>' + (hit && withWhy ? '<span class="why">' + sc.flags[l.flag] + '</span>' : '') + (l.k === 'line' ? '<span class="play">' + ic.speaker + '다시 듣기</span>' : '') + '</span></button>';
    };
    const label = kind === 'safe' || kind === 'declined' ? '수상한 신호' : '끊을 수 있던 곳';
    const full = E.log.map((l, i) => row(l, i, true)).join('');
    const keyRows = hits.map(x => row(x.l, x.i, true)).join('');
    const nums = E.numbers.filter(Boolean).map(n => '<span class="nw">' + n + '</span>').join(' · ');
    const next = VP.SCENARIOS.find(s => s.id !== sc.id && !VP.S.done[s.id]) || null;
    const el = U.h('<section class="detail"><div class="appbar"><button class="ib" data-x aria-label="닫기">' + ic.back + '</button><div class="t"></div></div>'
      + '<div class="scroll">'
      + '<div class="bav2" style="background:' + sc.color + '">' + sc.initial + '</div><h2>' + sc.who + '</h2><div class="nn">' + nums + '</div>'
      + '<div class="verdict"><div class="k ' + v.cls + '">' + v.k + '</div><h3>' + v.t + '</h3>' + (v.b ? '<p>' + v.b + '</p>' : '') + '</div>'
      + '<div class="rec"><div class="rh"><span>' + (recSec ? '통화 녹음 · ' + U.mmss(recSec) : '기록') + '</span>' + (hits.length ? '<em>' + label + ' ' + hits.length + '</em>' : '') + '</div>'
      + (bars ? '<div class="wave" aria-hidden="true">' + bars + '</div>' : '')
      + (hits.length ? '<div class="tr key">' + keyRows + '</div><button class="morebtn" data-more aria-expanded="false">전체 기록 보기 · ' + E.log.length + '줄' + ic.chev + '</button><div class="tr full" hidden>' + full + '</div>' : '<div class="tr">' + full + '</div>')
      + '</div>'
      + '<div class="lesson"><h4>기억할 것</h4><p>' + sc.lesson + '</p><small>' + sc.source + '</small></div>'
      + '<div class="group">' + (next ? '<button class="item press" data-next><div class="m"><b>다음 연습</b><span>' + next.title + '</span></div>' + ic.chev.replace('<svg', '<svg class="chev"') + '</button>' : '<div class="item"><div class="m"><b>10개 연습을 모두 끝냈어요</b><span>기억할 것 탭을 한 번 더 읽어 보세요</span></div></div>')
      + '<button class="item press" data-share><div class="m"><b>가족에게 결과 보내기</b><span>문자나 메신저로 보낼 수 있어요</span></div>' + ic.chev.replace('<svg', '<svg class="chev"') + '</button></div>'
      + '<div style="height:8px"></div></div>'
      + '<div class="bbar"><button data-list>목록으로</button><button class="pri" data-retry>다시 해보기</button></div></section>');
    VP.ui.truncate(1);
    U.show(el, 'over');
    el.querySelectorAll('.tr .row').forEach(r => r.onclick = () => {
      const l = E.log[+r.dataset.i]; if (!l || l.k !== 'line') return;
      el.querySelectorAll('.row.playing').forEach(x => x.classList.remove('playing')); r.classList.add('playing');
      const p = A.play(l.audio, { text: l.text, scene: l.scene }); p.done.then(() => r.classList.remove('playing'));
    });
    const mb = el.querySelector('[data-more]');
    if (mb) mb.onclick = () => { const f = el.querySelector('.tr.full'); const open = f.hidden; f.hidden = !open; el.querySelector('.tr.key').hidden = open; mb.classList.toggle('open', open); mb.setAttribute('aria-expanded', open); mb.firstChild.textContent = open ? '중요한 곳만 보기' : '전체 기록 보기 · ' + E.log.length + '줄'; };
    el._onClose = () => { A.stopLine(); VP.app.refresh(); };
    el.querySelector('[data-x]').onclick = () => U.back();
    el.querySelector('[data-list]').onclick = () => U.back();
    el.querySelector('[data-retry]').onclick = () => { A.stopLine(); U.back(); setTimeout(() => VP.run(sc.id), 380); };
    const nx = el.querySelector('[data-next]'); if (nx) nx.onclick = () => { A.stopLine(); U.back(); setTimeout(() => VP.app.openRow(next.id), 380); };
    el.querySelector('[data-share]').onclick = () => VP.share({ title: '연습 전화', text: '[연습 전화] ' + sc.title + ' 연습: ' + v.k + '. ' + sc.lesson, url: VP.APP_URL });
  }

  // 실행기
  VP.run = async (id) => {
    const sc = VP.SCENARIOS.find(s => s.id === id); if (!sc) return;
    if (VP.current && !VP.current.finished) return; // 두 번 눌러도 하나만 시작
    A.ctx(); // 사용자 터치 안에서 소리 장치 열기
    const ids = Object.keys(VP.LINES).filter(k => k.startsWith(id + '_')).map(k => VP.line(k).aid);
    A.preload(ids);
    const E = new Engine(sc); VP.current = E;
    const after = async () => {
      if (!sc.afterHangup) return E.finish(E.defaultKind());
      try { await sc.afterHangup(E, E.lastHang); } catch (e) { return handle(e, true); }
      if (!E.finished) E.finish(E.defaultKind());
    };
    const handle = async (e, second) => {
      if (E.finished || e instanceof Quit) return;
      if (e instanceof Declined) return sc.afterDecline ? sc.afterDecline(E).catch(err => handle(err, true)) : E.finish('declined');
      if (e instanceof HangUp) {
        if (E.talk && E.talk.type === 'call') await E.endCall('통화 종료');
        E.resetAbort();
        if (second) return E.finish(E.defaultKind());
        return after();
      }
      console.error(e); E.finish('safe', { k: '오류', t: '연습을 이어갈 수 없었어요', b: String(e && e.message || e) });
    };
    try { await sc.run(E); if (!E.finished) E.finish(E.defaultKind()); } catch (e) { await handle(e, false); }
  };
})();
