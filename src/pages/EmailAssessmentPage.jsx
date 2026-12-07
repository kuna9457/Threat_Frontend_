import React, { useState } from 'react';
import { MailCheck, Loader2, Download } from 'lucide-react';
import { validateSingleDomainApi, validateBatchDomainsApi, exportRowsToCsv } from '../utils/api';

function policyBadgeClass(policy) {
  if (policy === '-all' || policy === 'reject') return 'badge-green';
  if (policy === '~all' || policy === 'quarantine') return 'badge-blue';
  if (policy === 'none' || policy === '?all') return 'badge-amber';
  return 'badge-red';
}

function SingleEmailResult({ data }) {
  if (!data) return null;
  const spf = data.spf || {};
  const dmarc = data.dmarc || {};
  const dkim = data.dkim || {};
  const meets = !!data.meets_qualification;

  let bannerClass = 'alert-error';
  let bannerText = '❌ ACTION REQUIRED — DOES NOT MEET SECTION 7 CRITERIA';
  if (meets) {
    bannerClass = 'alert-success';
    bannerText = '✅ PASSED — QUALIFIES FOR WHITELISTING';
  } else if (!spf.pass && !dmarc.pass) {
    bannerClass = 'alert-error';
    bannerText = '❌ ACTION REQUIRED — SPF & DMARC POLICIES FAIL SECTION 7';
  } else if (!dkim.pass) {
    bannerClass = 'alert-warn';
    bannerText = '⚠️ REVIEW REQUIRED — DKIM NOT VERIFIED';
  }

  return (
    <div className="card">
      <h3 style={{ marginTop: 0, color: 'var(--icici-navy)' }}>Results for {data.domain}</h3>
      <div className={`alert ${bannerClass}`} style={{ textAlign: 'center', fontWeight: 800, fontSize: '1rem' }}>
        {bannerText}
      </div>

      <div className="three-col" style={{ marginTop: 14, marginBottom: 14 }}>
        <div className="metric-card">
          <div className="metric-label">SPF</div>
          <div className="metric-value" style={{ fontSize: '1.25rem' }}>
            {spf.pass ? '✅' : '❌'} {spf.policy || 'missing'}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">DMARC</div>
          <div className="metric-value" style={{ fontSize: '1.25rem' }}>
            {dmarc.pass ? '✅' : '❌'} {dmarc.policy || 'missing'}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">DKIM</div>
          <div className="metric-value" style={{ fontSize: '1.25rem' }}>
            {dkim.pass ? '✅ Found' : '⚠️ Not found'}
          </div>
        </div>
      </div>

      <div className="two-col">
        <div>
          <h4 style={{ color: 'var(--icici-navy)' }}>
            🔒 SPF{' '}
            <span className={`badge ${policyBadgeClass(spf.policy || 'missing')}`}>{spf.policy || 'missing'}</span>
          </h4>
          {spf.record ? (
            <div className="code-block">{spf.record}</div>
          ) : (
            <div className="alert alert-warn">No SPF TXT record found.</div>
          )}
        </div>
        <div>
          <h4 style={{ color: 'var(--icici-navy)' }}>
            📋 DMARC{' '}
            <span className={`badge ${policyBadgeClass(dmarc.policy || 'missing')}`}>{dmarc.policy || 'missing'}</span>
          </h4>
          {dmarc.record ? (
            <div className="code-block">{dmarc.record}</div>
          ) : (
            <div className="alert alert-warn">No DMARC record found.</div>
          )}
        </div>
      </div>

      <hr className="section-divider" />
      <h4 style={{ color: 'var(--icici-navy)', marginTop: 0 }}>🔑 DKIM</h4>
      {dkim.pass ? (
        <div className="alert alert-success">
          ✅ DKIM verified — selectors found: <strong>{(dkim.selectors_found || []).join(', ')}</strong>
        </div>
      ) : (
        <div className="alert alert-warn">⚠️ {dkim.disclaimer || 'No DKIM selectors found.'}</div>
      )}
    </div>
  );
}

