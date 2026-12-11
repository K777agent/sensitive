# 감도 찾기 도구 — SPEC

> 기능 요구사항이 바뀌면 이 문서를 먼저 고친다. 바뀐 내용은 맨 아래 **변경 이력**에 남긴다.

## 1. 목표

- **FPS**: 사용자가 인게임에서 두 감도를 번갈아 비교하며 맞는 감도를 찾는다 (PSA 이진 탐색). 찾은 감도를 다른 FPS 게임 감도로 바꿔 준다 (cm/360 기준, 4장).
- **AOS**: 게임 안 감도 공식이 알려져 있지 않으므로 게임 감도 대신 **마우스 DPI**를 찾는다. 웹 앱 안의 **카이팅 연습**과 **에임 연습(aim booster)** 으로 두 DPI 후보를 비교하며 PSA를 진행한다 (5장).
- 장르가 다른 게임 사이(FPS ↔ AOS)의 변환은 하지 않는다. AOS 게임끼리의 감도 변환도 하지 않는다 (AOS 결과는 게임과 무관한 DPI 하나).

## 2. 용어

| 용어 | 뜻 |
|---|---|
| 장르 | `fps` 또는 `aos` |
| 탐색 대상 | PSA가 찾는 값. FPS는 게임 안 감도(sens), AOS는 DPI |
| sens | 게임 안의 감도 값 |
| DPI | 마우스 1인치 이동당 카운트 수 |
| 실제 DPI | 사용자의 마우스에 지금 설정된 DPI |
| 후보 DPI | AOS PSA가 비교 중인 DPI 값 (low / high) |
| yaw | (FPS) 감도 1.0일 때 1카운트당 회전 각도(도). 게임마다 고정값 |
| cm/360 | (FPS) 시점을 한 바퀴(360°) 돌리는 데 필요한 마우스 이동 거리(cm) |
| cm/화면폭 | (AOS) 커서가 화면 왼쪽 끝에서 오른쪽 끝까지 가는 데 필요한 마우스 이동 거리(cm) |
| 드릴 | 웹 앱 안의 연습 과제. 카이팅 드릴, 에임 드릴 두 종류 |

## 3. PSA 이진 탐색 알고리즘

장르와 무관하게 "탐색 대상" 값 하나를 찾는다.

### 3.1 입력

| 이름 | 기본값 | 조건 |
|---|---|---|
| `base` | — (필수) | 현재 값 (FPS: 현재 감도, AOS: 실제 DPI), `> 0` |
| `spread` | `0.5` | 시작 범위 비율, `0 < spread < 1` |
| `rounds` | `7` | 비교 횟수, `≥ 1` |
| `min` | 없음 (선택) | 탐색 하한. 주면 `low ← max(low, min을 step 단위로 올림)`. `min`이 시작 high 이상이면 오류 |
| `step` | 탐색 대상별 | 실제로 설정할 수 있는 최소 단위. FPS는 게임별(예: 0.001), AOS는 마우스 DPI 조절 단위 (5.1) |

### 3.2 절차

```
low  ← base × (1 − spread)
high ← base × (1 + spread)

반복 rounds 번:
    사용자가 low 와 high 를 각각 테스트한다
        (FPS: 인게임에서 / AOS: 웹 앱의 드릴에서, 5장)
    mid ← (low + high) / 2
    더 나은 쪽이 low  이면  high ← mid
    더 나은 쪽이 high 이면  low  ← mid
    (선택 직전의 low, high, 선택을 history 에 기록)

    snap(low, step) == snap(high, step) 이면 조기 종료

결과 ← snap((low + high) / 2, step)

snap(x, step) = round(x / step) × step
```

- 매 라운드 구간 폭이 절반이 된다. 라운드 `n`이 끝난 뒤 폭 = `2 × spread × base / 2ⁿ`.
  - 기본값(±50%, 7라운드)이면 최종 폭은 `base / 128` ≈ base의 0.8%.
- 화면에 보여주고 테스트에 쓰는 low / high는 `snap`한 값이다 (사용자가 실제로 설정할 수 있는 값). 내부 상태는 반올림하지 않는다.
- **조기 종료**: `snap`한 low와 high가 같아지면 더 비교할 의미가 없으므로 끝낸다.
- **되돌리기(undo)**: history 에서 마지막 기록을 꺼내 low, high 를 그 값으로 복원한다.
- 라운드가 남아 있어도 현재 추정치를 언제든 볼 수 있다.
- 종료된 뒤의 선택 입력은 오류로 처리한다.

### 3.3 예시 (base = 2.0)

| 라운드 | low | high | 선택 |
|---|---|---|---|
| 1 | 1.000 | 3.000 | low |
| 2 | 1.000 | 2.000 | high |
| 3 | 1.500 | 2.000 | low |
| … | | | |

## 4. FPS 감도 변환 수식

### 4.1 공통 수식

```
도/카운트   = yaw × sens
inch/360   = 360 / (yaw × sens × DPI)
cm/360     = 360 / (yaw × sens × DPI) × 2.54

cm/360 → sens :  sens = 360 × 2.54 / (yaw × cm360 × DPI)

게임 A → 게임 B (같은 cm/360 유지):
    sens_B = sens_A × (yaw_A / yaw_B) × (DPI_A / DPI_B)
```

- DPI를 바꾸지 않으면 `DPI_A / DPI_B = 1`.
- 입력값(sens, DPI, cm/360)은 모두 `> 0`이어야 한다.
- 줌/ADS 배율, FOV에 따른 감도 보정은 범위 밖이다.

