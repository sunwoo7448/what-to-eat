import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface PortalProps {
  children: ReactNode;
}

/**
 * `position: fixed` 모달·바텀시트를 `document.body`로 포털 렌더링합니다.
 * 페이저 트랙(`transform` 조상) 안에 갇혀 fixed 기준이 트랙으로 바뀌는 것을 막습니다.
 * SSR 환경(document 없음)에서는 인라인으로 그대로 렌더링합니다.
 */
export function Portal({ children }: PortalProps) {
  if (typeof document === 'undefined' || !document.body) {
    return <>{children}</>;
  }
  return createPortal(children, document.body);
}
