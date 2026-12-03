import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import type { Category } from '../types';
import { categoryLabels } from './ThreatBadges';

interface CategoryFilterProps {
  selectedCategory: Category | 'ALL';
  onSelectCategory: (category: Category | 'ALL') => void;
  categoryCounts: Partial<Record<Category | 'ALL', number>>;
}

const categories = Object.entries(categoryLabels).sort(([, a], [, b]) => a.localeCompare(b));

export function CategoryFilter({ selectedCategory, onSelectCategory, categoryCounts }: CategoryFilterProps) {
  return (
    <div className="topic-select">
      <SlidersHorizontal size={16} aria-hidden="true" />
      <select
        aria-label="Filter by topic"
        value={selectedCategory}
        onChange={(event) => onSelectCategory(event.target.value as Category | 'ALL')}
      >
        <option value="ALL">All topics</option>
        {categories.map(([category, label]) => {
          const count = categoryCounts[category as Category];
          return <option key={category} value={category}>{label}{count ? ` (${count})` : ''}</option>;
        })}
      </select>
      <ChevronDown size={15} aria-hidden="true" />
    </div>
  );
}
