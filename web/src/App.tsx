import React, { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';
import type { Article, Category, InboxReadMode, InboxTab, SortOption, Source } from './types';
import { db } from './db';
import { isAiLibrary, libraryKey } from './library';
import { fetchFeedXml } from './services/feedFetcher';
import { curateAiFeed } from './services/aiCuration';
import { feedRequestUrl, parseFeedXml } from './services/feedParser';
import { Header, LibraryNavigation, readingSections } from './components/Header';
import { CategoryFilter } from './components/CategoryFilter';
import { SortMenu, readModeLabels, sortLabels } from './components/SortMenu';
import { ArticleCard } from './components/ArticleCard';
import { ReaderModal } from './components/ReaderModal';
import { SourceManagerModal } from './components/SourceManagerModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { EmptyState } from './components/EmptyState';
import { AlertCircle, CheckCheck, ChevronLeft, ChevronRight, LayoutGrid, List, Search, X } from 'lucide-react';

const pageSize = 48;
const sortStorageKey = `${libraryKey}_sort`;
const readModeKey = `${libraryKey}_inbox_read_mode`;
const articleCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

export const App: React.FC = () => {
  const [articles, setArticles] = useState<Article[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [currentTab, setCurrentTab] = useState<InboxTab>('INBOX');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>(() => {
    const saved = localStorage.getItem(sortStorageKey);
    return saved && Object.prototype.hasOwnProperty.call(sortLabels, saved) ? saved as SortOption : 'NEWEST';
  });
  const [readMode, setReadMode] = useState<InboxReadMode>(() => {
    const saved = localStorage.getItem(readModeKey);
    return saved && Object.prototype.hasOwnProperty.call(readModeLabels, saved) ? saved as InboxReadMode : 'ALL';
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');
  const [syncIssue, setSyncIssue] = useState('');
  const syncing = useRef(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [isSourceManagerOpen, setIsSourceManagerOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  // Theme state: dark / light
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem(`${libraryKey}_theme`);
    if (saved === 'dark' || saved === 'light') return saved;
    return 'dark';
  });
  const requestedTheme = useRef(theme);
  const themeTransition = useRef<ViewTransition | null>(null);

  // Layout density: comfortable (cards) vs compact (list)
  const [isCompact, setIsCompact] = useState<boolean>(() => {
    return localStorage.getItem(`${libraryKey}_compact`) === 'true';
  });

  // Active highlighted article index for keyboard navigation
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [pageIndex, setPageIndex] = useState(0);
  const listStart = useRef<HTMLDivElement>(null);
  const articleRefs = useRef<(HTMLElement | null)[]>([]);

  // Commit the palette before the browser captures the new view.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(`${libraryKey}_theme`, theme);
    const ground = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim();
    if (ground) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ground);
  }, [theme]);

  const toggleTheme = useCallback((control?: HTMLButtonElement) => {
    requestedTheme.current = requestedTheme.current === 'dark' ? 'light' : 'dark';
    if (themeTransition.current) {
      themeTransition.current.skipTransition();
      setTheme(requestedTheme.current);
      return;
    }
    if (!document.startViewTransition || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      setTheme(requestedTheme.current);
      return;
    }

    const bounds = control?.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    const x = bounds ? bounds.left + bounds.width / 2 : clientWidth / 2;
    const y = bounds ? bounds.top + bounds.height / 2 : clientHeight / 2;
    const radius = Math.hypot(Math.max(x, clientWidth - x), Math.max(y, clientHeight - y));
    const root = document.documentElement;
    root.style.setProperty('--theme-origin', `${x}px ${y}px`);
    root.style.setProperty('--theme-radius', `${Math.ceil(radius)}px`);
    root.dataset.themeReveal = '';

    const transition = document.startViewTransition(() => {
      flushSync(() => setTheme(requestedTheme.current));
    });
    themeTransition.current = transition;
    // A second tap may cancel the capture before it is ready.
    void transition.ready.catch(() => {});
    const clearReveal = () => {
      themeTransition.current = null;
      delete root.dataset.themeReveal;
      root.style.removeProperty('--theme-origin');
      root.style.removeProperty('--theme-radius');
    };
    void transition.finished.then(clearReveal, clearReveal);
  }, []);

  // Persist compact mode
  useEffect(() => {
    localStorage.setItem(`${libraryKey}_compact`, String(isCompact));
  }, [isCompact]);

  // Load articles from Dexie IndexedDB
  const reloadArticles = useCallback(async () => {
    const list = await db.articles.toArray();
    setArticles(list);
  }, []);

  // Load sources from Dexie IndexedDB
  const reloadSources = useCallback(async () => {
    const list = await db.sources.toArray();
    setSources(list);
  }, []);

  // Feed Synchronization Engine
  const syncFeeds = useCallback(async () => {
    if (syncing.current) return;
    syncing.current = true;
    setIsSyncing(true);
    setSyncIssue('');
    setSyncStatus('Checking feeds…');

    try {
      const allSources = await db.sources.toArray();
      const activeSources = allSources.filter((s) => s.isEnabled);
      const refreshTime = Date.now();

      let totalNewArticles = 0;
      let completedCount = 0;
      let failed = 0;

      const batchSize = 6;
      for (let i = 0; i < activeSources.length; i += batchSize) {
        const batch = activeSources.slice(i, i + batchSize);

        setSyncStatus(
          `Checking feeds · ${completedCount} of ${activeSources.length}`
        );

        await Promise.allSettled(
          batch.map(async (source) => {
            try {
              const xml = await fetchFeedXml(feedRequestUrl(source));
              const curated = isAiLibrary && source.isBuiltIn;
              const entries = parseFeedXml(xml, source, curated ? 0 : undefined);
              const parsed = curated ? curateAiFeed(entries, refreshTime) : entries;

              if (parsed.length > 0) {
                const ids = parsed.map((a) => a.id);
                const existing = await db.articles.where('id').anyOf(ids).keys();
                const existingSet = new Set(existing);
                const newToAdd = parsed.filter((a) => !existingSet.has(a.id));

                if (newToAdd.length > 0) {
                  await db.articles.bulkAdd(newToAdd);
                  totalNewArticles += newToAdd.length;
                }

                await db.sources.update(source.id, {
                  lastSuccessTime: Date.now(),
                  successCount: (source.successCount || 0) + 1,
                  totalArticlesFetched: (source.totalArticlesFetched || 0) + newToAdd.length,
                  errorCount: 0,
                  lastErrorMessage: undefined,
                });
              } else {
                await db.sources.update(source.id, {
                  lastSuccessTime: Date.now(),
                  successCount: (source.successCount || 0) + 1,
                  errorCount: 0,
                  lastErrorMessage: undefined,
                });
              }
            } catch (err: any) {
              failed++;
              console.warn(`Sync failed for ${source.name}:`, err);
              await db.sources.update(source.id, {
                lastErrorTime: Date.now(),
                errorCount: (source.errorCount || 0) + 1,
                lastErrorMessage: err?.message || 'Network/feed error',
              });
            } finally {
              completedCount++;
            }
          })
        );

        if (!isAiLibrary && totalNewArticles > 0) {
          await reloadArticles();
        }
      }

      await db.archiveAiBacklog(refreshTime);
      await reloadArticles();
      await reloadSources();
      if (failed > 0) {
        setSyncIssue(`${failed} ${failed === 1 ? 'source could' : 'sources could'} not refresh.`);
      }
      setSyncStatus(activeSources.length === 0 ? 'No enabled sources' : '');
    } catch (err: any) {
      console.error('Sync failed:', err);
      setSyncIssue('Feeds could not refresh. Try again.');
      setSyncStatus('');
    } finally {
      syncing.current = false;
      setIsSyncing(false);
    }
  }, [reloadArticles, reloadSources]);

  // Initial initialization
  useEffect(() => {
    const init = async () => {
      try {
        await db.initializeDefaults();
      } catch (error) {
        console.error('Could not initialize feeds:', error);
        setSyncIssue('Could not open your feed library. Reload to try again.');
        return;
      }

      // Clean up any stale malformed XML errors from previous proxy runs
      const allSrcs = await db.sources.toArray();
      for (const s of allSrcs) {
        if (s.lastErrorMessage && s.lastErrorMessage.includes('Malformed')) {
          await db.sources.update(s.id, {
            errorCount: 0,
            lastErrorMessage: undefined,
          });
        }
      }

      await reloadSources();
      const existingArticles = await db.articles.count();
      const hasNewEditorialFeeds = isAiLibrary && allSrcs.some((source) => source.isBuiltIn
        && source.isEnabled && source.category !== 'RELEASES' && !source.lastSuccessTime && !source.lastErrorTime);
      if (existingArticles === 0 || hasNewEditorialFeeds) {
        // Initial sync on first launch
        await syncFeeds();
      } else {
        await db.archiveAiBacklog();
        await reloadArticles();
      }
    };
    init();
  }, [reloadSources, reloadArticles, syncFeeds]);

  // Tab & count calculations
  const unreadCount = useMemo(
    () => articles.filter((a) => a.state === 'UNREAD').length,
    [articles]
  );
  const favoriteCount = useMemo(
    () => articles.filter((a) => a.isFavorite).length,
    [articles]
  );
  const savedCount = useMemo(
    () => articles.filter((a) => a.isSavedForLater).length,
    [articles]
  );

  const inboxReadMode = currentTab === 'INBOX' ? readMode : 'ALL';

  const tabArticles = useMemo(() => articles.filter((article) => {
    switch (currentTab) {
      case 'INBOX': return article.state !== 'ARCHIVED' && (inboxReadMode !== 'HIDE_READ' || article.state === 'UNREAD');
      case 'FAVORITES': return article.isFavorite;
      case 'SAVED': return article.isSavedForLater;
      case 'ARCHIVE': return article.state === 'ARCHIVED';
    }
  }), [articles, currentTab, inboxReadMode]);

  const categoryCounts = useMemo(() => {
    const counts: Partial<Record<Category | 'ALL', number>> = { ALL: tabArticles.length };
    for (const { category } of tabArticles) counts[category] = (counts[category] || 0) + 1;
    return counts;
  }, [tabArticles]);

  const filteredArticles = useMemo(() => {
    return tabArticles.filter((a) => {
      // 2. Category filter
      if (selectedCategory !== 'ALL' && a.category !== selectedCategory) {
        return false;
      }

      // 3. Search query filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesTitle = a.title.toLowerCase().includes(query);
        const matchesSummary = a.summary?.toLowerCase().includes(query);
        const matchesAuthor = a.author?.toLowerCase().includes(query);
        const matchesSource = a.sourceName?.toLowerCase().includes(query);
        const matchesCategory = a.category.toLowerCase().includes(query);
        return matchesTitle || matchesSummary || matchesAuthor || matchesSource || matchesCategory;
      }

      return true;
    }).sort((a, b) => {
      if (inboxReadMode === 'UNREAD_FIRST') {
        const unreadPriority = Number(b.state === 'UNREAD') - Number(a.state === 'UNREAD');
        if (unreadPriority) return unreadPriority;
      }
      const newestFirst = b.publishedDate - a.publishedDate;
      if (sortOption === 'OLDEST') return -newestFirst;
      if (sortOption === 'TITLE_AZ') return articleCollator.compare(a.title, b.title) || newestFirst;
      if (sortOption === 'BY_SOURCE') {
        return articleCollator.compare(a.sourceName || 'Feed', b.sourceName || 'Feed') || newestFirst;
      }
      return newestFirst;
    });
  }, [tabArticles, selectedCategory, searchQuery, sortOption, inboxReadMode]);

  const pageCount = Math.max(1, Math.ceil(filteredArticles.length / pageSize));
  const currentPage = Math.min(pageIndex, pageCount - 1);
  const pageStart = currentPage * pageSize;
  const visibleArticles = filteredArticles.slice(pageStart, pageStart + pageSize);

  useEffect(() => {
    setPageIndex((previous) => Math.min(previous, pageCount - 1));
  }, [pageCount]);

  useEffect(() => {
    if (focusedIndex >= 0) articleRefs.current[focusedIndex - pageStart]?.scrollIntoView({ block: 'nearest' });
  }, [focusedIndex, pageStart]);

  const resetBrowsing = () => {
    setFocusedIndex(-1);
    setPageIndex(0);
  };

  const changeReadMode = (mode: InboxReadMode) => {
    setReadMode(mode);
    localStorage.setItem(readModeKey, mode);
    resetBrowsing();
  };

  const changePage = (next: number) => {
    setFocusedIndex(-1);
    setPageIndex(next);
    listStart.current?.scrollIntoView({ block: 'start' });
    listStart.current?.focus({ preventScroll: true });
  };

  // Actions
  const handleToggleFavorite = async (article: Article) => {
    const updated = !article.isFavorite;
    await db.articles.update(article.id, { isFavorite: updated });
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, isFavorite: updated } : a))
    );
    setSelectedArticle((current) => current?.id === article.id ? { ...current, isFavorite: updated } : current);
  };

  const handleToggleSaveForLater = async (article: Article) => {
    const updated = !article.isSavedForLater;
    await db.articles.update(article.id, { isSavedForLater: updated });
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, isSavedForLater: updated } : a))
    );
    setSelectedArticle((current) => current?.id === article.id ? { ...current, isSavedForLater: updated } : current);
  };

  const handleArchive = async (article: Article) => {
    const updates = { state: 'ARCHIVED' as const, restoredToInbox: undefined };
    await db.articles.update(article.id, updates);
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, ...updates } : a))
    );
    if (selectedArticle && selectedArticle.id === article.id) {
      setSelectedArticle(null);
    }
  };

  const handleUnarchive = async (article: Article) => {
    const updates = { state: 'READ' as const, ...(isAiLibrary && { restoredToInbox: true }) };
    await db.articles.update(article.id, updates);
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, ...updates } : a))
    );
    setSelectedArticle((current) => current?.id === article.id ? { ...current, ...updates } : current);
  };

  const handleToggleReadState = async (article: Article) => {
    const nextState = article.state === 'READ' ? 'UNREAD' : 'READ';
    await db.articles.update(article.id, { state: nextState });
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, state: nextState } : a))
    );
    setSelectedArticle((current) => current?.id === article.id ? { ...current, state: nextState } : current);
  };

  const handleSelectArticle = async (article: Article) => {
    if (article.state === 'UNREAD') {
      await db.articles.update(article.id, { state: 'READ' });
      if (inboxReadMode !== 'ALL') {
        listStart.current?.focus({ preventScroll: true });
        setFocusedIndex(-1);
      }
      const updated = { ...article, state: 'READ' as const };
      setArticles((prev) =>
        prev.map((a) => (a.id === article.id ? updated : a))
      );
      setSelectedArticle(updated);
    } else {
      setSelectedArticle(article);
    }
  };

  const handleMarkAllRead = async () => {
    const unreadIds = new Set(articles.filter((article) => article.state === 'UNREAD').map((article) => article.id));
    if (!unreadIds.size) return;

    await db.articles.bulkUpdate([...unreadIds].map((key) => ({ key, changes: { state: 'READ' } })));
    setArticles((previous) =>
      previous.map((article) => unreadIds.has(article.id) && article.state === 'UNREAD'
        ? { ...article, state: 'READ' }
        : article)
    );
  };

  const handleUpdateArticleContent = async (articleId: string, contentHtml: string) => {
    await db.articles.update(articleId, { contentHtml });
    setArticles((prev) =>
      prev.map((a) => (a.id === articleId ? { ...a, contentHtml } : a))
    );
  };

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"], .action-menu')) return;
      if (e.key === 'Enter' && target instanceof HTMLElement && target.closest('button, a')) return;
      if (selectedArticle || isSourceManagerOpen || isShortcutsOpen) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        searchInput.current?.focus();
      } else if (['j', 'ArrowDown', 'k', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        if (!filteredArticles.length) return;
        const direction = e.key === 'j' || e.key === 'ArrowDown' ? 1 : -1;
        const next = focusedIndex < pageStart || focusedIndex >= pageStart + pageSize
          ? pageStart
          : Math.max(0, Math.min(focusedIndex + direction, filteredArticles.length - 1));
        setFocusedIndex(next);
        setPageIndex(Math.floor(next / pageSize));
      } else if (e.key === 'Enter' || e.key === 'o') {
        if (focusedIndex >= 0 && focusedIndex < filteredArticles.length) {
          handleSelectArticle(filteredArticles[focusedIndex]);
        }
      } else if (e.key === 's') {
        if (focusedIndex >= 0 && focusedIndex < filteredArticles.length) {
          handleToggleFavorite(filteredArticles[focusedIndex]);
        }
      } else if (e.key === 'b') {
        if (focusedIndex >= 0 && focusedIndex < filteredArticles.length) {
          handleToggleSaveForLater(filteredArticles[focusedIndex]);
        }
      } else if (e.key === 'e') {
        if (focusedIndex >= 0 && focusedIndex < filteredArticles.length) {
          handleArchive(filteredArticles[focusedIndex]);
        }
      } else if (e.key === 't') {
        if (!e.repeat) toggleTheme();
      } else if (e.key === 'v') {
        setIsCompact((prev) => !prev);
      } else if (e.key === '?') {
        setIsShortcutsOpen(true);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    filteredArticles,
    inboxReadMode,
    focusedIndex,
    pageStart,
    selectedArticle,
    isSourceManagerOpen,
    isShortcutsOpen,
    toggleTheme,
  ]);

  const lastRefresh = sources.reduce((latest, source) => Math.max(latest, source.lastSuccessTime || 0), 0);
  const lastRefreshLabel = lastRefresh
    ? `Last refreshed ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(lastRefresh)}`
    : 'Ready to refresh';
  const filtered = selectedCategory !== 'ALL' || !!searchQuery.trim();
  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    resetBrowsing();
  };

  return (
    <div className="app-shell">
      <a href="#library" className="skip-link">Skip to reading list</a>
      <Header
        isSyncing={isSyncing}
        onSync={syncFeeds}
        onOpenSourceManager={() => setIsSourceManagerOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
        isCompact={isCompact}
        onToggleCompact={() => setIsCompact((prev) => !prev)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
      />

      <div className="library-layout">
        <aside className="library-sidebar">
          <LibraryNavigation
            currentTab={currentTab}
            onSelectTab={(tab) => { setCurrentTab(tab); resetBrowsing(); }}
            counts={{ INBOX: unreadCount, SAVED: savedCount, FAVORITES: favoriteCount }}
          />
        </aside>
        <main id="library" className="library-main" tabIndex={-1}>
          <div className="library-heading">
            <h1>{readingSections[currentTab].label}</h1>
            <p className="feed-status" role="status">{syncStatus || (currentTab === 'INBOX' && unreadCount ? `${unreadCount} unread · ${lastRefreshLabel}` : lastRefreshLabel)}</p>
          </div>
          {syncIssue && (
            <div className="feed-warning" role="status">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{syncIssue}</span>
              <button type="button" onClick={() => setIsSourceManagerOpen(true)}>View sources</button>
            </div>
          )}
          <div className="library-filters">
            <div className="article-search">
              <Search size={18} aria-hidden="true" />
              <input
                ref={searchInput} type="search" placeholder="Search articles" aria-label="Search articles"
                value={searchQuery} onChange={(event) => { setSearchQuery(event.target.value); resetBrowsing(); }}
              />
              {searchQuery ? (
                <button type="button" className="icon-button" aria-label="Clear search" onClick={() => {
                  setSearchQuery(''); resetBrowsing(); searchInput.current?.focus();
                }}><X size={17} aria-hidden="true" /></button>
              ) : <kbd aria-hidden="true">/</kbd>}
            </div>
            <CategoryFilter
              selectedCategory={selectedCategory}
              onSelectCategory={(category) => { setSelectedCategory(category); resetBrowsing(); }}
              categoryCounts={categoryCounts}
            />
            <SortMenu value={sortOption} onChange={(option) => {
              setSortOption(option);
              localStorage.setItem(sortStorageKey, option);
              resetBrowsing();
            }} readArticles={currentTab === 'INBOX' ? { value: readMode, onChange: changeReadMode } : undefined} />
          </div>
          <div className="feed-meta" ref={listStart} tabIndex={-1}>
            <span aria-live="polite">
              {pageCount > 1 ? `${pageStart + 1}–${pageStart + visibleArticles.length} of ` : ''}
              {filteredArticles.length.toLocaleString()} {filteredArticles.length === 1 ? 'article' : 'articles'}
            </span>
            <div className="feed-actions">
              <button type="button" className="quiet-button view-toggle" aria-pressed={isCompact}
                onClick={() => setIsCompact((previous) => !previous)}>
                {isCompact ? <LayoutGrid size={17} aria-hidden="true" /> : <List size={17} aria-hidden="true" />}
                Compact
              </button>
              {currentTab === 'INBOX' && unreadCount > 0 && (
                <button type="button" className="quiet-button" onClick={handleMarkAllRead}>
                  <CheckCheck size={17} aria-hidden="true" /> Mark all read
                </button>
              )}
            </div>
          </div>
          {filteredArticles.length ? (
            <div className={`reading-list ${isCompact ? 'reading-list-compact' : ''}`}>
              {visibleArticles.map((article, idx) => (
                <div key={article.id} ref={(element) => { articleRefs.current[idx] = element; }}
                  data-keyboard-current={focusedIndex === pageStart + idx || undefined}>
                  <ArticleCard
                    article={article}
                    onSelect={handleSelectArticle}
                    onToggleFavorite={handleToggleFavorite}
                    onToggleSaveForLater={handleToggleSaveForLater}
                    onArchive={handleArchive}
                    onUnarchive={handleUnarchive}
                    isCompact={isCompact}
                  />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState tab={currentTab} loading={isSyncing && !articles.length} filtered={filtered} onClearFilters={clearFilters}
              onShowRead={inboxReadMode === 'HIDE_READ' && articles.some((article) => article.state === 'READ')
                ? () => { changeReadMode('ALL'); listStart.current?.focus(); } : undefined} />
          )}
          {pageCount > 1 && (
            <nav className="reading-pagination" aria-label="Article pages">
              <button type="button" className="quiet-button" disabled={currentPage === 0}
                onClick={() => changePage(currentPage - 1)}>
                <ChevronLeft size={17} aria-hidden="true" /> Previous
              </button>
              <span>Page {currentPage + 1} of {pageCount}</span>
              <button type="button" className="quiet-button" disabled={currentPage + 1 === pageCount}
                onClick={() => changePage(currentPage + 1)}>
                Next <ChevronRight size={17} aria-hidden="true" />
              </button>
            </nav>
          )}
        </main>
      </div>

      {selectedArticle && (
        <ReaderModal
          key={selectedArticle.id}
          article={selectedArticle}
          onClose={() => setSelectedArticle(null)}
          onToggleFavorite={handleToggleFavorite}
          onToggleSaveForLater={handleToggleSaveForLater}
          onArchive={handleArchive}
          onUnarchive={handleUnarchive}
          onToggleReadState={handleToggleReadState}
          onUpdateArticleContent={handleUpdateArticleContent}
        />
      )}

      {/* Source Manager Modal */}
      <SourceManagerModal
        isOpen={isSourceManagerOpen}
        onClose={() => setIsSourceManagerOpen(false)}
        onSourcesUpdated={() => {
          reloadSources();
          reloadArticles();
        }}
      />

      {/* Keyboard Shortcuts Sheet */}
      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
};

export default App;
