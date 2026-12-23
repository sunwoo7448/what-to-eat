# 음식 사진 출처 및 안내 (Food Photo Credits & AI Disclosure)

> **중요:** `public/food/*.jpg` **61종은 모두 AI가 생성한 유사 사진(AI-generated images)** 입니다.
> 실제 음식점 메뉴를 촬영한 사진이 아니며, **Wikimedia Commons 등에서 내려받은 실사 사진도 아닙니다.**
> (v1.1.17-test ~ v1.1.18-test에서 쓰던 Wikimedia Commons 실사 사진 39종은 v1.1.19-test에서 전량 교체되어 더 이상 번들에 포함되지 않습니다.)

## 1. 출처·생성 방식

- **생성 도구:** 이미지 생성 AI(`images` CLI, 텍스트→이미지)로 메뉴별 장면을 생성했습니다.
- **생성 스타일:** 메뉴 설명에 아래 공통 스타일 문장을 붙여 생성했습니다.
  > "Candid smartphone photograph taken at an everyday local Korean restaurant table, natural indoor overhead lighting, authentic matte textures, slight everyday imperfections, stainless steel water cup / tissue box / simple ceramic or melamine dish / worn wood or laminate table, unedited Naver Map customer review photo vibe. Shot from a seated diner angle, main dish centered, 4:3 landscape framing. No studio lighting, no artificial glossy AI sheen, no over-saturation, no text, no watermark, no people, no hands."
- **후처리:** 원본 PNG를 가운데 기준 4:3 크롭 후 **640×480 JPEG**로 리사이즈·압축했습니다. 글자·워터마크·사람·손이 없는지 눈으로 검수했습니다.
- **규격·용량:** 61장 전부 640×480 JPEG, 파일당 53,578 ~ 98,677 bytes, 총 **4,435,966 bytes (약 4.23 MiB)**.
- **파일명:** `src/utils/foodPhoto.ts`의 `FOOD_PHOTO_KEYS`(61종)와 1:1 대응합니다.

## 2. 용도와 앱 내 고지

- **용도:** 가게 이름·카테고리(대표 메뉴)에 맞는 **음식 이해를 돕기 위한 유사 사진**입니다. 실제 해당 가게의 음식 사진이 아니며, 실제 판매 메뉴·가격·양과 다를 수 있습니다.
- **앱 내 AI 생성 고지(사용자 필수 요구 반영):**
  - 홈 목록 상단 1줄: `사진은 음식 이해를 위한 AI 생성 유사 사진입니다.`
  - 상세 시트(DetailSheet): 사진 우하단 배지 `AI 생성 이미지` + 버튼 위 안내 1줄 `음식 이해를 위한 유사 사진이며, AI로 생성한 이미지입니다.`
  - 릴스(ReelsPage): 사진 상단 우측 배지 `AI 생성 · 유사 사진`
  - 밸런스 게임 카드·룰렛 결과 카드(GamePage · RouletteWheel): 작은 `AI 생성 · 유사 사진` 표시

## 3. 61종 목록 (파일명 · 대상 메뉴 · 생성 장면)

신규 22종은 `v1.1.19-test`에서 추가된 사진입니다(표의 `신규` 표시).

