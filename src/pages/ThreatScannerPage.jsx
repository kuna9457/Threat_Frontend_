import React, { useState } from 'react';
import {
  Search,
  Download,
  FileText,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  Ban,
} from 'lucide-react';
import { scanSingleUrl, downloadPdfReport } from '../utils/api';

function riskBadgeClass(level) {
  const norm = (level || 'Unknown').toLowerCase();
  if (norm === 'no risk') return 'badge-green';
  if (norm === 'low') return 'badge-blue';
  if (norm === 'medium') return 'badge-amber';
  if (norm === 'high') return 'badge-red';
  return 'badge-gray';
}

function verdictBadgeClass(verdict) {
  const norm = (verdict || '').toUpperCase();
  if (norm === 'ALLOW') return 'badge-green';
  if (norm === 'REVIEW') return 'badge-amber';
  if (norm === 'BLOCK') return 'badge-red';
  return 'badge-gray';
}

function ScanResultCard({ result, idx }) {
  const [activeTab, setActiveTab] = useState('vt');
  const [engineQuery, setEngineQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const data = result?.data || {};
  const vt = data.virustotal || {};
  const abuse = data.abuseipdb || {};
  const sslyze = data.sslyze || {};
  const riskSources = result?.risk_sources || {};
  const finalLevel = result?.final_risk_level || 'Unknown';
  const verdict = result?.verdict || 'UNKNOWN';
  const score = result?.score ?? 0;

  const analysisResults = vt.last_analysis_results || {};
  const engineRows = Object.entries(analysisResults)
    .map(([engine, info]) => ({
      engine,
      category: info?.category || '',
      result: info?.result || '',
      method: info?.method || '',
    }))
    .sort((a, b) => {
      const order = { malicious: 0, suspicious: 1, harmless: 2, undetected: 3 };
      return (order[a.category] ?? 4) - (order[b.category] ?? 4);
    })
    .filter((row) => {
      if (categoryFilter !== 'All' && row.category !== categoryFilter) return false;
      if (engineQuery.trim() && !row.engine.toLowerCase().includes(engineQuery.trim().toLowerCase())) {
        return false;
      }
      return true;
    });

  return (
    <div className="card" style={{ borderLeft: '5px solid var(--icici-orange)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
        <div style={{ flex: 1, minWidth: 250 }}>
          <div style={{ color: '#94A3B8', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase' }}>
            #{idx} &mdash; URL Assessment
          </div>
          <div style={{ color: 'var(--icici-navy)', fontSize: '1.05rem', fontWeight: 800, marginTop: 4, wordBreak: 'break-all' }}>
            {result.url}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <span className={`badge ${riskBadgeClass(finalLevel)}`}>Final Risk: {finalLevel}</span>
            <span className={`badge ${verdictBadgeClass(verdict)}`}>
              {verdict === 'ALLOW' ? <ShieldCheck size={13} /> : verdict === 'REVIEW' ? <AlertTriangle size={13} /> : <Ban size={13} />}
              Legacy Verdict: {verdict}
            </span>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.72rem', color: '#94A3B8', fontWeight: 700 }}>FINAL RISK LEVEL</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--icici-navy)' }}>{finalLevel}</div>
          {result.risk_remarks && (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', maxWidth: 320, marginTop: 4 }}>
              {result.risk_remarks}
            </div>
          )}
        </div>
      </div>

      <div className="metrics-grid" style={{ marginTop: 16 }}>
        <div className="metric-card">
          <div className="metric-label">Risk Score (Legacy)</div>
          <div className="metric-value">{score} / 100</div>
        </div>
        <div className="metric-card" style={{ borderTopColor: 'var(--icici-red)' }}>
          <div className="metric-label">🔴 Malicious</div>
          <div className="metric-value">{vt.malicious ?? 0}</div>
        </div>
        <div className="metric-card" style={{ borderTopColor: '#D97706' }}>
          <div className="metric-label">🟡 Suspicious</div>
          <div className="metric-value">{vt.suspicious ?? 0}</div>
        </div>
        <div className="metric-card" style={{ borderTopColor: '#059669' }}>
          <div className="metric-label">🟢 Harmless</div>
          <div className="metric-value">{vt.harmless ?? 0}</div>
        </div>
        <div className="metric-card" style={{ borderTopColor: '#94A3B8' }}>
          <div className="metric-label">⚪ Undetected</div>
          <div className="metric-value">{vt.undetected ?? 0}</div>
        </div>
      </div>

      {Object.keys(riskSources).length > 0 && (
        <div className="alert alert-info" style={{ fontSize: '0.82rem' }}>
          <strong>Risk Sources:</strong>{' '}
          {Object.entries(riskSources)
            .map(([name, s]) => `${name}: ${s?.level || 'N/A'}`)
            .join('  •  ')}
        </div>
      )}

      <div className="tabs">
        <button type="button" className={`tab-btn ${activeTab === 'vt' ? 'active' : ''}`} onClick={() => setActiveTab('vt')}>
          🔬 VirusTotal
        </button>
        <button type="button" className={`tab-btn ${activeTab === 'ssl' ? 'active' : ''}`} onClick={() => setActiveTab('ssl')}>
          🔒 SSLyze
        </button>
        <button type="button" className={`tab-btn ${activeTab === 'abuse' ? 'active' : ''}`} onClick={() => setActiveTab('abuse')}>
          🚫 AbuseIPDB
        </button>
        <button type="button" className={`tab-btn ${activeTab === 'json' ? 'active' : ''}`} onClick={() => setActiveTab('json')}>
          📄 Raw JSON
        </button>
      </div>

      {activeTab === 'vt' && (
        <div>
          <div className="three-col" style={{ marginBottom: 14 }}>
            <div className="metric-card">
              <div className="metric-label">Domain Age (Days)</div>
              <div className="metric-value" style={{ fontSize: '1.25rem' }}>
                {riskSources?.WHOIS?.usable ? (data?.whois?.age_days ?? '—') : '—'}
              </div>
            </div>
            <div className="metric-card">
              <div className="metric-label">HTTP Code</div>
              <div className="metric-value" style={{ fontSize: '1.25rem' }}>
                {vt.last_http_response_code || 'N/A'}
              </div>
            </div>
            <div className="metric-card">
              <div className="metric-label">Times Submitted</div>
              <div className="metric-value" style={{ fontSize: '1.25rem' }}>
                {vt.times_submitted ?? 0}
              </div>
            </div>
          </div>

          <div style={{ fontSize: '0.85rem', lineHeight: 1.8, marginBottom: 14 }}>
            <div><strong>Final URL:</strong> <code>{vt.final_url || result.url}</code></div>
            <div><strong>Page Title:</strong> <code>{vt.title || '—'}</code></div>
            <div><strong>Google Phishing:</strong> {data.phishing ? '⚠️ YES' : '✅ No'}</div>
            <div><strong>Reputation:</strong> <code>{vt.reputation ?? 'N/A'}</code></div>
          </div>

          {Object.keys(analysisResults).length > 0 && (
            <>
              <div className="two-col" style={{ marginBottom: 10 }}>
                <input
                  className="input"
                  placeholder="🔎 Search engine name..."
                  value={engineQuery}
                  onChange={(e) => setEngineQuery(e.target.value)}
                />
                <select className="select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                  <option value="All">All Categories</option>
                  <option value="malicious">malicious</option>
                  <option value="suspicious">suspicious</option>
                  <option value="harmless">harmless</option>
                  <option value="undetected">undetected</option>
                </select>
              </div>
              <div className="table-wrap" style={{ maxHeight: 320, overflowY: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Engine</th>
                      <th>Category</th>
                      <th>Result</th>
                      <th>Method</th>
                    </tr>
                  </thead>
                  <tbody>
                    {engineRows.map((r) => (
                      <tr key={r.engine}>
                        <td><strong>{r.engine}</strong></td>
                        <td>
                          <span
                            className={`badge ${
                              r.category === 'malicious'
                                ? 'badge-red'
                                : r.category === 'suspicious'
                                ? 'badge-amber'
                                : r.category === 'harmless'
                                ? 'badge-green'
                                : 'badge-gray'
                            }`}
                          >
                            {r.category}
                          </span>
                        </td>
                        <td>{r.result || '—'}</td>
                        <td>{r.method || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'ssl' && (
        <div>
          {!sslyze || sslyze.error ? (
            <div className="alert alert-warn">{sslyze?.error || 'No SSLyze data available'}</div>
          ) : (
            <>
              <div className="two-col" style={{ marginBottom: 12 }}>
                <div className="metric-card">
                  <div className="metric-label">Host</div>
                  <div className="metric-value" style={{ fontSize: '1.2rem' }}>{sslyze.host || '—'}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-label">Port</div>
                  <div className="metric-value" style={{ fontSize: '1.2rem' }}>{sslyze.port || 443}</div>
                </div>
              </div>
              {sslyze.protocols?.length > 0 ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {Object.keys(sslyze.protocols[0]).map((k) => (
                          <th key={k}>{k}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sslyze.protocols.map((p, i) => (
                        <tr key={i}>
                          {Object.values(p).map((v, j) => (
                            <td key={j}>{String(v)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="alert alert-warn">No recognised TLS/SSL protocols detected.</div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'abuse' && (
        <div>
          {abuse.error ? (
            <div className="alert alert-warn">{abuse.error}</div>
          ) : (
            <>
              <div className="three-col" style={{ marginBottom: 12 }}>
                <div className="metric-card">
                  <div className="metric-label">Abuse Confidence</div>
                  <div className="metric-value">{abuse.abuseConfidenceScore ?? 0}%</div>
                </div>
                <div className="metric-card">
                  <div className="metric-label">Total Reports</div>
                  <div className="metric-value">{abuse.totalReports ?? 0}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-label">Usage Type</div>
                  <div className="metric-value" style={{ fontSize: '1.05rem' }}>{abuse.usageType || 'Unknown'}</div>
                </div>
              </div>
              <div style={{ fontSize: '0.86rem' }}>
                <strong>IP:</strong> <code>{abuse.ip || '—'}</code> &nbsp;|&nbsp;
                <strong>ISP:</strong> {abuse.isp || '—'} &nbsp;|&nbsp;
                <strong>Country:</strong> {abuse.countryCode || '—'}
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'json' && (
        <pre className="code-block" style={{ maxHeight: 360, overflowY: 'auto' }}>
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}

export default function ThreatScannerPage({ apiUrl }) {
  const [urlsText, setUrlsText] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, url: '' });
  const [results, setResults] = useState([]);
  const [error, setError] = useState('');

  // PDF Report config
  const [finalComment, setFinalComment] = useState('');
  const [includeAppDetails, setIncludeAppDetails] = useState(false);
  const [appName, setAppName] = useState('');
  const [canId, setCanId] = useState('');
  const [serverIp, setServerIp] = useState('');
  const [requestId, setRequestId] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);

  async function handleScan() {
    const urls = urlsText
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter(Boolean);

    if (urls.length === 0) {
      setError('Please enter at least one URL.');
      return;
    }

    setError('');
    setLoading(true);
    setResults([]);
    const collected = [];

    for (let i = 0; i < urls.length; i++) {
      setProgress({ current: i + 1, total: urls.length, url: urls[i] });
      try {
        const res = await scanSingleUrl(apiUrl, urls[i]);
        collected.push(res);
        setResults([...collected]);
      } catch (err) {
        setError((prev) => (prev ? `${prev}\n` : '') + `Failed for ${urls[i]}: ${err.message}`);
      }
    }
    setLoading(false);
  }

  async function handleDownloadPdf() {
    if (results.length === 0) return;
    setPdfLoading(true);
    setError('');
    try {
      const payload = {
        urls: results.map((r) => r.url),
        final_comment: finalComment,
      };
      if (includeAppDetails) {
        if (appName.trim()) payload.app_name = appName.trim();
        if (canId.trim()) payload.can_id = canId.trim();
        if (serverIp.trim()) payload.server_ip = serverIp.trim();
        if (requestId.trim()) payload.request_id = requestId.trim();
      }
      const blob = await downloadPdfReport(apiUrl, payload);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ICICI_URL_Risk_Assessment_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '_')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(`Failed to generate PDF: ${err.message}`);
    } finally {
      setPdfLoading(false);
    }
  }

  return (
    <div>
      <p className="page-subtitle">
        Analyze URLs across <strong>90+ security engines</strong>, <strong>SSLyze TLS/SSL protocol checks</strong>, and{' '}
        <strong>mail-server analysis</strong> in accordance with the ICICI Bank Cybersecurity Framework.
      </p>

      <div className="card">
        <label className="label" htmlFor="scanner-urls">
          📝 Enter URLs to Scan (one per line)
        </label>
        <textarea
          id="scanner-urls"
          className="textarea"
          rows={5}
          placeholder={'https://google.com\nhttps://example.com\nhttps://github.com'}
          value={urlsText}
          onChange={(e) => setUrlsText(e.target.value)}
        />
        <div className="btn-row" style={{ marginTop: 14 }}>
          <button type="button" className="btn btn-primary" onClick={handleScan} disabled={loading}>
            {loading ? <Loader2 size={16} /> : <Search size={16} />}
            {loading ? `Scanning (${progress.current}/${progress.total})...` : 'Scan All URLs'}
          </button>
          {results.length > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => setResults([])}>
              Clear Results
            </button>
          )}
        </div>
        {loading && (
          <div className="alert alert-info" style={{ marginTop: 12 }}>
            Scanning ({progress.current}/{progress.total}): <code>{progress.url}</code>
          </div>
        )}
        {error && (
          <div className="alert alert-error" style={{ whiteSpace: 'pre-wrap' }}>
            {error}
          </div>
        )}
      </div>

      {results.map((r, idx) => (
        <ScanResultCard key={`${r.url}-${idx}`} result={r} idx={idx + 1} />
      ))}

      {results.length > 0 && (
        <div className="card">
          <h3 style={{ marginTop: 0, color: 'var(--icici-navy)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileText size={19} /> Report Configuration &amp; Official PDF Export
          </h3>
          <label className="label">Final Comment (optional)</label>
          <textarea
            className="textarea"
            rows={3}
            placeholder="Add any additional assessment comments..."
            value={finalComment}
            onChange={(e) => setFinalComment(e.target.value)}
          />

          <div style={{ margin: '14px 0' }}>
            <label className="checkbox-item" style={{ maxWidth: 320 }}>
              <input
                type="checkbox"
                checked={includeAppDetails}
                onChange={(e) => setIncludeAppDetails(e.target.checked)}
              />
              <span>Include Application Details in Report</span>
            </label>
          </div>

          {includeAppDetails && (
            <div className="four-col" style={{ marginBottom: 14 }}>
              <div>
                <label className="label">App Name</label>
                <input className="input" value={appName} onChange={(e) => setAppName(e.target.value)} />
              </div>
              <div>
                <label className="label">CAN ID</label>
                <input className="input" value={canId} onChange={(e) => setCanId(e.target.value)} />
              </div>
              <div>
                <label className="label">Server IP</label>
                <input className="input" value={serverIp} onChange={(e) => setServerIp(e.target.value)} />
              </div>
              <div>
                <label className="label">Request ID</label>
                <input
                  className="input"
                  placeholder="e.g. SN1, SN2"
                  value={requestId}
                  onChange={(e) => setRequestId(e.target.value)}
                />
              </div>
            </div>
          )}

          <button type="button" className="btn btn-navy" onClick={handleDownloadPdf} disabled={pdfLoading}>
            {pdfLoading ? <Loader2 size={16} /> : <Download size={16} />}
            {pdfLoading ? 'Generating ICICI Bank PDF Report...' : 'Download ICICI Bank URL Risk Assessment (PDF)'}
          </button>
        </div>
      )}
    </div>
  );
}
