import type { Restaurant } from '../types';

/**
 * 카테고리별 로컬 번들 음식 사진(`public/food/*.jpg`) 매칭 유틸.
 * - 외부 API·네트워크·API 키 없이 100% 앱 번들 내부 이미지만 사용합니다.
 * - 모든 사진은 음식 이해를 위한 **AI 생성 유사 사진**입니다(`docs/FOOD_PHOTO_CREDITS.md`).
 * - 가게 이름 + 카테고리 + (대표 메뉴 등) 보조 텍스트에서 키워드를 우선순위대로 찾아
 *   가게 이름·메뉴에 가장 적합한 음식 사진 키를 반환합니다.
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
  'dakgalbi',
  'dakbal',
  'samgyetang',
  'gukbap',
  'kalguksu',
  'naengmyeon',
  'bibimbap',
  'jeyuk',
  'bossam',
  'gopchang',
  'galbi',
  'donkatsu',
  'ramen',
  'udon',
  'sashimi',
  'malatang',
  'pho',
  'pizza',
  'pasta',
  'salad',
  'tteokbokki',
  'gimbap',
  'hodugwaja',
  'cake',
  'bingsu',
  // v1.1.19-test 신규 22종 (리얼리스틱 AI 사진 팩)
  'fried_chicken',
  'dakgangjeong',
  'jjajang',
  'jjambbong',
  'tangsuyuk',
  'jokbal',
  'kimchi_jjigae',
  'doenjang_jjigae',
  'sundubu',
  'gamjatang',
  'seolleongtang',
  'janchi_guksu',
  'soba',
  'donburi',
  'grilled_fish',
  'eel',
  'yangkochi',
  'shabu',
  'juk',
  'sandwich',
  'taco',
  'curry',
  'default',
] as const;

export type FoodPhotoKey = (typeof FOOD_PHOTO_KEYS)[number];

export interface FoodPhotoPlace {
  name: string;
  category: string;
  subCategory?: string | null;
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
  /** 공백·기호로 나눈 토큰이 정확히 이 단어일 때만 매칭 (예: '포' — '포차'와 구분) */
  exactKeywords?: string[];
  /**
   * 이 단어 중 하나가 본문에 있으면 규칙 전체를 건너뜁니다.
   * 예) `curry`의 `'커리'`는 `'베이커리'` 안에도 들어 있어, 베이커리 가게가 카레 사진으로
   * 오매칭되지 않도록 차단합니다.
   */
  blockers?: string[];
}

/**
 * 우선순위 순서대로 검사합니다. (위에 있을수록 우선)
 * - **구체 메뉴·브랜드 키워드 → 넓은 카테고리 키워드** 순서로 배치합니다.
 * - `'숯불'`·`'구이'`·`'바베큐'` 같은 조리법 단어가 치킨·닭갈비·닭발·갈비·장어·생선구이를
 *   가로채지 않도록, 구체 메뉴 키워드를 조리법 단어보다 항상 앞에 둡니다.
 * - 예: `닭장군` → dakgalbi(닭갈비), `호밀호두` → hodugwaja(호두과자),
 *   `중랑천 앞 칼제비` → kalguksu(칼국수), `편대장영화식당` → budae(부대찌개)
 */
