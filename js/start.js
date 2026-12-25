/* ------------------------------------------------------------
   시작 화면: 로그인 고르기, 이름 정하기

   - 처음 온 사람은 '로그인하고 시작'과 '로그인 없이 시작' 가운데 하나를 고르고, 이름을 정해요.
   - 첫 화면 맨 위에 지금 이름과 로그인 버튼을 늘 보여 줘요. 이름은 언제든 바꿀 수 있어요.
   - 이 기기에 남은 기록이 있으면, 로그인하기 전에 누구의 기록인지 먼저 물어요.
     한 기기를 여럿이 쓸 때 기록이 섞이지 않게 하려는 거예요.
     실제로 옮기고 나누는 일은 index.html의 '구글 로그인과 기록 주인'이 맡아요.

   게임과는 window.TEACAT(index.html 끝부분)으로만 이야기해요.
   ------------------------------------------------------------ */
(() => {
  const game = window.TEACAT;
  if (!game) return;
  const account = game.account;

  /* ---------- 기억해 두는 것 ----------
     이 기기에: nekoTea.start  시작하는 방법을 골랐는지
     이 창에만: nekoTea.next   화면을 새로 연 뒤 이어서 보여 줄 것 (load 기록 가져오는 중 · choose 다시 고르기) */
  const storage = name => { try { return window[name]; } catch (e) { return null; } }; // 저장이 막힌 브라우저에서는 null
  const DEVICE = storage('localStorage');
  const TAB = storage('sessionStorage');
  const read = (box, key) => { try { return box.getItem(key) || ''; } catch (e) { return ''; } };
  const write = (box, key, value) => { try { value ? box.setItem(key, value) : box.removeItem(key); } catch (e) { /* 못 적어도 게임은 돼요 */ } };

  let picked = false; // 저장이 막혀 있거나 가득 찬 브라우저에서도, 고른 뒤에는 다시 묻지 않게요
  const chosen = () => picked || !!read(DEVICE, 'nekoTea.start');
  const choose = how => { picked = true; write(DEVICE, 'nekoTea.start', how); };
  const next = read(TAB, 'nekoTea.next');
  write(TAB, 'nekoTea.next', '');

  // 이야기를 아직 보지 않았으면 처음 온 사람이에요. 로그인 확인을 기다리지 않고 바로 물어봐요
  const newcomer = read(DEVICE, 'nekoTea.story') !== '1' || next === 'choose';

  const safe = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

  /* ---------- 이름 추천 ---------- */
  const FEEL = ['느긋한', '포근한', '고요한', '다정한', '향긋한', '말간', '달빛 어린', '볕 좋은'];
  const THING = ['찻잎', '찻잔', '찻물', '주전자', '다관', '솔바람', '감나무', '툇마루'];
  const any = list => list[Math.floor(Math.random() * list.length)];
  const suggestName = () => `${any(FEEL)} ${any(THING)}`;

  /* ---------- 모양 ---------- */
  const PENCIL =
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"' +
    ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5 19l1-4L16.2 4.8a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L9 18z"/><path d="M14.4 6.8l2.8 2.8"/></svg>';

  const style = document.createElement('style');
  style.textContent = `
    /* 시작 창 */
    #startOv { background: color-mix(in srgb, var(--paper) 90%, transparent); }
    #startOv .card { width: min(640px, 100%); text-align: center; outline: 0; }
    #startOv h2 { margin: 0 0 8px; font: 400 clamp(22px, 5.6vw, 28px)/1.35 var(--gung); text-wrap: balance; }
    #startOv p { margin: 0 0 18px; line-height: 1.7; color: var(--ink2); text-wrap: balance; }
    #startOv p b { color: var(--ink); overflow-wrap: anywhere; }
    #startOv .modes { grid-auto-rows: auto; }
    #startOv .opt.big b { font-size: clamp(23px, 6.2vw, 27px); }
    #startOv .st-one { max-width: 320px; margin: 0 auto; }
    #startOv .st-say { margin: 16px 0 0; font-size: 14.5px; line-height: 1.5; color: var(--seal); }
    #startOv .st-say:empty { margin: 0; }
    #startOv .st-small { margin: 16px 0 0; font-size: 12.5px; line-height: 1.65; }
    #startOv .st-small i { font-style: normal; white-space: nowrap; }
    #startOv .st-back { margin-top: 8px; }
    #startOv .st-row { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
    #startOv .st-row .btn { min-width: 138px; }
    #startOv .st-rec {
      display: inline-block; margin: 2px 0 18px; padding: 9px 18px; border: 1.5px dashed var(--line);
      border-radius: 8px; color: var(--ink);
    }
    #startOv .st-rec small { display: block; font-size: 13.5px; color: var(--ink2); }

    /* 이름 적는 문패 */
    #startOv form { display: grid; justify-items: center; gap: 16px; margin: 4px 0 0; }
    #startOv input {
      width: min(330px, 100%); min-height: 58px; padding: 6px 12px; text-align: center;
      font: 700 22px/1.2 var(--serif); color: var(--ink); background: #fffaee;
      border: 2px solid var(--ink); border-radius: 10px; box-shadow: 4px 4px 0 color-mix(in srgb, var(--ink) 12%, transparent);
    }
    #startOv input:focus-visible { outline: 2px solid var(--seal); outline-offset: 3px; }

    /* 첫 화면 맨 위의 이름과 로그인 */
    #menu .card { position: relative; }
    .me-row { position: absolute; top: clamp(20px, 4vw, 34px); right: clamp(20px, 4vw, 34px); display: flex; align-items: center; gap: 8px; }
    .me-row button { cursor: pointer; }
    .me-name {
      display: inline-flex; align-items: center; gap: 6px; min-width: 0; min-height: 38px; padding: 4px 6px;
      text-align: left; overflow-wrap: anywhere; border: 0; background: none; font: 700 16px/1.2 var(--serif); color: var(--ink);
    }
    .me-name svg { flex: none; opacity: .6; }
    .me-row .chip { flex: none; white-space: nowrap; min-height: 38px; padding: 6px 16px; font-size: 14.5px; background: #fffaee; border-color: var(--ink); }
    .me-row [hidden] { display: none; }
    @media (hover: hover) { .me-name:hover { color: var(--seal); } }
    @media (orientation: landscape) and (max-height: 520px) { .me-row { top: 16px; right: 18px; } }
    @media (max-width: 640px) {
      .me-row { position: static; justify-content: space-between; margin: -4px 0 10px -6px; min-height: 40px; }
      .me-name { font-size: 15.5px; }
    }

    /* 칭호 창의 이름 바꾸기 */
    #rankPop .pop-t { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
    #rankPop .pop-t .lnk { margin: -8px -8px -8px 0; font-size: 13.5px; }
  `;
  document.head.append(style);

  /* ---------- 창 여닫기 ---------- */
  const box = document.createElement('div');
  box.id = 'startOv';
  box.className = 'ov lbov';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'startTitle');
  box.innerHTML = '<div class="card" tabindex="-1"></div>';
  document.body.append(box);
  const card = box.firstElementChild;

  let page = '';       // 지금 보이는 장. 닫혀 있으면 ''
  let canClose = false; // 고르지 않고 닫아도 되는 장인지
  let backTo = null;   // 닫은 뒤 돌아갈 버튼
  let calmUntil = 0;   // 저절로 뜬 창은 잠깐 눌리지 않아요. 첫 화면을 누르려던 손이 창을 누르지 않게요

  function show(name, html, closable) {
    if (!page) {
      backTo = document.activeElement;
      // 뒤에 있는 화면은 눌리지도, 탭 키로 넘어가지지도 않게 해요
      for (const el of document.body.children) if (el !== box) el.inert = true;
    }
    page = name;
    canClose = !!closable;
    card.innerHTML = html;
    box.classList.add('on');
    box.scrollTop = 0;
    card.focus({ preventScroll: true });
  }

  function close() {
    if (!page) return;
    page = '';
    box.classList.remove('on');
    for (const el of document.body.children) el.inert = false;
    if (backTo && backTo.isConnected) backTo.focus({ preventScroll: true });
    check();
  }

  const say = text => {
    const line = card.querySelector('.st-say');
    if (line) line.textContent = text;
  };

  /* ---------- 창에 담는 글 ---------- */
  const paper = (todo, title, text) =>
    `<button class="opt big" type="button" data-do="${todo}"><b>${title}</b><small>${text}</small></button>`;
  // 문장마다 한 덩어리로 묶어요. 자리가 모자라면 문장 사이에서 먼저 줄이 바뀌어요
  const lines = (...texts) => texts.map(t => `<span class="ln">${t}</span>`).join(' ');
  const TITLE = text => `<h2 id="startTitle">${text}</h2>`;
  const SAY = '<p class="st-say" aria-live="polite"></p>';
  const ABOUT_GOOGLE = `<p class="st-small">${lines(
    '구글 창에 보이는 <i>teacat-5481c.firebaseapp.com</i>은 이 게임의 로그인 주소예요.',
    '이메일은 순위에도, 다른 사람에게도 보이지 않아요.')}</p>`;

  // 처음에 고르는 장
  function choosePage() {
    show('choose',
      TITLE('어떻게 시작할까요?') +
      '<div class="modes">' +
        paper('login', '로그인하고 시작', '구글 계정으로 들어와요.<br>휴대폰과 PC에서 기록이 이어져요.') +
        paper('guest', '로그인 없이 시작', '기록은 이 기기에만 남아요.<br>로그인은 나중에 해도 돼요.') +
      '</div>' + SAY + ABOUT_GOOGLE);
  }

  // 지금 이 기기에 있는 기록을 적은 쪽지
  function recordNote() {
    const { cups, gifts } = game.record;
    return `<p class="st-rec">${game.name ? `<b>${safe(game.name)}</b>` : '이름 없는 다인'}` +
      `<small>우린 차 ${cups.toLocaleString()}잔 · 선물 ${gifts}개</small></p>`;
  }

  // 이 기기에 남은 기록이 누구 것인지 묻는 장
  function whosePage() {
    account.prepareApart();
    show('whose',
      TITLE('이 기기에 남은 기록이 있어요') + recordNote() +
      '<div class="modes">' +
        paper('mine', '내 기록이에요', '로그인할 계정으로 옮겨서 이어 가요.') +
        paper('other', '다른 사람 기록이에요', '그대로 두고, 내 기록은 따로 써요.') +
      '</div>' + SAY + ABOUT_GOOGLE +
      '<button class="lnk st-back" type="button" data-do="back">뒤로</button>', true);
  }

  // 남은 기록이 없을 때, 첫 화면의 로그인 버튼으로 여는 장
  function loginPage() {
    show('login',
      TITLE('구글 계정으로 로그인할까요?') +
      `<p>${lines('휴대폰과 PC, 홈 화면 앱 어디서든 기록이 이어져요.')}</p>` +
      `<div class="modes st-one">${paper('mine', '로그인하기', '구글 창에서 계정을 골라요.')}</div>` +
      SAY + ABOUT_GOOGLE +
      '<button class="lnk st-back" type="button" data-do="back">다음에 할게요</button>', true);
  }

  // 카카오톡 같은 앱 속에서는 구글이 로그인을 막아 두었어요
  function insideAppPage() {
    const kakao = /KAKAOTALK/i.test(navigator.userAgent);
    show('app',
      TITLE('로그인은 브라우저에서 할 수 있어요') +
      `<p>${lines('카카오톡 같은 앱 안에서는 구글 로그인이 막혀 있어요.', '화면 모서리의 메뉴를 누르고')}<br>` +
      `${lines('<b>‘다른 브라우저로 열기’</b> 또는', '<b>‘Safari로 열기’</b>를 골라 주세요.')}</p>` +
      '<div class="st-row">' +
        (kakao ? '<button class="btn main" type="button" data-do="outside">브라우저로 열기</button>' : '') +
        `<button class="btn" type="button" data-do="back">${chosen() ? '닫기' : '뒤로'}</button>` +
      '</div>', true);
  }

  // 이름을 정하는 장. first면 시작할 때, 아니면 바꿀 때
  function namePage(first) {
    const name = game.name;
    show('name',
      TITLE(name ? '새 이름을 적어 주세요' : '다실 문패에 적을 이름을 정해 주세요') +
      '<form autocomplete="off">' +
        `<input maxlength="12" aria-label="이름" enterkeyhint="done" spellcheck="false" value="${safe(name || suggestName())}">` +
        '<div class="st-row">' +
          `<button class="btn main" type="submit">${first ? '이 이름으로 시작하기' : name ? '이름 바꾸기' : '이름 정하기'}</button>` +
          (first ? '' : '<button class="btn" type="button" data-do="back">그대로 두기</button>') +
        '</div>' +
      '</form>' +
      `<p class="st-small">${lines('게임 위쪽과 다인 순위에 보이는 이름이에요.', '본명 대신 별명을 추천해요.')}<br>` +
      `${lines('열두 글자까지 쓸 수 있고, 언제든 바꿀 수 있어요.')}</p>`, !first);
    // 손가락으로 누르는 기기에서는 자판이 갑자기 올라오지 않게, 칸을 누를 때까지 기다려요
    const input = card.querySelector('input');
    if (matchMedia('(hover: hover)').matches) { input.focus(); input.select(); }
  }

  function logoutPage() {
    const email = safe(account.user.email).replace('@', '@<wbr>'); // 길면 @ 뒤에서 줄이 바뀌게
    if (account.unsure) { askOwnerPage(email); return; }
    show('logout',
      TITLE('로그아웃할까요?') +
      `<p>${email ? `<b>${email}</b><br>` : ''}` +
      `${lines('기록은 이 계정에 저장돼 있어요.', '다시 로그인하면 이어서 할 수 있어요.')}<br>` +
      `${lines('로그아웃하면 이 기기에서는 보이지 않아요.')}</p>` +
      '<div class="st-row">' +
        '<button class="btn main" type="button" data-do="logout">로그아웃</button>' +
        '<button class="btn" type="button" data-do="back">그대로 있기</button>' +
      '</div>' + SAY, true);
  }

  // 기록에 주인을 적기 전부터 로그인해 있던 기기에서는, 처음 로그아웃할 때 한 번만 누구 기록인지 물어요.
  // 예전에는 다른 사람이 로그인해도 이 기기의 기록이 그 계정으로 옮겨 갔거든요
  function askOwnerPage(email) {
    show('logout',
      TITLE('이 기록은 누구의 것인가요?') +
      `<p>${lines(`${email ? `<b>${email}</b> ` : ''}계정에서 나가기 전에 알려 주세요.`)}</p>` + recordNote() +
      '<div class="modes">' +
        paper('logout', '이 계정의 기록이에요', '계정에 저장해 두고 나가요.') +
        paper('leave', '다른 사람 기록이에요', '이 기기에 남기고, 이 계정에서는 지워요.') +
      '</div>' + SAY +
      '<button class="lnk st-back" type="button" data-do="back">그대로 있기</button>', true);
  }

  function loadingPage() {
    show('load', TITLE('찻자리 기록을 가져오고 있어요') + '<p style="margin:0">잠시만 기다려 주세요.</p>');
    // 인터넷이 느려도 이 창에 갇히지 않게 해요
    setTimeout(() => { if (page === 'load') close(); }, 9000);
  }

  /* ---------- 누른 것에 따라 ---------- */
  const hasRecord = () => game.record.cups > 0 || game.record.gifts > 0;

  function askLogin() {
    if (game.insideApp) insideAppPage();
    else if (hasRecord()) whosePage();
    else loginPage();
  }

  const LOGIN_PAGES = ['choose', 'whose', 'login'];
  let turn = 0; // 로그인 창을 여러 번 열었을 때, 마지막에 연 창의 결과만 써요

  async function login(mine) {
    const my = ++turn;
    say('구글 창에서 계정을 골라 주세요.');
    if (!mine) write(TAB, 'nekoTea.next', 'load');
    const how = await account.login(mine); // 앞에 기다리는 일을 두면 브라우저가 창을 막아요
    if (my !== turn) return;

    if (how === 'move') { loadingPage(); return; } // 곧 화면이 새로 열려요
    if (!mine) write(TAB, 'nekoTea.next', '');
    if (how === 'ok') {
      choose('login');
      if (LOGIN_PAGES.includes(page)) close();
      return;
    }
    if (how === 'closed') say('');
    else if (how === 'blocked') say('브라우저가 로그인 창을 막았어요. 팝업을 허용한 뒤 다시 눌러 주세요.');
    else if (how === 'wait' && !account.known) say('로그인을 준비하고 있어요. 잠시만 기다려 주세요.');
    else if (how === 'wait') say('로그인을 준비하지 못했어요. 인터넷 연결을 확인하고 화면을 새로 고쳐 주세요.');
    else say('로그인하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
  }

  let leaving = false;

  // leave는 '다른 사람 기록이에요'를 골랐는지. 기록을 계정에서 지우고 이 기기에 남겨요
  async function logout(leave) {
    if (leaving) return;
    leaving = true;
    say(leave ? '기록을 이 기기로 옮기고 있어요.' : '마지막 기록을 계정에 저장하고 있어요.');
    write(TAB, 'nekoTea.next', 'choose');
    if (await account.logout(leave)) return; // 곧 화면이 새로 열려요
    leaving = false;
    write(TAB, 'nekoTea.next', '');
    say(`${leave ? '기록을 옮기지' : '기록을 계정에 저장하지'} 못해 로그아웃을 멈췄어요. 인터넷 연결을 확인하고 다시 눌러 주세요.`);
  }

  const DO = {
    login: () => { if (game.insideApp) insideAppPage(); else if (hasRecord()) whosePage(); else login(true); },
    guest: () => { choose('guest'); close(); },
    mine: () => login(true),
    other: () => login(false),
    logout: () => logout(false),
    leave: () => logout(true),
    back: () => { if (leaving) return; turn++; if (!account.used || chosen() || account.user) close(); else choosePage(); },
    outside: () => { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href.split('#')[0]); },
  };

  box.addEventListener('click', e => {
    if (performance.now() < calmUntil) return;
    const button = e.target.closest('[data-do]');
    if (button) DO[button.dataset.do]();
    else if (e.target === box && canClose) DO.back();
  });
  box.addEventListener('pointerdown', e => {
    const button = e.target.closest('.opt.big');
    if (button && e.button === 0) button.classList.add('dn'); // 종이 단추가 눌리는 모습. 떼는 것은 게임이 맡아요
  });
  box.addEventListener('submit', e => {
    e.preventDefault();
    const input = card.querySelector('input');
    if (game.setName(input.value)) close();
    else input.focus();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && page && canClose) { e.stopPropagation(); DO.back(); }
  }, true);

  /* ---------- 언제 물어볼지 ---------- */
  let later = 0;
  const somethingOpen = () =>
    !!document.querySelector('.ov.on:not(#menu):not(#startOv), .info:not([hidden]), .pop:not([hidden])');

  function check() {
    clearTimeout(later);
    if (page === 'load' && account.known && (!account.user || account.loaded)) { close(); return; }
    if (LOGIN_PAGES.includes(page) && account.user) { // 방금 로그인했거나, 이미 로그인한 사람이었어요
      if (account.loaded) close();
      else say('찻자리 기록을 가져오고 있어요.');
      return;
    }
    if (page || !game.atMenu) return;
    if (account.used && !account.known && !newcomer) return;    // 로그인했는지 확인되면 다시 불려 와요
    if (account.user && !account.loaded) return;                // 계정에 적힌 이름을 먼저 받아 와요

    const askStart = account.used && !account.user && !chosen();
    if (!askStart && game.name) return;
    if (somethingOpen()) { later = setTimeout(check, 700); return; }
    if (!newcomer) calmUntil = performance.now() + 400;
    if (askStart) choosePage();
    else namePage(true);
  }

  /* ---------- 첫 화면 맨 위의 이름과 로그인 ---------- */
  const row = document.createElement('div');
  row.className = 'me-row';
  row.innerHTML =
    `<button class="me-name" type="button" title="이름 바꾸기"><span></span>${PENCIL}</button>` +
    '<button class="chip me-log" type="button" hidden></button>';
  document.querySelector('#menu .card').prepend(row);
  const nameButton = row.querySelector('.me-name');
  const logButton = row.querySelector('.me-log');

  function drawRow() {
    nameButton.firstElementChild.textContent = game.name || '이름 정하기';
    nameButton.setAttribute('aria-label', game.name ? `${game.name}, 이름 바꾸기` : '이름 정하기');
    logButton.hidden = !account.used || !account.known;
    logButton.textContent = account.user ? '로그아웃' : '로그인';
  }
  nameButton.addEventListener('click', () => namePage(false));
  logButton.addEventListener('click', () => game.openAccount());

  // 칭호 창에서도 이름을 바꿀 수 있어요
  const rename = document.createElement('button');
  rename.type = 'button';
  rename.className = 'lnk';
  rename.textContent = '이름 바꾸기';
  rename.addEventListener('click', () => {
    const tag = document.getElementById('stat'); // 위쪽 이름표. 누르면 열려 있던 칭호 창이 닫혀요
    tag.click();
    tag.focus();
    namePage(false);
  });
  document.querySelector('#rankPop .pop-t').append(rename);

  game.openAccount = () => { if (account.user) logoutPage(); else askLogin(); };

  /* ---------- 시작 ---------- */
  addEventListener('tea:menu', () => { drawRow(); check(); });
  addEventListener('tea:player', () => {
    drawRow();
    if (account.ready && /로그인을 준비하고/.test(box.textContent)) say('준비됐어요. 한 번 더 눌러 주세요.');
    check();
  });
  drawRow();
  if (next === 'load') loadingPage();
  check();
})();