### 4.2 검산 예시 (800 DPI)

- CS2 sens 2.0 → cm/360 = 360 / (0.022 × 2.0 × 800) × 2.54 ≈ **25.98 cm**
- 같은 cm/360의 Valorant 감도 = 2.0 × 0.022 / 0.07 ≈ **0.6286**
- 같은 cm/360의 Overwatch 2 감도 = 2.0 × 0.022 / 0.0066 ≈ **6.667**

## 5. AOS: 드릴로 DPI 찾기

### 5.1 전제

- 결과 DPI는 다음 조건에서 쓴다고 가정하고, 시작 화면에 안내한다.
  - "포인터 정확도 향상" **꺼짐** (브라우저에서 알아낼 수 없으므로 안내만 한다)
  - 게임 안 커서 감도는 기본값 또는 지금 값에서 바꾸지 않음
  - 드릴을 게임과 **같은 모니터**에서 진행 (드릴은 항상 전체 화면, 5.1b)
- 이 조건에서는 드릴의 커서가 게임 커서와 같은 속도로 움직이므로, 드릴에서 편한 DPI = 게임에서 편한 DPI로 본다. 게임별 보정은 하지 않는다.
- **마우스 DPI는 웹사이트가 직접 바꿀 수 없다** (브라우저는 마우스 하드웨어 설정에 접근하지 못하고, 제조사 소프트웨어만 가능). 그래서 비교 중의 DPI 변경은 가상 커서로 **자동으로** 흉내 내고(5.2), 사용자는 마지막에 결과 DPI 하나만 직접 설정한다.

### 5.1b 시작 설정

| 항목 | 입력 방식 | 쓰는 곳 |
|---|---|---|
| 지금 마우스 DPI | 사용자 입력 (필수) | PSA `base`, 가상 커서 배율 |
| DPI 조절 단위 | 사용자 입력 (기본값 5.1a) | PSA `step` |
| Windows 포인터 속도 (1~11칸) | 사용자 입력 (기본 6) | 가상 커서 배율 (5.2) |
| 드릴 종류, 제한 시간 | 사용자 입력 (기본: 둘 다, 30초) | 5.3 |
| 마우스패드 가로 폭(cm) | 사용자 입력 (선택) | 최소 DPI (아래) |
| 화면 해상도 | **자동** (전체 화면 캔버스 크기 = 화면 실제 픽셀) | 드릴 영역, cm/화면폭 |
| 모니터 물리 크기(인치) | **묻지 않음** — 커서 이동은 픽셀 단위라 결과에 영향 없음 | — |

- **마우스패드 폭 → 최소 DPI**: 커서가 화면 끝에서 끝까지 가는 거리가 패드 폭보다 길면 쓸 수 없는 DPI다. 패드 폭을 넣으면 `최소 DPI = 화면가로픽셀 × 2.54 / (패드폭cm × M_os)`를 구해 PSA의 `min`으로 넘긴다 (3.1). 예: 1920px, 패드 40cm, 포인터 속도 6칸 → 약 122 DPI.
- **전체 화면**: 드릴 시작 버튼을 누르면 드릴 영역을 전체 화면으로 바꾼 뒤 Pointer Lock을 건다. 전체 화면이 풀리면(Esc) 잠금도 풀리므로 일시정지한다.

Windows 포인터 속도 배율 `M_os` ("포인터 정확도 향상" 꺼짐 기준):

| 칸 | 1 | 2 | 3 | 4 | 5 | 6 (기본) | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `M_os` | 1/32 | 1/16 | 1/4 | 1/2 | 3/4 | 1 | 1.5 | 2 | 2.5 | 3 | 3.5 |

### 5.1a 현재 DPI에서 시작해 위아래로 좁혀 가기

- 시작 화면에서 **지금 쓰는 마우스 DPI**(실제 DPI)와 **마우스의 DPI 조절 단위**(`step`)를 묻는다.
  - `step` 기본값: 실제 DPI가 50의 배수면 50, 아니면 10. 사용자가 바꿀 수 있다 (예: 1 단위로 조절되는 마우스).
- 실제 DPI를 PSA의 `base`로 써서, 그보다 낮은 값(low)과 높은 값(high)을 비교하며 범위를 좁힌다.
- 비교 중에는 마우스 DPI를 바꾸지 않는다 (가상 커서가 후보 DPI를 흉내 냄, 5.2). 마지막에 결과 DPI 하나만 마우스 소프트웨어에서 설정하면 된다.

예시 (실제 DPI 820, `step` 10, spread 0.5):

| 라운드 | low | high | 선택 |
|---|---|---|---|
| 1 | 410 | 1230 | high |
| 2 | 820 | 1230 | low |
| 3 | 820 | 1030 | high |
| 4 | 920 | 1030 | … |

### 5.2 후보 DPI 흉내 내기 (가상 커서)

라운드마다 마우스 소프트웨어에서 DPI를 바꾸게 하면 번거로우므로, 드릴은 **가상 커서**로 후보 DPI를 흉내 낸다.

```
드릴 시작 시 Pointer Lock 요청 (가능하면 unadjustedMovement: true → OS 가속·포인터 속도 영향 제거)
마우스 이동 이벤트마다:
    배율 = 후보 DPI × M_os / 실제 DPI
    가상커서.x += movementX × 배율
    가상커서.y += movementY × 배율
    가상커서를 드릴 영역 안으로 제한
```

