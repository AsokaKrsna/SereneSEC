import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { Article, Category, InboxTab, Source } from './types';
import { db } from './db';
import { fetchFeedXml } from './services/feedFetcher';
import { feedRequestUrl, parseFeedXml } from './services/feedParser';
import { Header, LibraryNavigation, readingSections } from './components/Header';
import { CategoryFilter } from './components/CategoryFilter';
import { ArticleCard } from './components/ArticleCard';
import { ReaderModal } from './components/ReaderModal';
import { SourceManagerModal } from './components/SourceManagerModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { EmptyState } from './components/EmptyState';
import { AlertCircle, CheckCheck, Search, X } from 'lucide-react';

export const App: React.FC = () => {
  const [articles, setArticles] = useState<Article[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [currentTab, setCurrentTab] = useState<InboxTab>('INBOX');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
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
    const saved = localStorage.getItem('serenesec_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return 'dark';
  });

  // Layout density: comfortable (cards) vs compact (list)
  const [isCompact, setIsCompact] = useState<boolean>(() => {
    return localStorage.getItem('serenesec_compact') === 'true';
  });

  // Active highlighted article index for keyboard navigation
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const articleRefs = useRef<(HTMLElement | null)[]>([]);

  // Apply theme class to root
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('serenesec_theme', theme);
  }, [theme]);

  // Persist compact mode
  useEffect(() => {
    localStorage.setItem('serenesec_compact', String(isCompact));
  }, [isCompact]);

  // Load articles from Dexie IndexedDB
  const reloadArticles = useCallback(async () => {
    const list = await db.articles.toArray();
    list.sort((a, b) => b.publishedDate - a.publishedDate);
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
              const parsed = parseFeedXml(xml, source);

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

        // Update live state as batches finish
        if (totalNewArticles > 0) {
          await reloadArticles();
        }
      }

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
      await db.initializeDefaults();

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
      if (existingArticles === 0) {
        // Initial sync on first launch
        await syncFeeds();
      } else {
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

  // Category counts within current tab
  const categoryCounts = useMemo(() => {
    let baseList = articles;
    if (currentTab === 'INBOX') {
      baseList = articles.filter((a) => a.state !== 'ARCHIVED');
    } else if (currentTab === 'FAVORITES') {
      baseList = articles.filter((a) => a.isFavorite);
    } else if (currentTab === 'SAVED') {
      baseList = articles.filter((a) => a.isSavedForLater);
    } else if (currentTab === 'ARCHIVE') {
      baseList = articles.filter((a) => a.state === 'ARCHIVED');
    }

    const counts: Partial<Record<Category | 'ALL', number>> = {
      ALL: baseList.length,
    };

    baseList.forEach((a) => {
      counts[a.category] = (counts[a.category] || 0) + 1;
    });

    return counts;
  }, [articles, currentTab]);

  // Filtered and sorted article stream
  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      // 1. Tab filter
      if (currentTab === 'INBOX' && a.state === 'ARCHIVED') return false;
      if (currentTab === 'FAVORITES' && !a.isFavorite) return false;
      if (currentTab === 'SAVED' && !a.isSavedForLater) return false;
      if (currentTab === 'ARCHIVE' && a.state !== 'ARCHIVED') return false;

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
    });
  }, [articles, currentTab, selectedCategory, searchQuery]);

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
    await db.articles.update(article.id, { state: 'ARCHIVED' });
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, state: 'ARCHIVED' } : a))
    );
    if (selectedArticle && selectedArticle.id === article.id) {
      setSelectedArticle(null);
    }
  };

  const handleUnarchive = async (article: Article) => {
    await db.articles.update(article.id, { state: 'READ' });
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, state: 'READ' } : a))
    );
    setSelectedArticle((current) => current?.id === article.id ? { ...current, state: 'READ' } : current);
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
    const unreadIds = articles.filter((a) => a.state === 'UNREAD').map((a) => a.id);
    if (unreadIds.length === 0) return;

    for (const id of unreadIds) {
      await db.articles.update(id, { state: 'READ' });
    }
    setArticles((prev) =>
      prev.map((a) => (a.state === 'UNREAD' ? { ...a, state: 'READ' } : a))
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
      } else if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = Math.min(prev + 1, filteredArticles.length - 1);
          articleRefs.current[next]?.scrollIntoView({ block: 'nearest' });
          return next;
        });
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = filteredArticles.length ? Math.max(prev - 1, 0) : -1;
          articleRefs.current[next]?.scrollIntoView({ block: 'nearest' });
          return next;
        });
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
        setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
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
    focusedIndex,
    selectedArticle,
    isSourceManagerOpen,
    isShortcutsOpen,
  ]);

  const lastRefresh = sources.reduce((latest, source) => Math.max(latest, source.lastSuccessTime || 0), 0);
  const lastRefreshLabel = lastRefresh
    ? `Last refreshed ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(lastRefresh)}`
    : 'Ready to refresh';
  const filtered = selectedCategory !== 'ALL' || !!searchQuery.trim();
  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setFocusedIndex(-1);
  };

  return (
    <div className="app-shell">
      <a href="#library" className="skip-link">Skip to reading list</a>
      <Header
        isSyncing={isSyncing}
        onSync={syncFeeds}
        onOpenSourceManager={() => setIsSourceManagerOpen(true)}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        isCompact={isCompact}
        onToggleCompact={() => setIsCompact((prev) => !prev)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
      />

      <div className="library-layout">
        <aside className="library-sidebar">
          <LibraryNavigation
            currentTab={currentTab}
            onSelectTab={(tab) => { setCurrentTab(tab); setFocusedIndex(-1); }}
            counts={{ INBOX: unreadCount, SAVED: savedCount, FAVORITES: favoriteCount }}
          />
        </aside>
        <main id="library" className="library-main" tabIndex={-1}>
          <div className="library-heading">
            <h1 key={currentTab}>{readingSections[currentTab].label}</h1>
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
                value={searchQuery} onChange={(event) => { setSearchQuery(event.target.value); setFocusedIndex(-1); }}
              />
              {searchQuery ? (
                <button type="button" className="icon-button" aria-label="Clear search" onClick={() => {
                  setSearchQuery(''); setFocusedIndex(-1); searchInput.current?.focus();
                }}><X size={17} aria-hidden="true" /></button>
              ) : <kbd aria-hidden="true">/</kbd>}
            </div>
            <CategoryFilter
              selectedCategory={selectedCategory}
              onSelectCategory={(category) => { setSelectedCategory(category); setFocusedIndex(-1); }}
              categoryCounts={categoryCounts}
            />
          </div>
          <div className="feed-meta">
            <span>{filteredArticles.length} {filteredArticles.length === 1 ? 'article' : 'articles'}</span>
            {currentTab === 'INBOX' && unreadCount > 0 && (
              <button type="button" className="quiet-button" onClick={handleMarkAllRead}>
                <CheckCheck size={17} aria-hidden="true" /> Mark all read
              </button>
            )}
          </div>
          {filteredArticles.length ? (
            <div className="reading-list">
              {filteredArticles.map((article, idx) => (
                <div key={article.id} ref={(element) => { articleRefs.current[idx] = element; }}
                  data-keyboard-current={focusedIndex === idx || undefined}>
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
            <EmptyState tab={currentTab} loading={isSyncing && !articles.length} filtered={filtered} onClearFilters={clearFilters} />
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
