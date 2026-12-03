import { ArrowDownWideNarrow, Check, ChevronDown } from 'lucide-react';
import type { SortOption } from '../types';
import { ActionMenu } from './ActionMenu';

export const sortLabels: Record<SortOption, string> = {
  NEWEST: 'Newest first',
  OLDEST: 'Oldest first',
  TITLE_AZ: 'Title A–Z',
  BY_SOURCE: 'Source A–Z',
};

interface SortMenuProps {
  value: SortOption;
  onChange: (value: SortOption) => void;
}

export function SortMenu({ value, onChange }: SortMenuProps) {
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
    </ActionMenu>
  );
}
