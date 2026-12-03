import { Archive, ArrowUpRight, Bookmark, GitPullRequest, Inbox, Keyboard, LayoutList, Moon, RefreshCw, Rss, Settings2, Star, Sun } from 'lucide-react';
import type { InboxTab } from '../types';
import { isAiLibrary, repositoryUrl } from '../library';
import { ActionMenu } from './ActionMenu';

export const readingSections = {
  INBOX: { label: 'Inbox', icon: Inbox },
  SAVED: { label: 'Saved', icon: Bookmark },
  FAVORITES: { label: 'Favorites', icon: Star },
  ARCHIVE: { label: 'Archive', icon: Archive },
} satisfies Record<InboxTab, { label: string; icon: typeof Inbox }>;

interface HeaderProps {
  isSyncing: boolean;
  onSync: () => void;
  onOpenSourceManager: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: (control: HTMLButtonElement) => void;
  isCompact: boolean;
  onToggleCompact: () => void;
  onOpenShortcuts: () => void;
}

export function Header({
  isSyncing, onSync, onOpenSourceManager, theme, onToggleTheme,
  isCompact, onToggleCompact, onOpenShortcuts,
}: HeaderProps) {
  const dark = theme === 'dark';
  const ThemeIcon = dark ? Moon : Sun;

  return (
    <header className="masthead">
      <div className="masthead-inner">
        <div className="brand">
          <img className="brand-mark" src="/serenesec-logo-96.png" width={36} height={36} alt="" />
          <nav className="library-switch" aria-label="Choose a library">
            <a href="/" aria-current={isAiLibrary ? undefined : 'page'}>SereneSec</a>
            <a href="/ai" aria-current={isAiLibrary ? 'page' : undefined}>SereneAI</a>
          </nav>
        </div>
        <div className="masthead-actions">
          <ActionMenu label="Contribute" className="contribute-menu" trigger={
            <><GitPullRequest size={17} aria-hidden="true" /> <span>Contribute</span></>
          }>
            <p className="contribute-note">All kinds of contributions are welcome.</p>
            <a href={repositoryUrl}>View repository <ArrowUpRight size={16} aria-hidden="true" /></a>
          </ActionMenu>
          <button type="button" className="quiet-button sources-button" onClick={onOpenSourceManager}>
            <Rss size={17} aria-hidden="true" /> <span>Sources</span>
          </button>
          <ActionMenu label="Display settings" trigger={<Settings2 size={19} aria-hidden="true" />}>
            <button type="button" onClick={onToggleCompact}>
              <LayoutList size={17} aria-hidden="true" /> {isCompact ? 'Show article previews' : 'Use compact view'}
            </button>
            <button type="button" onClick={onOpenShortcuts}>
              <Keyboard size={17} aria-hidden="true" /> Keyboard shortcuts
            </button>
          </ActionMenu>
          <button
            type="button" className="theme-switch" role="switch" aria-label="Dark appearance" aria-checked={dark}
            title={dark ? 'Switch to light appearance' : 'Switch to dark appearance'}
            onClick={(event) => onToggleTheme(event.currentTarget)}
          >
            <span className="theme-track" aria-hidden="true">
              <Sun size={15} />
              <Moon size={14} />
              <span className="theme-thumb"><ThemeIcon size={16} /></span>
            </span>
          </button>
          <button
            type="button" className="quiet-button refresh-button" onClick={onSync} disabled={isSyncing}
            aria-label={isSyncing ? 'Refreshing feeds' : 'Refresh feeds'} title="Refresh feeds"
          >
            <RefreshCw size={16} className={isSyncing ? 'refreshing' : undefined} aria-hidden="true" />
            <span>{isSyncing ? 'Refreshing' : 'Refresh'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

interface LibraryNavigationProps {
  currentTab: InboxTab;
  onSelectTab: (tab: InboxTab) => void;
  counts: Partial<Record<InboxTab, number>>;
}

export function LibraryNavigation({ currentTab, onSelectTab, counts }: LibraryNavigationProps) {
  return (
    <nav aria-label="Reading library" className="library-nav">
      {(Object.keys(readingSections) as InboxTab[]).map((tab) => {
        const { icon: Icon, label } = readingSections[tab];
        return (
          <button type="button" key={tab} aria-current={currentTab === tab ? 'page' : undefined} onClick={() => onSelectTab(tab)}>
            <Icon size={18} strokeWidth={1.65} aria-hidden="true" />
            <span>{label}</span>
            {!!counts[tab] && <span className="nav-count">{counts[tab]}</span>}
          </button>
        );
      })}
    </nav>
  );
}