export default function EmailAssessmentPage({ apiUrl }) {
  const [mode, setMode] = useState('single');
  const [domain, setDomain] = useState('');
  const [selectors, setSelectors] = useState('');
  const [rawHeader, setRawHeader] = useState('');
  const [resolver, setResolver] = useState('default');

  const [batchDomains, setBatchDomains] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [singleResult, setSingleResult] = useState(null);
  const [batchResult, setBatchResult] = useState(null);

  async function handleSingleSubmit(e) {
    e.preventDefault();
    if (!domain.trim() && !rawHeader.trim()) {
      return setError('Please enter a domain or paste raw email headers.');
    }
    setError('');
    setLoading(true);
    try {
      const selList = selectors
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const data = await validateSingleDomainApi(apiUrl, {
        domain: domain.trim(),
        selectors: selList.length ? selList : null,
        raw_header: rawHeader.trim() || null,
        resolver,
      });
      setSingleResult(data);
    } catch (err) {
      setError(`Validation failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleBatchSubmit(e) {
    e.preventDefault();
    const list = batchDomains
      .split(/\r?\n/)
      .map((d) => d.trim())
      .filter(Boolean);
    if (list.length === 0) return setError('Please enter at least one domain.');
    setError('');
    setLoading(true);
    try {
      const selList = selectors
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const data = await validateBatchDomainsApi(apiUrl, {
        domains: list,
        selectors: selList.length ? selList : null,
        resolver,
      });
      setBatchResult(data);
    } catch (err) {
      setError(`Batch validation failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <p className="page-subtitle">
        Validate <strong>SPF</strong>, <strong>DKIM</strong>, and <strong>DMARC</strong> records for any domain against
        the <strong>Section 7 Qualification Standard</strong> for automated counterparty whitelisting.
      </p>

      <div className="tabs">
        <button type="button" className={`tab-btn ${mode === 'single' ? 'active' : ''}`} onClick={() => setMode('single')}>
          🔎 Single Domain
        </button>
        <button type="button" className={`tab-btn ${mode === 'batch' ? 'active' : ''}`} onClick={() => setMode('batch')}>
          📋 Batch Domains
        </button>
      </div>

      {mode === 'single' ? (
        <form className="card" onSubmit={handleSingleSubmit}>
          <div className="two-col">
            <div>
              <label className="label">🌐 Domain to Validate</label>
              <input
                className="input"
                placeholder="e.g. icicibank.com"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
              />
            </div>
            <div>
              <label className="label">🔑 Custom DKIM Selectors (optional)</label>
              <input
                className="input"
                placeholder="e.g. k1, pps1, google"
                value={selectors}
                onChange={(e) => setSelectors(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <label className="label">📨 Raw Email Headers (optional — auto-extracts d= and s=)</label>
            <textarea
              className="textarea"
              rows={4}
              placeholder="Paste raw DKIM-Signature email headers here..."
              value={rawHeader}
              onChange={(e) => setRawHeader(e.target.value)}
            />
          </div>

          <div style={{ marginTop: 14, maxWidth: 320 }}>
            <label className="label">⚙️ DNS Resolver</label>
            <select className="select" value={resolver} onChange={(e) => setResolver(e.target.value)}>
              <option value="default">Default (Cloudflare 1.1.1.1)</option>
              <option value="google">Google (8.8.8.8)</option>
              <option value="quad9">Quad9 (9.9.9.9)</option>
            </select>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <div style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <Loader2 size={16} /> : <MailCheck size={16} />}
              {loading ? 'Validating DNS Records...' : 'Validate Domain'}
            </button>
          </div>
        </form>
      ) : (
        <form className="card" onSubmit={handleBatchSubmit}>
          <label className="label">📋 Enter Domains (one per line)</label>
          <textarea
            className="textarea"
            rows={5}
            placeholder={'icicibank.com\ngithub.com\nexample.com'}
            value={batchDomains}
            onChange={(e) => setBatchDomains(e.target.value)}
          />
          <div className="two-col" style={{ marginTop: 12 }}>
            <div>
              <label className="label">🔑 Custom DKIM Selectors (optional)</label>
              <input
                className="input"
                placeholder="e.g. k1, pps1"
                value={selectors}
                onChange={(e) => setSelectors(e.target.value)}
              />
            </div>
            <div>
              <label className="label">⚙️ DNS Resolver</label>
              <select className="select" value={resolver} onChange={(e) => setResolver(e.target.value)}>
                <option value="default">Default (Cloudflare 1.1.1.1)</option>
                <option value="google">Google (8.8.8.8)</option>
                <option value="quad9">Quad9 (9.9.9.9)</option>
              </select>
            </div>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <div style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <Loader2 size={16} /> : <MailCheck size={16} />}
              {loading ? 'Validating Batch...' : 'Validate Batch Domains'}
            </button>
          </div>
        </form>
      )}

      {mode === 'single' && singleResult && <SingleEmailResult data={singleResult} />}

      {mode === 'batch' && batchResult && (
        <div className="card">
          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-label">Total Domains</div>
              <div className="metric-value">{batchResult.total}</div>
            </div>
            <div className="metric-card" style={{ borderTopColor: '#059669' }}>
              <div className="metric-label">✅ Qualified</div>
              <div className="metric-value">{batchResult.qualified_count}</div>
            </div>
            <div className="metric-card" style={{ borderTopColor: 'var(--icici-red)' }}>
              <div className="metric-label">❌ Action Required</div>
              <div className="metric-value">{batchResult.unqualified_count}</div>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Domain</th>
                  <th>Status</th>
                  <th>SPF</th>
                  <th>DMARC</th>
                  <th>DKIM</th>
                </tr>
              </thead>
              <tbody>
                {(batchResult.results || []).map((r, i) => (
                  <tr key={i}>
                    <td><strong>{r.domain}</strong></td>
                    <td>
                      <span className={`badge ${r.meets_qualification ? 'badge-green' : 'badge-red'}`}>
                        {r.meets_qualification ? 'PASSED' : 'FAILED'}
                      </span>
                    </td>
                    <td>{r.spf?.policy || 'missing'}</td>
                    <td>{r.dmarc?.policy || 'missing'}</td>
                    <td>{r.dkim?.pass ? `Found (${(r.dkim.selectors_found || []).join(', ')})` : 'Not found'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() =>
                exportRowsToCsv(
                  (batchResult.results || []).map((r) => ({
                    Domain: r.domain,
                    Qualified: r.meets_qualification ? 'YES' : 'NO',
                    SPF_Policy: r.spf?.policy || 'missing',
                    DMARC_Policy: r.dmarc?.policy || 'missing',
                    DKIM_Verified: r.dkim?.pass ? 'YES' : 'NO',
                  })),
                  `Email_Assessment_Batch_${new Date().toISOString().slice(0, 10)}.csv`
                )
              }
            >
              <Download size={16} /> Export Batch CSV
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
