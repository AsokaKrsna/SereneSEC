import { ArrowDownWideNarrow, Check, ChevronDown } from 'lucide-react';
import type { InboxReadMode, SortOption } from '../types';
import { ActionMenu } from './ActionMenu';

export const sortLabels: Record<SortOption, string> = {
  NEWEST: 'Newest first',
  OLDEST: 'Oldest first',
  TITLE_AZ: 'Title A–Z',
  BY_SOURCE: 'Source A–Z',
};

export const readModeLabels: Record<InboxReadMode, string> = {
  ALL: 'Show all',
  UNREAD_FIRST: 'Unread first',
  HIDE_READ: 'Hide read',
};

interface SortMenuProps {
  value: SortOption;
  onChange: (value: SortOption) => void;
  readArticles?: { value: InboxReadMode; onChange: (value: InboxReadMode) => void };
}

export function SortMenu({ value, onChange, readArticles }: SortMenuProps) {
  return (
    <ActionMenu label={`Sort articles: ${sortLabels[value]}`} className="filter-picker sort-picker" trigger={
      <>
        <ArrowDownWideNarrow className="filter-icon" size={16} aria-hidden="true" />
        <span>{sortLabels[value]}</span>
        <ChevronDown className="filter-chevron" size={15} aria-hidden="true" />
      </>
    }>
      {(Object.keys(sortLabels) as SortOption[]).map((option) => (
        <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)}>
          <span className="filter-option-label">{sortLabels[option]}</span>
          <Check className="filter-check" size={16} aria-hidden="true" />
        </button>
      ))}
      {readArticles && (
        <div className="sort-read-options" role="group" aria-label="Read articles">
          <p>Read articles</p>
          {(Object.keys(readModeLabels) as InboxReadMode[]).map((option) => (
            <button key={option} type="button" aria-pressed={readArticles.value === option} onClick={() => readArticles.onChange(option)}>
              <span className="filter-option-label">{readModeLabels[option]}</span>
              <Check className="filter-check" size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </ActionMenu>
  );
}