- `unadjustedMovement`는 OS 포인터 속도를 거치지 않은 값을 주므로, 게임에서처럼 포인터 속도가 적용된 느낌을 내려고 `M_os`를 곱한다. PSA는 **마우스에 설정할 DPI 단위**로 진행하므로 결과를 그대로 마우스에 넣으면 된다.
- 커서 위치는 실수로 유지한다 (후보 DPI가 실제보다 낮아도 움직임이 끊기지 않도록).
- `unadjustedMovement`를 지원하지 않는 브라우저에서는 **수동 모드**로 바꾼다: 라운드마다 "마우스 DPI를 X로 바꾸세요"라고 안내하고, 배율 1.0으로 진행한다 (이 경우 브라우저가 이미 포인터 속도를 적용한 값을 준다).
- Esc 등으로 Pointer Lock이 풀리면 드릴을 일시정지하고, 그 시도는 점수에서 뺀다.

### 5.3 드릴

두 드릴 모두 **라운드마다 같은 시드**로 과제를 만들어 low와 high가 같은 조건에서 비교되게 한다. 한 라운드 = low로 드릴 1회 + high로 드릴 1회 (순서는 무작위로 섞어 순서 효과를 줄인다).

**카이팅 드릴** — 공격과 이동을 번갈아 하는 연습
- 화면에 내 캐릭터(원)와 나를 쫓아오는 적 여러 개가 있다.
- 우클릭: 그 위치로 이동. 좌클릭(적 위): 사거리 안이면 공격, 밖이면 사거리까지 다가간 뒤 공격. **클릭 1번 = 공격 1번**이고, 공격 후에는 다시 명령해야 한다.
- 공격 후에는 공격 쿨다운이 있고, 그 사이 이동해 적과 거리를 벌려야 맞지 않는다. 사거리 안에서 쿨다운이 남아 있으면 제자리에서 기다린다.
- 적은 플레이어 쪽으로 직진하고, 닿으면 피해를 준다 (같은 적은 일정 간격마다 한 번). 처치하면 화면 가장자리에 새 적이 생겨 적 수가 유지된다.
- 기본값: 플레이어 속도 320px/s, 사거리 190px, 쿨다운 850ms, 적 3마리·속도 130px/s·체력 3, 접촉 피해 10 (간격 600ms). 해 보고 조정한다.
- 제한 시간: 30초 (확정, 설정에서 바꿀 수 있음).
- 측정: 적중한 공격 수, 처치 수, 받은 피해, 잘못 누른 좌클릭 수(적이 아닌 곳).
- 시뮬레이션은 16ms 단위로 나눠 계산해 프레임률이 달라도 결과가 크게 흔들리지 않게 한다.

**에임 드릴 (aim booster)** — 정확한 클릭 연습
- 일정 간격으로 원형 표적이 무작위 위치·크기로 나타나, 수명 동안 **처음부터 천천히(일정한 속도로)** 줄어들며 사라진다.
- 표적 크기는 **화면 높이에 대한 비율**로 정한다 (해상도·디스플레이 배율이 달라도 보이는 크기가 같도록).
- 좌클릭으로 맞히면 점수. 놓치거나 빗나가면 실패.
- 제한 시간: 30초 (확정, 설정에서 바꿀 수 있음).
- 표적이 겹치면 가장 나중에 나온 표적이 맞은 것으로 본다.
- 기본값: 800ms마다 생성, 수명 2.0초(나타난 순간부터 0까지 일정하게 줄어듦), 반지름 화면 높이의 2.5~4.5% (1080p에서 약 27~49px). `/dev`에서 조절해 보고 확정한다.
- 측정: 적중 수, 빗나간 클릭 수, 놓친(만료된) 표적 수, 적중률 = 적중 / (적중 + 빗나감 + 만료), 표적 등장부터 클릭까지 평균 시간.
- 기존 에임 트레이너의 화면·디자인을 따라 하지 않고 자체 디자인으로 만든다.

### 5.4 점수와 선택

```
카이팅 점수 = 적중 × 10 − 받은 피해 − 잘못 누른 클릭 × 2
에임 점수   = 적중 × 10 × 적중률 − 평균 반응시간(초) × 5
라운드 점수 = 사용하는 드릴의 점수 (둘 다 하면 합)
```

- 계수는 처음 정한 값이며, 실제로 해 보고 조정한다 (바꾸면 이 표와 변경 이력을 고친다).
- 라운드가 끝나면 low와 high의 점수를 나란히 보여주고 점수가 높은 쪽을 **추천**한다. 점수가 같으면 추천하지 않는다. 최종 선택은 사용자가 한다 (느낌으로 다른 쪽을 골라도 된다).
- 드릴 선택: 카이팅만 / 에임만 / 둘 다 (기본: 둘 다).

### 5.5 결과

- 최종 DPI (`step` 단위로 맞춘 값)와, 실제 DPI 대비 변화량 (예: 820 → 970, +150).
- 참고값: cm/화면폭 = `화면가로픽셀 / (DPI × M_os) × 2.54`. 화면 가로 픽셀은 전체 화면 캔버스 크기(= `screen.width × devicePixelRatio`)로 자동으로 읽는다.

### 5.6 프레임 측정

- 브라우저는 모니터 주사율에 맞춰 그리므로(60Hz → 60fps, 144Hz → 144fps), 기준은 고정 60fps가 아니라 **모니터 주사율 유지**다.
- 드릴 중 매 프레임 간격(ms)을 기록해 다음을 구한다 (`core/drill/frames.ts`):
  - 주사율 간격 = 프레임 간격의 중앙값, 평균 FPS = 1000 / 평균 간격
  - 1% low FPS = 1000 / (가장 느린 1% 프레임 간격, 99번째 백분위)
  - 최장 프레임(ms), **끊긴 프레임** = 간격이 주사율 간격의 1.5배를 넘은 프레임 수
