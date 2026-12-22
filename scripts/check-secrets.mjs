#!/usr/bin/env node
/**
 * 자동 비밀값 점검 스크립트 (scripts/check-secrets.mjs)
 *
 * - 외부 패키지 의존성 0개: Node.js built-in 모듈만 사용해 Windows/macOS/Linux/Antigravity 어디서나 동작합니다.
 * - Git 추적 대상 파일(`git ls-files`)만 검사합니다. (.env처럼 추적되지 않은 파일은 읽지 않습니다.)
 * - 비밀값이 의심되면 종료 코드 1로 차단합니다.
 * - 보안: 실제 값(키·토큰)은 절대 출력하지 않고 파일명·줄번호·규칙명만 출력합니다.
 *
 * 사용법:
 *   npm run check:secrets
 *   node scripts/check-secrets.mjs
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

/** 1. 추적되면 안 되는 금지 파일 규칙 (파일명 기준) */
const FORBIDDEN_FILE_RULES = [
  {
    rule: '금지 파일 추적: .env 환경변수 파일',
    test: (base) =>
      base === '.env' || (base.startsWith('.env.') && base !== '.env.example'),
  },
  {
    rule: '금지 파일 추적: APK/AAB 빌드 산출물',
    test: (base) => /\.(apk|aab)$/i.test(base),
  },
  {
    rule: '금지 파일 추적: Android 서명키(.jks/.keystore)',
    test: (base) => /\.(jks|keystore)$/i.test(base),
  },
  {
    rule: '금지 파일 추적: PEM 인증서/키',
    test: (base) => /\.pem$/i.test(base),
  },
  {
    rule: '금지 파일 추적: secrets.*',
    test: (base) => /^secrets\./i.test(base),
  },
];

/** 2. VITE_KAKAO_REST_API_KEY= 뒤에 실제 값이 들어간 경우 (예시 문자열 제외) */
const ENV_ASSIGN_RE = /VITE_KAKAO_REST_API_KEY\s*=\s*(.*)$/;

/** 3. KakaoAK 토큰 하드코딩 (32자리 16진수 또는 16자 이상 토큰) */
const KAKAOAK_TOKEN_RE = /KakaoAK\s+([A-Za-z0-9_-]{16,})/g;

/** 4. 코드/문서 내 일반 비밀값 패턴 */
const GENERIC_PATTERNS = [
  {
    rule: 'Google API 키 형식(AIza…)',
    regex: /AIza[0-9A-Za-z\-_]{35}/,
  },
  {
    rule: 'GitHub 토큰 형식(ghp_…)',
    regex: /ghp_[0-9A-Za-z]{36}/,
  },
  {
    rule: '개인키 PEM 블록(PRIVATE KEY)',
    regex: new RegExp('-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----'),
  },
];

/** 예시·자리표시자 문자열인지 판별합니다. */
function isPlaceholderValue(value) {
  if (!value) return true;
  if (/your[_-]/i.test(value)) return true;
  if (value.includes('<') || value.includes('>')) return true;
  if (/placeholder/i.test(value)) return true;
  if (/example/i.test(value)) return true;
  if (/^(발급받은|여기에|여기)/.test(value)) return true;
  if (/^(changeme|change_me|todo|dummy|test|sample)$/i.test(value)) return true;
  if (/^(x{4,}|\*+|-+|_+)$/i.test(value)) return true;
  return false;
}

/** 영숫자만으로 된 16자 이상 값인지 판별합니다. (카카오 REST API 키 형식) */
function isAlnumKeyLike(value) {
  return /^[A-Za-z0-9]{16,}$/.test(value);
}

