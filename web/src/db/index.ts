import Dexie, { type Table } from 'dexie';
import type { Article, Source, Tag, Bookmark } from '../types';
import { builtInSources, isAiLibrary } from '../library';
import { curateAiFeed } from '../services/aiCuration';

const retiredUrls: Record<string, string> = {
  'rekt-news': 'https://rekt.news/feed/',
  'rapid7-blog': 'https://www.rapid7.com/blog/feed/',
  'paradigm-research': 'https://www.paradigm.xyz/rss.xml',
  'nist-nvd': 'https://nvd.nist.gov/feeds/xml/cve/misc/nvd-rss.xml',
};

// Built-in releases that the first SereneAI catalog enabled automatically.
const formerDefaultReleases = new Set([
  'ai-openai-openai-python',
  'ai-anthropics-anthropic-sdk-python',
  'ai-googleapis-python-genai',
  'ai-huggingface-transformers',
  'ai-huggingface-diffusers',
  'ai-ollama-ollama',
  'ai-eleutherai-lm-evaluation-harness',
  'ai-stanfordnlp-dspy',
  'ai-open-webui-open-webui',
  'ai-gradio-app-gradio',
  'ai-simonw-llm',
  'ai-aider-ai-aider',
  'ai-huggingface-smolagents',
  'ai-langgenius-dify',
  'ai-ukgovernmentbeis-inspect_ai',
  'ai-explodinggradients-ragas',
]);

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
    if (isAiLibrary) {
      this.version(3).stores({}).upgrade(async (transaction) => {
        const sources = transaction.table<Source, string>('sources');
        const articles = transaction.table<Article, string>('articles');
        const knownReleases = new Map(builtInSources
          .filter((source) => source.category === 'RELEASES')
          .map((source) => [source.id, source.url]));
        const existing = await sources.toArray();
        const releaseIds = existing.filter((source) => source.isBuiltIn
          && knownReleases.get(source.id) === source.url).map((source) => source.id);
        const retired = new Set(releaseIds.filter((id) => formerDefaultReleases.has(id)));

        await sources.bulkUpdate(releaseIds.map((id) => ({
          key: id,
          changes: retired.has(id) ? { category: 'RELEASES', isEnabled: false } : { category: 'RELEASES' },
        })));
        await articles.where('sourceId').anyOf(releaseIds).modify((article) => {
          article.category = 'RELEASES';
          if (retired.has(article.sourceId)) article.state = 'ARCHIVED';
        });

        const knownIds = new Set(existing.map((source) => source.id));
        const knownUrls = new Set(existing.map((source) => source.url));
        await sources.bulkAdd(this.defaultSourceRecords().filter((source) =>
          source.category !== 'RELEASES' && !knownIds.has(source.id) && !knownUrls.has(source.url)
        ));
      });
      this.version(4).stores({}).upgrade(async (transaction) => {
        const sources = transaction.table<Source, string>('sources');
        const articles = transaction.table<Article, string>('articles');
        const broaderFeeds = [
          ['editorial-deepmind', 'https://deepmind.google/blog/rss.xml'],
          ['editorial-huggingface', 'https://huggingface.co/blog/feed.xml'],
        ];
        for (const [id, url] of broaderFeeds) {
          const source = await sources.get(id);
          if (!source?.isBuiltIn || source.url !== url) continue;
          await sources.update(id, { isEnabled: false });
          await articles.where('sourceId').equals(id).modify({ state: 'ARCHIVED' });
        }
      });
    }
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

  async archiveAiBacklog(now = Date.now()) {
    if (!isAiLibrary) return;

    await this.transaction('rw', this.sources, this.articles, async () => {
      const sources = (await this.sources.toArray()).filter((source) => source.isBuiltIn);
      const groups = new Map(sources.map((source) => [source.id, [] as Article[]]));
      const candidates = await this.articles.where('sourceId').anyOf([...groups.keys()])
        .filter((article) => article.state !== 'ARCHIVED' && !article.restoredToInbox).toArray();

      for (const article of candidates) groups.get(article.sourceId)?.push(article);

      const keep = new Set([...groups.values()].flatMap((articles) =>
        curateAiFeed(articles, now).map((article) => article.id)
      ));
      const overflow = candidates.filter((article) => !keep.has(article.id)).map((article) => article.id);
      await this.articles.where('id').anyOf(overflow).modify({ state: 'ARCHIVED' });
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
