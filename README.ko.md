# proof-orb

AI의 답이 확인된 것인지 색으로 알려 주는, 숨 쉬는 작은 구슬입니다.

![답을 찾고 쓰고 확인하는 동안 구슬이 함께 움직이는 모습](assets/flow.webp)

[직접 써 보기](https://yabooung.github.io/proof-orb/) · [English](README.md)

대부분의 채팅 화면은 AI가 일하는 중이라는 것만 보여 줍니다. 방금 쓴 답을 근거와 대조했는지는 잘 보여 주지 않습니다. 이 구슬은 확인된 것이 없는 동안 파랑이고, 근거를 확인할 때마다 민트가 차오르고, 모두 확인됐다고 알려 줄 때만 전부 민트가 됩니다.

- `proof-orb`: 구슬 자체입니다. 파일 하나이고, 딸린 라이브러리와 빌드 과정이 없습니다.
- `proof-orb/flow`: 필요할 때만 쓰는 움직임입니다. 구슬이 글을 따라가고, 인용 밑을 훑고, 마지막에 마침표가 됩니다.
- 표준 웹 컴포넌트(직접 만든 HTML 태그)라서 일반 HTML, React, Vue, Svelte 등에서 쓸 수 있습니다.
- 밝은 화면과 어두운 화면, '움직임 줄이기' 설정, WebGL이 없는 브라우저를 처리합니다.

## 설치

```sh
npm install proof-orb
```

```js
import 'proof-orb';
```

[`src/proof-orb.js`](src/proof-orb.js) 파일만 복사해도 됩니다. 움직임까지 쓰려면 [`src/flow.js`](src/flow.js)도 함께 복사합니다.

```html
<script type="module" src="proof-orb.js"></script>
```

## 사용

![여섯 가지 상태: 쉼, 작업 중, 대답 기다림, 확인됨, 주의, 오류](assets/states.webp)

```html
<proof-orb state="working" progress="0.5"></proof-orb>
```

| `state` | 모습 | 쓰는 때 |
|---|---|---|
| `idle` | 옅은 색, 느린 숨 | 하는 일이 없을 때 |
| `working` | 파랑, 조금 빠른 숨, `progress`만큼 민트가 차오름 | 찾거나 쓰거나 대조하는 중 |
| `waiting` | 파랑, 느린 숨 | 사용자에게 되물었을 때 |
| `verified` | 민트, 크기가 변하지 않음 | 근거를 모두 확인했을 때 |
| `warning` | 노랑, 속이 빔 | 답은 있지만 확인하지 못한 것이 있을 때 |
| `error` | 빨강, 움직이지 않음 | 답이 중간에 멈췄을 때 |

| 속성 | 뜻 |
|---|---|
| `progress` | 지금까지 확인한 근거의 비율(0~1). `working`에서만 씁니다 |
| `quiet` | 숨을 작게 쉽니다. 읽고 있는 글 옆에 둘 때 씁니다 |
| `alive` | `verified` 상태에서도 느리고 작게 숨을 쉽니다. 바탕화면 등 늘 떠 있는 위젯에 씁니다 |
| `label` | 화면 낭독기가 읽을 글. 기본값은 짧은 영어이니 한국어 화면에서는 `defineLabels()`로 한 번에 바꾸거나 속성으로 지정해 주세요 |
| `theme` | 색 조합 이름(`mint`, `forest`, `violet`, `graphite` 또는 `defineTheme()`로 추가한 이름) |

`orb.pulse()`를 부르면 크기는 그대로인 채 표면이 잠깐 빠르게 흐릅니다. 근거를 찾았을 때 부르면 됩니다. `progress`가 오르거나 `verified`가 될 때는 저절로 그렇게 합니다.

크기는 CSS의 `width`와 `height`로 정합니다(기본 28px).

### 색 조합

![기본 색 조합 네 가지를 여섯 상태로 본 모습](assets/themes.png)

```html
<proof-orb theme="forest"></proof-orb>
```

기본은 `mint`이고 `forest`, `violet`, `graphite`가 들어 있습니다. 새 조합은 상태마다 색 하나만 정하면 됩니다. 어둡고 밝은 색은 자동으로 만듭니다.

```js
import { defineTheme } from 'proof-orb';

defineTheme('brand', { working: '#5B4BD6', verified: '#19B88A' });
```

- 정할 수 있는 색은 `idle`, `working`, `verified`, `warning`, `error`입니다. 빼놓은 것은 `mint`의 색을 씁니다.
- 직접 다듬고 싶으면 어두운 쪽부터 밝은 쪽까지 네 색을 줍니다. 예: `idle: ['#A89A78', '#D2C7AB', '#EFE9DA', '#FFFFFF']`
- 같은 이름으로 다시 정하면 바뀌고, 화면에 있는 구슬도 바로 바뀝니다.
- 구슬 하나만 바꾸려면 `orb.palettes = { working: '#5B4BD6' }`로 합니다(`null`을 넣으면 원래 테마로 돌아갑니다).

두 상태가 비슷해 보이면 `defineTheme`이 경고합니다. 빨강과 초록을 구분하기 어려운 사람에게 비슷해 보이는 경우도 봅니다. 뚜렷한 실수는 잡아 주지만 눈으로도 확인해 주세요.

### 답을 따라 움직이게 하기

맨 위 그림의 흐름을 `AnswerFlow`가 통째로 재생합니다. 구슬이 들르는 곳을 모두 담은 상자에 `position: relative`를 주세요.

```js
import { AnswerFlow } from 'proof-orb/flow';

const flow = new AnswerFlow({ orb, home, answer, status });

flow.start('찾는 중입니다');            // 파랑, 상태 글 옆
flow.found('2건을 찾았습니다');         // 표면이 잠깐 빠르게 흐름
flow.write('한 번 연장할 수 있습니다 '); // 새 단어만 서서히 나타나고 구슬이 따라감
flow.write(citation);                   // [1] 같은 인용 요소
flow.write('.');

// 확인됐는지는 서비스가 정합니다. 구슬은 인용 밑을 훑고 원문의 해당 구절을 칠합니다.
await flow.check(citation, { confirmed: true, progress: 1, highlight: passage });

flow.finish({ verified: '모두 확인했습니다', warning: '표시된 근거를 직접 확인하세요' });
```

`finish()`는 하나 이상 대조했고 전부 확인됐을 때만 `verified`가 됩니다. 대조한 것이 없거나 하나라도 못 찾으면 `warning`입니다. 되묻기(`ask`, `resume`), 첫 화면(`rest`), 오류(`fail`)도 있습니다.

React처럼 화면을 직접 그리는 도구를 쓴다면 `write` 대신 `orb.moveTo(요소, { place: 'after' })`로 위치만 옮기면 됩니다.

답변 스트리밍에 잇는 예와 Next.js·TypeScript 설정은 [영어 README](README.md#with-a-streaming-answer)에 있습니다.

## 지킬 규칙

구슬을 직접 새로 그리더라도 참고할 만한 설계 기준입니다.

1. **전부 민트가 되는 것은 "확인했다"는 주장입니다.** 그래서 `progress`가 1이어도 민트는 60%에서 멈추고, `state="verified"`일 때만 가득 찹니다. 구슬은 검증을 하지 않습니다. 서비스가 확인한 결과를 보여 줄 뿐입니다.
2. **쉬는 구슬이 확인된 구슬처럼 보이면 안 됩니다.** 브랜드 색이 무엇이든 '확인됨' 색은 확인된 답에만 써 주세요. `checkTheme`이 이것을 검사합니다.
3. **노랑과 빨강은 뜻이 다릅니다.** 노랑은 답이 있으니 직접 확인하라는 뜻이고, 빨강은 답이 끊겼으니 다시 시도하라는 뜻입니다.
4. **색에만 기대지 않습니다.** 주의는 속이 비고 오류는 멈추지만, 옆에 상태를 글로도 적어 주세요.
5. **튀지 않게 움직입니다.** 미끄러지듯 가서 멈춥니다. 읽는 사람의 눈을 끌려고 통통 튀지 않습니다.
6. **숨은 고르고 튀지 않습니다.** 숨 사이에 멈추거나 근거를 찾을 때 갑자기 커지면 심장박동처럼 보입니다. 크기는 느린 물결 하나만 따라갑니다.
7. **작을수록 깊게 숨 쉽니다.** 6% 변화는 100px에서는 보이고 20px에서는 보이지 않습니다.

## 라이선스

[MIT](LICENSE)
