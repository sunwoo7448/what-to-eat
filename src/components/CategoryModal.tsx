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
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px] animate-fade-in"
        onClick={handleClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-modal-title"
      >
        <div
          className="flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl animate-sheet-up safe-pb dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex justify-center pt-3 pb-1">
            <div className="h-1.5 w-10 rounded-full bg-slate-200 dark:bg-zinc-700" />
          </div>

          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <Tag className="h-5 w-5 text-orange-500 dark:text-orange-400" />
              <h2
                id="category-modal-title"
                className="text-base font-bold text-slate-900 dark:text-zinc-50"
              >
                카테고리 추가 · 관리
              </h2>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="카테고리 관리 창 닫기"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="custom-category-label"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-zinc-200"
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
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-orange-400 dark:focus:bg-zinc-800"
                />
              </div>

              <div>
                <label
                  htmlFor="custom-category-keywords"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-zinc-200"
                >
                  검색 키워드 <span className="font-normal text-slate-500 dark:text-zinc-400">(쉼표로 구분)</span>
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
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-orange-400 dark:focus:bg-zinc-800"
                />
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
                  식당명, 대표 메뉴, 음식 분류, 설명/태그 중 하나라도 키워드가 포함되면 검색됩니다.
                </p>

                {parsedKeywords.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {parsedKeywords.map((keyword) => (
                      <span
                        key={keyword}
                        className="rounded-full bg-orange-100 px-2.5 py-1 text-[11px] font-semibold text-orange-700 dark:bg-orange-500/20 dark:text-orange-300"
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
                  className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                >
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-orange-500 px-4 py-3 text-sm font-bold text-white transition active:scale-[0.99] hover:bg-orange-600 dark:bg-orange-500 dark:hover:bg-orange-400"
              >
                <Plus className="h-4 w-4" />
                카테고리 추가하고 바로 보기
              </button>
            </form>

            <section aria-label="직접 추가한 카테고리 목록">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-700 dark:text-zinc-200">
                  내 카테고리 ({customCategories.length}개)
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-zinc-400">
                  <Lock className="h-3 w-3" />
                  기본 {defaultCategories.length}개는 고정
                </span>
              </div>

              {customCategories.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center text-xs text-slate-500 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-400">
                  아직 추가한 카테고리가 없어요.
                  <br />
                  위 입력칸에서 나만의 테마를 만들어 보세요.
                </div>
              ) : (
                <ul className="space-y-2">
                  {customCategories.map((category) => (
                    <li
                      key={category.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-800/60"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                          {category.label}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {category.keywords.map((keyword) => (
                            <span
                              key={keyword}
                              className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700"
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
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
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
