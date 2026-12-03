import { Archive, Bookmark, Inbox, Search, Star } from 'lucide-react';
import type { InboxTab } from '../types';

interface EmptyStateProps {
  tab: InboxTab;
  filtered: boolean;
  loading: boolean;
  onClearFilters: () => void;
  onShowRead?: () => void;
}

const content = {
  INBOX: { icon: Inbox, title: 'Your inbox is empty', description: 'Refresh your sources to check for new articles.' },
  SAVED: { icon: Bookmark, title: 'Nothing saved yet', description: 'Bookmark an article to keep it here for later.' },
  FAVORITES: { icon: Star, title: 'No favorites yet', description: 'Star an article you want to come back to.' },
  ARCHIVE: { icon: Archive, title: 'Your archive is empty', description: 'Archived articles stay here so you can find them again.' },
};

export function EmptyState({ tab, filtered, loading, onClearFilters, onShowRead }: EmptyStateProps) {
  const { icon: Icon, title, description } = content[tab];
  if (loading) {
    return <div className="empty-state" role="status"><Inbox size={25} aria-hidden="true" /><h2>Checking your feeds</h2><p>Articles will appear as they arrive.</p></div>;
  }
  return (
    <div className="empty-state">
      {filtered ? <Search size={25} aria-hidden="true" /> : <Icon size={25} aria-hidden="true" />}
      <h2>{filtered ? 'No matching articles' : onShowRead ? 'No unread articles' : title}</h2>
      <p>{filtered ? 'Try a different search or topic.' : onShowRead ? 'New articles will appear here after a refresh.' : description}</p>
      {onShowRead && <button type="button" className="quiet-button" onClick={onShowRead}>Show read articles</button>}
      {filtered && <button type="button" className="quiet-button" onClick={onClearFilters}>Clear filters</button>}
    </div>
  );
}
