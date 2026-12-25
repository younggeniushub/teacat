/* ------------------------------------------------------------
   기념사진 저장

   결과 창의 기념사진 바로 아래에 '기념사진 저장' 버튼을 달아요.
   사진(PNG)은 게임이 결과 창을 열 때 미리 그려 두고, 이 파일은 저장만 맡아요.

   저장하는 길은 기기마다 달라요.
   - 클로드 아티팩트     : 아티팩트의 저장 창
   - 아이폰, 아이패드    : 공유 창. 거기서 '이미지 저장'을 고르면 사진 앱에 담겨요.
   - 카카오톡 같은 앱 속 : 내려받기가 막혀 있어서, 사진을 크게 띄우고 길게 누르게 해요.
   - 그 밖의 브라우저    : 바로 내려받아요.

   게임과는 window.TEACAT(index.html 끝부분)으로만 이야기해요.
   ------------------------------------------------------------ */
(() => {
  const game = window.TEACAT;
  if (!game) return;

  const LABEL = '기념사진 저장';
  const ICON =
    '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor"' +
    ' stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 4v10.5M7.8 10.6l4.2 4.2 4.2-4.2"/><path d="M4.5 15.5v4h15v-4"/></svg>';

  /* ---------- 모양 ---------- */
  const style = document.createElement('style');
  style.textContent = `
    .photo-save { display: flex; justify-content: center; margin: 0 0 18px; }
    .photo-save .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 7px;
      min-width: 178px; padding: 6px 16px 6px 13px; font-size: 15px;
    }
    .photo-save svg { flex: none; }

    #photoView .card { width: min(760px, 100%); text-align: center; }
    #photoView p { margin: 0 0 14px; line-height: 1.6; text-wrap: balance; }
    #photoView img {
      display: block; margin: 0 auto; border: 1px solid var(--line);
      width: auto; height: auto; max-width: 100%; max-height: calc(100svh - 210px);
      user-select: auto; -webkit-user-select: auto; -webkit-touch-callout: default;
    }
    #photoView .btn { margin-top: 16px; min-width: 120px; }
  `;
  document.head.append(style);

  /* ---------- 저장하는 길 고르기 ---------- */
  function pickWay(photoFile) {
    if (game.saveDialog) return 'dialog';

    const ua = navigator.userAgent;
    // 아이패드는 스스로를 매킨토시라고 소개할 때가 있어서, 손가락으로 누르는 화면인지도 봐요
    const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const insideApp = /KAKAOTALK|NAVER\(|DaumApps|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|BAND\/|; wv\)/i.test(ua);

    if (apple) {
      const canShare = navigator.canShare && navigator.canShare({ files: [photoFile] });
      return canShare ? 'share' : 'view';
    }
    return insideApp ? 'view' : 'download';
  }

  function fileName() {
    const d = new Date();
    const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('');
    return ['고양이찻자리', day, game.teaName].filter(Boolean).join('_') + '.png';
  }

  function download(photo, name) {
    const url = URL.createObjectURL(photo);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  /* ---------- 저장하기 ----------
     돌려주는 값: saved 저장함 · shared 공유 창에서 고름 · shown 크게 띄움
                 cancelled 그만둠 · none 사진이 없음 */
  async function savePhoto(onOpenShare) {
    const photo = await game.photo;
    if (!photo) return 'none';

    const name = fileName();
    const file = new File([photo], name, { type: 'image/png' });
    const way = pickWay(file);

    try {
      if (way === 'dialog') {
        await game.saveDialog.save({ filename: name, data: photo });
        return 'saved';
      }
      if (way === 'share') {
        if (onOpenShare) onOpenShare();
        await navigator.share({ files: [file] });
        return 'shared';
      }
      if (way === 'download') {
        download(photo, name);
        return 'saved';
      }
    } catch (e) {
      if (e && (e.name === 'AbortError' || e.code === 'declined')) return 'cancelled';
      // 그 밖의 까닭으로 막혔으면 아래에서 사진을 크게 띄워요
    }
    await showLarge(photo);
    return 'shown';
  }
  game.savePhoto = savePhoto;

  /* ---------- 사진을 크게 띄우기 ---------- */
  let backTo = null; // 닫은 뒤 다시 돌아갈 버튼

  function viewBox() {
    let box = document.getElementById('photoView');
    if (box) return box;

    box = document.createElement('div');
    box.id = 'photoView';
    box.className = 'ov lbov';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', '기념사진 저장');
    box.innerHTML =
      '<div class="card"><p>사진을 길게 누르면 저장할 수 있어요.<br>저장이 안 되면 화면을 캡처해 주세요.</p>' +
      '<img alt="오늘의 기념사진"><button class="btn">닫기</button></div>';
    box.addEventListener('click', e => {
      if (e.target === box || e.target.closest('button')) closeLarge();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && box.classList.contains('on')) closeLarge();
    });
    document.body.append(box);
    return box;
  }

  async function showLarge(photo) {
    const box = viewBox();
    // 앱 속 브라우저는 blob 주소를 읽지 못하기도 해서, 사진을 글자로 풀어 넣어요
    box.querySelector('img').src = await new Promise((done, fail) => {
      const reader = new FileReader();
      reader.onload = () => done(reader.result);
      reader.onerror = fail;
      reader.readAsDataURL(photo);
    });
    backTo = document.activeElement;
    box.classList.add('on');
    box.querySelector('button').focus();
  }

  function closeLarge() {
    document.getElementById('photoView').classList.remove('on');
    if (backTo && backTo.isConnected) backTo.focus();
  }

  /* ---------- 결과 창에 버튼 달기 ---------- */
  const AFTER = {
    saved: '사진을 저장했어요',
    shared: '사진을 잘 챙겼어요',
    none: '화면을 캡처해 주세요',
  };

  function addButton() {
    const photoCard = document.querySelector('#resCard .polar');
    if (!photoCard || document.querySelector('#resCard .photo-save')) return;

    const row = document.createElement('div');
    row.className = 'photo-save';
    row.innerHTML = `<button class="btn" type="button">${ICON}<span aria-live="polite">${LABEL}</span></button>`;
    photoCard.after(row);

    const button = row.querySelector('button');
    const label = row.querySelector('span');
    let timer = 0;
    let busy = false;

    // 버튼 글자를 잠깐 바꿔 알려 주고, 조금 뒤 되돌려요
    const say = (text, keep) => {
      clearTimeout(timer);
      label.textContent = text;
      if (!keep) timer = setTimeout(() => { label.textContent = LABEL; }, 3200);
    };

    button.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      try {
        const how = await savePhoto(() => say('‘이미지 저장’을 골라 주세요', true));
        say(AFTER[how] || LABEL);
      } finally {
        busy = false;
      }
    });
  }

  addEventListener('tea:result', addButton);
})();
