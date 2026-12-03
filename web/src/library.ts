import securityCatalog from './assets/sources_default.json';
import aiCatalog from './assets/sources_ai.json';
import type { Category, Source } from './types';

type BuiltInSource = Pick<Source, 'id' | 'name' | 'url' | 'type' | 'category' | 'description' | 'iconUrl'>
  & { enabledByDefault?: boolean };

export const isAiLibrary = /^\/ai\/?$/.test(window.location.pathname);
export const libraryName = isAiLibrary ? 'SereneAI' : 'SereneSec';
export const libraryKey = isAiLibrary ? 'sereneai' : 'serenesec';
export const repositoryUrl = 'https://github.com/AsokaKrsna/SereneSEC';

export const builtInSources = (isAiLibrary ? aiCatalog.sources : securityCatalog.sources) as BuiltInSource[];

const aiCategories: Category[] = ['MODELS', 'RESEARCH', 'TOOLS', 'LEARNING', 'SAFETY', 'NEWS', 'POLICY', 'RELEASES'];
const securityCategories: Category[] = [
  'NEWS', 'BLOCKCHAIN', 'CVE', 'THREAT_INTEL', 'RESEARCH', 'TOOLS', 'MALWARE',
  'EXPLOITS', 'GOV_ADVISORY', 'WRITEUPS', 'CLOUD', 'DEFENSE', 'TRADECRAFT',
  'INCIDENTS', 'PODCAST', 'LEARNING', 'PROGRAMS', 'CONFERENCE',
];

export const libraryCategories = isAiLibrary ? aiCategories : securityCategories;
