import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react';
import type { Category } from '../types';
import { ActionMenu } from './ActionMenu';
import { libraryCategories } from '../library';
import { categoryLabels } from './ThreatBadges';

type Topic = Category | 'ALL';

interface CategoryFilterProps {
  selectedCategory: Topic;
  onSelectCategory: (category: Topic) => void;
  categoryCounts: Partial<Record<Topic, number>>;
}


export function CategoryFilter({ selectedCategory, onSelectCategory, categoryCounts }: CategoryFilterProps) {
  const label = selectedCategory === 'ALL' ? 'All topics' : categoryLabels[selectedCategory];
  const categories = [...new Set([
    ...libraryCategories,
    ...Object.keys(categoryCounts).filter((category) => category !== 'ALL') as Category[],
  ])];
  const orderedTopics: [Topic, string][] = [
    ['ALL', 'All topics'],
    ...categories.sort((a, b) => Number(!!categoryCounts[b]) - Number(!!categoryCounts[a])
      || (categoryLabels[a] ?? a).localeCompare(categoryLabels[b] ?? b))
      .map((category): [Category, string] => [category, categoryLabels[category] ?? category]),
  ];

  return (
    <ActionMenu label={`Filter by topic: ${label}`} className="filter-picker topic-picker" trigger={
      <>
        <SlidersHorizontal className="filter-icon" size={16} aria-hidden="true" />
        <span>{label}</span>
        <ChevronDown className="filter-chevron" size={15} aria-hidden="true" />
      </>
    }>
      {orderedTopics.map(([topic, name]) => (
        <button key={topic} type="button" aria-pressed={selectedCategory === topic} onClick={() => onSelectCategory(topic)}>
          <span className="filter-option-label">{name}</span>
          <span className="topic-count">{categoryCounts[topic] ?? 0}</span>
          <Check className="filter-check" size={16} aria-hidden="true" />
        </button>
      ))}
    </ActionMenu>
  );
}
