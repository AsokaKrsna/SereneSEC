import { useEffect, useRef, useState } from 'react';
import {
  Archive, ArchiveRestore, ArrowLeft, ArrowUpRight, Bookmark, BookOpen, Check, CircleCheck,
  Copy, Ellipsis, Globe, Maximize2, Minimize2, Star,
} from 'lucide-react';
import DOMPurify from 'dompurify';
import type { Article } from '../types';
import { extractReadableArticle } from '../services/readability';
import { ActionMenu } from './ActionMenu';
import { ThreatBadges } from './ThreatBadges';

interface ReaderModalProps {
  article: Article;
  onClose: () => void;
  onToggleFavorite: (article: Article) => void;
  onToggleSaveForLater: (article: Article) => void;
  onArchive: (article: Article) => void;
  onUnarchive: (article: Article) => void;
  onToggleReadState: (article: Article) => void;
  onUpdateArticleContent: (articleId: string, contentHtml: string) => void;
}

type FontSize = 'small' | 'default' | 'large';

export function ReaderModal({
  article, onClose, onToggleFavorite, onToggleSaveForLater, onArchive, onUnarchive,
  onToggleReadState, onUpdateArticleContent,
}: ReaderModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [view, setView] = useState<'reader' | 'website'>('reader');
  const [expanded, setExpanded] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const [family, setFamily] = useState(() => localStorage.getItem('serenesec_reader_family') === 'sans' ? 'sans' : 'serif');
  const [size, setSize] = useState<FontSize>(() => {
    const saved = localStorage.getItem('serenesec_reader_size');
    return saved === 'small' || saved === 'large' ? saved : 'default';
  });
  const [content, setContent] = useState(article.contentHtml || '');
  const [loading, setLoading] = useState(!article.contentHtml || article.contentHtml.length < 500);
  const [copyStatus, setCopyStatus] = useState('');
  const [progress, setProgress] = useState(0);
  const read = article.state === 'READ';
  const archived = article.state === 'ARCHIVED';
  const ArchiveIcon = archived ? ArchiveRestore : Archive;
  const date = article.publishedDate ? new Date(article.publishedDate) : null;
  const author = article.author?.trim();

  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    element?.showModal();
    document.body.classList.add('reading-open');
    return () => {
      element?.close();
      document.body.classList.remove('reading-open');
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('serenesec_reader_family', family);
    localStorage.setItem('serenesec_reader_size', size);
  }, [family, size]);

  const handleContent = useRef(onUpdateArticleContent);
  useEffect(() => {
    handleContent.current = onUpdateArticleContent;
  }, [onUpdateArticleContent]);

  const { id, contentUrl, contentHtml } = article;
  const hasFullContent = Boolean(contentHtml && contentHtml.length >= 500);
  useEffect(() => {
    if (hasFullContent || !contentUrl) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    extractReadableArticle(contentUrl)
      .then((result) => {
        if (!active || !result?.content) return;
        setContent(result.content);
        handleContent.current(id, result.content);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id, contentUrl, hasFullContent]);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (frame.current && event.source === frame.current.contentWindow && event.data?.type === 'SWITCH_TO_READER') {
        setView('reader');
      }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);

  const updateProgress = () => {
    if (!scroll.current) return;
    const { scrollHeight, clientHeight, scrollTop } = scroll.current;
    const distance = scrollHeight - clientHeight;
    setProgress(distance > 0 ? Math.min(100, Math.max(0, 100 * scrollTop / distance)) : 0);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(article.contentUrl);
      setCopyStatus('Link copied');
    } catch {
      setCopyStatus('Could not copy link');
    }
  };

  const popOut = () => {
    window.open(article.contentUrl, '_blank', 'noopener,noreferrer,popup,width=1100,height=850');
  };

  return (
    <dialog
      ref={dialog} className={`reader-dialog ${expanded ? 'reader-expanded' : ''}`}
      aria-labelledby="reader-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="reader-frame">
        <header className="reader-toolbar">
          <button type="button" className="quiet-button reader-back" onClick={onClose} autoFocus>
            <ArrowLeft size={19} aria-hidden="true" /> <span>Back</span>
          </button>
          <div className="reader-switch" role="group" aria-label="Reading view">
            <button type="button" aria-pressed={view === 'reader'} onClick={() => setView('reader')}>
              <BookOpen size={16} aria-hidden="true" /> Reader
            </button>
            <button type="button" aria-pressed={view === 'website'} onClick={() => {
              if (view !== 'website') setFrameReady(false);
              setView('website');
            }}>
              <Globe size={16} aria-hidden="true" /> Website
            </button>
          </div>
          <div className="reader-actions">
            <button
              type="button" className="icon-button reader-save" onClick={() => onToggleSaveForLater(article)}
              aria-label={article.isSavedForLater ? 'Remove from saved' : 'Save for later'}
              aria-pressed={article.isSavedForLater}
            >
              <Bookmark size={19} fill={article.isSavedForLater ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
            <ActionMenu label="Reader actions" trigger={<Ellipsis size={22} aria-hidden="true" />}>
              <button type="button" onClick={() => onToggleReadState(article)}>
                <CircleCheck size={17} aria-hidden="true" /> {read ? 'Mark as unread' : 'Mark as read'}
              </button>
              <button type="button" onClick={() => onToggleFavorite(article)}>
                <Star size={17} fill={article.isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
                {article.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              </button>
              <button type="button" onClick={() => {
                if (archived) onUnarchive(article);
                else { onArchive(article); onClose(); }
              }}>
                <ArchiveIcon size={17} aria-hidden="true" /> {archived ? 'Move to inbox' : 'Archive'}
              </button>
              <button type="button" onClick={copyLink}><Copy size={17} aria-hidden="true" /> Copy link</button>
              <button type="button" onClick={popOut}><ArrowUpRight size={17} aria-hidden="true" /> Open in floating window</button>
              <button type="button" className="expand-option" onClick={() => setExpanded(!expanded)}>
                {expanded ? <Minimize2 size={17} aria-hidden="true" /> : <Maximize2 size={17} aria-hidden="true" />}
                {expanded ? 'Restore window' : 'Expand window'}
              </button>
            </ActionMenu>
          </div>
        </header>
        {copyStatus && <div className="reader-notice" role="status">{copyStatus === 'Link copied' && <Check size={15} aria-hidden="true" />}{copyStatus}</div>}

        {view === 'website' && (
          <div className="reader-web">
            <h1 id="reader-title" className="sr-only">{article.title}</h1>
            {!frameReady && <p className="reader-loading-site" role="status">Loading original website…</p>}
            <iframe
              ref={frame}
              src={`/api/feed?url=${encodeURIComponent(article.contentUrl)}&mode=webview`}
              title={article.title}
              onLoad={() => setFrameReady(true)}
              sandbox="allow-scripts allow-forms allow-popups"
            />
          </div>
        )}
        <div className="reader-focus" hidden={view !== 'reader'}>
          <div className="reader-tools">
            <div className="reading-type" role="group" aria-label="Text appearance">
              <button type="button" aria-label="Toggle reader typeface" onClick={() => setFamily(family === 'serif' ? 'sans' : 'serif')}>
                {family === 'serif' ? 'Serif' : 'Sans'}
              </button>
              {(['small', 'default', 'large'] as const).map((value, index) => (
                <button
                  key={value} type="button" aria-label={`${['Small', 'Default', 'Large'][index]} text`}
                  aria-pressed={size === value} onClick={() => setSize(value)}
                >
                  {['A−', 'A', 'A+'][index]}
                </button>
              ))}
            </div>
            <a href={article.contentUrl} target="_blank" rel="noopener noreferrer" className="original-link">
              Original <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </div>
          <div className="reader-progress" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
          <div className="reader-scroll" tabIndex={0} role="region" aria-label="Article text" ref={scroll} onScroll={updateProgress}>
            <article className="reader-column">
              <h1 id={view === 'reader' ? 'reader-title' : undefined}>{article.title}</h1>
              <div className="reader-byline">
                <strong>{article.sourceName || 'Feed'}</strong>
                {date && <time dateTime={date.toISOString()}>{date.toLocaleDateString(undefined, { dateStyle: 'long' })}</time>}
                {author && author.toLowerCase() !== article.sourceName?.trim().toLowerCase() && <span>By {author}</span>}
              </div>
              <ThreatBadges article={article} />
              <div className={`reader-prose reader-${size} reader-${family}`}>
                {content ? <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content) }} /> : (
                  <>
                    {loading && <p className="reader-feedback" role="status">Preparing the reader view…</p>}
                    {article.summary && <p>{article.summary}</p>}
                    {!loading && <p className="reader-feedback">The full text is unavailable here. <a href={article.contentUrl} target="_blank" rel="noopener noreferrer">Open the original article</a>.</p>}
                  </>
                )}
              </div>
            </article>
          </div>
        </div>
      </div>
    </dialog>
  );
}
