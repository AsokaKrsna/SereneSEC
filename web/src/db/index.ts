import Dexie, { type Table } from 'dexie';
import type { Article, Source, Tag, Bookmark } from '../types';
import defaultSourcesData from '../assets/sources_default.json';

const retiredUrls: Record<string, string> = {
  'rekt-news': 'https://rekt.news/feed/',
  'rapid7-blog': 'https://www.rapid7.com/blog/feed/',
  'paradigm-research': 'https://www.paradigm.xyz/rss.xml',
  'nist-nvd': 'https://nvd.nist.gov/feeds/xml/cve/misc/nvd-rss.xml',
};

export class SereneSecDatabase extends Dexie {
  articles!: Table<Article, string>;
  sources!: Table<Source, string>;
  tags!: Table<Tag, string>;
  bookmarks!: Table<Bookmark, string>;

  constructor() {
    super('SereneSecDatabase');

    this.version(1).stores({
      articles: 'id, sourceId, category, state, publishedDate, isFavorite, isSavedForLater, createdAt',
      sources: 'id, category, isEnabled, isBuiltIn',
      tags: 'id, name',
      bookmarks: 'id, category, createdAt',
    });
    this.version(2).stores({}).upgrade(async (transaction) => {
      const sources = transaction.table<Source, string>('sources');
      for (const replacement of defaultSourcesData.sources) {
        const previousUrl = retiredUrls[replacement.id];
        if (!previousUrl) continue;
        const current = await sources.get(replacement.id);
        if (!current?.isBuiltIn || current.url !== previousUrl) continue;
        await sources.update(current.id, {
          url: replacement.url,
          type: replacement.type as Source['type'],
          errorCount: 0,
          lastErrorTime: undefined,
          lastErrorMessage: undefined,
        });
      }
    });
  }

  async initializeDefaults() {
    const count = await this.sources.count();
    if (count > 0) return;

    try {
      const sourcesToInsert: Source[] = defaultSourcesData.sources.map((raw: any) => ({
        id: raw.id,
        name: raw.name,
        url: raw.url,
        type: raw.type as Source['type'],
        category: raw.category as Source['category'],
        isEnabled: true,
        isBuiltIn: true,
        errorCount: 0,
        successCount: 0,
        totalArticlesFetched: 0,
        description: raw.description,
        iconUrl: raw.iconUrl,
      }));

      await this.sources.bulkAdd(sourcesToInsert);
      console.log(`Initialized ${sourcesToInsert.length} built-in security sources into IndexedDB`);
    } catch (err) {
      console.error('Failed to initialize default sources into IndexedDB:', err);
    }
  }
}

export const db = new SereneSecDatabase();
