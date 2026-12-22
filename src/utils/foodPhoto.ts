import type { Restaurant } from '../types';

/**
 * 카테고리별 로컬 번들 음식 사진(`public/food/*.jpg`) 매칭 유틸.
 * - 외부 API·네트워크·API 키 없이 100% 앱 번들 내부 이미지만 사용합니다.
 * - 가게 이름 + 카테고리 + (대표 메뉴 등) 보조 텍스트에서 키워드를 우선순위대로 찾아
 *   알맞은 음식 사진 키를 반환합니다.
 * - 반환 경로는 Vite `base` 설정을 존중하는 상대경로(`./food/xxx.jpg`)라
 *   Capacitor WebView(`file://`, `https://localhost`)에서도 안전합니다.
 */

export const FOOD_PHOTO_KEYS = [
  'korean',
  'budae',
  'bbq',
  'sushi',
  'japanese',
  'chinese',
  'bakery',
  'cafe',
  'bunsik',
  'chicken',
  'western',
  'burger',
  'buffet',
  'default',
] as const;

export type FoodPhotoKey = (typeof FOOD_PHOTO_KEYS)[number];

export interface FoodPhotoPlace {
  name: string;
  category: string;
  subCategory?: string;
}

export const DEFAULT_FOOD_PHOTO_KEY: FoodPhotoKey = 'default';

/**
 * Vite `import.meta.env.BASE_URL` 기준으로 `food/` 폴더 앞부분을 만듭니다.
 * - 기본 base(`/`) 또는 빈 값 → `./food/` (상대 경로, file://·https://localhost 모두 안전)
 * - 하위 경로 base(`/app/`) → `/app/food/`
 */
function resolveFoodPhotoBase(): string {
  const env = import.meta.env as Record<string, string | undefined> | undefined;
  const base = (env?.BASE_URL ?? '/').trim();
  if (!base || base === '/' || base === './') return './food/';
  return `${base.endsWith('/') ? base : `${base}/`}food/`;
}

const FOOD_PHOTO_BASE = resolveFoodPhotoBase();

export function getFoodPhotoPath(key: FoodPhotoKey): string {
  return `${FOOD_PHOTO_BASE}${key}.jpg`;
}

/** 이미지 로드 실패(`onError`) 시 사용하는 안전 fallback 경로 */
export const DEFAULT_FOOD_PHOTO = getFoodPhotoPath(DEFAULT_FOOD_PHOTO_KEY);

interface FoodPhotoRule {
  key: FoodPhotoKey;
  keywords: string[];
}

/**
 * 우선순위 순서대로 검사합니다. (위에 있을수록 우선)
 * - 구체 메뉴·브랜드 키워드(bakery/buffet/budae/sushi …)를 앞에 두고
 * - 포괄 키워드(한식/일식/양식/고기/구이 …)를 뒤에 둡니다.
 * - 예: `양식 · 버거` → 버거(burger), `일식 · 초밥` → 초밥(sushi), `일식 · 라멘` → 라멘(japanese)
 */
