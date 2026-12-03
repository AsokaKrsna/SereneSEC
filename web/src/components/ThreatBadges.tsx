import React from 'react';
import type { Article, Category } from '../types';

interface ThreatBadgesProps {
  article: Article;
}

export const categoryLabels: Record<Category, string> = {
  NEWS: 'News',
  MODELS: 'Models & labs',
  POLICY: 'Policy & society',
  RELEASES: 'Release notes',
  SAFETY: 'Evaluation & safety',
  TOOLS: 'Tools',
  CVE: 'CVE',
  RESEARCH: 'Research',
  THREAT_INTEL: 'Threat Intel',
  BLOCKCHAIN: 'Blockchain',
  GOV_ADVISORY: 'Gov Advisory',
  MALWARE: 'Malware',
  EXPLOITS: 'Exploits',
  PROGRAMS: 'Programs',
  WRITEUPS: 'Writeups',
  PODCAST: 'Podcast',
  LEARNING: 'Learning',
  DEFENSE: 'Defense',
  CLOUD: 'Cloud',
  TRADECRAFT: 'Tradecraft',
  INCIDENTS: 'Incidents',
  CONFERENCE: 'Conference',
};

export const ThreatBadges: React.FC<ThreatBadgesProps> = ({ article }) => {
  const cveRegex = /\bCVE-\d{4}-\d{4,}\b/gi;
  const inTitle = Array.from(article.title.matchAll(cveRegex), (m) => m[0].toUpperCase());
  const inSummary = article.summary
    ? Array.from(article.summary.matchAll(cveRegex), (m) => m[0].toUpperCase())
    : [];
  const cves = Array.from(new Set([...inTitle, ...inSummary])).slice(0, 2);

  const isCisa =
    article.sourceId.toLowerCase().includes('cisa') ||
    article.title.toLowerCase().includes('cisa');

  const isZeroDay =
    article.title.toLowerCase().includes('zero-day') ||
    article.title.toLowerCase().includes('0-day') ||
    article.title.toLowerCase().includes('zeroday');

  const isDeFiExploit =
    article.category === 'BLOCKCHAIN' &&
    (article.title.toLowerCase().includes('exploit') ||
      article.title.toLowerCase().includes('hack') ||
      article.title.toLowerCase().includes('drain') ||
      article.title.toLowerCase().includes('rekt'));

  const categoryLabel = categoryLabels[article.category] ?? categoryLabels.NEWS;

  return (
    <div className="threat-tags">
      <span className="threat-tag">{categoryLabel}</span>
      {isCisa && <span className="threat-tag threat-tag-alert">CISA alert</span>}
      {isZeroDay && <span className="threat-tag threat-tag-alert">Zero-day</span>}
      {isDeFiExploit && <span className="threat-tag threat-tag-alert">DeFi exploit</span>}
      {cves.map((cve) => <span key={cve} className="threat-tag threat-tag-alert">{cve}</span>)}
    </div>
  );
};
