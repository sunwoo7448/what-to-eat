import { useMemo, useState, type FormEvent } from 'react';
import { Lock, Plus, Tag, Trash2, X } from 'lucide-react';
import type { Category } from '../types';
import { Portal } from './Portal';

interface CategoryModalProps {
  isOpen: boolean;
  defaultCategories: Category[];
  customCategories: Category[];
  onClose: () => void;
  onAddCategory: (label: string, keywords: string[]) => void;
  onDeleteCategory: (id: string) => void;
}

function parseKeywords(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }

  return result;
}

export function CategoryModal({
  isOpen,
  defaultCategories,
  customCategories,
  onClose,
  onAddCategory,
  onDeleteCategory,
}: CategoryModalProps) {
  const [label, setLabel] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const parsedKeywords = useMemo(() => parseKeywords(keywordsInput), [keywordsInput]);

  if (!isOpen) return null;

  const resetForm = () => {
    setLabel('');
    setKeywordsInput('');
    setErrorMessage(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedLabel = label.trim();
    if (!trimmedLabel) {
      setErrorMessage('카테고리 이름을 입력해 주세요.');
      return;
    }

    if (trimmedLabel.length > 16) {
      setErrorMessage('카테고리 이름은 16자 이내로 입력해 주세요.');
      return;
    }

    const exists = [...defaultCategories, ...customCategories].some(
      (cat) => cat.label.trim().toLowerCase() === trimmedLabel.toLowerCase(),
    );
    if (exists) {
      setErrorMessage('이미 같은 이름의 카테고리가 있어요.');
      return;
    }

    if (parsedKeywords.length === 0) {
      setErrorMessage('검색 키워드를 1개 이상 입력해 주세요. (예: 짬뽕, 마라탕)');
      return;
    }

    onAddCategory(trimmedLabel, parsedKeywords);
    resetForm();
    onClose();
  };

  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-black/45"
        onClick={handleClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-modal-title"
      >
        <div
          className="flex max-h-[88dvh] w-full max-w-md animate-sheet-up flex-col rounded-t-2xl bg-card safe-pb"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex justify-center pt-3 pb-1">
            <div className="h-1 w-9 rounded-full bg-line" />
          </div>

          <div className="flex items-center justify-between border-b border-divider px-5 py-3">
            <div className="flex items-center gap-2">
              <Tag className="h-5 w-5 text-accent" />
              <h2 id="category-modal-title" className="text-base font-bold text-ink">
                카테고리 추가 · 관리
              </h2>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="카테고리 관리 창 닫기"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-ink-sub"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-5 py-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="custom-category-label"
                  className="mb-1.5 block text-xs font-bold text-ink"
                >
                  새 카테고리 이름
                </label>
                <input
                  id="custom-category-label"
                  type="text"
                  value={label}
                  maxLength={16}
                  onChange={(event) => {
                    setLabel(event.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="예: 얼큰한 중식, 브런치, 돈가스"
                  className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:bg-bg focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="custom-category-keywords"
                  className="mb-1.5 block text-xs font-bold text-ink"
                >
                  검색 키워드{' '}
                  <span className="font-normal text-ink-muted">(쉼표로 구분)</span>
                </label>
                <input
                  id="custom-category-keywords"
                  type="text"
                  value={keywordsInput}
                  onChange={(event) => {
                    setKeywordsInput(event.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="예: 짬뽕, 마라탕, 짜장면"
                  className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:bg-bg focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] leading-relaxed text-ink-sub">
                  식당명, 대표 메뉴, 음식 분류, 설명/태그 중 하나라도 키워드가 포함되면 검색됩니다.
                </p>

                {parsedKeywords.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {parsedKeywords.map((keyword) => (
                      <span
                        key={keyword}
                        className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent-ink"
                      >
                        #{keyword}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="rounded-lg bg-heart-soft px-3.5 py-2.5 text-xs font-medium text-heart"
                >
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-white transition active:scale-[0.99] hover:bg-accent-hover"
              >
                <Plus className="h-4 w-4" />
                카테고리 추가하고 바로 보기
              </button>
            </form>

            <section aria-label="직접 추가한 카테고리 목록">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-bold text-ink">
                  내 카테고리 ({customCategories.length}개)
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                  <Lock className="h-3 w-3" />
                  기본 {defaultCategories.length}개는 고정
                </span>
              </div>

              {customCategories.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-surface/60 px-4 py-6 text-center text-xs text-ink-sub">
                  아직 추가한 카테고리가 없어요.
                  <br />
                  위 입력칸에서 나만의 테마를 만들어 보세요.
                </div>
              ) : (
                <ul className="divide-y divide-divider rounded-xl border border-line">
                  {customCategories.map((category) => (
                    <li key={category.id} className="flex items-start justify-between gap-3 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-ink">{category.label}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {category.keywords.map((keyword) => (
                            <span
                              key={keyword}
                              className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink-sub"
                            >
                              #{keyword}
                            </span>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(category.id)}
                        aria-label={`${category.label} 카테고리 삭제`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted transition hover:bg-heart-soft hover:text-heart"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </Portal>
  );
}
