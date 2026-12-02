/* 앱 셸: 설정 저장, 첫 화면, 받을 전화 목록, 기억할 것, 설정 */
(function () {
  const U = VP.ui, ic = U.ic;
  const KEY = 'vp.v1';
  const DEF = { scale: 1.15, sound: true, phonefx: true, vibrate: true, family: 'mom', name: '', done: {}, onboarded: false };
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { saved = {}; }
  VP.S = Object.assign({}, DEF, saved);
  VP.setS = (p) => { VP.S = Object.assign({}, VP.S, p); try { localStorage.setItem(KEY, JSON.stringify(VP.S)); } catch (e) { } applyScale(); };
  VP.saveResult = (id, r) => { const d = Object.assign({}, VP.S.done); d[id] = r; VP.setS({ done: d }); };
  function applyScale() { document.documentElement.style.setProperty('--scale', VP.S.scale); }
  applyScale();

  const seg = (key, opts) => `<div class="seg" data-seg="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(VP.S[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const sw = (key) => `<div class="sw ${VP.S[key] ? 'on' : ''}" data-sw="${key}" role="switch" aria-checked="${!!VP.S[key]}"><i></i></div>`;
  function bindControls(root) {
    root.querySelectorAll('[data-seg]').forEach(s => s.querySelectorAll('button').forEach(b => b.onclick = (e) => {
      e.stopPropagation(); const k = s.dataset.seg; let v = b.dataset.v; if (k === 'scale') v = +v;
      VP.setS({ [k]: v }); s.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); VP.audio.click();
    }));
    root.querySelectorAll('[data-sw]').forEach(s => { const row = s.closest('.item') || s; row.onclick = () => { const k = s.dataset.sw; VP.setS({ [k]: !VP.S[k] }); s.classList.toggle('on', VP.S[k]); s.setAttribute('aria-checked', VP.S[k]); }; });
    root.querySelectorAll('[data-name]').forEach(inp => { inp.value = VP.S.name; inp.oninput = () => VP.setS({ name: inp.value.trim().slice(0, 10) }); inp.onclick = (e) => e.stopPropagation(); });
  }
  const sizeOpts = [[1, '보통'], [1.15, '크게'], [1.3, '아주 크게']];
  const famOpts = [['mom', '엄마'], ['dad', '아빠']];

  /* ---------- 첫 화면 ---------- */
  function onboarding() {
    const el = U.h(`<section class="screen"><div class="scroll">
      <div class="bigtitle"><div>연습 전화<small>진짜 같은 사기 전화를 안전하게 먼저 받아봐요</small></div></div>
      <div class="group">
        <div class="item"><div class="m"><b>글씨 크기</b></div>${seg('scale', sizeOpts)}</div>
        <div class="item press"><div class="m"><b>대사 소리</b><span>상대 목소리를 들려줘요</span></div>${sw('sound')}</div>
        <div class="item"><div class="m"><b>가족이 부르는 말</b><span>연습 속 자녀가 이렇게 불러요</span></div>${seg('family', famOpts)}</div>
        <div class="item"><div class="m"><b>화면에 표시할 이름</b><span>가짜 서류에 쓰여요 · 안 써도 돼요</span></div><input data-name maxlength="10" placeholder="예: 김순자" style="width:7.5em;text-align:right;color:var(--blue);font-weight:500" aria-label="화면에 표시할 이름"></div>
      </div>
      <p class="note">이 앱은 연습용 사기 전화를 겁니다. 실제로 전화가 걸리거나 돈이 나가지 않습니다. 입력한 내용은 이 휴대폰에만 저장돼요.</p>
    </div><div class="bbar"><button class="pri" data-start>시작</button></div></section>`);
    bindControls(el);
    el.querySelector('[data-start]').onclick = () => { VP.audio.ctx(); VP.setS({ onboarded: true }); home(true); };
    U.show(el, 'root');
  }

  /* ---------- 홈 (탭 3개) ---------- */
  let homeEl = null, tab = 'calls';
  function resultLine(sc, r) {
    const dur = U.mmss(r.sec || 0);
    if (r.kind === 'lost') return { ico: ic.lost, t: '피해 · ' + dur };
    if (r.kind === 'stopped') return { ico: ic.stop, t: '송금 직전 멈춤 · ' + dur };
    if (r.kind === 'declined') return { ico: ic.out, t: '받지 않음' };
    if (r.kind === 'late') return { ico: ic.out, t: '늦게 끊음 · ' + dur };
    return { ico: ic.out, t: '잘 넘김 · ' + dur };
  }
  const kindIco = (k) => k === 'sms' ? ic.msg : k === 'chat' ? ic.chat : k === 'paper' ? ic.door : ic.missed;
  function row(sc) {
    const r = VP.S.done[sc.id];
    const nm = sc.id === 's9' && VP.S.family === 'dad' ? '박영수' : sc.list;
    const sub = r ? resultLine(sc, r) : { ico: kindIco(sc.kind), t: sc.listSub };
    const start = sc.kind === 'call' ? `${ic.phone}<span>${r ? '다시 받기' : '받기'}</span>` : `<span>${r ? '다시 해보기' : '열어 보기'}</span>`;
    return `<button class="cl" data-id="${sc.id}" aria-expanded="false"><span class="av" style="background:${sc.color};${sc.initial.length > 1 ? 'font-size:.8rem' : ''}">${sc.initial}</span><span class="m"><b class="${!r && sc.kind === 'call' ? 'miss' : ''}">${nm}</b><span class="sub">${sub.ico}<span>${sub.t}</span></span></span><em>${r ? '' : sc.time}</em></button>
      <div class="ex"><p>${sc.desc}</p><div class="meta">약 ${sc.mins}분${sc.kind === 'paper' ? '' : ' · 소리가 나요'}</div><div class="acts"><button class="go" data-run="${sc.id}">${start}</button></div></div>`;
  }
  function callsPane() {
    const all = VP.SCENARIOS; const todo = all.filter(s => !VP.S.done[s.id]); const done = all.filter(s => VP.S.done[s.id]);
    return `<div class="bigtitle"><div>받을 전화<small>${done.length ? `10개 중 ${done.length}개 끝냈어요` : '눌러서 하나씩 받아보세요'}</small></div></div>
      <div class="recents">${todo.length ? `<div class="gl">새 연습 ${todo.length}</div>${todo.map(row).join('')}` : ''}${done.length ? `<div class="gl">끝낸 연습</div>${done.map(row).join('')}` : ''}<div style="height:16px"></div></div>`;
  }
  function rulesPane() {
    const R = [
      ['상대가 알려준 번호·링크·앱으로는 확인하지 않아요', '원래 알던 번호, 카드 뒷면 번호, 직접 찾아가기로만 확인해요.'],
      ['화면에 112가 떠도, 가족 목소리여도 증거가 아니에요', '끊고, 내가 저장해 둔 번호로 다시 걸어요.'],
      ['전화로 앱을 깔거나 지우라고 하면 끊어요', '카드사·은행·기관은 전화로 앱 설치를 시키지 않아요.'],
      ['"아무에게도 말하지 마세요"가 나오면 사기예요', '그 말을 들은 순간이 가족에게 알릴 때예요.'],
      ['기관은 돈을 보내라고 하지 않아요', '자산검수, 국가 보관, 안전계좌 모두 사기예요. 모텔에 머물라는 요구도 100% 사기예요.'],
    ];
    const tel = (n, t, s) => `<a class="item press" href="tel:${n}" style="text-decoration:none;color:inherit"><div class="m"><b>${n}</b><span>${t}${s ? ' · ' + s : ''}</span></div><span class="callb">${ic.phone}</span></a>`;
    return `<div class="bigtitle"><div>기억할 것<small>모든 연습이 이 다섯 가지로 모여요</small></div></div>
      <div class="group">${R.map(([b, s]) => `<div class="rule"><b>${b}</b><span>${s}</span></div>`).join('')}</div>
      <div class="gtitle">이미 돈을 보냈거나 의심될 때</div>
      <div class="group sos">${tel('112', '경찰', '지급정지 요청')}${tel('1394', '보이스피싱 통합대응단', '24시간 상담')}${tel('1332', '금융감독원', '')}</div>
      <p class="note">이 세 번호는 실제로 전화가 걸려요. 휴대폰이 이상하면 다른 전화로 거세요.</p><div style="height:12px"></div>`;
  }
  function setPane() {
    return `<div class="bigtitle"><div>설정</div></div>
      <div class="group"><div class="item"><div class="m"><b>글씨 크기</b></div>${seg('scale', sizeOpts)}</div></div>
      <div class="group">
        <div class="item press"><div class="m"><b>대사 소리</b><span>끄면 자막만 나와요</span></div>${sw('sound')}</div>
        <div class="item press"><div class="m"><b>전화 음질 효과</b><span>실제 통화처럼 들리게 해요</span></div>${sw('phonefx')}</div>
        <div class="item press"><div class="m"><b>진동</b><span>전화가 올 때 울려요</span></div>${sw('vibrate')}</div>
      </div>
      <div class="group">
        <div class="item"><div class="m"><b>가족이 부르는 말</b></div>${seg('family', famOpts)}</div>
        <div class="item"><div class="m"><b>화면에 표시할 이름</b><span>가짜 서류에 쓰여요</span></div><input data-name maxlength="10" placeholder="안 씀" style="width:6.5em;text-align:right;color:var(--blue);font-weight:500" aria-label="화면에 표시할 이름"></div>
      </div>
      <div class="group"><button class="item press" data-reset><div class="m"><b style="color:var(--red)">연습 기록 지우기</b></div></button></div>
      <div class="gtitle">만든 근거</div>
      <div class="group"><div class="rule"><span>금융위원회·금융감독원 보이스피싱 피해예방 10계명 (2026.2.10)<br>금융감독원 소비자경보 2026-26호 (2026.10.6), 2026-28호 (2026.11.13)<br>경찰청 전기통신금융사기 통합대응단 보도자료 (2025.5.28)<br>연합뉴스 (2026.7.21) · 서울신문 (2026.11.30) · KBS (2026.4.15) · 공감신문 (2026.11.11) · 이데일리 (2026.9.24) · KB캐피탈 (2026.3.23)</span></div></div>
      <p class="note">대사 음성: AI 음성(ElevenLabs). 앱 속 전화번호·계좌·회사 이름은 모두 연습용 가짜예요.</p><div style="height:12px"></div>`;
  }
  function render() {
    const sc = homeEl.querySelector('.scroll'); const y = sc.scrollTop;
    sc.innerHTML = tab === 'calls' ? callsPane() : tab === 'rules' ? rulesPane() : setPane();
    homeEl.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab)); homeEl.classList.toggle('wh', tab === 'calls');
    homeEl.querySelector('.appbar .t').textContent = { calls: '받을 전화', rules: '기억할 것', set: '설정' }[tab];
    bindControls(sc);
    sc.querySelectorAll('.cl').forEach(c => c.onclick = () => {
      const open = !c.classList.contains('open');
      sc.querySelectorAll('.cl.open').forEach(x => { x.classList.remove('open'); x.setAttribute('aria-expanded', 'false'); });
      if (open) { c.classList.add('open'); c.setAttribute('aria-expanded', 'true'); const ex = c.nextElementSibling; setTimeout(() => ex.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30); }
    });
    sc.querySelectorAll('[data-run]').forEach(b => b.onclick = (e) => { e.stopPropagation(); VP.audio.ctx(); VP.run(b.dataset.run); });
    const rs = sc.querySelector('[data-reset]');
    if (rs) rs.onclick = async () => { const i = await U.dialog({ title: '연습 기록을 지울까요?', body: '끝낸 연습 표시가 모두 사라져요.', buttons: ['취소', '지우기'], danger: 1 }); if (i === 1) { VP.setS({ done: {} }); U.toast('기록을 지웠어요'); } };
    if (y && tab === 'calls') sc.scrollTop = y;
    onScroll();
  }
  function onScroll() { const sc = homeEl.querySelector('.scroll'); const t = homeEl.querySelector('.appbar .t'); t.style.opacity = sc.scrollTop > 120 ? 1 : 0; }
  function home(fresh) {
    if (!homeEl || fresh) {
      homeEl = U.h(`<section class="screen home"><div class="appbar"><div class="t" style="opacity:0;transition:opacity .2s"></div></div><div class="scroll"></div>
        <nav class="tabs" role="tablist"><button data-tab="calls" role="tab">받을 전화</button><button data-tab="rules" role="tab">기억할 것</button><button data-tab="set" role="tab">설정</button></nav></section>`);
      homeEl.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { tab = b.dataset.tab; homeEl.querySelector('.scroll').scrollTop = 0; render(); });
      homeEl.querySelector('.scroll').addEventListener('scroll', onScroll, { passive: true });
      render();
      U.show(homeEl, 'root');
      return;
    }
    U.truncate(1); homeEl.style.visibility = ''; render();
  }
  VP.app = { home: () => home(false), refresh: () => homeEl && render() };

  // 시작
  if (VP.S.onboarded) home(true); else onboarding();
})();
