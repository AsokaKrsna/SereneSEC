import Dexie, { type Table } from 'dexie';
import type { Article, Source, Tag, Bookmark } from '../types';
import { builtInSources, isAiLibrary } from '../library';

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
    super(isAiLibrary ? 'SereneAIDatabase' : 'SereneSecDatabase');

    this.version(1).stores({
      articles: 'id, sourceId, category, state, publishedDate, isFavorite, isSavedForLater, createdAt',
      sources: 'id, category, isEnabled, isBuiltIn',
      tags: 'id, name',
      bookmarks: 'id, category, createdAt',
    });
    this.version(2).stores({}).upgrade(async (transaction) => {
      const sources = transaction.table<Source, string>('sources');
      for (const replacement of builtInSources) {
        const previousUrl = retiredUrls[replacement.id];
        if (!previousUrl) continue;
        const current = await sources.get(replacement.id);
        if (!current?.isBuiltIn || current.url !== previousUrl) continue;
        await sources.update(current.id, {
          url: replacement.url,
          type: replacement.type,
          errorCount: 0,
          lastErrorTime: undefined,
          lastErrorMessage: undefined,
        });
      }
    });
  }

  async initializeDefaults() {
    await this.transaction('rw', this.sources, async () => {
      if (await this.sources.count()) return;
      await this.sources.bulkAdd(this.defaultSourceRecords());
    });
  }

  async restoreBuiltInSources() {
    await this.transaction('rw', this.sources, async () => {
      const existing = await this.sources.toArray();
      const customIds = new Set(existing.filter((source) => !source.isBuiltIn).map((source) => source.id));
      await this.sources.bulkDelete(existing.filter((source) => source.isBuiltIn).map((source) => source.id));
      await this.sources.bulkAdd(this.defaultSourceRecords().filter((source) => !customIds.has(source.id)));
    });
  }

  private defaultSourceRecords(): Source[] {
    return builtInSources.map(({ enabledByDefault, ...source }) => ({
      ...source,
      isEnabled: enabledByDefault ?? true,
      isBuiltIn: true,
      errorCount: 0,
      successCount: 0,
      totalArticlesFetched: 0,
    }));
  }
}

export const db = new SereneSecDatabase();
