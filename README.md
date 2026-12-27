# 뭐 먹을래?

현재 위치 주변 식당을 도보 시간 기준으로 둘러보고, 오늘 뭐 먹을지 골라 주는 웹 · 안드로이드 앱입니다.
**React + TypeScript + Vite + Tailwind CSS**로 만들었고, **Capacitor**로 Android 앱을 감쌉니다.

> **음식 사진 안내**
> **음식 사진은 메뉴 이해를 돕기 위한 AI 생성 유사 사진입니다.** 실제 음식점의 메뉴를 촬영한 사진이 아니며, 실제 판매 메뉴·가격·양과 다를 수 있습니다.
> 사진은 메뉴마다 다양한 음식점 분위기와 촬영 각도로 생성한 v2 61종이며, 생성 방식과 61종 목록은 [`docs/FOOD_PHOTO_CREDITS.md`](docs/FOOD_PHOTO_CREDITS.md)에 정리해 두었습니다.

## 주요 기능

- **홈 — 가까운 순 리스트:** 현재 위치(GPS) 기준 하버사인 거리와 도보 시간(67m/분)으로 가까운 순으로 보여 줍니다. 10분(700m) / 20분(1.4km) / 30분(2.0km) 도보 반경을 전환하고, 카테고리 칩(전체 · 가성비 · 매콤한 · 혼밥 · 해장 · 고기/구이 · 면/파스타 · 회/초밥 · 데이트 · 야식/회식 · 세계음식)으로 걸러 볼 수 있습니다.
- **릴스 — 세로 스와이프:** 세로 스냅 스크롤로 식당 사진을 넘겨 보고, 더블탭으로 KEEP(보관함)에 담습니다.
- **밸런스 게임 · 룰렛:** 큰 갈래 → 스타일 VS(면 vs 밥, 국물·찌개 vs 구이·볶음, 매콤 vs 담백, 가볍게 vs 든든하게) → 가격대 순으로 후보를 좁힌 뒤 룰렛을 돌려 오늘의 한 곳을 정합니다. 대상은 `전체 주변` / `내 KEEP` / `밸런스 결과` 중에서 고릅니다.
- **OS 라이트/다크 자동 연동:** 시스템 `prefers-color-scheme`에 맞춰 라이트·다크 UI가 자동으로 바뀌고, Android 상태바와 스플래시도 같은 색으로 맞춥니다.
- **GPS · 키워드 위치 검색:** 앱을 열면 현재 위치를 먼저 측정합니다. 위치 배지에서 `현재 위치로 재설정`하거나 역·동네·주소(예: 창동역)를 검색해 기준 위치를 바꿀 수 있고, 최근 검색한 위치는 최대 5개까지 저장합니다.
- **61종 음식 사진 매칭:** 메뉴마다 서로 다른 음식점 분위기와 촬영 각도로 생성한 61종 메뉴 사진(김치찌개 · 짜장면 · 초밥 · 마라탕 · 호두과자 등)을 가게 이름과 카테고리 키워드로 골라 보여 줍니다.
- **가게 상세 시트:** 확인된 정보만 보여 주고(없는 값은 숨김), AI 생성 고지 아래 전체 폭 `네이버 지도에서 보기` 버튼 하나로 이어 주며 버튼 아래에 `메뉴·가격 · 영업시간/브레이크타임 · 영수증 리뷰 · 실제 사진 · 길찾기 확인 가능` 안내를 1줄 표시합니다.
- **카카오 로컬 API 연동(선택):** REST API 키를 넣으면 주변 음식점(`FD6`)을 실시간으로 불러옵니다. 키가 없거나 호출이 실패하면 의정부역 주변 샘플 데이터 18곳으로 동작합니다.
- **Android 앱:** Capacitor 기반 Android 프로젝트(`android/`)를 함께 담았습니다.

## 로컬 실행 · 빌드

Node.js 18 이상(권장 20 LTS 이상)이 필요합니다.

```bash
npm install            # 의존성 설치
npm run dev            # 개발 서버 실행 (Vite)
npm run build          # 타입 검사(tsc -b) + 프로덕션 빌드 (dist/)
npm run preview        # 빌드 결과 미리보기
npm run check:secrets  # 비밀값·금지 파일 자동 점검
```

### 카카오 로컬 API 키 설정

카카오 REST API 키가 없어도 앱은 샘플 데이터로 그대로 동작합니다.

1. [Kakao Developers](https://developers.kakao.com)에서 앱을 만들고 **카카오맵(로컬) API**를 사용 설정한 뒤 **REST API 키**를 발급받습니다.
2. 프로젝트 루트에서 `.env.example`을 `.env`로 복사하고 본인의 카카오 REST API 키를 넣습니다.

   ```bash
   cp .env.example .env
   # .env
   VITE_KAKAO_REST_API_KEY=발급받은_REST_API_키
   ```

3. `npm run build`로 다시 빌드하면 현재 위치 주변의 실제 음식점을 불러옵니다.

- `.env`는 `.gitignore` 대상입니다. 실제 키는 커밋하거나 공유하지 마세요.
- `VITE_` 환경변수는 빌드 시점에 번들에 포함되므로, 키가 들어간 빌드 산출물이나 APK는 공개하지 마세요.
- 호출이 실패(401 · 429 · 네트워크 · 시간 초과)하면 앱은 샘플 데이터로 자동 대체하고 홈 상단 배지에 사유를 표시합니다.

### Android 빌드

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

Android SDK와 JDK 17 이상이 필요합니다. 서명키(`*.jks`, `*.keystore`)와 빌드 산출물(`*.apk`, `*.aab`, `android/app/build/`, `android/build/`, `android/app/src/main/assets/public/`)은 `.gitignore`로 제외되어 있습니다.

## 폴더 구조

```text
src/
├── data/restaurants.ts   # 샘플 식당 18곳 (의정부역 주변)
├── types/                # Restaurant, Category, FilterState 등 타입
├── hooks/                # 탭 스와이프(슬라이드 페이저) 훅
├── utils/                # 거리·필터·저장(localStorage)·밸런스·외부 링크·카카오 로컬 API·음식 사진 매칭·위치 결정
├── components/           # 카드·모달·상세 시트·룰렛·스플래시·음식 사진 컴포넌트
├── pages/                # HomePage · ReelsPage · GamePage
└── App.tsx               # 3페이지 슬라이드 트랙·전역 상태
public/
├── food/                 # AI 생성 유사 음식 사진 61종 (640×480 JPEG)
└── *.png                 # 앱 아이콘·파비콘
android/                  # Capacitor Android 프로젝트
docs/FOOD_PHOTO_CREDITS.md   # 음식 사진 AI 생성 안내·목록
scripts/check-secrets.mjs    # 비밀값·금지 파일 자동 점검
```
