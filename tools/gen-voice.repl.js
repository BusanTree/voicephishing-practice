// Aside REPL 전용: 대사 음성 생성기 (ElevenLabs)
// 사용: 이 파일을 읽어 (0,eval)(src) 한 뒤 같은 REPL 호출 안에서 await VG.run({ limit: 30 }) 을 부른다.
//  - app/js/lines.js 를 읽어 모든 대사(+ alt.dad 버전)를 app/audio/<id>.mp3 로 만든다.
//  - 이미 같은 목소리·같은 문장으로 만든 파일은 건너뛴다(manifest.json 의 hash 비교).
//  - 키는 youtube_hq\secrets\elevenlabs_key.txt (TTS 전용 키, 사용 한도 120,000크레딧). 절대 출력하지 않는다.
//  - 실제 사용 크레딧은 응답 헤더 character-cost 로 합산하고 youtube_hq\el_ledger.json 에 unit 'voicephishing' 으로 기록한다.
var VG = globalThis.VG = {};
VG.ROOT = 'C:\\Users\\liber\\OneDrive\\Desktop\\VoiceFishingPrevention\\';
VG.AUDIO = VG.ROOT + 'app\\audio\\';
VG.MODEL = 'eleven_v4';
VG.FORMAT = 'mp3_22050_32';
VG.KEYFILE = 'C:\\Users\\liber\\.aside\\u\\0\\youtube_hq\\secrets\\elevenlabs_key.txt';
VG.LEDGER = 'C:\\Users\\liber\\.aside\\u\\0\\youtube_hq\\el_ledger.json';
VG.BUDGET = 9000; // 이 프로젝트 전체 상한 (크레딧)

VG.load = async () => {
  const src = await fs.readFile(VG.ROOT + 'app\\js\\lines.js', 'utf8');
  const VPo = {}; const window = { VP: VPo }; (new Function('window', 'VP', src))(window, VPo);
  return VPo;
};
VG.hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
VG.items = (VP) => {
  const out = [];
  for (const [id, L] of Object.entries(VP.LINES)) {
    const base = { id, r: L.r, text: L.s || L.t };
    out.push(base);
    if (L.alt && L.alt.dad) { const a = L.alt.dad; out.push({ id: id + '.dad', r: a.r || L.r, text: a.s || a.t }); }
  }
  for (const it of out) { it.voice = VP.ROLES[it.r].voice; it.hash = VG.hash(VG.MODEL + '|' + it.voice + '|' + it.text); }
  return out;
};
VG.manifest = async () => { try { return JSON.parse(await fs.readFile(VG.AUDIO + 'manifest.json', 'utf8')); } catch (e) { return { credits: 0, lines: {} }; } };
VG.save = async (M) => fs.writeFile(VG.AUDIO + 'manifest.json', JSON.stringify(M, null, 1));
VG.book = async (credits) => { let L = {}; try { L = JSON.parse(await fs.readFile(VG.LEDGER, 'utf8')); } catch (e) { } const m = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7); L[m] = L[m] || {}; L[m].voicephishing = L[m].voicephishing || {}; L[m].voicephishing.app = credits; await fs.writeFile(VG.LEDGER, JSON.stringify(L, null, 1)); };
VG.usage = async (key) => { const j = await (await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': key } })).json(); return { used: j.character_count, limit: j.character_limit, canExtend: j.can_extend_character_limit }; };

VG.run = async (opt = {}) => {
  const key = (await fs.readFile(VG.KEYFILE, 'utf8')).trim();
  await fs.mkdir(VG.AUDIO, { recursive: true });
  const VP = await VG.load(); const items = VG.items(VP); const M = await VG.manifest();
  const u = await VG.usage(key);
  if (u.canExtend) return { stop: 'account allows overage billing; refusing to run' };
  if (u.limit - u.used < 3000) return { stop: 'account credits low', u };
  const todo = items.filter(it => !(M.lines[it.id] && M.lines[it.id].hash === it.hash) || opt.force && opt.force.includes(it.id));
  const only = opt.only ? todo.filter(it => opt.only.includes(it.id)) : todo;
  const batch = only.slice(0, opt.limit || 25);
  const done = [], errs = []; const t0 = Date.now();
  for (const it of batch) {
    if (Date.now() - t0 > 95000) break;
    if (M.credits >= VG.BUDGET) { errs.push('budget reached'); break; }
    const body = { text: it.text, model_id: VG.MODEL, language_code: 'ko' };
    if (opt.settings) body.voice_settings = opt.settings;
    const r = await fetch('https://api.elevenlabs.io/v1/text-to-speech/' + it.voice + '?output_format=' + VG.FORMAT, { method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) { errs.push(it.id + ' ' + r.status + ' ' + (await r.text()).slice(0, 120)); if (r.status === 401 || r.status === 402) break; continue; }
    const b = Buffer.from(await r.arrayBuffer());
    const cost = +(r.headers.get('character-cost') || 0) || Math.ceil(it.text.length * 0.44);
    await fs.writeFile(VG.AUDIO + it.id + '.mp3', b);
    M.lines[it.id] = { hash: it.hash, voice: it.voice, role: it.r, chars: it.text.length, cost, bytes: b.length, sec: +(b.length / 4000).toFixed(2) };
    M.credits = (M.credits || 0) + cost; done.push(it.id);
  }
  await VG.save(M); await VG.book(M.credits);
  const left = items.filter(it => !(M.lines[it.id] && M.lines[it.id].hash === it.hash)).length;
  return { made: done.length, left, credits: M.credits, errs, account: await VG.usage(key) };
};
