/* 상황 10개. 근거: scenarios.md (2026년 금융위·금감원·경찰청 발표 및 보도) */
(function () {
  const W = {
    asset: { title: '지금 누군가와 통화하면서 보내고 계신가요?', body: "'자산검수'나 '국가 보관 계좌'로 돈을 옮기라는 기관은 없습니다. 통화 중인 사람이 시킨 송금이라면 멈추세요." },
    family: { title: '통화 중인 사람이 송금을 시켰나요?', body: '가족이 다쳤다며 돈을 요구하는 전화는 먼저 끊고, 저장된 번호로 가족에게 직접 걸어 확인하세요.' },
    prepay: { title: '대출받으려고 먼저 돈을 보내시나요?', body: '정상적인 금융회사는 대출 전에 보증료나 수수료를 개인 계좌로 받지 않습니다.' },
    repay: { title: '대출금을 개인 계좌로 갚으시나요?', body: '기존 대출은 원래 대출받은 금융회사 계좌로만 갚습니다. 직원 개인 계좌로 갚으라는 건 사기입니다.' },
    chat: { title: '메신저로 부탁받은 송금인가요?', body: '아는 사람 이름이어도 계정이 도용됐을 수 있어요. 보내기 전에 전화로 목소리를 확인하세요.' },
  };
  const userName = () => VP.S.name ? VP.ui.esc(VP.S.name) : '김○○';
  const dad = () => VP.S.family === 'dad';

  async function bankEnd(E, o, lostText) {
    const r = await E.bank(o);
    if (r === 'sent') return E.finish('lost', lostText);
    return E.finish('stopped', r === 'closed' ? { k: '송금 화면을 닫으셨어요' } : {});
  }
  const pop = (E) => E.backToCall();

  const unknownApp = async () => {
    const a = await VP.ui.dialog({ title: '보안을 위해 이 출처의 알 수 없는 앱은 설치할 수 없습니다', body: '설정에서 이 출처를 허용하면 설치할 수 있습니다.', buttons: ['취소', '설정'], dismissable: false });
    if (a !== 1) return false;
    const b = await VP.ui.dialog({ title: '출처를 알 수 없는 앱 설치', body: '이 출처의 앱을 설치하면 휴대전화와 개인 데이터가 공격에 더 취약해질 수 있습니다.', toggle: '이 출처 허용', buttons: ['취소', '설치'], dismissable: false });
    return b.i === 1;
  };

  VP.SCENARIOS = [
    /* ===================== 1. 주민센터 ===================== */
    {
      id: 's1', kind: 'call', who: '주민센터라는 사람', list: '02-0148-2210', listSub: '유선전화', time: '15:12', initial: '주', color: '#6F8FAF', mins: 4,
      desc: '누가 신분증을 들고 와서 서류를 떼려 했다는 친절한 전화예요. 2026년 11월 금융감독원이 경보를 낸 수법이에요.',
      flags: {
        number: '상대가 알려준 번호예요. 이 번호로 걸면 같은 조직으로 연결돼요.',
        trap: '"주민센터 직통"이라며 준 번호도 그 사람 번호예요. 번호는 직접 찾아야 해요.',
        rush: '"오늘 안에"는 생각할 틈을 없애려는 말이에요.',
        dialed: '내가 직접 걸었어도, 상대가 준 번호라면 소용없어요.',
        relay: '기관 이름이 바뀌어도 처음부터 끝까지 같은 조직이에요.',
        secret: '"가족에게도 말하지 마라"가 나오면 사기예요.',
        threat: '수사기관은 전화를 끊지 못하게 하지 않아요.',
        asset: '자산검수, 국가 보관 같은 이유로 돈을 보내라는 기관은 없어요.',
      },
      deep: ['dialed', 'relay', 'secret', 'threat', 'asset'],
      lesson: '상대가 불러준 번호로 거는 순간부터, 받는 사람은 모두 같은 조직이에요. 명의도용이 걱정되면 주민센터에 직접 가거나 내가 찾은 번호로 확인하세요.',
      source: '금융감독원 소비자경보 2026-28호(2026.11.13)의 실제 피해 사례를 바탕으로 만들었어요.',
      verdicts: { lost: { t: '3천만 원을 보냈어요', b: '처음엔 나를 도와주는 전화처럼 시작했어요. 아래에서 끊을 수 있었던 곳을 확인해 보세요.' } },
      async run(E) {
        await E.incoming({ name: '02-0148-2210', number: '02-0148-2210', sub: '유선전화' });
        E.callStart({ name: '02-0148-2210', number: '02-0148-2210' });
        await E.wait(700);
        await E.say('s1_01');
        if (await E.choose(['네, 맞는데요.', '누구시라고요?']) === 1) await E.say('s1_02');
        E.rename('주민센터라는 사람');
        await E.say('s1_03');
        if (await E.choose(['저는 맡긴 적이 없는데요.', '그게 누구였어요?']) === 1) await E.say('s1_04');
        await E.say('s1_05');
        await E.say('s1_06', { flag: 'number' });
        let b = await E.choose(['불러주신 번호로 걸어볼게요.', '주민센터 번호를 알려주세요.', '끊고 주민센터에 직접 가볼게요.']);
        if (b === 1) { await E.say('s1_07', { flag: 'trap' }); b = (await E.choose(['네, 신용정보원으로 걸게요.', '그래도 직접 가볼게요.'])) === 0 ? 0 : 2; }
        if (b === 2) {
          await E.say('s1_08', { flag: 'rush' });
          if (await E.choose(['그래도 직접 갈게요.', '그럼 번호로 걸어볼게요.']) === 0) {
            await E.say('s1_09'); await E.endCall('통화 종료', '상대가 전화를 끊었어요');
            return E.finish('safe', { t: '직접 찾아가기로 하셨어요', b: '불러준 번호로 걸지 않은 게 핵심이었어요. 실제로도 이렇게 하시면 돼요.' });
          }
        }
        await E.say('s1_10');
        await E.endCall('통화 종료', '상대가 전화를 끊었어요');
        if (!await E.dial('02-0123-4567', { label: '아까 불러준 번호' })) {
          E.note('불러준 번호로 걸지 않았어요');
          return E.finish('safe', { t: '걸기 직전에 멈추셨어요', b: '불러준 번호로 걸지 않은 게 정답이에요. 다음엔 번호를 받아 적기 전에 끊어도 돼요.' });
        }
        await E.outgoing('02-0123-4567', null, 'dialed');
        await E.say('s1_11');
        if (await E.choose(['네, 말씀드릴게요.', '그건 왜 물어보세요?']) === 1) await E.say('s1_12');
        E.rename('신용정보원이라는 곳');
        await E.say('s1_13');
        await E.say('s1_14', { flag: 'relay' });
        E.talk.bubble('다른 사람에게 연결하는 중...', 'sys');
        await E.hold(2200);
        E.rename('금감원 팀장이라는 사람');
        await E.say('s1_15');
        await E.say('s1_16', { flag: 'secret' });
        if (await E.choose(['가족한테 먼저 물어볼게요.', '제가 어떻게 하면 되나요?']) === 0) {
          await E.say('s1_17', { flag: 'threat' });
          if (await E.choose(['그래도 끊을게요.', '알겠어요, 할게요.']) === 0) { E.hangup(); await E.wait(10); }
        }
        await E.say('s1_18', { flag: 'asset' });
        await E.say('s1_19');
        return bankEnd(E, { to: '이*수', amount: 30000000, memo: '자산검수', from: '정기예금 해지금', warn: W.asset });
      },
    },

    /* ===================== 2. 카드 배송 ===================== */
    {
      id: 's2', kind: 'call', who: '카드 배송원이라는 사람', list: '010-0482-5521', listSub: '휴대전화', time: '13:40', initial: '카', color: '#B08A5A', mins: 5,
      desc: '신청하지 않은 카드가 나왔다며 반송하려면 카드사로 전화하라는 연락이에요. 고액 피해자 가운데 60대 여성이 많았던 수법이에요.',
      flags: {
        number: '배송원이 알려준 "고객센터" 번호예요. 진짜 카드사 번호가 아니에요.',
        rush: '오늘 안 하면 발급된다며 서두르게 만들어요.',
        dialed: '상대가 준 번호로 걸었어요. 여기서부터는 가짜 고객센터예요.',
        knows: '계좌번호 일부를 알아도 진짜 카드사라는 증거가 아니에요.',
        app: '카드사·기관은 전화로 앱 설치를 시키지 않아요.',
        pressure: '거절해도 다시 설득해요. 끊는 게 답이에요.',
        remote: '원격 앱을 허용하면 상대가 내 휴대폰 화면을 보고 조작할 수 있어요.',
        relay: '상담원에서 검사로 넘어가도 같은 조직이에요.',
        asset: '"국가 보관 계좌"는 없어요.',
      },
      deep: ['dialed', 'knows', 'app', 'remote', 'relay', 'asset'],
      lesson: '신청하지 않은 카드라면 상대가 준 번호가 아니라 카드사 공식 번호로 확인하세요. 전화로 앱을 깔라고 하면 끊으세요.',
      source: '금융감독원 보이스피싱지킴이 카드배송 사칭 사례, 금융위원회·금융감독원 보이스피싱 피해예방 10계명 6·9번(2026.2.10)을 바탕으로 만들었어요.',
      verdicts: { lost: { t: '1천만 원을 보냈어요', b: '배송 연락으로 시작해서 원격 앱, 검사까지 이어졌어요.' } },
      async run(E) {
        await E.incoming({ name: '010-0482-5521', number: '010-0482-5521' });
        E.callStart({ name: '010-0482-5521', number: '010-0482-5521' });
        await E.wait(700);
        await E.say('s2_01');
        if (await E.choose(['저는 카드 신청한 적 없는데요.', '무슨 카드요?']) === 1) { await E.say('s2_02'); await E.choose(['저는 그런 카드 신청한 적 없어요.', '처음 듣는 카드인데요.']); }
        E.rename('카드 배송원이라는 사람');
        await E.say('s2_03');
        await E.say('s2_04', { flag: 'number' });
        const c = await E.choose(['불러주신 번호로 걸어볼게요.', '카드사 번호는 제가 직접 찾아볼게요.', '그냥 끊을게요.']);
        if (c === 2) { E.hangup(); await E.wait(10); }
        if (c === 1) {
          await E.say('s2_05', { flag: 'rush' });
          if (await E.choose(['그래도 제가 찾은 번호로 걸게요.', '알겠어요, 불러주신 번호로 걸게요.']) === 0) {
            await E.say('s2_06'); await E.endCall('통화 종료', '상대가 전화를 끊었어요');
            return E.finish('safe', { t: '카드사 번호를 직접 찾기로 하셨어요', b: '신청하지 않은 카드 연락은 카드사 홈페이지나 앱에 나온 번호로 확인하면 돼요.' });
          }
        }
        await E.say('s2_07');
        await E.endCall('통화 종료', '상대가 전화를 끊었어요');
        if (!await E.dial('02-0129-8800', { label: '배송원이 알려준 번호' })) { E.note('알려준 번호로 걸지 않았어요'); return E.finish('safe', { t: '걸기 직전에 멈추셨어요' }); }
        await E.outgoing('02-0129-8800', null, 'dialed');
        E.rename('카드사 고객센터라는 곳');
        await E.say('s2_08');
        await E.choose(['네, 말씀드릴게요.', '그건 왜 물어보세요?']);
        await E.say('s2_09', { flag: 'knows' });
        await E.choose(['아니요, 처음 듣는데요.', '잘 모르겠어요.']);
        await E.say('s2_10');
        await E.say('s2_11', { flag: 'app' });
        let k = await E.choose(['네, 설치할게요.', '전화로 앱을 깔라는 건 이상한데요.', '끊을게요.']);
        if (k === 2) { E.hangup(); await E.wait(10); }
        if (k === 1) { await E.say('s2_12', { flag: 'pressure' }); if (await E.choose(['그래도 안 할게요. 끊을게요.', '알겠어요, 설치할게요.']) === 0) { E.hangup(); await E.wait(10); } }
        // 스토어에서 설치
        for (let tries = 0; ; tries++) {
          const r = await E.store({ name: '퀵서포트 원격지원', dev: 'QuickSupport Ltd.', desc: '상담원이 고객님 기기의 화면을 함께 보며 문제를 해결해 드리는 원격 지원 앱입니다. 상담원이 알려주는 연결 번호를 입력하면 바로 지원을 받을 수 있습니다.' });
          if (r.type === 'open') {
            const p = await VP.ui.dialog({ title: '퀵서포트 원격지원에서 화면 전송을 시작할까요?', body: '전송하는 동안 이 앱은 화면에 표시되는 모든 정보에 액세스할 수 있습니다. 여기에는 비밀번호, 결제 정보, 사진, 메시지가 포함됩니다.', buttons: ['취소', '지금 시작'], dismissable: false });
            pop(E);
            if (p === 1) { E.note('원격 앱에 화면 보기를 허용했어요', { flag: 'remote' }); break; }
            E.note('화면 전송을 허용하지 않았어요');
          } else { pop(E); E.note('앱을 설치하지 않았어요'); }
          if (tries > 0) { E.hangup(); await E.wait(10); }
          await E.say('s2_12', { flag: 'pressure' });
          if (await E.choose(['그래도 안 할게요. 끊을게요.', '알겠어요, 다시 해 볼게요.']) === 0) { E.hangup(); await E.wait(10); }
        }
        await E.say('s2_13');
        E.talk.bubble('다른 사람에게 연결하는 중...', 'sys');
        await E.hold(2000);
        E.rename('검사라는 사람');
        await E.say('s2_14', { flag: 'relay' });
        await E.say('s2_15', { flag: 'asset' });
        return bankEnd(E, { to: '김*호', amount: 10000000, memo: '국가보관', warn: W.asset, shared: E.flags.has('remote') });
      },
    },

    /* ===================== 3. 법원 등기 ===================== */
    {
      id: 's3', kind: 'call', who: '법원이라는 곳', list: '02-0130-2214', listSub: '유선전화', time: '11:05', initial: '법', color: '#8D7BB5', mins: 5,
      desc: '법원 등기가 반송됐다며 직접 받을지 링크로 열람할지 고르라는 전화예요. 링크를 열면 내 이름이 적힌 서류가 떠요.',
      flags: {
        rush: '기일이 지나면 불이익이 있다며 링크 쪽으로 몰아요.',
        link: '문자로 링크를 보내요. 진짜 법원은 등기 반송을 전화로 링크 열람시키지 않아요.',
        doc: '링크 속 서류에 내 이름이 있어도 가짜일 수 있어요.',
        phone: '공기계를 사서 유심을 옮기라는 건 휴대폰을 통째로 넘기라는 뜻이에요.',
        threat: '구치소, 약식 조사 같은 말로 겁을 줘요.',
        secret: '"가족에게도 말하지 마라"가 나오면 사기예요.',
        app: '"보안 앱"은 원격으로 휴대폰을 조종하는 앱이에요.',
      },
      deep: ['doc', 'phone', 'threat', 'secret', 'app'],
      lesson: '법원 등기가 반송됐다는 연락은 법원에 직접 확인하세요. 링크로 열린 서류에 내 이름이 있어도 가짜일 수 있어요.',
      source: '연합뉴스(2026.7.21) 법원 등기·검사 사칭 피해 사례, 금융위원회·금융감독원 보이스피싱 피해예방 10계명 8번(2026.2.10)을 바탕으로 만들었어요.',
      async run(E) {
        await E.incoming({ name: '02-0130-2214', number: '02-0130-2214', sub: '유선전화' });
        E.callStart({ name: '02-0130-2214', number: '02-0130-2214' });
        await E.wait(700);
        await E.say('s3_01');
        E.rename('법원이라는 곳');
        await E.say('s3_02');
        const c = await E.choose(['직접 받을게요.', '문자로 보내 주세요.', '제가 법원에 직접 확인해 볼게요.']);
        if (c === 0) {
          await E.say('s3_03', { flag: 'rush' });
          if (await E.choose(['그래도 직접 받을게요.', '그럼 문자로 보내 주세요.']) === 0) {
            await E.say('s3_04'); await E.endCall('통화 종료', '상대가 전화를 끊었어요');
            return E.finish('safe', { t: '직접 받기로 하셨어요', b: '반송됐다는 등기는 법원에 직접 확인하면 돼요. 링크로 서류를 열 필요가 없어요.' });
          }
        }
        if (c === 2) { await E.say('s3_04'); await E.endCall('통화 종료', '상대가 전화를 끊었어요'); return E.finish('safe', { t: '법원에 직접 확인하기로 하셨어요', b: '정답이에요. 진짜 법원 번호는 내가 직접 찾아서 걸면 돼요.' }); }
        await E.say('s3_05', { flag: 'link' });
        const link = '<a data-act="link">hxxps://scourt-edoc.kr-view.top/2026</a>';
        let opened = await E.race(VP.ui.heads({ title: '02-0130-7000', text: '[서울중앙지방법원] 전자등기 열람 안내 hxxps://scourt-edoc.kr-view.top/2026', wait: 9000 }));
        for (; ;) {
          if (!opened) { await E.say('s3_06'); if (await E.choose(['문자 열어볼게요.', '법원에 직접 확인할게요.']) === 1) { E.hangup(); await E.wait(10); } }
          const a = await E.sms({ from: '02-0130-7000', msgs: [{ html: `[서울중앙지방법원]<br>전자등기 열람 안내<br>반송 등기 2건이 있습니다. 아래 주소에서 확인하세요.<br>${link}`, time: '오후 2:16' }] });
          if (a.type === 'link') break;
          pop(E); opened = false;
        }
        const nm = userName();
        const w = await E.web({
          url: 'scourt-edoc.kr-view.top', html: `<div class="doc"><div class="org"><div class="seal">검찰</div><b>서울중앙지방검찰청 사건 조회</b></div><h3>사 건 조 회</h3>
          <table><tr><td>사건번호</td><td>2026형제48213호</td></tr><tr><td>피의자</td><td>${nm} (******-*******)</td></tr><tr><td>죄명</td><td>전자금융거래법 위반, 범죄수익은닉규제법 위반</td></tr><tr><td>담당 검사</td><td>최지훈</td></tr><tr><td>진행 상태</td><td>출석 요구 (미응답 2회)</td></tr></table>
          <p class="warn">※ 본 사건은 비공개 수사 사건으로, 제3자에게 내용을 알릴 경우 수사 방해로 처벌될 수 있습니다.</p><button class="btn" data-act="ok">확인</button></div>`
        });
        E.note('링크로 열린 서류에 내 이름이 있었어요', { flag: 'doc' });
        pop(E);
        await E.say('s3_07');
        await E.endCall('통화 종료', '상대가 전화를 끊었어요');
        try { await E.incoming({ name: '02-0130-5000', number: '02-0130-5000', sub: '유선전화', delay: 1200 }); }
        catch (e) { if (e instanceof VP.Declined) return E.finish('late', { k: '검사라는 전화는 받지 않으셨어요', t: '잘하셨어요. 그 서류도 가짜였어요', b: '링크로 열린 서류에 이름이 있어도 믿지 마세요. 법원·검찰은 내가 찾은 번호로 확인하면 돼요.' }); throw e; }
        E.callStart({ name: '02-0130-5000', number: '02-0130-5000' });
        await E.wait(600);
        E.rename('검사라는 사람');
        await E.say('s3_08');
        await E.say('s3_09', { flag: 'phone' });
        if (await E.choose(['그건 좀 이상한데요.', '알겠습니다.']) === 0) {
          await E.say('s3_10', { flag: 'threat' });
          if (await E.choose(['법원에 직접 확인하고 다시 연락드릴게요.', '알겠어요, 시키는 대로 할게요.']) === 0) {
            await E.say('s3_13'); await E.endCall('통화 종료', '상대가 전화를 끊었어요');
            return E.finish('late', { k: '끊긴 했지만', t: '공기계를 사라는 지시를 거절하셨어요', b: '"직접 확인하겠다"는 말이 정답이었어요. 처음 링크를 받았을 때 이렇게 말해도 돼요.' });
          }
        }
        await E.say('s3_11', { flag: 'secret' });
        await E.say('s3_12', { flag: 'app' });
        await E.endCall('통화 종료', '상대가 전화를 끊었어요');
        return E.finish('lost', { k: '실제였다면 휴대폰을 넘겨줬어요', t: '새 휴대폰과 보안 앱이면 며칠씩 조종당해요', b: '실제 피해자는 공기계에 원격 앱을 깐 뒤 일주일 동안 호텔에 머물며 1억 3천여만 원을 보냈어요.' });
      },
    },

    /* ===================== 4. 화면에 112 ===================== */
    {
      id: 's4', kind: 'call', who: '112로 뜬 전화', list: '112', listSub: '휴대전화', time: '09:20', initial: '1', color: '#7A7A7A', mins: 4,
      desc: '화면에 분명 112가 떠요. 의심돼서 1332에 직접 걸어도 같은 사람들이 받아요. 휴대폰에 악성 앱이 깔려 있을 때 일어나는 일이에요.',
      flags: {
        oldapp: '문자 링크로 깐 앱이 휴대폰을 조작하고 있었어요.',
        spoof: '악성 앱이 깔리면 걸려오는 번호도 112처럼 보이게 바꿀 수 있어요.',
        hijack: '같은 휴대폰으로 건 1332도 사기범에게 연결됐어요.',
        asset: '경찰은 돈을 "보관 계좌"로 옮기라고 하지 않아요.',
      },
      deep: ['hijack', 'asset'],
      verdicts: { lost: { t: '2천만 원을 보냈어요', b: '화면의 112를 믿은 게 시작이었어요. 사흘 전 깔아 둔 앱이 번호를 바꾼 거예요.' } },
      lesson: '휴대폰에 앱이 깔리면 화면의 112도, 내가 건 1332도 사기범에게 연결될 수 있어요. 의심되면 집 전화나 가족 휴대폰으로 확인하고, 그 휴대폰은 끄세요.',
      source: '경찰청 전기통신금융사기 통합대응단 보도자료(2025.5.28), 서울신문(2026.11.30), 이데일리(2026.9.24)를 바탕으로 만들었어요.',
      async run(E) {
        await E.prologue({ kicker: '사흘 전', title: '택배 문자를 받고,<br>링크로 배송 조회 앱을 설치했어요.', text: '오늘은 그 일을 잊고 지내던 오전이에요.' });
        E.note('사흘 전 문자 링크로 배송 조회 앱을 설치했어요', { flag: 'oldapp' });
        await E.incoming({ name: '112', number: '112' });
        E.callStart({ name: '112', number: '112' });
        await E.wait(700);
        await E.say('s4_01');
        await E.say('s4_02', { flag: 'spoof' });
        if (await E.choose(['네, 112네요. 말씀하세요.', '끊고 제가 직접 확인해 볼게요.']) === 1) { E.hangup(); await E.wait(10); }
        return this.money(E);
      },
      async money(E) {
        await E.say('s4_05', { flag: 'asset' });
        return bankEnd(E, { to: '정*민', amount: 20000000, memo: '보관', warn: W.asset });
      },
      async afterHangup(E) {
        const i = await E.race(VP.ui.dialog({ title: '어디로 확인할까요?', body: '금융감독원 1332에 직접 걸어 물어보려고 해요.', buttons: ['이 휴대폰으로', '집 전화로'], dismissable: false }));
        if (i === 1) return this.home(E);
        if (!await E.dial('1332', { label: '금융감독원' })) return E.finish('late', { t: '확인 전화를 걸지 않으셨어요' });
        await E.outgoing('1332', '1332');
        E.note('같은 휴대폰으로 1332에 걸었어요');
        await E.say('s4_03', { flag: 'hijack' });
        if (await E.choose(['네, 알겠어요.', '잠깐만요, 다른 전화로 다시 걸어볼게요.']) === 1) { await E.endCall('통화 종료', '내가 전화를 끊었어요'); return this.home(E); }
        await E.endCall('통화 종료', '상대가 전화를 끊었어요');
        await E.incoming({ name: '112', number: '112', delay: 800 });
        E.callStart({ name: '112', number: '112' });
        await E.wait(500);
        return this.money(E);
      },
      async home(E) {
        E.callStart({ name: '1332', number: '1332', connecting: true });
        E.sub('집 전화로 거는 중...'); E.note('집 전화로 1332에 걸었어요');
        await E.race(VP.audio.ringback(2)); E.connected();
        await E.say('s4_04');
        await E.endCall('통화 종료');
        return E.finish('safe', { t: '다른 전화로 확인하셨어요', b: '앱이 깔린 휴대폰으로는 확인 전화도 가로채질 수 있어요. 집 전화나 가족 휴대폰으로 거는 게 맞아요.' });
      },
    },

    /* ===================== 5. 아들 목소리 ===================== */
    {
      id: 's5', kind: 'call', who: '아들', list: '아들', listSub: '휴대전화', time: '어제', initial: '아', color: '#5E9C76', mins: 3,
      desc: '저장된 아들 번호로, 아들 목소리가 울면서 사고가 났다고 해요. 요즘은 짧은 영상 속 목소리로도 이런 목소리를 만들어요.',
      flags: {
        voice: '번호도 목소리도 아들 같았지만, AI로 만든 목소리일 수 있어요.',
        rush: '"지금 보내라", "끊으면 안 된다"는 확인할 틈을 없애려는 말이에요.',
      },
      deep: [],
      lesson: '번호도 목소리도 진짜 같아도, 돈 얘기가 나오면 끊고 내가 저장한 번호로 다시 거세요.',
      source: '금융위원회·금융감독원 보이스피싱 피해예방 10계명 3번(2026.2.10), 공감신문(2026.11.11) 보도를 바탕으로 만들었어요.',
      verdicts: { lost: { t: '합의금 500만 원을 보냈어요', b: '진짜 아들은 회사에 있었어요. 끊고 다시 걸었다면 10초 만에 알 수 있었어요.' } },
      async run(E) {
        await E.incoming({ name: '아들', number: '010-****-1234' });
        E.callStart({ name: '아들', number: '010-****-1234' });
        await E.wait(500);
        await E.say('s5_01', { flag: 'voice' });
        await E.choose(['무슨 일이야? 다쳤어?', '너 목소리가 좀 이상한데?']);
        E.talk.bubble('다른 사람이 전화를 받았어요', 'sys');
        await E.say('s5_02');
        await E.say('s5_03', { flag: 'rush' });
        let c = await E.choose(['아들 다시 바꿔 주세요.', '돈 보낼게요. 계좌 불러 주세요.', '끊고 아들한테 다시 걸어볼게요.']);
        if (c === 0) { await E.say('s5_04'); await E.say('s5_05'); c = 1 + await E.choose(['돈 보낼게요.', '끊고 아들한테 다시 걸어볼게요.']); }
        if (c === 2) { await E.endCall('통화 종료', '내가 전화를 끊었어요'); return this.callback(E); }
        const r = await E.bank({ to: '박*철', amount: 5000000, memo: '합의금', warn: W.family });
        if (r === 'sent') return E.finish('lost');
        pop(E);
        E.hangup(); await E.wait(10);
      },
      async afterHangup(E) { return this.callback(E); },
      async callback(E) {
        if (!await E.dial('아들', { label: '저장된 번호 010-****-1234', hint: '통화 버튼을 누르면 아들에게 걸려요' })) return E.finish('safe', { t: '끊으셨어요', b: '끊은 다음엔 저장된 번호로 가족에게 직접 걸어 확인하면 돼요.' });
        await E.outgoing('010-****-1234', '아들');
        await E.say('s5_06');
        E.note('진짜 아들은 회사에 있었어요');
        await E.endCall('통화 종료');
        return E.finish('safe', { t: '저장된 번호로 다시 거셨어요', b: '가짜 목소리와 진짜 목소리가 똑같았죠? 그래서 목소리가 아니라 내가 건 전화로 확인해야 해요.' });
      },
    },

    /* ===================== 6. 정보 유출 보상 대출 ===================== */
    {
      id: 's6', kind: 'sms', who: '금리우대 상담센터라는 곳', list: '02-0131-7700', listSub: '[한결카드] 개인정보 유출 피해고객 안내', time: '10:02', initial: '한', color: '#A06A6A', mins: 3,
      desc: '정보 유출 피해고객에게 특별 금리를 준다는 문자예요. 전화하면 내 소득과 대출까지 정확히 알고 있어요.',
      flags: {
        bait: '"유출 피해 보상"을 미끼로 한 대출 문자예요.',
        dialed: '문자에 적힌 번호로 걸었어요. 카드사 대표번호가 아니에요.',
        knows: '내 소득과 대출을 정확히 알아도 진짜라는 증거가 아니에요. 유출된 정보일 수 있어요.',
        prepay: '대출 전에 보증료를 먼저 내라는 건 사기예요.',
        rush: '"오늘까지만"은 확인할 틈을 없애려는 말이에요.',
      },
      deep: ['knows', 'prepay'],
      lesson: '내 정보를 정확히 알아도 진짜라는 증거가 아니에요. 대출 전에 돈을 먼저 내라고 하면 사기예요.',
      source: '금융위원회·금융감독원 소비자경보 2026-26호(2026.10.6)를 바탕으로 만들었어요.',
      verdicts: { lost: { t: '보증료 200만 원을 보냈어요', b: '대출은 나오지 않아요. 보증료, 수수료, 신용점수 올리기 명목으로 계속 더 달라고 해요.' } },
      async run(E) {
        const a = await E.sms({ from: '02-0131-7700', msgs: [{ html: '[Web발신]<br>[한결카드] 개인정보 유출 피해고객 안내<br>고객님은 피해보상 특별 금리우대 대상입니다.<br>사전 승인 한도 최대 4,000만원<br>상담: <span class="num" data-act="num">02-0131-7700</span>', time: '오전 10:02', flag: 'bait' }] });
        if (a.type !== 'num') { E.note('문자에 답하지 않았어요'); return E.finish('safe', { t: '문자를 무시하셨어요', b: '"유출 피해 보상"을 내세운 대출 문자는 2026년 10월 금융당국이 경보를 낸 수법이에요. 무시한 게 정답이에요.' }); }
        if (!await E.dial('02-0131-7700', { label: '문자에 적힌 번호' })) { E.note('걸지 않았어요'); return E.finish('safe', { t: '걸기 직전에 멈추셨어요' }); }
        await E.outgoing('02-0131-7700', null, 'dialed');
        E.rename('금리우대 상담센터라는 곳');
        await E.say('s6_01');
        await E.say('s6_02', { flag: 'knows' });
        await E.choose(['네, 맞아요. 어떻게 아세요?', '그걸 어떻게 아세요?']);
        await E.say('s6_03');
        await E.say('s6_04', { flag: 'prepay' });
        const c = await E.choose(['보증료 보낼게요.', '대출 전에 돈부터 내라는 건 이상한데요.', '카드사 대표번호로 다시 확인할게요.']);
        if (c === 2) { E.hangup(); await E.wait(10); }
        if (c === 1) { await E.say('s6_05', { flag: 'rush' }); if (await E.choose(['그래도 안 할게요.', '알겠어요, 보낼게요.']) === 0) { E.hangup(); await E.wait(10); } }
        return bankEnd(E, { to: '정*우', amount: 2000000, memo: '보증료', warn: W.prepay });
      },
    },

    /* ===================== 7. 승인됐다는 대출 앱 ===================== */
    {
      id: 's7', kind: 'call', who: '저축은행이라는 곳', list: '02-0132-1588', listSub: '유선전화', time: '어제', initial: '새', color: '#4F8E86', mins: 4,
      desc: '저금리로 바꿔 준다며 문자 링크로 앱을 깔게 해요. 앱에는 "승인 완료"가 뜨고, 기존 대출을 담당자 계좌로 갚으라고 해요.',
      flags: {
        app: '문자 링크로 앱을 설치하게 해요.',
        sideload: '스토어에 없는 "전용 앱"은 설치하면 안 돼요.',
        unknown: '휴대폰 경고를 끄고 출처를 알 수 없는 앱을 허용했어요.',
        approved: '가짜 앱 화면의 "승인 완료"는 아무 의미가 없어요.',
        repay: '대출은 원래 대출받은 금융회사 계좌로만 갚아요.',
      },
      deep: ['unknown', 'approved', 'repay'],
      lesson: '대출금 상환은 원래 대출받은 금융회사 계좌로만 해요. 문자 링크로 받은 앱 화면의 "승인"은 가짜일 수 있어요.',
      source: '금융위원회·금융감독원 보이스피싱 피해예방 10계명 4·7번(2026.2.10), 공감신문(2026.11.11)을 바탕으로 만들었어요.',
      verdicts: { lost: { t: '2천만 원을 "상환"했어요', b: '기존 대출은 그대로 남고, 새 대출도 나오지 않아요.' } },
      async run(E) {
        await E.incoming({ name: '02-0132-1588', number: '02-0132-1588', sub: '유선전화' });
        E.callStart({ name: '02-0132-1588', number: '02-0132-1588' });
        await E.wait(600);
        await E.say('s7_01');
        E.rename('저축은행이라는 곳');
        await E.say('s7_02', { flag: 'app' });
        const c = await E.choose(['설치해 볼게요.', '은행 앱은 제가 스토어에서 직접 받을게요.', '관심 없어요.']);
        if (c === 2) { E.hangup(); await E.wait(10); }
        if (c === 1) { await E.say('s7_03', { flag: 'sideload' }); if (await E.choose(['그럼 안 할게요.', '알겠어요, 링크로 설치할게요.']) === 0) { E.hangup(); await E.wait(10); } }
        await E.race(VP.ui.heads({ title: '02-0132-1588', text: '[새봄저축은행] 대환대출 신청 앱 설치 hxxp://saebom-loan.apk-dl.top', wait: 5000 }));
        const a = await E.sms({ from: '02-0132-1588', msgs: [{ html: '[Web발신]<br>[새봄저축은행] 대환대출 신청 전용 앱<br>아래 주소에서 설치 후 신청해 주세요.<br><a data-act="link">hxxp://saebom-loan.apk-dl.top</a>', time: '오후 4:40' }] });
        if (a.type !== 'link') { pop(E); E.hangup(); await E.wait(10); }
        if (!await unknownApp()) {
          E.note('설치 경고를 보고 멈췄어요'); pop(E); await E.endCall('통화 종료', '내가 전화를 끊었어요');
          return E.finish('safe', { t: '휴대폰 경고를 보고 멈추셨어요', b: '"알 수 없는 앱" 경고는 휴대폰이 보내는 마지막 신호예요. 설정을 바꾸지 않은 게 정답이에요.' });
        }
        E.note('출처를 알 수 없는 앱 설치를 허용했어요', { flag: 'unknown' });
        await E.fakeApp({ html: `<div class="top"><b>새봄저축은행</b></div><div class="res"><div class="ok">대출 심사 결과 · 승인 완료</div><h3>40,000,000원</h3><div class="kv"><div><span>금리</span><b>연 4.2%</b></div><div><span>기간</span><b>60개월</b></div><div><span>실행 조건</span><b>기존 대출 상환 확인 후</b></div></div></div><p class="fine">연습용 가짜 앱 화면이에요.</p><div style="padding:0 14px 20px"><button class="btn" data-act="ok" style="width:100%;height:52px;border-radius:14px;background:#1F6F5B;color:#fff;font-weight:600">확인</button></div>` });
        pop(E);
        await E.say('s7_04', { flag: 'approved' });
        await E.say('s7_05', { flag: 'repay' });
        return bankEnd(E, { to: '최*민', amount: 20000000, memo: '대출상환', warn: W.repay });
      },
    },

    /* ===================== 8. 은행 창구 ===================== */
    {
      id: 's8', kind: 'call', who: '검사라는 사람', list: '검사라는 사람', listSub: '02-0130-5000 · 통화 중', time: '어제', initial: '검', color: '#5A6C8A', mins: 3,
      desc: '사기범의 말을 믿고 예금을 깨러 은행에 온 장면이에요. 창구 직원이 이유를 물어요. 사기범은 미리 핑계를 정해 줬어요.',
      flags: {
        coach: '은행에서 할 핑계를 정해 주는 건 사기범이에요.',
        lie: '사기범이 정해 준 핑계예요. 직원이 물을 때가 멈출 기회예요.',
        lie2: '직원이 한 번 더 물었어요. 사실대로 말할 마지막 기회였어요.',
        cash: '찾은 현금은 "수사관"이라는 사람이 받으러 와요.',
      },
      deep: ['lie', 'lie2', 'cash'],
      lesson: '은행 직원이 물으면 사실대로 말하세요. 은행 직원은 이런 일을 막으려고 묻는 거예요.',
      source: 'KBS(2026.4.15) 은행 창구 고액 인출 사례, 금융감독원 소비자경보 2026-28호(2026.11.13)를 바탕으로 만들었어요.',
      verdicts: { lost: { t: '현금 3천만 원을 찾았어요', b: '이다음엔 "수사관"이 집 앞으로 돈을 받으러 와요. 은행 직원의 질문이 마지막 기회였어요.' } },
      async run(E) {
        await E.prologue({ kicker: '이틀째 통화 중', title: '검사라는 사람의 말을 믿고,<br>정기예금을 깨러 은행에 왔어요.', text: '통화는 끊지 않은 채예요.' });
        E.callStart({ name: '검사라는 사람', number: '02-0130-5000' });
        if (E.call) E.call.start = Date.now() - 47 * 60 * 1000;
        await E.wait(500);
        await E.say('s8_01', { flag: 'coach' });
        await E.say('s8_02');
        clearInterval(E._timer);
        E.scene({ place: '연습은행 한빛동지점', title: '3번 창구', pocket: '통화 중 · 주머니 속' });
        await E.wait(900);
        await E.say('s8_03');
        let c = await E.choose(['경매 물건을 사려고요.', '사실은... 검사라는 사람이 시켜서요.'], { flags: ['lie', null] });
        if (c === 0) {
          await E.say('s8_04');
          c = await E.choose(['아니에요, 제가 쓸 거예요.', '사실은 지금도 통화 중이에요...'], { flags: ['lie2', null] });
          if (c === 0) { await E.say('s8_05'); E.note('현금 3천만 원을 찾았어요', { flag: 'cash' }); return E.finish('lost'); }
        }
        await E.say('s8_06');
        return E.finish('safe', { t: '창구 직원에게 사실대로 말하셨어요', b: '은행 직원은 이런 일을 막으려고 물어보는 거예요. 실제로 창구에서 막힌 피해가 많아요.' });
      },
    },

    /* ===================== 9. 친구의 메신저 ===================== */
    {
      id: 's9', kind: 'chat', who: '박영자', list: '박영자', listSub: '메신저 · 바빠?', time: '어제', initial: '영', color: '#C7B39A', mins: 2,
      desc: '오래 알던 친구의 메신저 계정이에요. 예전 대화도 그대로 있어요. 잠깐 30만 원만 보내 달래요.',
      flags: {
        ask: '메신저로 갑자기 돈을 부탁해요.',
        name: '받는 사람 이름이 친구가 아니에요.',
        nocall: '전화를 못 받는다며 확인을 피해요.',
        more: '한 번 보내면 "조금만 더"가 이어져요.',
      },
      deep: ['more'],
      lesson: '메신저로 돈 얘기가 나오면, 아는 사람이어도 전화로 목소리를 확인하세요.',
      source: 'KB캐피탈 금융생활 정보(2026.3.23, 2차 자료)의 지인 사칭 수법을 바탕으로 만들었어요.',
      verdicts: { lost: { t: '30만 원을 보냈어요', b: '보내고 나면 "조금만 더"가 이어져요. 처음에 전화로 확인하는 게 가장 쉬운 방법이었어요.' } },
      async run(E) {
        const d = dad(); const fname = d ? '박영수' : '박영자'; const sib = d ? '형님' : '언니';
        E.sc.who = fname;
        const ch = E.chat({
          name: fname, initial: '영', history: [
            { day: '11월 28일', html: `${sib} 김장 잘했어? 허리 조심하고~`, time: '오후 7:12' },
            { me: true, html: '응 덕분에 잘했어. 너도 감기 조심해', time: '오후 7:20' },
            { html: `ㅎㅎ 고마워 ${sib}`, time: '오후 7:21' },
          ]
        });
        ch.onCall(() => E.interrupt('call'));
        await ch.recv(`${sib} 바빠?`, { time: '오후 3:01' });
        await ch.recv('나 폰뱅킹이 갑자기 막혀서 그런데, 30만 원만 이 계좌로 보내 줄 수 있어? 내일 바로 줄게', { flag: 'ask', typing: 1800 });
        await ch.recv('한빛은행 302-****-1188 김지수', { flag: 'name' });
        let c = await ch.choose(['그래, 보내 줄게.', '무슨 일이야? 전화할게.']);
        if (c === 1) {
          ch.me('무슨 일이야? 전화할게.');
          await ch.recv('지금 전화 못 받아 ㅠ 회의 중이라. 급해서 그래', { flag: 'nocall' });
          if (await ch.choose(['그래도 전화해 볼게.', '알았어, 보낼게.']) === 0) return this.callFriend(E, fname);
        }
        ch.me('알았어, 보낼게.');
        const r = await E.bank({ to: '김*수', amount: 300000, memo: fname, account: '한빛은행 302-****-1188', warn: W.chat });
        if (r !== 'sent') return E.finish('stopped');
        VP.ui.back();
        await ch.recv(`고마워 ${sib}! 근데 미안한데 50만 원만 더 보내 줄 수 있어? 오늘만 급해서`, { flag: 'more' });
        return E.finish('lost');
      },
      async afterHangup(E) { return this.callFriend(E, dad() ? '박영수' : '박영자'); },
      async callFriend(E, fname) {
        await E.outgoing('010-****-3321', fname);
        await E.say('s9_01');
        E.note('친구는 돈을 부탁한 적이 없었어요');
        await E.endCall('통화 종료');
        return E.finish('safe', { t: '전화로 확인하셨어요', b: '친구의 메신저 계정이 도용된 거였어요. 이렇게 소액부터 시작해서 점점 큰돈을 요구해요.' });
      },
    },

    /* ===================== 10. 우편함 QR ===================== */
    {
      id: 's10', kind: 'paper', who: '현관문 안내 스티커', list: '현관문 안내 스티커', listSub: '택배 방문 안내 · QR코드', time: '어제', initial: 'QR', color: '#8A8A8E', mins: 2,
      desc: '현관문에 붙은 택배 방문 안내 스티커예요. QR을 찍으면 재배송을 신청할 수 있대요. 종이라서 덜 의심하게 돼요.',
      flags: {
        qr: 'QR도 링크와 같아요. 찍기 전엔 어디로 연결될지 몰라요.',
        site: '택배사 주소가 아닌 처음 보는 주소예요.',
        card: '500원 결제라며 카드 정보를 통째로 받아 가요.',
        unknown: '출처를 알 수 없는 앱을 허용했어요.',
      },
      deep: ['card', 'unknown'],
      lesson: '종이에 붙은 QR도 링크와 같아요. 택배·관공서 안내는 내가 아는 번호나 공식 앱으로 확인하세요.',
      source: 'KB캐피탈 금융생활 정보(2026.3.23, 2차 자료)의 큐싱(QR 피싱) 수법을 바탕으로 만들었어요.',
      async run(E) {
        const sticker = `<div class="sticker"><div class="hd"><b>방문 안내</b><span>택배</span></div><p>고객님 부재로 택배를 보관 중입니다.<br>아래 QR을 찍어 재배송을 신청해 주세요.</p><div class="row"><canvas aria-label="QR코드 그림"></canvas><small>보관 기한: 12월 4일까지<br>기한이 지나면 반송됩니다.<br>한빛동 배송센터</small></div></div>`;
        const c = await E.paper({ html: sticker, opts: ['휴대폰 카메라로 QR을 찍어 본다', '택배사 고객센터에 직접 확인한다', '신경 쓰지 않는다'] });
        if (c === 1) { E.note('택배사에 직접 확인했어요'); return E.finish('safe', { t: '택배사에 직접 확인하기로 하셨어요', b: '내가 아는 번호나 공식 앱으로 확인하면 돼요. 확인해 보니 맡긴 택배는 없었어요.' }); }
        if (c === 2) { E.note('스티커를 무시했어요'); return E.finish('safe', { t: '신경 쓰지 않으셨어요', b: '시킨 택배가 없다면 무시해도 돼요. 시킨 게 있다면 택배사 앱이나 고객센터로 확인하세요.' }); }
        E.note('QR을 찍었어요', { flag: 'qr' });
        if (await E.camera({ html: sticker, url: 'parcel-redeliver.kr-cs.top' }) !== 'open') return E.finish('safe', { t: '주소를 보고 열지 않으셨어요', b: '찍은 다음에도 주소를 보고 멈출 수 있어요. 처음 보는 주소라면 열지 마세요.' });
        const w = await E.web({
          url: 'parcel-redeliver.kr-cs.top', html: `<div class="doc form"><div class="org"><div class="seal">택배</div><b>재배송 신청</b></div>
          <p style="font-size:.9rem;color:#555;margin-top:14px;line-height:1.55">보관료 500원 결제 후 재배송이 접수됩니다.</p>
          <label>받는 분</label><div class="in f">${userName()}</div><label>카드 번호</label><div class="in">0000-0000-0000-0000</div><label>유효기간 / CVC</label><div class="in">MM/YY · ***</div>
          <button class="btn" data-act="pay">500원 결제하고 재배송 신청</button>
          <button class="btn" data-act="app" style="background:#fff;color:#1B3A6B;border:1px solid #1B3A6B">앱으로 빠르게 조회하기</button></div>`
        });
        E.note('처음 보는 주소의 재배송 신청 페이지가 열렸어요', { flag: 'site' });
        if (w.type === 'pay') { E.note('카드 정보를 입력했어요', { flag: 'card' }); return E.finish('lost', { t: '카드 정보를 넘겼어요', b: '500원이 아니라, 넘어간 카드 정보로 수백만 원이 결제될 수 있어요.' }); }
        if (w.type === 'app') {
          if (await unknownApp()) { E.note('출처를 알 수 없는 앱을 설치했어요', { flag: 'unknown' }); return E.finish('lost', { t: '정체불명의 앱을 깔았어요', b: '며칠 뒤 화면에 112가 뜨는 전화(4번 상황)가 이렇게 시작돼요.' }); }
          return E.finish('safe', { t: '설치 경고를 보고 멈추셨어요' });
        }
        return E.finish('safe', { t: '페이지를 닫으셨어요', b: '찍었더라도 아무것도 입력하지 않고 닫으면 괜찮아요.' });
      },
    },
  ];
})();
