# 고양이 찻자리

고양이 먹순이와 함께 차를 우려 손님을 대접하는 무료 웰니스 게임이에요.

플레이: https://younggeniushub.github.io/teacat/

## 파일 안내

| 파일 | 하는 일 |
|---|---|
| `index.html` | 게임 본체 |
| `js/start.js` | 시작 화면: 로그인 고르기, 이름 정하기 |
| `js/photo-card.js` | 결과 창의 기념사진(달창 포스터) 그리기 |
| `js/photo-save.js` | 결과 창의 기념사진 저장 |
| `js/wide-sleeve.js` | 소매가 넓은 다도복(일본식)의 든 팔 그리기 |
| `guide/` | 찻자리 안내에 쓰는 그림 |
| `privacy.html` | 개인정보처리방침 |
| `firestore.rules` | 기록과 순위를 저장하는 서버의 규칙 |

새 기능은 `js` 폴더에 기능 이름을 딴 파일로 따로 만들어요. 게임과는 `index.html` 끝부분의 `window.TEACAT`으로만 연결해요.

## 기록 규칙

로그인하고 우린 차만 계정과 순위에 남아요. 로그인 없이 쌓은 기록은 그 기기에서만 이어지고, 나중에 로그인해도 계정으로 옮기지 않아요. 자세한 설명은 `index.html`의 "구글 로그인과 기록 주인"에 있어요.

서버에서도 같은 규칙을 지키도록 `firestore.rules`에 적어 두었어요. 이 파일은 고쳐서 올리기만 해서는 바뀌지 않아요. Firebase 콘솔의 Firestore Database → 규칙에 전체를 붙여 넣고 게시해야 적용돼요.

## 저작권

© 2026 Yeongjin Kim. All rights reserved.

이 저장소의 코드, 그림, 글을 허락 없이 복제하거나 고쳐 쓰거나 배포할 수 없어요. 게임은 위 주소에서 누구나 무료로 즐길 수 있어요.
글꼴과 외부 도구(카카오 SDK, Firebase)는 각 제공자의 이용 조건을 따라요.
