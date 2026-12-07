import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Waypoints,
  Loader2,
  Trash2,
  Download,
  FileSpreadsheet,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  classifyUrlsApi,
  classifyUrlStaticFallback,
  exportRowsToExcel,
  exportRowsToCsv,
} from '../utils/api';

function parseUrlsText(rawText) {
  if (!rawText) return [];
  return rawText
    .split(/[\r\n,;]+/)
    .map((u) => u.trim())
    .filter(Boolean);
}

function dedupeUrls(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const k = item.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(item);
    }
  }
  return out;
}

export default function UrlClassifierPage({ apiUrl }) {
  const [rawText, setRawText] = useState('');
  const [fileUrls, setFileUrls] = useState([]);
  const [fileName, setFileName] = useState('');
  const [enableProbe, setEnableProbe] = useState(true);
  const [timeoutSec, setTimeoutSec] = useState(6);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [results, setResults] = useState([]);
  const [filterLabel, setFilterLabel] = useState('All');
  const [searchKw, setSearchKw] = useState('');
  const [expandedCards, setExpandedCards] = useState({});

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const lower = file.name.toLowerCase();

    try {
      if (lower.endsWith('.txt')) {
        const text = await file.text();
        setFileUrls(parseUrlsText(text));
      } else if (lower.endsWith('.csv') || lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(ws);
        if (json.length > 0) {
          const cols = Object.keys(json[0]);
          const targetCol =
            cols.find((c) => /url|domain|host/i.test(c)) || cols[0];
          const extracted = json
            .map((row) => String(row[targetCol] ?? '').trim())
            .filter((v) => v && v.toLowerCase() !== 'nan');
          setFileUrls(extracted);
        }
      }
    } catch (err) {
      setNotice(`Could not parse uploaded file: ${err.message}`);
    }
  }

  async function handleClassify() {
    const merged = dedupeUrls([...parseUrlsText(rawText), ...fileUrls]);
    if (merged.length === 0) {
      setNotice('Please enter at least one URL or upload a file containing URLs.');
      return;
    }

    setLoading(true);
    setNotice('');
    try {
      const data = await classifyUrlsApi(apiUrl, merged, enableProbe, timeoutSec);
      setResults(data.results || []);
      setExpandedCards({});
    } catch (err) {
      // Fallback to static browser classification if backend isn't reachable
      const fallback = merged.map((u) =>
        classifyUrlStaticFallback(
          u,
          `Backend unreachable (${err.message}). Classified via browser static engine.`
        )
      );
      setResults(fallback);
      setNotice(
        `Backend API unreachable (${err.message}). Used client-side static inspection only. Connect your Render backend for full live HTTP probing.`
      );
    } finally {
      setLoading(false);
    }
  }

  const filtered = results.filter((r) => {
    if (filterLabel !== 'All' && r.short_label !== filterLabel) return false;
    if (searchKw.trim()) {
      const kw = searchKw.trim().toLowerCase();
      return (
        r.url.toLowerCase().includes(kw) ||
        r.category.toLowerCase().includes(kw) ||
        r.routing.toLowerCase().includes(kw) ||
        (r.evidence || []).some((ev) => ev.toLowerCase().includes(kw))
      );
    }
    return true;
  });

  const apiCount = results.filter((r) => r.short_label === 'API Calling URL').length;
  const webCount = results.filter((r) => r.short_label === 'Normal Web Browser URL').length;
  const ambigCount = results.filter((r) => r.short_label === 'Ambiguous / Hybrid').length;

  function buildExportRows() {
    return filtered.map((r, i) => ({
      '#': i + 1,
      'Target URL': r.url,
      Classification: r.short_label,
      'Detailed Category': r.category,
      'Confidence Score (/100)': r.score,
      'Recommended Routing': r.routing,
      'Static Pts': r.static_points,
      'Dynamic Pts': r.dynamic_points,
      'HTTP Status': r.status_code ?? '—',
      'Content-Type': r.content_type || '—',
      'Evidence Summary': (r.evidence || []).join(' | '),
    }));
  }

  function badgeClassFor(label) {
    if (label === 'API Calling URL') return 'badge-blue';
    if (label === 'Normal Web Browser URL') return 'badge-green';
    return 'badge-amber';
  }

  return (
    <div>
      <p className="page-subtitle">
        Inspect multiple URLs using static heuristics (hostname, path, extension, query, port) and live HTTP probing
        (Content-Type, JSON/HTML/SOAP body, gateway headers, HTTP status codes) to classify whether each URL is an{' '}
        <strong>API Calling URL</strong> (API Gateway) or a <strong>Normal Web Browser URL</strong> (Forward Proxy / SWG).
      </p>

      <div className="card">
        <div className="two-col">
          <div>
            <label className="label" htmlFor="cls-urls">
              📝 Enter Multiple URLs (one per line, or comma-separated)
            </label>
            <textarea
              id="cls-urls"
              className="textarea"
              rows={6}
              placeholder={
                'https://dns.google/resolve?name=icicibank.com\n' +
                'https://ipinfo.io/8.8.8.8\n' +
                'https://www.icicibank.com/personal-banking\n' +
                'https://esign.egov-nsdl.com/nsdl-esp/authenticate/esign-doc/resources/Aadhar_E-KYC_Form.pdf'
              }
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
            />
          </div>

          <div>
            <label className="label">📂 Or Upload URL List (.txt, .csv, .xlsx)</label>
            <input
              type="file"
              accept=".txt,.csv,.xlsx,.xls"
              className="input"
              onChange={handleFileUpload}
            />
            {fileName && (
              <div style={{ fontSize: '0.8rem', color: '#059669', marginTop: 6, fontWeight: 600 }}>
                Loaded {fileUrls.length} URL(s) from {fileName}
              </div>
            )}

            <div style={{ marginTop: 14 }}>
              <label className="checkbox-item">
                <input
                  type="checkbox"
                  checked={enableProbe}
                  onChange={(e) => setEnableProbe(e.target.checked)}
                />
                <span>🌐 Enable Live Network Probe (via Backend API)</span>
              </label>
            </div>

            <div style={{ marginTop: 12 }}>
              <label className="label">Probe Timeout: {timeoutSec}s</label>
              <input
                type="range"
                min={2}
                max={15}
                value={timeoutSec}
                disabled={!enableProbe}
                onChange={(e) => setTimeoutSec(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--icici-orange)' }}
              />
            </div>
          </div>
        </div>

        <div className="btn-row" style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-primary" onClick={handleClassify} disabled={loading}>
            {loading ? <Loader2 size={16} /> : <Waypoints size={16} />}
            {loading ? 'Inspecting & Classifying URLs...' : 'Inspect & Classify URLs'}
          </button>
          {results.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setResults([]);
                setNotice('');
              }}
            >
              <Trash2 size={15} /> Clear Results
            </button>
          )}
        </div>

        {notice && <div className="alert alert-warn">{notice}</div>}
      </div>

      {results.length > 0 && (
        <>
          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-label">Total URLs Inspected</div>
              <div className="metric-value">{results.length}</div>
            </div>
            <div className="metric-card" style={{ borderTopColor: '#2563EB' }}>
              <div className="metric-label">🔌 API Calling URLs</div>
              <div className="metric-value">{apiCount}</div>
            </div>
            <div className="metric-card" style={{ borderTopColor: '#059669' }}>
              <div className="metric-label">🌐 Normal Web Browser URLs</div>
              <div className="metric-value">{webCount}</div>
            </div>
            <div className="metric-card" style={{ borderTopColor: '#D97706' }}>
              <div className="metric-label">⚖️ Ambiguous / Hybrid</div>
              <div className="metric-value">{ambigCount}</div>
            </div>
          </div>

          <div className="card">
            <div className="two-col" style={{ marginBottom: 14 }}>
              <div>
                <label className="label">Filter by Classification</label>
                <select className="select" value={filterLabel} onChange={(e) => setFilterLabel(e.target.value)}>
                  <option value="All">All</option>
                  <option value="API Calling URL">API Calling URL</option>
                  <option value="Normal Web Browser URL">Normal Web Browser URL</option>
                  <option value="Ambiguous / Hybrid">Ambiguous / Hybrid</option>
                </select>
              </div>
              <div>
                <label className="label">🔎 Search URL or Evidence</label>
                <input
                  className="input"
                  placeholder="Type domain, path, or header keyword..."
                  value={searchKw}
                  onChange={(e) => setSearchKw(e.target.value)}
                />
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Target URL</th>
                    <th>Classification</th>
                    <th>Score</th>
                    <th>Recommended Routing</th>
                    <th>Static / Dynamic</th>
                    <th>HTTP</th>
                    <th>Content-Type</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r, i) => (
                    <tr key={`${r.url}-${i}`}>
                      <td>{i + 1}</td>
                      <td style={{ wordBreak: 'break-all', maxWidth: 320 }}>
                        <strong>{r.url}</strong>
                      </td>
                      <td>
                        <span className={`badge ${badgeClassFor(r.short_label)}`}>{r.short_label}</span>
                      </td>
                      <td><strong>{r.score}/100</strong></td>
                      <td>{r.routing}</td>
                      <td>
                        {r.static_points >= 0 ? `+${r.static_points}` : r.static_points} /{' '}
                        {r.dynamic_points >= 0 ? `+${r.dynamic_points}` : r.dynamic_points}
                      </td>
                      <td>{r.status_code ?? '—'}</td>
                      <td><code>{r.content_type || '—'}</code></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="btn-row" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() =>
                  exportRowsToExcel(
                    buildExportRows(),
                    `URL_API_vs_Web_Classification_${new Date().toISOString().slice(0, 10)}.xlsx`,
                    'URL_Classification'
                  )
                }
              >
                <FileSpreadsheet size={16} /> Download Excel (.xlsx)
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() =>
                  exportRowsToCsv(
                    buildExportRows(),
                    `URL_API_vs_Web_Classification_${new Date().toISOString().slice(0, 10)}.csv`
                  )
                }
              >
                <Download size={16} /> Download CSV (.csv)
              </button>
            </div>
          </div>

          <h3 style={{ color: 'var(--icici-navy)', marginBottom: 12 }}>
            🔬 Detailed Inspection Breakdown ({filtered.length})
          </h3>
          {filtered.map((r, i) => {
            const borderCol =
              r.short_label === 'API Calling URL'
                ? '#2563EB'
                : r.short_label === 'Normal Web Browser URL'
                ? '#059669'
                : '#D97706';
            const isOpen = expandedCards[i] ?? filtered.length <= 3;

            return (
              <div key={`${r.url}-card-${i}`} className="card" style={{ borderLeft: `6px solid ${borderCol}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ flex: 1, minWidth: 240 }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94A3B8' }}>
                      #{i + 1} &bull; {r.category}
                    </div>
                    <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--icici-navy)', wordBreak: 'break-all', marginTop: 3 }}>
                      {r.url}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <span className={`badge ${badgeClassFor(r.short_label)}`}>{r.short_label}</span>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.68rem', color: '#94A3B8', fontWeight: 700 }}>API SCORE</div>
                      <div style={{ fontSize: '1.3rem', fontWeight: 800, color: borderCol }}>{r.score}/100</div>
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #F1F5F9', fontSize: '0.84rem', color: '#334155', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong>Recommended Routing:</strong>{' '}
                    <span style={{ color: 'var(--icici-navy)', fontWeight: 700 }}>{r.routing}</span> &bull;{' '}
                    <strong>Static:</strong> {r.static_points >= 0 ? `+${r.static_points}` : r.static_points} pts &bull;{' '}
                    <strong>Dynamic:</strong> {r.dynamic_points >= 0 ? `+${r.dynamic_points}` : r.dynamic_points} pts
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                    onClick={() => setExpandedCards((prev) => ({ ...prev, [i]: !isOpen }))}
                  >
                    {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    {isOpen ? 'Hide Findings' : 'View Findings'}
                  </button>
                </div>

                {isOpen && (
                  <div className="two-col" style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed #E2E8F0', fontSize: '0.84rem' }}>
                    <div>
                      <strong>🔎 Evidence &amp; Heuristic Checks:</strong>
                      <ul style={{ paddingLeft: 18, margin: '6px 0 0 0', lineHeight: 1.6 }}>
                        {(r.evidence || []).map((ev, idx2) => (
                          <li key={idx2}>
                            <code>{ev}</code>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <strong>🛡️ Recommended Security &amp; Routing Policy:</strong>
                      <ul style={{ paddingLeft: 18, margin: '6px 0 0 0', lineHeight: 1.6 }}>
                        {(r.policy || []).map((p, idx2) => (
                          <li key={idx2}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