const FOOD_PHOTO_RULES: FoodPhotoRule[] = [
  {
    // 제과/베이커리 · 노릇한 빵·호두과자
    key: 'bakery',
    keywords: [
      '호밀호두',
      '호두과자',
      '호두',
      '베이커리',
      '제과',
      '제빵',
      '빵집',
      '빵',
      '파리바게뜨',
      '뚜레쥬르',
      '던킨',
      '브레드',
      '크루아상',
      '크로아상',
      '소금빵',
      '마카롱',
      '도넛',
    ],
  },
  {
    // 패밀리레스토랑/뷔페/스테이크
    key: 'buffet',
    keywords: [
      '애슐리',
      '뷔페',
      '패밀리레스토랑',
      '패밀리 레스토랑',
      '아웃백',
      '빕스',
      '스테이크',
      '계절밥상',
      '샐러드바',
    ],
  },
  {
    // 부대찌개/전골 (의정부 대표 메뉴)
    key: 'budae',
    keywords: ['편대장', '부대찌개', '의정부부대', '의정부 부대', '부대', '전골', '샤브샤브'],
  },
  {
    // 일식 · 초밥/사시미
    key: 'sushi',
    keywords: [
      '갓덴',
      '스시',
      '초밥',
      '오마카세',
      '사시미',
      '사케동',
      '연어',
      '참치',
      '숙성회',
      '물회',
      '육회',
      '해산물',
      '조개구이',
    ],
  },
  {
    // 돈카츠/라멘/우동 등 일식
    key: 'japanese',
    keywords: [
      '돈카츠',
      '돈까스',
      '가츠',
      '라멘',
      '우동',
      '소바',
      '규동',
      '덮밥',
      '카레',
      '돈부리',
      '오코노미야키',
      '타코야키',
      '텐동',
      '규카츠',
      '일식',
    ],
  },
  {
    // 중식 · 짜장면/짬뽕/마라
    key: 'chinese',
    keywords: [
      '중식',
      '중국',
      '짜장',
      '짬뽕',
      '마라',
      '탕수육',
      '딤섬',
      '우육면',
      '만두',
      '차이나',
      '홍콩반점',
      '훠궈',
      '양꼬치',
      '깐풍기',
      '유린기',
    ],
  },
  {
    // 버거/패스트푸드 (양식보다 우선)
    key: 'burger',
    keywords: [
      '버거',
      '햄버거',
      '패스트푸드',
      '맥도날드',
      '롯데리아',
      '버거킹',
      '쉑쉑',
      '파이브가이즈',
      '맘스터치',
      '노브랜드버거',
    ],
  },
  {
    // 양식/피자/파스타
    key: 'western',
    keywords: [
      '양식',
      '피자',
      '파스타',
      '스파게티',
      '리조또',
      '이탈리안',
      '도미노',
      '피자헛',
      '파파존스',
      '미스터피자',
      '서브웨이',
    ],
  },
  {
    // 카페 · 아메리카노/디저트
    key: 'cafe',
    keywords: [
      '카페',
      '아메리카노',
      '커피',
      '디저트',
      '브런치',
      '스타벅스',
      '탐앤탐스',
      '메가커피',
      '컴포즈',
      '이디야',
      '빽다방',
      '케이크',
      '와플',
      '아이스크림',
      '베이글',
      '토스트',
      '빙수',
      '젤라또',
    ],
  },
  {
    // 분식 · 떡볶이/김밥/튀김
    key: 'bunsik',
    keywords: ['분식', '떡볶이', '김밥', '튀김', '어묵', '찹쌀순대', '라볶이', '핫도그'],
  },
  {
    // 한식 · 국밥/백반/찌개/칼국수
    key: 'korean',
    keywords: [
      '한식',
      '한정식',
      '국밥',
      '백반',
      '찌개',
      '해장국',
      '순대국',
      '칼제비',
      '칼국수',
      '국수',
      '수제비',
      '비빔밥',
      '쌈밥',
      '정식',
      '가정식',
      '제육',
      '감자탕',
      '설렁탕',
      '곰탕',
      '삼계탕',
      '추어탕',
      '육개장',
      '갈비탕',
      '보리밥',
      '냉면',
      '막국수',
      '닭한마리',
      '시골밥상',
      '두부',
      '죽',
    ],
  },
  {
    // 고기 · 구이 (선술집 화로구이 등 포함, 야식/포차보다 구이·고기 우선)
    key: 'bbq',
    keywords: [
      '고기',
      '구이',
      '삼겹살',
      '삼겹',
      '갈비',
      '숯불',
      '화로',
      '정육',
      '육류',
      '곱창',
      '막창',
      '족발',
      '보쌈',
      '닭갈비',
      '바베큐',
      '돼지',
      '소고기',
      '한우',
      '차돌박이',
      '양념갈비',
      '생갈비',
    ],
  },
  {
    // 치킨/야식/포차
    key: 'chicken',
    keywords: [
      '불닭발',
      '닭발',
      '치킨',
      '야식',
      '포차',
      '호프',
      '술집',
      '펍',
      '이자카야',
      '주점',
      '닭강정',
      '후라이드',
      '교촌',
      '비비큐',
      '굽네',
      '푸라닭',
      'bhc',
      'kfc',
      '통닭',
    ],
  },
];

/** 가게 이름 + 카테고리(+ 대표 메뉴)를 소문자로 합쳐 매칭합니다. */
function buildSearchableText(place: FoodPhotoPlace): string {
  return [place.name ?? '', place.category ?? '', place.subCategory ?? '']
    .join(' ')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/** 매칭되는 음식 사진 키를 우선순위대로 찾고, 없으면 `default`를 반환합니다. */
export function resolveFoodPhotoKey(place: FoodPhotoPlace): FoodPhotoKey {
  const text = buildSearchableText(place);
  for (const rule of FOOD_PHOTO_RULES) {
    if (rule.keywords.some((keyword) => text.includes(keyword.toLowerCase()))) {
      return rule.key;
    }
  }
  return DEFAULT_FOOD_PHOTO_KEY;
}

/**
 * 가게 이름·카테고리 키워드로 카테고리별 음식 사진 경로를 반환합니다.
 * 예) `{ name: '호밀호두', category: '베이커리' }` → `./food/bakery.jpg`
 */
export function getFoodPhoto(place: FoodPhotoPlace): string {
  return getFoodPhotoPath(resolveFoodPhotoKey(place));
}

/** Restaurant 객체에서 바로 음식 사진 경로를 얻는 편의 함수 */
export function getFoodPhotoForRestaurant(
  restaurant: Pick<Restaurant, 'name' | 'foodCategory' | 'signatureMenu'>,
): string {
  return getFoodPhoto({
    name: restaurant.name,
    category: restaurant.foodCategory,
    subCategory: restaurant.signatureMenu,
  });
}
