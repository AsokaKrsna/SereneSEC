import type { Article } from '../types';

const aiInboxLimit = 15;
const aiInboxDays = 60;
const day = 24 * 60 * 60 * 1000;

function isRecentAiArticle(article: Article, now: number): boolean {
  return article.publishedDate >= now - aiInboxDays * day && article.publishedDate <= now;
}

function newestAiArticlesFirst(a: Article, b: Article): number {
  return b.publishedDate - a.publishedDate || a.id.localeCompare(b.id);
}

export function curateAiFeed(articles: Article[], now: number): Article[] {
  const seen = new Set<string>();
  return articles.filter((article) => {
    if (!isRecentAiArticle(article, now) || seen.has(article.id)) return false;
    seen.add(article.id);
    return true;
  }).sort(newestAiArticlesFirst).slice(0, aiInboxLimit);
}
