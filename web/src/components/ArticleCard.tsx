import { useState } from 'react';
import { Archive, ArchiveRestore, ArrowUpRight, Bookmark, Check, Copy, Ellipsis, Star } from 'lucide-react';
import type { Article } from '../types';
import { ThreatBadges } from './ThreatBadges';
import { ActionMenu } from './ActionMenu';

interface ArticleCardProps {
  article: Article;
  onSelect: (article: Article) => void;
  onToggleFavorite: (article: Article) => void;
  onToggleSaveForLater: (article: Article) => void;
  onArchive: (article: Article) => void;
  onUnarchive: (article: Article) => void;
  isCompact?: boolean;
}

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

export function ArticleCard({
  article, onSelect, onToggleFavorite, onToggleSaveForLater, onArchive, onUnarchive, isCompact,
}: ArticleCardProps) {
  const [copyStatus, setCopyStatus] = useState('');
  const isUnread = article.state === 'UNREAD';
  const isArchived = article.state === 'ARCHIVED';
  const ArchiveIcon = isArchived ? ArchiveRestore : Archive;
  const published = article.publishedDate ? new Date(article.publishedDate) : null;
  const author = article.author?.trim();
  const distinctAuthor = author && author.toLowerCase() !== article.sourceName?.trim().toLowerCase();

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(article.contentUrl);
      setCopyStatus('Link copied');
    } catch {
      setCopyStatus('Could not copy link');
    }
  };

  return (
    <article className={`reading-row ${isCompact ? 'reading-row-compact' : ''}`}>
      <div className="reading-row-content">
        <div className="article-meta">
          <span className="article-source">
            {isUnread && <span className="unread-dot" aria-label="Unread" role="img" />}
            {article.sourceName || 'Feed'}
          </span>
          {distinctAuthor && <span className="article-author">{author}</span>}
          {published && <time dateTime={published.toISOString()}>{dateFormat.format(published)}</time>}
        </div>
        <h2 className="article-title">
          <button type="button" onClick={() => onSelect(article)}>{article.title}</button>
        </h2>
        {!isCompact && article.summary && <p className="article-summary">{article.summary}</p>}
        <ThreatBadges article={article} />
      </div>
      <div className="article-actions">
        <button
          type="button" className="icon-button" onClick={() => onToggleSaveForLater(article)}
          aria-label={article.isSavedForLater ? 'Remove from saved' : 'Save for later'}
          aria-pressed={article.isSavedForLater} title={article.isSavedForLater ? 'Remove from saved' : 'Save for later'}
        >
          <Bookmark size={18} fill={article.isSavedForLater ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
        <ActionMenu label="Article actions" trigger={<Ellipsis size={21} aria-hidden="true" />}>
          <button type="button" onClick={() => onToggleFavorite(article)}>
            <Star size={17} fill={article.isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
            {article.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          </button>
          <button type="button" onClick={() => isArchived ? onUnarchive(article) : onArchive(article)}>
            <ArchiveIcon size={17} aria-hidden="true" />
            {isArchived ? 'Move to inbox' : 'Archive'}
          </button>
          <button type="button" onClick={copyLink}><Copy size={17} aria-hidden="true" /> Copy link</button>
          <a href={article.contentUrl} target="_blank" rel="noopener noreferrer">
            <ArrowUpRight size={17} aria-hidden="true" /> Open original
          </a>
        </ActionMenu>
      </div>
      <span className={copyStatus ? 'copy-feedback' : 'sr-only'} role="status" key={copyStatus}>
        {copyStatus === 'Link copied' && <Check size={13} aria-hidden="true" />}{copyStatus}
      </span>
    </article>
  );
}
