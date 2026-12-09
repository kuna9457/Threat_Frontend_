import React, { useState } from 'react';
import Layout from './components/Layout';
import ThreatScannerPage from './pages/ThreatScannerPage';
import UrlClassifierPage from './pages/UrlClassifierPage';
import RiskAssessmentPage from './pages/RiskAssessmentPage';
import EmailAssessmentPage from './pages/EmailAssessmentPage';
import IpatExceptionPage from './pages/IpatExceptionPage';
import AboutPage from './pages/AboutPage';
import { getDefaultApiUrl, saveApiUrl } from './utils/api';

const PAGE_TITLES = {
  scanner: 'URL Threat Intelligence Scanner',
  classifier: 'API Calling vs. Web Browsing URL Classifier',
  risk: 'Enterprise Risk Exception Assessment',
  email: 'Email Security Posture Validator',
  ipat: 'IPAT Exception & Security Control Management',
  about: 'About Platform',
};

export default function App() {
  const [activeTab, setActiveTab] = useState('classifier');
  const [apiUrl, setApiUrl] = useState(getDefaultApiUrl);

  function handleApiUrlChange(next) {
    setApiUrl(next);
    saveApiUrl(next);
  }

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      apiUrl={apiUrl}
      onApiUrlChange={handleApiUrlChange}
      pageTitle={PAGE_TITLES[activeTab] || 'Cyber Threat Intelligence Platform'}
    >
      {activeTab === 'scanner' && <ThreatScannerPage apiUrl={apiUrl} />}
      {activeTab === 'classifier' && <UrlClassifierPage apiUrl={apiUrl} />}
      {activeTab === 'risk' && <RiskAssessmentPage apiUrl={apiUrl} />}
      {activeTab === 'email' && <EmailAssessmentPage apiUrl={apiUrl} />}
      {activeTab === 'ipat' && <IpatExceptionPage />}
      {activeTab === 'about' && <AboutPage />}
    </Layout>
  );
}