const FOOD_PHOTO_RULES: FoodPhotoRule[] = [
  {
    // 호두과자 · 와플 · 붕어빵 · 전통간식
    key: 'hodugwaja',
    keywords: [
      '호밀호두',
      '호두과자',
      '호두',
      '와플',
      '붕어빵',
      '잉어빵',
      '전통간식',
      '약과',
      '호두파이',
      '찹쌀도넛',
    ],
  },
  {
    // 직화 불닭발 · 무뼈닭발
    key: 'dakbal',
    keywords: ['불닭발', '닭발', '무뼈닭발', '통닭발', '직화닭발', '숯불닭발'],
  },
  {
    // 닭갈비 · 닭볶음탕 · 닭한마리 · 찜닭 · 닭장군
    key: 'dakgalbi',
    keywords: [
      '닭장군',
      '닭갈비',
      '닭도리',
      '닭볶음',
      '찜닭',
      '닭한마리',
      '안동찜닭',
      '춘천닭갈비',
      '숯불닭갈비',
      '닭갈비전골',
    ],
  },
  {
    // 삼계탕 · 백숙 · 닭곰탕
    key: 'samgyetang',
    keywords: ['삼계탕', '백숙', '닭곰탕', '영계', '한방닭', '오리백숙', '닭죽'],
  },
  {
    // 감자탕 · 뼈해장국 · 뼈다귀 (국밥·갈비보다 먼저)
    key: 'gamjatang',
    keywords: ['감자탕', '뼈해장국', '뼈다귀'],
  },
  {
    // 설렁탕 · 곰탕 · 도가니탕 · 꼬리곰탕 · 갈비탕 (국밥·갈비보다 먼저)
    key: 'seolleongtang',
    keywords: ['설렁탕', '곰탕', '도가니탕', '꼬리곰탕', '갈비탕'],
  },
  {
    // 국밥 · 해장국 · 순대국 · 육개장 등 국물밥
    key: 'gukbap',
    keywords: [
      '국밥',
      '해장국',
      '순대국',
      '돼지국밥',
      '소머리',
      '콩나물국밥',
      '육개장',
      '추어탕',
      '장터국밥',
      '알탕',
      '매운탕',
      '북어탕',
      '만둣국',
      '떡국',
      '국시',
    ],
  },
  {
    // 카레 · 커리 · 인도카레 (중식·일식보다 먼저, 베이커리는 차단)
    // 주의: `'커리'`는 `'베이커리'` 안에 포함되므로 blockers로 베이커리 가게를 보호합니다.
    key: 'curry',
    keywords: ['카레', '커리', '코코이찌방야', '아비꼬', '인도카레'],
    blockers: ['베이커리'],
  },
  {
    // 쌀국수 · 베트남 · 태국 · 인도 등 아시안
    key: 'pho',
    keywords: [
      '쌀국수',
      '베트남',
      '분짜',
      '반미',
      '태국',
      '팟타이',
      '똠얌',
      '카오소이',
      '인도',
      '아시안',
      '하노이',
      '사이공',
      '포메인',
    ],
    exactKeywords: ['포'],
  },
  {
    // 냉면 · 밀면 · 막국수
    key: 'naengmyeon',
    keywords: [
      '냉면',
      '밀면',
      '막국수',
      '물냉면',
      '비빔냉면',
      '함흥냉면',
      '평양냉면',
      '회냉면',
      '열무냉면',
    ],
  },
  {
    // 칼국수 · 칼제비 · 수제비 (일반 `국수`는 아래 janchi_guksu로)
    key: 'kalguksu',
    keywords: [
      '칼제비',
      '칼국수',
      '수제비',
      '비빔국수',
      '콩국수',
      '쫄면',
      '닭국수',
      '바지락국수',
    ],
  },
  {
    // 덮밥 · 규동 · 가츠동 · 사케동 · 텐동 · 부타동 · 카이센동 (비빔밥·초밥보다 먼저)
    key: 'donburi',
    keywords: [
      '연어덮밥',
      '회덮밥',
      '사케동',
      '가츠동',
      '규동',
      '텐동',
      '부타동',
      '카이센동',
      '돈부리',
      '덮밥',
    ],
  },
  {
    // 돌솥비빔밥 · 육회비빔밥 · 알밥 · 볶음밥
    key: 'bibimbap',
    keywords: [
      '비빔밥',
      '돌솥',
      '알밥',
      '볶음밥',
      '오므라이스',
      '필라프',
      '육회비빔',
      '참치마요',
    ],
  },
  {
    // 김치찌개 · 김치찜 · 김치두루치기 (제육 두루치기보다 먼저)
    key: 'kimchi_jjigae',
    keywords: ['김치찌개', '김치찜', '김치두루치기', '두루치기김치', '김치 두루치기'],
  },
  {
    // 된장찌개 · 청국장 · 강된장
    key: 'doenjang_jjigae',
    keywords: ['된장찌개', '청국장', '강된장'],
  },
  {
    // 순두부찌개 · 순두부 · 몽글순두부
    key: 'sundubu',
    keywords: ['순두부찌개', '순두부', '몽글순두부'],
  },
  {
    // 제육볶음 · 불고기 · 오징어볶음 · 백반
    key: 'jeyuk',
    keywords: [
      '제육',
      '불고기',
      '오징어볶음',
      '백반',
      '두루치기',
      '고추장불고기',
      '쭈꾸미볶음',
      '낙지볶음',
    ],
  },
  {
    // 족발 · 앞다리 · 불족발 · 냉채족발 (보쌈보다 먼저)
    key: 'jokbal',
    keywords: ['족발', '앞다리', '불족발', '온족', '냉채족발'],
  },
  {
    // 보쌈
    key: 'bossam',
    keywords: ['보쌈', '장충동'],
  },
  {
    // 곱창 · 막창 · 대창 · 양구이
    key: 'gopchang',
    keywords: ['곱창', '막창', '대창', '양구이', '양곱창', '소곱창', '돼지곱창'],
  },
  {
    // 양꼬치 · 양갈비 · 양육관 (마라탕·갈비보다 먼저)
    key: 'yangkochi',
    keywords: ['양꼬치', '양갈비', '양육관'],
  },
  {
    // 마라탕 · 마라샹궈 · 훠궈 (중식보다 먼저)
    key: 'malatang',
    keywords: ['마라', '훠궈', '마라샹궈', '마라탕', '마라전골'],
  },
  {
    // 짜장면 · 간짜장 · 쟁반짜장 (중식보다 먼저)
    key: 'jjajang',
    keywords: ['짜장', '간짜장', '쟁반짜장', '유니짜장', '짜장면'],
  },
  {
    // 짬뽕 · 차돌짬뽕 · 굴짬뽕 · 삼선짬뽕 (중식·갈비보다 먼저)
    key: 'jjambbong',
    keywords: ['짬뽕', '차돌짬뽕', '굴짬뽕', '삼선짬뽕', '교동짬뽕'],
  },
  {
    // 탕수육 · 깐풍기 · 유린기 · 꿔바로우 · 양장피 · 고추잡채
    key: 'tangsuyuk',
    keywords: ['탕수육', '깐풍기', '유린기', '꿔바로우', '양장피', '고추잡채'],
  },
  {
    // 중식 · 중국요리 · 만두 (구체 메뉴는 위 짜장·짬뽕·탕수육 규칙에서 먼저 처리)
    key: 'chinese',
    keywords: [
      '중식',
      '중국',
      '중화요리',
      '딤섬',
      '우육면',
      '만두',
      '차이나',
      '홍콩반점',
      '깐쇼새우',
      '팔보채',
      '군만두',
      '물만두',
    ],
  },
  {
    // 패밀리레스토랑/뷔페/스테이크 (한우뷔페·고기뷔페가 갈비·고기보다 먼저)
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
      '바이킹',
      '고기뷔페',
      '한우뷔페',
    ],
  },
  {
    // 갈비 · 소고기 · 한우 · 차돌
    key: 'galbi',
    keywords: [
      '갈비',
      '소고기',
      '한우',
      '차돌',
      '차돌박이',
      '양념갈비',
      '생갈비',
      'LA갈비',
      '소갈비',
      '우대갈비',
      '꽃갈비',
      '등갈비',
    ],
  },
  {
    // 장어 · 민물장어 · 꼼장어 (구이 조리법 단어보다 먼저)
    key: 'eel',
    keywords: ['장어', '민물장어', '꼼장어', '아나고', '풍천장어'],
  },
  {
    // 생선구이 · 고등어구이 · 삼치구이 · 임연수 (구이 조리법 단어보다 먼저)
    key: 'grilled_fish',
    keywords: ['생선구이', '고등어구이', '삼치구이', '임연수', '갈치구이', '옥돔'],
  },
  {
    // 닭강정 · 만석닭강정 · 가마로강정 (치킨·후라이드보다 먼저)
    key: 'dakgangjeong',
    keywords: ['닭강정', '만석닭강정', '가마로강정'],
  },
  {
    // 숯불치킨 전용 사진 (숯불·바베큐 치킨 브랜드)
    // 주의: `'숯불'`·`'바베큐'` 같은 조리법 단어는 아래 bbq(삼겹살) 규칙에만 두고,
    // 여기에는 구체 메뉴·브랜드 키워드만 넣습니다. `'bbq'` 단독 키워드도 절대 넣지 않습니다.
    key: 'chicken',
    keywords: [
      '숯불치킨',
      '참숯치킨',
      '동근이',
      '기영이',
      '지코바',
      '바베큐치킨',
      '바비큐치킨',
      '화락바베큐',
      '톰스숯불',
      '메테오숯불',
    ],
  },
  {
    // 후라이드 · 양념치킨 · 일반 치킨 브랜드 (조리법 단어 `숯불`/`바베큐`보다 먼저)
    key: 'fried_chicken',
    keywords: [
      '후라이드',
      '양념치킨',
      '교촌',
      'bhc',
      'bbq치킨',
      '굽네',
      '네네치킨',
      '푸라닭',
      '처갓집',
      '페리카나',
      '또래오래',
      '노랑통닭',
      '자담치킨',
      '60계',
      '멕시카나',
      '호식이',
      '비비큐',
      'kfc',
      '두마리치킨',
      '통닭',
      '치킨',
      '닭요리',
    ],
  },
  {
    // 고기 · 구이 (화로구이·선술집 포함, 야식/포차보다 구이·고기 우선)
    // 단, 명확한 치킨 키워드(`치킨`·`통닭` 등)는 바로 위 치킨 규칙이 먼저 처리합니다.
    key: 'bbq',
    keywords: [
      '고기',
      '구이',
      '삼겹살',
      '삼겹',
      '목살',
      '항정살',
      '숯불',
      '화로',
      '정육',
      '육류',
      '바베큐',
      '돼지',
      '갈매기살',
      '오리주물럭',
      '훈제',
    ],
  },
  {
    // 피자
    key: 'pizza',
    keywords: [
      '피자',
      '도미노',
      '피자헛',
      '파파존스',
      '미스터피자',
      '피자스쿨',
      '59피자',
      '피자알볼로',
    ],
  },
  {
    // 파스타 · 리조또 · 이탈리안
    key: 'pasta',
    keywords: [
      '파스타',
      '스파게티',
      '리조또',
      '이탈리안',
      '알리오올리오',
      '까르보나라',
      '봉골레',
      '라자냐',
      '오븐스파게티',
    ],
  },
  {
    // 샌드위치 · 토스트 · 브런치 (샐러드·카페보다 먼저)
    key: 'sandwich',
    keywords: [
      '샌드위치',
      '서브웨이',
      '이삭토스트',
      '에그드랍',
      '파니니',
      '토스트',
      '브런치',
    ],
  },
  {
    // 샐러드 · 포케
    key: 'salad',
    keywords: ['샐러드', '포케', '샐러드볼', '포케볼'],
  },
  {
    // 버거 브랜드/메뉴 (양식보다 우선)
    key: 'burger',
    keywords: [
      '버거',
      '햄버거',
      '맥도날드',
      '롯데리아',
      '버거킹',
      '쉑쉑',
      '파이브가이즈',
      '맘스터치',
      '노브랜드버거',
      '스모크버거',
    ],
  },
  {
    // 돈카츠 · 돈까스 · 규카츠
    key: 'donkatsu',
    keywords: [
      '돈카츠',
      '돈까스',
      '돈가스',
      '규카츠',
      '가츠',
      '왕돈까스',
      '수제돈까스',
      '안심카츠',
      '등심카츠',
    ],
  },
  {
    // 일본 라멘 · 돈코츠
    key: 'ramen',
    keywords: [
      '라멘',
      '돈코츠',
      '소유라멘',
      '소유',
      '미소라멘',
      '시오라멘',
      '츠케멘',
      '하카타라멘',
    ],
  },
  {
    // 소바 · 모밀 · 메밀 (우동보다 먼저)
    key: 'soba',
    keywords: ['소바', '모밀', '판모밀', '냉모밀', '메밀'],
  },
  {
    // 우동 (돈까스·우동 복합 분류에서 기존처럼 돈까스 규칙 뒤에 검사)
    key: 'udon',
    keywords: [
      '우동',
      '냉우동',
      '붓카케',
      '가케우동',
      '튀김우동',
      '사누끼',
    ],
  },
  {
    // 잔치국수 · 멸치국수 · 일반 국수 (냉면·칼국수·쌀국수·우동·소바 제외 후)
    key: 'janchi_guksu',
    keywords: ['잔치국수', '멸치국수', '국수'],
  },
  {
    // 회 · 사시미 · 횟집 · 물회
    key: 'sashimi',
    keywords: [
      '사시미',
      '횟집',
      '물회',
      '모둠회',
      '생선회',
      '연어회',
      '참치회',
      '회센타',
      '회센터',
      '광어',
      '우럭',
      '도미',
      '숙성회',
      '생회',
      ' · 회',
      '회 ·',
      '회덮',
    ],
  },
  {
    // 일식 · 초밥/스시
    key: 'sushi',
    keywords: [
      '갓덴',
      '스시',
      '초밥',
      '오마카세',
      '사케동',
      '연어',
      '참치',
      '사케',
      '니기리',
    ],
  },
  {
    // 샤브샤브 · 스키야키 · 편백찜 · 월남쌈 (부대찌개·전골보다 먼저)
    key: 'shabu',
    keywords: ['샤브샤브', '샤브', '스키야키', '편백찜', '월남쌈'],
  },
  {
    // 부대찌개/전골 (의정부 대표 메뉴)
    key: 'budae',
    keywords: ['편대장', '부대찌개', '의정부부대', '의정부 부대', '부대', '전골'],
  },
  {
    // 일식 (구체 메뉴를 뺀 넓은 일식)
    key: 'japanese',
    keywords: [
      '일식',
      '오코노미야키',
      '타코야키',
      '가라아게',
      '오뎅',
      '어묵',
    ],
  },
  {
    // 떡볶이 · 튀김 (분식)
    key: 'tteokbokki',
    keywords: [
      '떡볶이',
      '라볶이',
      '떡순이',
      '국물떡볶이',
      '신전',
      '떡볶',
      '튀김',
      '모둠튀김',
      '김말이',
    ],
  },
  {
    // 김밥 · 도시락 · 삼각김밥 · 주먹밥
    key: 'gimbap',
    keywords: [
      '김밥',
      '도시락',
      '삼각김밥',
      '주먹밥',
      '충무김밥',
      '누드김밥',
      '김밥천국',
      '싸다김밥',
      '바르다김선생',
      '컵밥',
    ],
  },
  {
    // 분식 · 떡볶이/튀김/순대
    key: 'bunsik',
    keywords: [
      '분식',
      '찹쌀순대',
      '순대',
      '핫도그',
      '길거리음식',
      '스낵',
      '라면',
      '컵라면',
    ],
  },
  {
    // 케이크 · 마카롱 · 타르트 · 디저트
    key: 'cake',
    keywords: [
      '케이크',
      '마카롱',
      '타르트',
      '디저트',
      '티라미수',
      '푸딩',
      '브라우니',
      '머핀',
      '스콘',
      '쿠키',
      '파운드',
      '조각케이크',
      '치즈케이크',
      '당근케이크',
    ],
  },
  {
    // 빙수 · 아이스크림 · 젤라또 · 요거트
    key: 'bingsu',
    keywords: [
      '빙수',
      '아이스크림',
      '젤라또',
      '요거트',
      '설빙',
      '팥빙수',
      '소프트아이스크림',
      '요거트아이스크림',
      '빙수집',
    ],
  },
  {
    // 카페 · 아메리카노/커피
    key: 'cafe',
    keywords: [
      '카페',
      '아메리카노',
      '커피',
      '스타벅스',
      '탐앤탐스',
      '메가커피',
      '컴포즈',
      '이디야',
      '빽다방',
      '베이글',
      '라떼',
      '에스프레소',
      '에그베네딕트',
      '디카페인',
      '커피숍',
      '커피전문점',
    ],
  },
  {
    // 제과/베이커리 · 노릇한 빵
    key: 'bakery',
    keywords: [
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
      '도넛',
    ],
  },
  {
    // 죽 · 본죽 · 전복죽 · 야채죽 · 호박죽 · 팥죽
    key: 'juk',
    keywords: ['죽', '본죽', '전복죽', '야채죽', '호박죽', '팥죽'],
  },
  {
    // 한식 (넓은 포괄)
    key: 'korean',
    keywords: [
      '한식',
      '한정식',
      '찌개',
      '쌈밥',
      '정식',
      '가정식',
      '보리밥',
      '시골밥상',
      '두부',
      '집밥',
      '한상',
    ],
  },
  {
    // 치킨/야식/포차 (포괄 fallback — 명확한 치킨 메뉴·브랜드는 위쪽 치킨 규칙에서 먼저 처리)
    // `야식`·`포차`·`호프`·`술집` 같은 분위기 키워드는 기존 위치(하단)에 그대로 유지합니다.
    key: 'chicken',
    keywords: [
      '야식',
      '포차',
      '호프',
      '술집',
      '펍',
      '이자카야',
      '주점',
      '순살',
      '치맥',
    ],
  },
  {
    // 패스트푸드 (브랜드가 잡히지 않은 포괄 패스트푸드만 버거로)
    key: 'burger',
    keywords: ['패스트푸드'],
  },
  {
    // 타코 · 부리또 · 멕시칸 (타코야키는 위 japanese에서 먼저 처리)
    key: 'taco',
    keywords: ['타코', '부리또', '브리또', '멕시칸', '퀘사디아', '나초'],
  },
  {
    // 양식 (넓은 포괄)
    key: 'western',
    keywords: [
      '양식',
      '오믈렛',
      '함박스테이크',
      '커틀릿',
      '비프스튜',
      '그라탕',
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
  const tokens = text.split(/[\s·,/()]+/);
  for (const rule of FOOD_PHOTO_RULES) {
    if (rule.blockers?.some((blocker) => text.includes(blocker.toLowerCase()))) {
      continue;
    }
    if (rule.keywords.some((keyword) => text.includes(keyword.toLowerCase()))) {
      return rule.key;
    }
    if (rule.exactKeywords?.some((token) => tokens.includes(token.toLowerCase()))) {
      return rule.key;
    }
  }
  return DEFAULT_FOOD_PHOTO_KEY;
}

/**
 * 가게 이름·카테고리 키워드로 카테고리별 음식 사진 경로를 반환합니다.
 * 예) `{ name: '호밀호두', category: '베이커리' }` → `./food/hodugwaja.jpg`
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
