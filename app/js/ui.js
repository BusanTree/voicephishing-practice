/* 화면 전환, 공통 부품(대화상자·알림·토스트), 아이콘 */
(function () {
  const U = VP.ui = {};
  const app = document.getElementById('app');
  U.app = app;

  const P = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"';
  const S = (d, extra = '') => `<svg ${P} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  U.ic = {
    phone: `<svg ${P}><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z"/></svg>`,
    back: S('<path d="M15 18l-6-6 6-6"/>'),
    chev: S('<path d="M9 18l6-6-6-6"/>'),
    more: `<svg ${P} fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>`,
    x: S('<path d="M18 6L6 18M6 6l12 12"/>'),
    msg: S('<path d="M21 12a8.5 8.5 0 01-12.3 7.6L3 21l1.5-5A8.5 8.5 0 1121 12z"/>'),
    chat: S('<path d="M12 4c5 0 9 3.1 9 7s-4 7-9 7c-.9 0-1.8-.1-2.6-.3L5 20l1-3.4C4.1 15.3 3 13.3 3 11c0-3.9 4-7 9-7z"/>'),
    mail: S('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M21 7.5l-9 6-9-6"/>'),
    door: S('<path d="M5 21V4a1 1 0 011-1h12a1 1 0 011 1v17M3 21h18M15 12h.01"/>'),
    missed: `<svg ${P} fill="none" stroke="#E0362C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7l6 6 4-4M15 9v4h-4"/></svg>`,
    out: `<svg ${P} fill="none" stroke="#2DBE60" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18L17 7M9 7h8v8"/></svg>`,
    stop: `<svg ${P} fill="none" stroke="#C77A00" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M8.5 15.5l7-7"/></svg>`,
    lost: `<svg ${P} fill="none" stroke="#E0362C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v10M7 9l5 5 5-5M5 20h14"/></svg>`,
    speaker: S('<path d="M11 5L6 9H3v6h3l5 4V5zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/>'),
    keypad: `<svg ${P} fill="currentColor"><circle cx="6" cy="5" r="1.6"/><circle cx="12" cy="5" r="1.6"/><circle cx="18" cy="5" r="1.6"/><circle cx="6" cy="11" r="1.6"/><circle cx="12" cy="11" r="1.6"/><circle cx="18" cy="11" r="1.6"/><circle cx="6" cy="17" r="1.6"/><circle cx="12" cy="17" r="1.6"/><circle cx="18" cy="17" r="1.6"/><circle cx="12" cy="22" r="1.4"/></svg>`,
    mute: S('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0014 0M12 17v4M3 3l18 18"/>'),
    rec: `<svg ${P} fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/></svg>`,
    video: S('<rect x="2" y="6" width="14" height="12" rx="2.5"/><path d="M16 10l6-3v10l-6-3z"/>'),
    replay: S('<path d="M3 12a9 9 0 103-6.7L3 8M3 3v5h5"/>'),
    tune: S('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
    check: S('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    link: S('<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>'),
    shield: S('<path d="M12 3l8 3v6c0 5-3.5 8.5-8 9.5C7.5 20.5 4 17 4 12V6z"/><path d="M9 12l2 2 4-4"/>'),
    cam: S('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    bank: S('<path d="M3 21h18M3 10h18M5 10l7-6 7 6M5 10v11M19 10v11M9.5 14v3.5M14.5 14v3.5"/>'),
  };

  // 선택지 보여 주는 순서 섞기 (다시 해도 자리로 정답을 외우지 않게). 돌려주는 값은 원래 번호
  U.shuffled = (n) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  U.pchip = '<span class="pchip" aria-label="연습 화면">연습 중</span>';
  U.h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  U.esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  U.sleep = (ms) => new Promise(r => setTimeout(r, ms));

  // ---- 가짜 상태표시줄 (PC에서 폰 모양으로 볼 때만) ----
  const framed = window.matchMedia('(min-width:600px) and (min-height:700px)');
  const bar = U.h(`<div class="fakebar"><span class="clk"></span><span>LTE ▂▄▆ 87%</span></div>`);
  app.appendChild(bar);
  const tick = () => { const d = new Date(); bar.querySelector('.clk').textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  tick(); setInterval(tick, 15000);
  const setFramed = () => app.classList.toggle('framed', framed.matches);
  setFramed(); framed.addEventListener ? framed.addEventListener('change', setFramed) : framed.addListener(setFramed);

  // ---- 화면 스택 ----
  const stack = [];
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  U.top = () => stack[stack.length - 1] || null;
  U.depth = () => stack.length;
  // 화면이 어두우면 상태표시줄(실제 폰의 상단 색 포함)도 어둡게
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  function syncBar(el) {
    const dark = !!(el && (el.classList.contains('dark') || el.dataset.bar === 'dark'));
    bar.classList.toggle('dark', dark);
    if (themeMeta && el) themeMeta.setAttribute('content', dark ? (el.classList.contains('incoming') ? '#2B3340' : '#1C1C1E') : getComputedStyle(el).backgroundColor || '#F4F4F6');
  }
  function anim(to, from, mode, done) {
    const fin = () => { done && done(); };
    if (!from || matchMedia('(prefers-reduced-motion:reduce)').matches) { fin(); return; }
    let a;
    if (mode === 'push') {
      to.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 340, easing: EASE });
      a = from.animate([{ transform: 'none' }, { transform: 'translateX(-30%)', opacity: .9 }], { duration: 340, easing: EASE });
    } else if (mode === 'pop') {
      to.animate([{ transform: 'translateX(-30%)', opacity: .9 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: EASE });
      a = from.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], { duration: 320, easing: EASE });
    } else if (mode === 'up') {
      a = to.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 380, easing: EASE });
    } else {
      a = to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    }
    a.onfinish = fin;
  }
  // mode: push(옆으로 밀기) | over(위에 겹치기, 페이드) | replace/fade(교체) | up | root(처음부터)
  U.show = (el, mode = 'push') => {
    const from = U.top();
    const pushLike = mode === 'push' || mode === 'over';
    el.classList.add('screen');
    app.insertBefore(el, bar);
    if (mode === 'root') { stack.splice(0).forEach(s => s !== el && s.remove()); stack.push(el); }
    else if (!pushLike) { if (from) stack.pop(); stack.push(el); }
    else stack.push(el);
    syncBar(el);
    const removeFrom = !pushLike && mode !== 'root' && from && from !== el;
    if (mode === 'root' && from && from !== el) setTimeout(() => from.remove(), 300);
    if (from) from.style.zIndex = 1; el.style.zIndex = 2;
    el.style.visibility = '';
    anim(el, from, mode === 'push' ? 'push' : mode === 'up' ? 'up' : 'fade', () => {
      if (removeFrom) from.remove(); else if (from && stack.includes(from) && U.top() !== from) from.style.visibility = 'hidden';
      el.style.zIndex = '';
    });
    if (pushLike) guard();
    return el;
  };
  // 뒤로가기용 기록은 하나만 유지한다 (여러 번 연습해도 앱을 나갈 때 뒤로가기를 여러 번 누르지 않게)
  function guard() { try { if (!(history.state && history.state.vp)) history.pushState({ vp: 1 }, ''); } catch (e) { } }
  // 아래에서 n개만 남기고 위 화면을 지운다 (연습이 끝날 때)
  U.truncate = (n) => {
    while (stack.length > n) { const s = stack.pop(); s.remove(); }
    const t = U.top(); if (t) { t.style.visibility = ''; t.style.zIndex = ''; syncBar(t); }
    document.querySelectorAll('.heads,.dlg,.scrim').forEach(x => x.remove()); overlay = null;
  };
  U.back = () => {
    if (stack.length < 2) return false;
    const from = stack.pop(); const to = U.top();
    to.style.visibility = ''; syncBar(to);
    from.style.zIndex = 2; to.style.zIndex = 1;
    anim(to, from, 'pop', () => { from.remove(); to.style.zIndex = ''; });
    if (from._onClose) from._onClose();
    return true;
  };
  // 안드로이드 뒤로가기
  U.onBack = null; // 시나리오 진행 중에는 엔진이 가로챈다
  window.addEventListener('popstate', () => {
    if (U.onBack) { U.onBack(); guard(); return; }
    if (closeOverlay()) { if (stack.length > 1) guard(); return; }
    U.back();
    if (stack.length > 1) guard();
  });

  // ---- 토스트 ----
  const toastEl = U.h('<div class="toast" role="status" aria-live="polite"></div>'); app.appendChild(toastEl);
  U.toast = (t) => { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(U.toast._t); U.toast._t = setTimeout(() => toastEl.classList.remove('on'), 2000); };

  // ---- 대화상자 (One UI 아래쪽 카드) ----
  var overlay = null;
  function closeOverlay() { if (overlay) { const o = overlay; overlay = null; o.close(-1); return true; } return false; }
  U.dialog = ({ title, body = '', buttons = ['확인'], danger = -1, toggle = null, dismissable = true }) => new Promise(res => {
    const scrim = U.h('<div class="scrim"></div>');
    const d = U.h(`<div class="dlg" role="dialog" aria-modal="true"><b>${title}</b>${body ? `<p>${body}</p>` : ''}${toggle ? `<div class="tgl"><span>${toggle}</span><div class="sw"><i></i></div></div>` : ''}<div class="bt">${buttons.map((b, i) => `<button class="${i === danger ? 'r' : ''}" data-i="${i}">${b}</button>`).join('')}</div></div>`);
    app.appendChild(scrim); app.appendChild(d);
    requestAnimationFrame(() => { scrim.classList.add('on'); d.classList.add('on'); });
    VP.audio.vibrate(15);
    let on = false;
    const sw = d.querySelector('.sw'); if (sw) d.querySelector('.tgl').onclick = () => { on = !on; sw.classList.toggle('on', on); };
    const close = (i) => {
      if (i === -1 && !dismissable) return;
      overlay = null; scrim.classList.remove('on'); d.classList.remove('on');
      setTimeout(() => { scrim.remove(); d.remove(); }, 300); res(toggle ? { i, on } : i);
    };
    overlay = { close };
    scrim.onclick = () => dismissable && close(-1);
    d.querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { if (toggle && +b.dataset.i === buttons.length - 1 && !on) { U.toast('먼저 스위치를 켜야 해요'); return; } close(+b.dataset.i); });
  });

  // ---- heads-up 알림 ----
  U.heads = ({ app: appName = '메시지', title, text, icon = 'msg', wait = 0 }) => new Promise(res => {
    const el = U.h(`<button class="heads" aria-label="알림 열기"><span class="ap">${U.ic[icon]}</span><span class="m"><span class="tt"><span>${appName}</span><span>지금</span></span><b>${title}</b><p>${text}</p></span></button>`);
    app.appendChild(el); VP.audio.msg(); VP.audio.vibrate([60, 60, 60]);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    let done = false;
    const close = (v) => { if (done) return; done = true; el.classList.remove('on'); setTimeout(() => el.remove(), 400); res(v); };
    el.onclick = () => close(true);
    if (wait) setTimeout(() => close(false), wait);
  });

  // 숫자 키패드 모양
  U.keys = () => [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']].map(([k, s]) => `<span>${k}${s ? `<small>${s}</small>` : ''}</span>`).join('');

  // 가짜 QR (스캔해도 아무 데도 연결되지 않는 무늬)
  U.fakeQR = (canvas, seed = 7) => {
    const n = 25, c = canvas.getContext('2d'); canvas.width = canvas.height = n * 4; let s = seed;
    const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    c.fillStyle = '#fff'; c.fillRect(0, 0, n * 4, n * 4); c.fillStyle = '#111';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (r() > .52) c.fillRect(x * 4, y * 4, 4, 4);
    const finder = (fx, fy) => { c.fillStyle = '#fff'; c.fillRect(fx * 4 - 4, fy * 4 - 4, 36, 36); c.fillStyle = '#111'; c.fillRect(fx * 4, fy * 4, 28, 28); c.fillStyle = '#fff'; c.fillRect(fx * 4 + 4, fy * 4 + 4, 20, 20); c.fillStyle = '#111'; c.fillRect(fx * 4 + 8, fy * 4 + 8, 12, 12); };
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
  };

  // 전화번호·계좌번호가 줄 중간에서 끊기지 않게
  U.nw = (s) => String(s).replace(/(\d{2,4}-[\d*X]{3,4}-[\d*X]{4}\S*|\d{3}-\*{4}-\d{4}\S*)/g, '<span class="nw">$1</span>');
  U.won = (n) => n.toLocaleString('ko-KR') + '원';
  U.wonShort = (n) => n >= 1e8 ? (n / 1e8) + '억 원' : n >= 1e4 ? (n / 1e4).toLocaleString('ko-KR') + '만 원' : n + '원';
  U.mmss = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
})();
