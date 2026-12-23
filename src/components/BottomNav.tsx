import { Clapperboard, Dices, Home } from 'lucide-react';
import type { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
}

const NAV_ITEMS: { id: TabId; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: '홈', Icon: Home },
  { id: 'reels', label: '릴스', Icon: Clapperboard },
  { id: 'game', label: '밸런스·룰렛', Icon: Dices },
];

export function BottomNav({ activeTab, onChangeTab }: BottomNavProps) {
  return (
    <nav
      className="fixed right-0 bottom-0 left-0 z-30 mx-auto max-w-md border-t border-line bg-bg/95 safe-pb backdrop-blur-sm"
      aria-label="하단 탭 내비게이션"
    >
      <div className="grid grid-cols-3 px-2 pt-1.5">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition ${
                isActive ? 'text-accent' : 'text-ink-muted hover:text-ink-sub'
              }`}
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                  isActive ? 'bg-accent-soft' : 'bg-transparent'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.9} />
              </span>
              <span className={isActive ? 'font-bold' : ''}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
