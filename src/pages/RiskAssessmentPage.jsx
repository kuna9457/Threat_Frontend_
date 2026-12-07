import React, { useState } from 'react';
import { Scale, Loader2 } from 'lucide-react';
import { assessRiskApi } from '../utils/api';

const REQUEST_OPTIONS = [
  'Allow Upload',
  'Allow Download',
  'Disable SSL Inspection',
  'Sandbox Bypass',
  'Remove Browser Isolation',
  'Allow External Sharing',
  'Allow Executable Download',
  'Allow Remote Access Tool',
  'Allow Browser Extension',
];

const CONTROL_OPTIONS = [
  'Endpoint AV',
  'EDR',
  'DLP',
  'CASB',
  'MFA',
  'Logging Enabled',
  'SIEM Monitoring',
  'DNS Security',
  'File Type Restriction',
  'URL Filtering',
  'SSL Inspection',
];

export default function RiskAssessmentPage({ apiUrl }) {
  const [url, setUrl] = useState('');
  const [selectedReqs, setSelectedReqs] = useState([]);
  const [justification, setJustification] = useState('');
  const [selectedCtrls, setSelectedCtrls] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);

  function toggleItem(list, setList, item) {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!url.trim()) return setError('Please enter a URL to assess.');
    if (selectedReqs.length === 0) return setError('Please select at least one Exception Request.');
    if (!justification.trim()) return setError('Please provide a business justification.');

    setError('');
    setLoading(true);
    try {
      const data = await assessRiskApi(apiUrl, {
        url: url.trim(),
        request_types: selectedReqs,
        business_justification: justification.trim(),
        existing_controls: selectedCtrls,
      });
      setReport(data);
    } catch (err) {
      setError(`Assessment failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  function recBannerStyle(rec) {
    const r = (rec || '').toUpperCase();
    if (r.includes('ALLOW') && !r.includes('BLOCK')) {
      return { bg: '#ECFDF5', border: '#059669', color: '#065F46' };
    }
    if (r.includes('COMPENSATING')) {
      return { bg: '#FFFBEB', border: '#D97706', color: '#92400E' };
    }
    return { bg: '#FEF2F2', border: 'var(--icici-red)', color: '#991B1B' };
  }

  return (
    <div>
      <p className="page-subtitle">
        Assess security risk for requested URL exceptions and generate a formal enterprise risk assessment in
        accordance with ICICI Bank Information Security Policy.
      </p>

      <form className="card" onSubmit={handleSubmit}>
        <label className="label" htmlFor="risk-url">
          🌐 URL to Assess
        </label>
        <input
          id="risk-url"
          className="input"
          placeholder="https://example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />

        <div className="two-col" style={{ marginTop: 18 }}>
          <div>
            <label className="label" style={{ color: 'var(--icici-orange)' }}>
              📝 Exception Requests
            </label>
            <div className="checkbox-grid">
              {REQUEST_OPTIONS.map((opt) => (
                <label key={opt} className="checkbox-item">
                  <input
                    type="checkbox"
                    checked={selectedReqs.includes(opt)}
                    onChange={() => toggleItem(selectedReqs, setSelectedReqs, opt)}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>

            <label className="label" style={{ color: 'var(--icici-orange)', marginTop: 16 }}>
              💬 Business Justification
            </label>
            <textarea
              className="textarea"
              rows={4}
              placeholder="Provide a clear business rationale for the security exception..."
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
            />
          </div>

          <div>
            <label className="label" style={{ color: 'var(--icici-orange)' }}>
              🛡️ Existing Security Controls
            </label>
            <div className="checkbox-grid">
              {CONTROL_OPTIONS.map((opt) => (
                <label key={opt} className="checkbox-item">
                  <input
                    type="checkbox"
                    checked={selectedCtrls.includes(opt)}
                    onChange={() => toggleItem(selectedCtrls, setSelectedCtrls, opt)}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div style={{ marginTop: 18 }}>
          <button type="submit" className="btn btn-navy" disabled={loading}>
            {loading ? <Loader2 size={16} /> : <Scale size={16} />}
            {loading ? 'Analyzing Threat Intelligence & Risk...' : 'Generate Risk Assessment Report'}
          </button>
        </div>
      </form>

      {report && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0, color: 'var(--icici-navy)' }}>📋 Risk Assessment Report</h3>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 4 }}>
                URL Under Assessment: <strong>{report.url}</strong>
              </div>
            </div>
            <span className="icici-dept-tag">Official Assessment</span>
          </div>

          <hr className="section-divider" />

          <div className="two-col">
            <div className="metric-card">
              <div className="metric-label">Inherent Risk Score</div>
              <div className="metric-value">{report.inherent_risk_score} / 100</div>
              <div className="metric-sub">{report.inherent_risk_classification}</div>
            </div>
            <div className="metric-card">
              <div className="metric-label">Residual Risk Score</div>
              <div className="metric-value">{report.residual_risk_score} / 100</div>
              <div className="metric-sub">{report.residual_risk_classification}</div>
            </div>
          </div>

          <hr className="section-divider" />
          <h4 style={{ margin: '0 0 10px 0', color: 'var(--icici-navy)' }}>🛡️ Applied Compensating Controls</h4>
          {report.applied_controls?.length > 0 ? (
            <ul style={{ paddingLeft: 18, lineHeight: 1.7, fontSize: '0.88rem' }}>
              {report.applied_controls.map((ac, i) => (
                <li key={i}>
                  <strong>{ac.control}</strong> &mdash; reduces risk by <code>{ac.risk_reduction}</code> points
                </li>
              ))}
            </ul>
          ) : (
            <div className="alert alert-info">No mapped compensating controls selected.</div>
          )}

          <hr className="section-divider" />
          <div className="two-col">
            <div>
              <h4 style={{ margin: '0 0 8px 0', color: 'var(--icici-red)' }}>🚨 Threat Analysis</h4>
              <ul style={{ paddingLeft: 18, lineHeight: 1.6, fontSize: '0.86rem' }}>
                {(report.threat_analysis || []).map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 style={{ margin: '0 0 8px 0', color: 'var(--icici-navy)' }}>💡 Mitigation Controls</h4>
              <ul style={{ paddingLeft: 18, lineHeight: 1.6, fontSize: '0.86rem' }}>
                {(report.suggested_mitigation_controls || []).map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          </div>

          <hr className="section-divider" />
          {(() => {
            const st = recBannerStyle(report.final_recommendation);
            return (
              <div
                style={{
                  textAlign: 'center',
                  padding: '22px',
                  borderRadius: 12,
                  border: `2px solid ${st.border}`,
                  background: st.bg,
                  color: st.color,
                }}
              >
                <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{report.final_recommendation}</div>
                <div style={{ fontSize: '0.8rem', opacity: 0.78, marginTop: 6 }}>
                  ICICI Bank Information Security Group &mdash; {new Date().toLocaleDateString()}
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