- **통과 기준**: 끊긴 프레임이 전체의 1% 이하이고, 1% low FPS가 주사율의 90% 이상.
- 일시정지 후 다시 시작한 첫 프레임은 빼고 잰다. 시뮬레이션은 프레임과 무관하게 시간 기준으로 계산하므로 FPS가 떨어져도 점수 규칙은 같다 (조작감만 영향).
- `/dev`: 드릴 중 화면 구석에 최근 1초 FPS와 끊긴 프레임 수를 보여주고, 드릴이 끝나면 위 값과 통과 여부를 결과에 남긴다.

## 6. 지원 게임

게임 데이터는 `id`, `이름`, `장르`를 가지고, FPS는 `yaw`와 감도 `step`을 가진다. **출처가 확인된 값만 확정으로 표시**하고, 확인 필요인 값은 확인 전까지 변환에 쓰지 않는다.

### 6.1 FPS (6개)

| id | 게임 | yaw (도/카운트) | CS2 감도와의 관계 | 상태 |
|---|---|---|---|---|
| `cs2` | Counter-Strike 2 | 0.022 | 기준 | 확정 |
| `valorant` | Valorant | 0.07 | CS2 ÷ 3.181818 | 확정 |
| `overwatch2` | Overwatch 2 | 0.0066 | CS2 × 3.333333 | 확정 |
| `apex` | Apex Legends | 0.022 | CS2와 같음 | 확정 |
| `r6siege` | Rainbow Six Siege | 0.00572958 × (MouseSensitivityMultiplierUnit / 0.02) | CS2 × 약 3.84 (배율 기본값 0.02일 때) | 확정 (커뮤니티 공통값) |
| `cod` | Call of Duty (Warzone, MW2019 이후, Black Ops 6 등) | 0.0066 | CS2 × 3.333333 | 확정 (커뮤니티 공통값) |

