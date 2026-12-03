import React, { useState, useEffect, useId } from 'react';
import {
  X,
  Plus,
  Download,
  RefreshCw,
  AlertCircle,
  Trash2,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type { Source, Category, SourceType } from '../types';
import { db } from '../db';
import { UtilityDialog } from './UtilityDialog';
import { categoryLabels } from './ThreatBadges';
import { discoverFeed } from '../services/feedDiscovery';
import { exportToOpml, parseOpml } from '../services/opml';
import defaultSourcesData from '../assets/sources_default.json';

interface SourceManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSourcesUpdated: () => void;
}

const CATEGORIES: Category[] = [
  'NEWS',
  'BLOCKCHAIN',
  'CVE',
  'THREAT_INTEL',
  'RESEARCH',
  'TOOLS',
  'MALWARE',
  'EXPLOITS',
  'GOV_ADVISORY',
  'WRITEUPS',
  'CLOUD',
  'DEFENSE',
  'TRADECRAFT',
  'INCIDENTS',
  'PODCAST',
  'LEARNING',
  'PROGRAMS',
  'CONFERENCE',
];

export const SourceManagerModal: React.FC<SourceManagerModalProps> = ({
  isOpen,
  onClose,
  onSourcesUpdated,
}) => {
  const fieldId = useId();
  const [sourceQuery, setSourceQuery] = useState('');
  const [sources, setSources] = useState<Source[]>([]);
  const [activeTab, setActiveTab] = useState<'LIST' | 'ADD' | 'OPML'>('LIST');

  // Add source form state
  const [newUrl, setNewUrl] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<Category>('NEWS');
  const [newType, setNewType] = useState<SourceType>('RSS');
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveryMessage, setDiscoveryMessage] = useState<string | null>(null);

  // Status message
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadSources();
    }
  }, [isOpen]);

  const loadSources = async () => {
    const list = await db.sources.toArray();
    setSources(list.sort((a, b) => a.name.localeCompare(b.name)));
  };

  const handleToggleSource = async (source: Source) => {
    const updated = !source.isEnabled;
    setSources((prev) =>
      prev.map((s) => (s.id === source.id ? { ...s, isEnabled: updated } : s))
    );
    try {
      await db.sources.update(source.id, { isEnabled: updated });
      onSourcesUpdated();
    } catch {
      await loadSources();
      setStatusMessage(`Could not update ${source.name}. Try again.`);
    }
  };

  const handleDeleteSource = async (sourceId: string) => {
    await db.sources.delete(sourceId);
    setSources((prev) => prev.filter((s) => s.id !== sourceId));
    onSourcesUpdated();
  };

  const handleClearAllErrors = async () => {
    const list = await db.sources.toArray();
    for (const s of list) {
      if (s.errorCount > 0 || s.lastErrorMessage) {
        await db.sources.update(s.id, {
          errorCount: 0,
          lastErrorMessage: undefined,
        });
      }
    }
    await loadSources();
    setStatusMessage('Cleared all error warnings.');
    onSourcesUpdated();
  };

  const handleAutoDiscover = async () => {
    if (!newUrl) return;
    setIsDiscovering(true);
    setDiscoveryMessage(null);

    try {
      const candidate = await discoverFeed(newUrl);
      if (candidate && candidate.feedUrl) {
        setNewUrl(candidate.feedUrl);
        if (!newName && candidate.title) {
          setNewName(candidate.title);
        }
        setNewType(candidate.type);
        setDiscoveryMessage(`Auto-detected: ${candidate.title || candidate.feedUrl} (${candidate.type})`);
      } else {
        setDiscoveryMessage('No explicit feed link tag found; will try direct URL.');
      }
    } catch {
      setDiscoveryMessage('Could not auto-detect; verify the URL.');
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrl || !newName) return;

    const newSource: Source = {
      id: `custom_${Date.now()}`,
      name: newName.trim(),
      url: newUrl.trim(),
      type: newType,
      category: newCategory,
      isEnabled: true,
      isBuiltIn: false,
      errorCount: 0,
      successCount: 0,
      totalArticlesFetched: 0,
    };

    await db.sources.add(newSource);
    setNewUrl('');
    setNewName('');
    setDiscoveryMessage(null);
    setStatusMessage(`Added "${newSource.name}" successfully.`);
    await loadSources();
    setActiveTab('LIST');
    onSourcesUpdated();
  };

  const handleExportOpml = async () => {
    const allSources = await db.sources.toArray();
    const xml = exportToOpml(allSources);
    const blob = new Blob([xml], { type: 'text/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'serenesec_sources.opml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMessage('OPML export completed.');
  };

  const handleImportOpml = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseOpml(text);
      if (parsed.length === 0) {
        setStatusMessage('No valid feeds found in OPML file.');
        return;
      }

      for (const item of parsed) {
        const existing = await db.sources.where('url').equals(item.url).first();
        if (!existing) {
          await db.sources.add({
            id: `opml_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            name: item.name,
            url: item.url,
            type: item.type,
            category: item.category,
            isEnabled: true,
            isBuiltIn: false,
            errorCount: 0,
            successCount: 0,
            totalArticlesFetched: 0,
          });
        }
      }

      await loadSources();
      setStatusMessage(`Imported ${parsed.length} feeds from OPML.`);
      onSourcesUpdated();
    } catch (err) {
      setStatusMessage('Failed to parse OPML file.');
      console.error(err);
    }
  };

  const handleResetDefaults = async () => {
    if (!window.confirm('Reset all sources to SereneSec defaults? Custom sources will be retained.')) {
      return;
    }

    const defaultIds = new Set(defaultSourcesData.sources.map((s: any) => s.id));
    const customSources = (await db.sources.toArray()).filter((s) => !defaultIds.has(s.id));

    await db.sources.clear();
    await db.initializeDefaults();

    if (customSources.length > 0) {
      await db.sources.bulkAdd(customSources);
    }

    await loadSources();
    setStatusMessage('Built-in sources restored to default.');
    onSourcesUpdated();
  };

  const filteredSources = sources.filter((source) => `${source.name} ${source.url}`.toLowerCase().includes(sourceQuery.trim().toLowerCase()));
  const enabledCount = sources.filter((source) => source.isEnabled).length;

  return (
    <UtilityDialog open={isOpen} onClose={onClose} title="Sources">
      <div className="source-tabs" role="group" aria-label="Manage sources">
        <button type="button" aria-pressed={activeTab === 'LIST'} onClick={() => setActiveTab('LIST')}>Your feeds</button>
        <button type="button" aria-pressed={activeTab === 'ADD'} onClick={() => setActiveTab('ADD')}>Add feed</button>
        <button type="button" aria-pressed={activeTab === 'OPML'} onClick={() => setActiveTab('OPML')}>Import / export</button>
      </div>
      {statusMessage && (
        <div className="source-status" role="status">
          <span>{statusMessage}</span>
          <button type="button" className="icon-button" onClick={() => setStatusMessage(null)} aria-label="Dismiss message">
            <X size={17} aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="source-body">
        {activeTab === 'LIST' && (
          <>
            <input
              className="source-field"
              type="search"
              aria-label="Search sources"
              placeholder="Search sources"
              value={sourceQuery}
              onChange={(event) => setSourceQuery(event.target.value)}
            />
            <div className="source-list-heading">
              <span>{enabledCount} of {sources.length} enabled</span>
              {sources.some((source) => source.errorCount > 0) && (
                <button type="button" className="quiet-button" onClick={handleClearAllErrors}>Clear warnings</button>
              )}
            </div>
            <ul className="source-list">
              {filteredSources.map((source) => (
                <li className="source-row" key={source.id}>
                  <div className="source-row-info">
                    <strong>{source.name}</strong>
                    <span>{categoryLabels[source.category] ?? source.category}</span>
                    <span className="source-url" title={source.url}>{source.url}</span>
                    {!!source.errorCount && (
                      <span className="source-warning"><AlertCircle size={14} aria-hidden="true" />{source.lastErrorMessage || 'Could not refresh'}</span>
                    )}
                  </div>
                  <label className="source-toggle">
                    <input type="checkbox" checked={source.isEnabled} onChange={() => handleToggleSource(source)} aria-label={`Enable ${source.name}`} />
                    <span aria-hidden="true" />
                  </label>
                  {!source.isBuiltIn && (
                    <button
                      type="button" className="icon-button" aria-label={`Delete ${source.name}`}
                      onClick={() => handleDeleteSource(source.id)}
                    ><Trash2 size={17} aria-hidden="true" /></button>
                  )}
                </li>
              ))}
            </ul>
            {!filteredSources.length && <p className="source-empty">No matching sources.</p>}
          </>
        )}

        {activeTab === 'ADD' && (
          <form className="source-form" onSubmit={handleAddSource}>
            <div>
              <label htmlFor={`${fieldId}-url`}>Feed or website URL</label>
              <div className="source-discovery">
                <input className="source-field" id={`${fieldId}-url`} type="url" required value={newUrl} onChange={(event) => setNewUrl(event.target.value)} />
                <button type="button" className="quiet-button" onClick={handleAutoDiscover} disabled={isDiscovering || !newUrl}>
                  {isDiscovering ? <Loader2 size={16} className="refreshing" aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />}
                  Find feed
                </button>
              </div>
              {discoveryMessage && <p className="source-help" role="status">{discoveryMessage}</p>}
            </div>
            <div>
              <label htmlFor={`${fieldId}-name`}>Publication name</label>
              <input className="source-field" id={`${fieldId}-name`} type="text" required value={newName} onChange={(event) => setNewName(event.target.value)} />
            </div>
            <div className="source-form-grid">
              <div>
                <label htmlFor={`${fieldId}-category`}>Topic</label>
                <select className="source-field" id={`${fieldId}-category`} value={newCategory} onChange={(event) => setNewCategory(event.target.value as Category)}>
                  {CATEGORIES.map((category) => <option key={category} value={category}>{categoryLabels[category]}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`${fieldId}-type`}>Feed format</label>
                <select className="source-field" id={`${fieldId}-type`} value={newType} onChange={(event) => setNewType(event.target.value as SourceType)}>
                  <option value="RSS">RSS</option>
                  <option value="ATOM">Atom</option>
                  <option value="GITHUB">GitHub releases</option>
                </select>
              </div>
            </div>
            <button type="submit" className="quiet-button refresh-button"><Plus size={17} aria-hidden="true" /> Add feed</button>
          </form>
        )}

        {activeTab === 'OPML' && (
          <div className="source-backup">
            <section>
              <h3>Export feeds</h3>
              <p>Download your source list as OPML to back it up or move it to another reader.</p>
              <button type="button" className="quiet-button" onClick={handleExportOpml}><Download size={16} aria-hidden="true" /> Export OPML</button>
            </section>
            <section>
              <h3><label htmlFor={`${fieldId}-file`}>Import feeds</label></h3>
              <p>Select an OPML or XML file from another reader.</p>
              <input id={`${fieldId}-file`} type="file" accept=".opml,.xml" onChange={handleImportOpml} />
            </section>
            <section>
              <h3>Restore built-in feeds</h3>
              <p>Reset the built-in subscriptions to SereneSec’s defaults.</p>
              <button type="button" className="quiet-button" onClick={handleResetDefaults}><RefreshCw size={16} aria-hidden="true" /> Restore defaults</button>
            </section>
          </div>
        )}
      </div>
    </UtilityDialog>
  );
};