/** `VITE_KAKAO_REST_API_KEY=...` 줄에서 할당 값을 꺼냅니다. */
function extractAssignedValue(rest) {
  const value = rest.trim();
  if (!value) return '';
  const first = value[0];
  if (first === '"' || first === "'" || first === '`') {
    const end = value.indexOf(first, 1);
    return (end === -1 ? value.slice(1) : value.slice(1, end)).trim();
  }
  // 따옴표 없이 코드 안에 쓰인 경우(예: `...=KEY';`)는 키로 보이는 부분만 떼어 냅니다.
  const tokenMatch = /^[A-Za-z0-9_.-]+/.exec(value);
  return tokenMatch ? tokenMatch[0] : '';
}

function getTrackedFiles() {
  let output;
  try {
    output = execFileSync('git', ['ls-files', '-z'], {
      cwd: REPO_ROOT,
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch {
    console.error('[check:secrets] git 추적 파일 목록을 가져오지 못했습니다. Git 저장소 안에서 실행해 주세요.');
    process.exit(2);
  }
  return output.toString('utf8').split('\0').filter(Boolean);
}

function isBinaryBuffer(buffer) {
  const checkLength = Math.min(buffer.length, 8000);
  for (let index = 0; index < checkLength; index += 1) {
    if (buffer[index] === 0) return true;
  }
  return false;
}

function scanFile(relativePath) {
  const findings = [];
  const baseName = path.basename(relativePath);
  const lowerBase = baseName.toLowerCase();

  for (const forbidden of FORBIDDEN_FILE_RULES) {
    if (forbidden.test(lowerBase)) {
      findings.push({ file: relativePath, line: null, rule: forbidden.rule });
    }
  }
  // 금지 파일(.env·APK·서명키·PEM 등)은 이미 차단되었으므로 내용은 읽지 않습니다.
  if (findings.length > 0) return findings;

  let buffer;
  try {
    buffer = readFileSync(path.join(REPO_ROOT, relativePath));
  } catch {
    return findings; // 심볼릭 링크·삭제된 파일 등은 건너뜀
  }
  if (isBinaryBuffer(buffer)) return findings;

  const lines = buffer.toString('utf8').split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const lineNumber = index + 1;
    const matchedRules = new Set();

    const assignMatch = ENV_ASSIGN_RE.exec(line);
    if (assignMatch) {
      const value = extractAssignedValue(assignMatch[1] ?? '');
      if (!isPlaceholderValue(value) && isAlnumKeyLike(value)) {
        matchedRules.add('VITE_KAKAO_REST_API_KEY 실제 키 하드코딩');
      }
    }

    KAKAOAK_TOKEN_RE.lastIndex = 0;
    let kakaoakMatch = KAKAOAK_TOKEN_RE.exec(line);
    while (kakaoakMatch) {
      const token = kakaoakMatch[1] ?? '';
      if (!isPlaceholderValue(token)) {
        matchedRules.add('KakaoAK 토큰 하드코딩');
        break;
      }
      kakaoakMatch = KAKAOAK_TOKEN_RE.exec(line);
    }

    for (const generic of GENERIC_PATTERNS) {
      if (generic.regex.test(line)) matchedRules.add(generic.rule);
    }

    for (const rule of matchedRules) {
      findings.push({ file: relativePath, line: lineNumber, rule });
    }
  }

  return findings;
}

function main() {
  const files = getTrackedFiles();
  const findings = [];
  for (const file of files) {
    findings.push(...scanFile(file));
  }

  if (findings.length === 0) {
    console.log(`[check:secrets] PASS — 추적 파일 ${files.length}개 검사, 비밀값 0건`);
    process.exit(0);
  }

  console.log(`[check:secrets] FAIL — 비밀값 의심 ${findings.length}건 발견 (추적 파일 ${files.length}개 검사)`);
  for (const finding of findings) {
    const location = finding.line === null
      ? finding.file
      : `${finding.file}:${finding.line}`;
    console.log(`  - ${location} — ${finding.rule}`);
  }
  console.log('  (보안을 위해 실제 값은 출력하지 않습니다. 해당 파일을 정리한 뒤 다시 실행해 주세요.)');
  process.exit(1);
}

main();