- Rainbow Six Siege는 설정 파일 `GameSettings.ini`의 배율(`MouseSensitivityMultiplierUnit`)도 입력받는다. 기본값 0.02. 0.00572958은 이 기본값 기준이다.
- Call of Duty는 최신 작품들이 같은 감도 체계를 쓰므로 하나로 묶는다. 지향 사격(ADS) 감도는 범위 밖.
- **출처**: R6 yaw와 CoD yaw 모두 여러 독립 변환 사이트가 같은 값을 쓴다 (2026-12-12 확인). Ubisoft·Activision 공식 문서는 찾지 못했다. 참고: [senslab.pro R6](https://senslab.pro/sensitivity/r6siege), [convertsens.com R6](https://www.convertsens.com/r6), [sensiconverter.com R6](https://sensiconverter.com/mouse-sensitivity-converter/rainbow-six-siege/), [sensconverter.app CoD](https://sensconverter.app/cod-sensitivity-converter/), [senslab.pro Warzone→CS2](https://senslab.pro/sensitivity/warzone-to-cs2)

### 6.2 AOS (3개)

| id | 게임 |
|---|---|
| `lol` | 리그 오브 레전드 |
| `dota2` | 도타 2 |
| `eternalreturn` | 이터널 리턴 |

- AOS는 세 게임 모두 같은 방식(5장)으로 DPI를 찾는다. 게임 선택은 결과 화면의 안내 문구(게임 안 감도를 바꾸지 말라는 설정 위치 안내 등)에만 쓴다.

## 7. 웹 앱 아키텍처

### 7.1 형태와 기술 스택

- **Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4**.
- 테스트는 **Vitest** (`npm test`, 파일 저장 시 자동 실행은 `npm run test:watch`).
- 개발 환경: **Node 22 이상** (`package.json`의 `engines`, `.nvmrc`). Vitest 최신판이 Node 22 이상을 요구한다.
- 서버 기능이 필요 없으므로 **정적 내보내기**(`output: 'export'`)로 빌드한다. API 라우트·서버 액션은 쓰지 않는다.
- 상태·입력이 있는 화면은 클라이언트 컴포넌트(`'use client'`)로 만든다. 레이아웃 등 나머지는 서버 컴포넌트로 둔다.
- 드릴은 `<canvas>` + `requestAnimationFrame`으로 그린다. 게임 엔진 등 추가 라이브러리는 쓰지 않는다.
- **작업 분담**: 화면(UI/UX, `app/` 페이지 디자인과 `components/`)은 **Antigravity**로 따로 만든다. 이 저장소에서 먼저 만드는 것은 화면 없이 쓸 수 있는 부분 — `core/`, `storage/`, `hooks/` — 과 프로젝트 뼈대다. UI는 7.6의 API만 써서 붙인다.

### 7.2 계층

```
┌────────────────────────────────────────────┐
│ app/         라우트 (페이지·레이아웃)         │
│ components/  화면 조각 (React + Tailwind)     │  입력 받기, 결과 보여주기, 드릴 그리기
├────────────────────────────────────────────┤
│ hooks/       usePsaSession, usePointerLock  │  core 상태 + 브라우저 API 연결
├──────────────────────┬─────────────────────┤
│ core/ (순수 TS)       │ storage/            │
│  psa  fps  games     │  localStorage 저장   │
│  validate            │  (스키마 버전 포함)   │
│  drill/ (시뮬레이션)  │                     │
└──────────────────────┴─────────────────────┘
```

- **core/** 는 DOM·React·Next.js를 모른다. 입력 → 출력만 있는 순수 함수라 단위 테스트로 전부 검증한다.
- PSA 상태는 **불변 객체 + 리듀서**: `createSession(input) → state`, `choose(state, 'low'|'high') → state`, `undo(state) → state`, `result(state) → number`.
- **드릴 시뮬레이션도 core에 둔다**: `step(state, 입력, dt) → state` 형태의 순수 함수(이동, 쿨다운, 충돌, 점수). 시드 난수 생성기로 과제를 만든다. 컴포넌트는 입력을 모아 `step`을 부르고 결과를 그리기만 한다. 그래서 "같은 시드 → 같은 과제", 점수 계산을 테스트할 수 있다.

### 7.3 라우트와 화면 흐름

| 경로 | 화면 |
|---|---|
| `/` | 감도 찾기 (장르 선택 후 FPS / AOS 흐름) |
| `/convert` | FPS 감도 변환 |
| `/dev` | **임시 시험 페이지** (로직 확인용, UI 완성 후 삭제). 드릴 단독 실행, PSA 훅, FPS 변환을 꾸밈 없이 시험한다. 검색 노출 막음(noindex) |

```
/ (FPS):  SetupForm ──▶ CompareRound ×rounds ──▶ ResultView
          (게임, 감도,     (low/high 감도 크게 표시,     (최종 감도, cm/360,
           DPI, ...)       "low가 낫다"/"high가 낫다",    다른 FPS 게임 환산)
                           되돌리기, 진행률)

/ (AOS):  SetupForm ──▶ DrillRound ×rounds ──────────▶ ResultView
          (게임, 실제 DPI,  (low 드릴 → high 드릴,       (최종 DPI, cm/화면폭,
           드릴 종류,        점수 비교·추천, 사용자 선택,   설정 조건 안내)
           제한 시간)        되돌리기, 진행률)

/convert: ConverterView (FPS 게임 A·감도·DPI → FPS 게임 B·DPI → 감도)
```

- 게임 선택은 **장르를 먼저 고르고** 그 장르의 게임만 보여준다.
- FPS CompareRound는 사용자가 게임과 브라우저를 오가므로 값을 크게 표시하고, 단축키(`1` = low, `2` = high, `Z` = 되돌리기)를 둔다. AOS 드릴 중에는 클릭을 드릴이 쓰므로 단축키를 끈다.

### 7.4 진행 중 세션 복구

- PSA 상태를 매 선택마다 `localStorage`에 저장해, 새로고침·탭 종료 후에도 이어서 할 수 있게 한다. 드릴 진행 중의 상태는 저장하지 않는다 (그 라운드는 처음부터 다시).
- `localStorage`는 클라이언트에서만, 첫 렌더 후 읽는다.
- 저장 형식에 `version` 필드를 둔다. 버전이 다르거나 파싱에 실패하면 저장값을 버리고 새로 시작한다.
- 세션 완료 후 "다시 시작"을 누르면 저장값을 지운다.

### 7.5 숫자 표시

- 내부 계산은 반올림 없이 하고, 화면 표시와 테스트할 값만 `step`으로 맞춘다.
- FPS 감도 `step`은 게임별 (기본 0.001). AOS DPI `step`은 사용자 입력 (5.1a). cm/360, cm/화면폭은 소수 2자리.

### 7.6 UI가 쓰는 API

화면(Antigravity)은 아래만 가져다 쓴다. 모두 `@/` = `src/` 기준.

**게임 목록** — `@/core/games`
- `FPS_GAMES`, `AOS_GAMES`, `gamesByGenre(genre)`, `getGame(id)`, `getFpsGame(id)`
- FPS 게임: `{ id, name, genre, yaw, step, multiplier? }` — `multiplier`가 있으면(R6) 배율 입력칸을 보여준다.

**FPS 변환** — `@/core/fps`
- `cmPer360({ gameId, sens, dpi, multiplier? })`
- `sensForCm360(gameId, cm360, dpi, multiplier?)`
- `convertSens(from, { gameId, dpi?, multiplier? })` — 같은 cm/360이 되는 감도
- `validateFpsSetting(setting)` — 오류 목록 (입력칸 옆 메시지용)

**AOS 보조** — `@/core/aos`
- `defaultDpiStep(dpi)`, `pointerSpeedMultiplier(칸)`, `POINTER_SPEED_MULTIPLIERS`, `cmPerScreenWidth(screenWidthPx, dpi, osMultiplier?)`, `minDpiForPad(screenWidthPx, padWidthCm, osMultiplier?)`

**입력 오류** — `@/core/validate`
- 계산 함수는 잘못된 입력에 `ValidationError`를 던진다. `error.errors`는 `{ field, message }[]`.

**PSA 세션** — `@/hooks/usePsaSession`
- `const s = usePsaSession()`
  - `s.status`: `"loading" | "idle" | "running" | "done"` (loading = 저장값 불러오는 중)
  - `s.setup`: 시작할 때 넘긴 설정 (`FpsSetup | AosSetup`, `@/storage/session`)
  - `s.pair`: 이번 라운드 `{ low, high }` (step에 맞춘 값), `s.round` / `s.rounds`, `s.estimate`(현재 추정치·최종 결과), `s.canUndo`, `s.history`
  - `s.start(setup, { base, step, spread?, rounds?, min? })` — 잘못된 입력이면 `ValidationError`
  - `s.choose("low" | "high")`, `s.undo()`, `s.reset()`
- 새로고침해도 진행 상태가 이어진다 (자동 저장·복구).
- FPS: `base` = 현재 감도, `step` = 게임의 `step`. AOS: `base` = 실제 DPI, `step` = 사용자가 고른 DPI 단위.
- `usePsaSession(storageKey?)` — 저장 위치. 기본 `sensitive.session`.

**AOS 자동 진행** — `@/hooks/useAosSession` (AOS는 이것만 쓰면 된다)
- `const a = useAosSession()` (저장 위치 기본 `sensitive.session.aos`)
  - `a.start({ gameId, actualDpi, step?, pointerSpeed?, drills?, durationMs?, padWidthCm?, screenWidthPx?, rounds? })` — 생략하면 기본값(5.1b). 화면 폭은 자동, 패드 폭을 주면 최소 DPI를 계산해 PSA `min`으로 넘긴다.
  - `a.task`: 지금 할 드릴 `{ index, total, candidate, candidateDpi, drill, seed, durationMs, actualDpi, osMultiplier }` — 이 값으로 드릴을 만들고 끝나면 `a.submit({ kind: "aim", aim })` 또는 `{ kind: "kiting", kiting }`
  - 라운드의 드릴이 다 끝나면 `a.roundComplete` = true, `a.scores`, `a.lowResult` / `a.highResult`, `a.recommendation` 표시 → `a.choose("low" | "high")`로 다음 라운드
  - `a.retryRound()` 이번 라운드 다시, `a.undo()` 이전 라운드로, `a.reset()` 처음부터
  - 끝나면 `a.status === "done"`, `a.result = { dpi, change, cmPerScreenWidth }`
  - 라운드 진행 상태는 저장하지 않는다 (새로고침 시 그 라운드를 처음부터).

**드릴** — `@/core/drill/*` (순수 함수, 화면은 그리기만)
- 에임 `aim.ts`: `createAim(seed)`, `aimTick(state, cfg, dtMs)`, `aimClick(state, cfg, {x, y})`, `targetRadius(target, timeMs, cfg)`, `aimFinished`, `aimResult`, `DEFAULT_AIM_CONFIG`
- 카이팅 `kiting.ts`: `createKiting(seed, cfg)`, `kitingTick`, `kitingMove`(우클릭), `kitingAttack`(좌클릭), `kitingFinished`, `kitingResult`, `DEFAULT_KITING_CONFIG`
- 설정 `cfg`는 `{ ...DEFAULT_*_CONFIG, width, height, durationMs }` (width/height = 캔버스 크기, durationMs = 설정의 제한 시간)
- 가상 커서 `cursor.ts`: `cursorScale(후보DPI, 실제DPI, mode, osMultiplier?)`, `moveCursor(pos, dx, dy, scale, bounds)`
- 점수 `score.ts`: `drillsFor(choice)`, `candidateOrder(seed, round)`(low/high 순서), `candidateScore`, `recommend(lowResult, highResult)` → `"low" | "high" | null`
- 라운드 진행기 `round.ts` (`useAosSession`이 씀): `createRound`, `currentTask`, `recordResult`, `roundComplete`, `roundScores`, `roundRecommendation`
- 라운드 시드 `rng.ts`: `roundSeed(seed, round)` — 같은 라운드의 low와 high는 이 시드로 같은 과제를 받는다.

**드릴용 훅**
- `usePointerLock(ref, onMove)` — `@/hooks/usePointerLock`. `request(fullscreenEl?)`는 클릭 핸들러 안에서 부르고 `"raw" | "manual"`을 돌려준다. `fullscreenEl`을 주면 그 요소를 전체 화면으로 만든다. `exit()`는 잠금만, `exitAll()`은 잠금과 전체 화면을 푼다. `locked`가 false가 되면 드릴을 일시정지한다.
- 전체 화면을 유지하려면 과제가 바뀌어도 **같은 캔버스·컨테이너를 계속 쓴다** (다시 만들면 전체 화면이 풀린다). `/dev`의 `DrillCanvas.tsx`가 예시다.
- `useAnimationFrame(callback(dtMs, rawDtMs), active)` — `@/hooks/useAnimationFrame`. 매 프레임 `aimTick`/`kitingTick`을 부를 때 쓴다. `dtMs`는 시뮬레이션용(최대 100ms로 자름), `rawDtMs`는 프레임 측정용 실제 간격.
- 프레임 측정 `@/core/drill/frames`: `summarizeFrames(간격목록)` → `{ frames, refreshFps, avgFps, low1Fps, maxFrameMs, dropped, ok }` (5.6), `recentFps(간격목록, windowMs?)`

드릴 화면 한 번의 흐름:

```
task = a.task
mode = await request(컨테이너)                  // 시작 버튼 클릭 시: 전체 화면 + 잠금
scale = cursorScale(task.candidateDpi, task.actualDpi, mode, task.osMultiplier)
state = createAim(task.seed)
onMove(dx, dy): cursor = moveCursor(cursor, dx, dy, scale, {width, height})
좌클릭: state = aimClick(state, cfg, cursor)
매 프레임: state = aimTick(state, cfg, dt); 그리기
aimFinished → a.submit({ kind: "aim", aim: aimResult(state) }) → a.task 가 다음 과제로 바뀜
a.roundComplete → a.scores·a.recommendation 표시 → 사용자 선택 → a.choose(pick)
```

## 8. 폴더 구조

```
sensitive/
├── SPEC.md
├── AGENTS.md                   # Next.js 가 만든 에이전트 안내
├── .nvmrc                      # Node 22
├── package.json                # scripts: dev, build, test, test:watch, typecheck, lint
├── next.config.ts              # output: 'export'
├── tsconfig.json
├── eslint.config.mjs
├── vitest.config.mts           # src/**/*.test.ts, @ → src
└── src/
    ├── app/                    # ← Antigravity 담당 (지금은 create-next-app 기본 화면)
    │   ├── layout.tsx
    │   ├── globals.css
    │   ├── page.tsx
    │   └── dev/                # 임시 시험 페이지 (폴더째 삭제하면 끝)
    │       ├── page.tsx
    │       ├── AosPanel.tsx    # AOS 자동 진행
    │       ├── DrillPanel.tsx  # 드릴 한 판 (수동)
    │       ├── DrillCanvas.tsx # 전체 화면 드릴 캔버스
    │       ├── PsaPanel.tsx    # usePsaSession
    │       ├── ConvertPanel.tsx
    │       └── fields.tsx
    ├── components/             # ← Antigravity 담당 (아직 없음)
    ├── core/                   # 순수 로직 (DOM·React 없음)
    │   ├── games.ts            # 6장 게임 목록
    │   ├── fps.ts              # 4장 수식
    │   ├── fps.test.ts         # fps + aos 테스트
    │   ├── aos.ts              # DPI step 기본값, cm/화면폭
    │   ├── psa.ts              # 3장 알고리즘 (리듀서, snap)
    │   ├── psa.test.ts
    │   ├── validate.ts         # 입력 검사 (core·UI 공용)
    │   └── drill/
    │       ├── rng.ts          # 시드 난수, 라운드 시드
    │       ├── cursor.ts       # 5.2 가상 커서
    │       ├── aim.ts          # 에임 드릴
    │       ├── kiting.ts       # 카이팅 드릴
    │       ├── score.ts        # 5.4 점수, 추천, 후보 순서
    │       ├── round.ts        # 라운드 진행기 (과제 순서, 결과 기록, 추천)
    │       ├── frames.ts       # 5.6 프레임 측정
    │       └── drill.test.ts
    ├── storage/
    │   ├── session.ts          # load / save / clear, 버전·모양 검사
    │   └── session.test.ts
    └── hooks/
        ├── usePsaSession.ts    # useReducer + 자동 저장·복구
        ├── useAosSession.ts    # AOS 자동 진행 (설정 → 라운드별 과제 → 추천 → 선택)
        ├── usePointerLock.ts   # Pointer Lock, raw/manual 판단
        └── useAnimationFrame.ts
```

## 9. 단계별 구현 계획

각 단계는 "완료 조건"을 만족해야 다음 단계로 넘어간다. 담당: **로직** = 이 저장소에서 먼저 만듦, **UI** = Antigravity.

| 단계 | 담당 | 내용 | 완료 조건 | 상태 |
|---|---|---|---|---|
| 0. 뼈대 | 로직 | create-next-app, 정적 내보내기, 테스트 러너 | `npm run build`가 `out/` 생성, `npm test` 통과 | 완료 |
| 1. 게임·FPS core | 로직 | `games.ts`, `fps.ts`, `aos.ts`, `validate.ts` | 4.2 검산 예시 일치, R6 배율 반영, 잘못된 입력은 오류 | 완료 (테스트) |
| 2. PSA core | 로직 | `psa.ts` | 3.3·5.1a 예시 재현, 폭 공식, 조기 종료, undo, 종료 후 choose 오류 | 완료 (테스트) |
| 3. 저장 | 로직 | `storage/session.ts` | 왕복 동일, 버전 불일치·깨진 값은 `null`, 저장소 오류 무시 | 완료 (테스트) |
| 4. 드릴 core | 로직 | `core/drill/` | 같은 시드 → 같은 과제, 커서 배율, 카이팅·에임 규칙, 점수 공식 | 완료 (테스트) |
| 5. 훅 | 로직 | `usePsaSession`, `usePointerLock`, `useAnimationFrame` | 타입 검사·린트 통과 | 완료 (브라우저 동작은 UI 붙인 뒤 확인) |
| 5b. AOS 자동 진행 로직 | 로직 | 라운드 진행기: 순서대로 low·high 드릴 → 결과 비교·추천 → 선택 → 다음 라운드를 자동으로 넘김 (훅 `useAosSession`), 전체 화면 + Pointer Lock, 포인터 속도 배율 | 테스트 + `/dev`에서 처음부터 끝까지 자동 진행 | 완료 (테스트, 브라우저 확인 필요) |
| 6. FPS 화면 | UI | 장르→게임 선택, 설정 → 비교 라운드 → 결과, `/convert` | 끝까지 진행, 새로고침 후 이어짐, 되돌리기, 4.2 예시 값이 화면에 나옴 | 대기 |
| 7. 드릴 화면 | UI | 에임·카이팅 캔버스 | Pointer Lock 해제 시 일시정지, 수동 모드 안내, 모니터 주사율 유지(5.6 기준) | 대기 |
| 8. AOS 흐름 | UI | 설정(실제 DPI·step) → 드릴 라운드 → 결과 | 조기 종료 포함 끝까지 진행, 점수 비교·추천, 결과 DPI와 변화량 | 대기 |
| 9. 마무리 | UI | 오류 메시지, 결과 복사, 모바일 안내 | 수동 점검 통과 | 대기 |
| 10. 배포 | — | `src/app/dev/` 삭제 후 공개 웹사이트 (`out/` 정적 파일 업로드) | 공개 URL에서 6·8단계 점검 재현 | 대기 |

## 10. 결정 필요

- FPS 게임별 감도 `step` 확인 (7.5).
- 5.4 점수 계수 — 실제로 해 본 뒤 조정.
- 배포할 호스팅 서비스와 도메인 (예: Vercel, Netlify, GitHub Pages). 정적 파일이라 어느 쪽이든 된다.

## 변경 이력

| 날짜 | 내용 |
|---|---|
| 2026-12-12 | 최초 작성: PSA 이진 탐색 알고리즘, cm/360 기반 게임별 감도 변환 수식(CS2, Apex, Valorant, Overwatch 2) |
| 2026-12-12 | 형태를 웹 앱으로 확정. 아키텍처(정적 SPA, core/storage/hooks/components 계층, 진행 중 세션 복구, 표시 반올림), 폴더 구조, 단계별 구현 계획, 결정 필요 항목 추가 |
| 2026-12-12 | 기술 스택 확정: Next.js(App Router, 정적 내보내기) + React + TypeScript + Tailwind CSS. 게임을 FPS 6개 / AOS 3개로 나눔. AOS용 cm/화면폭 변환 추가, 장르 간 변환 금지, PSA 조기 종료 규칙 추가. 라우트·폴더 구조를 Next.js 기준으로 변경 |
| 2026-12-12 | AOS는 게임 감도 공식 대신 **카이팅 드릴·에임 드릴(aim booster)로 DPI를 찾는 방식**으로 변경 (5장 전면 교체). AOS 게임 간 변환 공식(`M_game`) 삭제. 가상 커서(Pointer Lock)로 후보 DPI 흉내, 미지원 시 수동 모드. PSA 입력 `decimals`를 `step`으로 일반화(AOS DPI 50 단위). 드릴 core·화면 단계를 구현 계획에 추가. Apex Legends 유지 확정 |
| 2026-12-12 | R6 Siege(0.00572958, 배율 0.02 기준)·Call of Duty(0.0066) yaw를 검색으로 확인해 확정 (커뮤니티 공통값, 공식 문서 없음, 출처 6.1). AOS는 지금 쓰는 DPI를 물어 그 위아래 값으로 좁혀 가는 흐름을 명시(5.1a), DPI `step`을 사용자 입력으로 변경(기본: 50의 배수면 50, 아니면 10). 드릴 제한 시간 30초 확정. 배포 방식: 공개 웹사이트(정적 호스팅) |
| 2026-12-12 | 구현 시작. UI/UX는 Antigravity가 맡고 이 저장소는 로직(core·storage·hooks)을 먼저 만드는 것으로 분담(7.1). 테스트 러너를 Vitest → node:test + tsx로 변경(Node 20 호환·보안 경고). 드릴 세부 규칙·기본값 명시(5.3: 클릭 1번 = 공격 1번, 적중률 정의 등). UI가 쓰는 API(7.6) 추가. 폴더 구조를 실제 파일 기준으로 갱신, 구현 계획에 담당·상태 열 추가(0~5단계 완료) |
| 2026-12-12 | 개발 환경을 Node 22로 올리고 테스트 러너를 Vitest로 되돌림 (`npm test`, `npm run test:watch`). `engines`·`.nvmrc` 추가. git 저장소 생성 |
| 2026-12-12 | 임시 시험 페이지 `/dev` 추가 (드릴·PSA 훅·FPS 변환 시험용, 배포 전 삭제) |
| 2026-12-12 | AOS 시작 설정 정리(5.1b): 화면 해상도는 자동, 모니터 물리 크기는 묻지 않음, Windows 포인터 속도 입력 추가(가상 커서 배율에 반영). 드릴은 항상 전체 화면. 마우스 DPI는 웹에서 직접 못 바꾸므로 가상 커서로 자동 흉내임을 명시. AOS 라운드 자동 진행 로직(5b단계) 추가. 마우스패드 폭 기반 최소 DPI는 제안으로 10장에 추가 |
| 2026-12-12 | 마우스패드 폭 → 최소 DPI 확정(5.1b), PSA 입력에 `min` 추가(3.1). 5b 구현: 라운드 진행기 `round.ts`, `useAosSession`, 전체 화면 + Pointer Lock(`request(fullscreenEl)`), 포인터 속도 배율을 가상 커서에 반영. 저장 형식 v2(`cursorMode` 삭제 — 드릴 시작 때 판단, `pointerSpeed`·`padWidthCm` 추가), 저장 위치를 세션별로 지정 가능. `/dev`에 AOS 자동 진행 패널 추가 |
| 2026-12-12 | 에임 드릴 표적을 크고 여유 있게: 반지름을 화면 높이 비율(2.5~4.5%)로, 수명 1.6초 → 2.5초(앞 40% 최대 크기 유지), 생성 간격 0.65초 → 0.8초. `/dev`에 에임 조절 칸 추가 |
| 2026-12-12 | 에임 표적: 최대 크기 유지 구간을 없애고 처음부터 천천히 줄어들게 변경, 수명 2.5초 → 2.0초 |
| 2026-12-12 | 프레임 측정 추가(5.6): 기준을 "60fps"에서 "모니터 주사율 유지"로, 끊긴 프레임·1% low 정의와 통과 기준. `/dev` 드릴 화면에 FPS 표시와 결과 기록 |