| 파일 | 대상 메뉴 | 생성 장면(요약) | 비고 |
|---|---|---|---|
| `korean.jpg` | 한식 (한상 차림) | 밥·국·반찬이 놓인 한식 상차림 | |
| `budae.jpg` | 부대찌개 | 햄·소시지·두부·라면이 든 빨간 국물 부대찌개 | |
| `bbq.jpg` | 고기구이 (삼겹살) | 불판 위 삼겹살·김치·양파·마늘 구이 | |
| `sushi.jpg` | 초밥 (스시) | 연어·광어·참치·새우 초밥 모둠 접시 | |
| `japanese.jpg` | 일식 정식 (테이식) | 생선구이·밥·미소국·반찬이 든 일식 정식 | |
| `chinese.jpg` | 중식 (중화요리) | 해물볶음·볶음밥·탕수육 소스가 놓인 중식 한 상 | |
| `bakery.jpg` | 베이커리 (빵) | 소금빵·크루아상·단팥빵이 든 베이커리 쟁반 | |
| `cafe.jpg` | 카페 (커피) | 아이스 아메리카노와 라떼 한 잔 | |
| `bunsik.jpg` | 분식 | 라볶이·순대·튀김·김밥이 놓인 분식 상 | |
| `chicken.jpg` | 숯불치킨 | **숯불에 구운 닭고기** 한 접시(무 절임 동반) | |
| `western.jpg` | 양식 (함박스테이크) | 함박스테이크·크림수프·샐러드·밥 플레이트 | |
| `burger.jpg` | 수제버거 | 참깨 번 버거와 감자튀김 쟁반 | |
| `buffet.jpg` | 뷔페 | 파스타·샐러드·볶음밥·잡채·튀김이 담긴 뷔페 접시 | |
| `dakgalbi.jpg` | 닭갈비 | 철판 위 고추장 닭갈비·채소·떡·고구마 | |
| `dakbal.jpg` | 닭발 | 불맛 닭발·주먹밥·계란찜 | |
| `samgyetang.jpg` | 삼계탕 | 뚝배기 삼계탕(영계·찹쌀·인삼) | |
| `gukbap.jpg` | 돼지국밥 | 뚝배기 돼지국밥·밥·깍두기·새우젓 | |
| `kalguksu.jpg` | 칼국수 | 바지락 칼국수 한 그릇과 김치 | |
| `naengmyeon.jpg` | 냉면 | 얼음 동치미 물냉면(오이·배·계란) | |
| `bibimbap.jpg` | 비빔밥 | 돌솥 비빔밥(나물·고추장·계란후라이) | |
| `jeyuk.jpg` | 제육볶음 | 철판 제육볶음·상추·마늘·쌈장 | |
| `bossam.jpg` | 보쌈 | 수육 보쌈·배추김치·무김치·마늘 | |
| `gopchang.jpg` | 곱창구이 | 불판 위 곱창·대창·부추무침 | |
| `galbi.jpg` | 갈비구이 | 숯불 석쇠 위 양념 돼지갈비 | |
| `donkatsu.jpg` | 돈가스 | 바삭한 등심 돈가스·양배추 샐러드·밥·미소국 | |
| `ramen.jpg` | 라멘 | 돈코츠 라멘(차슈·반숙 계란·김) | |
| `udon.jpg` | 우동 | 맑은 가케우동(유부·쪽파·미쓰바) | |
| `sashimi.jpg` | 회 (사시미) | 광어·우럭·연어 회 모둠과 초장·와사비 | |
| `malatang.jpg` | 마라탕 | 청경채·버섯·당면·두부피가 든 마라탕 | |
| `pho.jpg` | 쌀국수 (포) | 소고기 쌀국수(숙주·고수·라임) | |
| `pizza.jpg` | 피자 | 페퍼로니 콤비네이션 피자 한 판 | |
| `pasta.jpg` | 파스타 | 토마토·크림 파스타 한 접시 | |
| `salad.jpg` | 샐러드 | 닭가슴살·아보카도 샐러드 볼 | |
| `tteokbokki.jpg` | 떡볶이 | 떡볶이 한 접시 | |
| `gimbap.jpg` | 김밥 | 참치·야채 김밥 롤 슬라이스 | |
| `hodugwaja.jpg` | 호두과자 | 종이봉투에 담긴 갓 구운 호두과자 | |
| `cake.jpg` | 케이크 (딸기 생크림) | 딸기 생크림 케이크 조각 | |
| `bingsu.jpg` | 빙수 (인절미) | 인절미·팥·콩가루 빙수 | |
| `fried_chicken.jpg` | 후라이드·양념치킨 (일반 치킨) | 후라이드 반·양념 반 치킨과 무 절임 | **신규** |
| `dakgangjeong.jpg` | 닭강정 | 땅콩·떡이 든 닭강정 한 접시 | **신규** |
| `jjajang.jpg` | 짜장면 | 검은 춘장 짜장면·단무지·양파 | **신규** |
| `jjambbong.jpg` | 짬뽕 | 해물·오징어·홍합이 든 빨간 짬뽕 | **신규** |
| `tangsuyuk.jpg` | 탕수육 | 바삭한 탕수육과 따로 나온 새콤달콤 소스 | **신규** |
| `jokbal.jpg` | 족발 | 윤기 나는 편육 족발·새우젓·막국수 | **신규** |
| `kimchi_jjigae.jpg` | 김치찌개 | 뚝배기 김치찌개(두부·대파) | **신규** |
| `doenjang_jjigae.jpg` | 된장찌개 | 뚝배기 된장찌개(두부·애호박·버섯) | **신규** |
| `sundubu.jpg` | 순두부찌개 | 뚝배기 순두부찌개(조개·계란) | **신규** |
| `gamjatang.jpg` | 감자탕 | 뚝배기 감자탕(등뼈·우거지·감자·들깨가루) | **신규** |
| `seolleongtang.jpg` | 설렁탕·곰탕 | 뚝배기 뽀얀 설렁탕(사골 국물·소면·대파) | **신규** |
| `janchi_guksu.jpg` | 잔치국수 | 멸치 국물 잔치국수(애호박·계란·김) | **신규** |
| `soba.jpg` | 소바·모밀 | 대나무 매트 위 메밀 소바와 쯔유 | **신규** |
| `donburi.jpg` | 덮밥 (연어 덮밥) | 연어·날치알 밥 덮밥 한 그릇 | **신규** |
| `grilled_fish.jpg` | 생선구이 | 노릇하게 구운 고등어구이 정식 | **신규** |
| `eel.jpg` | 장어구이 | 숯불 양념 장어구이(생강채·깻잎) | **신규** |
| `yangkochi.jpg` | 양꼬치·양갈비 | 숯불 그릴 위 양꼬치와 지란(커민) 양념 | **신규** |
| `shabu.jpg` | 샤브샤브 | 전골 냄비에 얇은 소고기·청경채·버섯·숙주 | **신규** |
| `juk.jpg` | 죽 (전복죽) | 전복·야채 죽 한 그릇과 반찬 | **신규** |
| `sandwich.jpg` | 샌드위치·토스트·브런치 | 단면이 보이는 클럽 샌드위치와 피클 | **신규** |
| `taco.jpg` | 타코·부리또·멕시칸 | 고기·양배추·살사가 든 소프트 타코와 라임 | **신규** |
| `curry.jpg` | 카레·커리 | 일본식 카레라이스와 후쿠진즈케 | **신규** |
| `default.jpg` | 기본 대체 사진 | 밥·김치·국·젓가락이 놓인 한식 상차림 | |

## 4. 이전 실사 사진(Wikimedia Commons) 표기 폐기 안내

- v1.1.17-test ~ v1.1.18-test에서 사용한 Wikimedia Commons 실사 사진 39종(CC BY / CC BY-SA / CC0 / Public domain)은 **v1.1.19-test에서 전부 AI 생성 유사 사진으로 교체**되었습니다.
- 따라서 이전 버전에 있던 원작자·라이선스 표기는 더 이상 현재 번들(`public/food/*.jpg`)에 적용되지 않아 제거했습니다.
- 현재 61장은 Wikimedia Commons를 포함한 어떤 외부 실사 사진도 사용하지 않았으며, 위 1절의 생성 방식으로만 만들어졌습니다.

_최종 갱신: 2026-12-23 (v1.1.19-test, AI 생성 유사 사진 61종)_
