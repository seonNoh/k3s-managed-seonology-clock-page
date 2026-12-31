import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js';
import { useState, useEffect, useRef, useCallback } from 'react';
import { sanitizeMermaidSvg } from '../utils/markdown';
import './MermaidEditor.css';

const TEMPLATES = {
  flowchart: `flowchart TD
    A[Start] --> B{Decision}
    B -->|Yes| C[Process]
    B -->|No| D[End]
    C --> D`,
  sequence: `sequenceDiagram
    participant A as Client
    participant B as Server
    participant C as Database
    A->>B: Request
    B->>C: Query
    C-->>B: Result
    B-->>A: Response`,
  classDiagram: `classDiagram
    class Animal {
        +String name
        +int age
        +makeSound()
    }
    class Dog {
        +fetch()
    }
    class Cat {
        +purr()
    }
    Animal <|-- Dog
    Animal <|-- Cat`,
  gantt: `gantt
    title Project Timeline
    dateFormat YYYY-MM-DD
    section Phase 1
    Design    :a1, 2025-01-01, 14d
    Develop   :a2, after a1, 21d
    section Phase 2
    Testing   :a3, after a2, 7d
    Deploy    :a4, after a3, 3d`,
  er: `erDiagram
    USER ||--o{ ORDER : places
    ORDER ||--|{ LINE_ITEM : contains
    PRODUCT ||--o{ LINE_ITEM : "ordered in"
    USER {
        int id PK
        string name
        string email
    }
    ORDER {
        int id PK
        date created
    }`,
  pie: `pie title Browser Share
    "Chrome" : 65
    "Safari" : 19
    "Firefox" : 4
    "Edge" : 4
    "Other" : 8`,
};

let mermaidPromise = null;

export const MERMAID_CONFIG = {
  startOnLoad: false,
  theme: 'dark',
  themeVariables: {
    darkMode: true,
    background: '#0f0f19',
    primaryColor: '#6366f1',
    primaryTextColor: '#e2e8f0',
    primaryBorderColor: '#4f46e5',
    lineColor: '#64748b',
    secondaryColor: '#1e1b4b',
    tertiaryColor: '#1e293b',
  },
  flowchart: { curve: 'basis' },
  securityLevel: 'strict',
};

export function createLatestRenderGuard() {
  let latestRequest = 0;
  return {
    next: () => ++latestRequest,
    isCurrent: (request) => request === latestRequest,
  };
}

function resolveMermaidConfig() {
  const dataset = typeof document !== 'undefined' && document.documentElement
    ? document.documentElement.dataset
    : {};

  if (dataset.embed !== 'tool') {
    return MERMAID_CONFIG;
  }

  if (dataset.uiTheme === 'hud') {
    const hudFont = "'Seonology Sans', 'Seonology Hangul P08', 'Seonology Japanese', 'Seonology Kanji', sans-serif";
    if (dataset.hudSpectrum === 'phosphor') {
      return {
        startOnLoad: false,
        theme: 'base',
        htmlLabels: false,
        themeVariables: {
          darkMode: true,
          background: '#04190c',
          primaryColor: '#063817',
          primaryTextColor: '#fafafa',
          primaryBorderColor: '#4dff6a',
          lineColor: '#8cffaa',
          secondaryColor: '#082a14',
          tertiaryColor: '#010a04',
          nodeBorder: '#4dff6a',
          mainBkg: '#063817',
          clusterBkg: '#082a14',
          clusterBorder: '#198c39',
          edgeLabelBackground: '#04190c',
          textColor: '#fafafa',
          fontFamily: hudFont,
        },
        flowchart: { curve: 'basis', htmlLabels: false },
        securityLevel: 'strict',
      };
    }

    if (dataset.hudSpectrum === 'vector') {
      return {
        startOnLoad: false,
        theme: 'base',
        htmlLabels: false,
        themeVariables: {
          darkMode: true,
          background: '#041326',
          primaryColor: '#014044',
          primaryTextColor: '#fafafa',
          primaryBorderColor: '#00cfd1',
          lineColor: '#86bde1',
          secondaryColor: '#0a213b',
          tertiaryColor: '#01040c',
          nodeBorder: '#00cfd1',
          mainBkg: '#014044',
          clusterBkg: '#0a213b',
          clusterBorder: '#00696b',
          edgeLabelBackground: '#041326',
          textColor: '#fafafa',
          fontFamily: hudFont,
        },
        flowchart: { curve: 'basis', htmlLabels: false },
        securityLevel: 'strict',
      };
    }

    return {
      startOnLoad: false,
      theme: 'base',
      htmlLabels: false,
      themeVariables: {
        darkMode: true,
        background: '#041326',
        primaryColor: '#0a213b',
        primaryTextColor: '#fafafa',
        primaryBorderColor: '#86bde1',
        lineColor: '#86bde1',
        secondaryColor: '#0f76ba',
        tertiaryColor: '#01040c',
        nodeBorder: '#86bde1',
        mainBkg: '#0a213b',
        clusterBkg: '#041326',
        clusterBorder: '#496e90',
        edgeLabelBackground: '#041326',
        textColor: '#fafafa',
        fontFamily: hudFont,
      },
      flowchart: { curve: 'basis', htmlLabels: false },
      securityLevel: 'strict',
    };
  }

  if (dataset.colorMode === 'light') {
    return {
      startOnLoad: false,
      theme: 'base',
      htmlLabels: false,
      themeVariables: {
        darkMode: false,
        background: '#ffffff',
        primaryColor: '#e8f0fe',
        primaryTextColor: '#1f2328',
        primaryBorderColor: '#007aff',
        lineColor: '#59636e',
        secondaryColor: '#f6f8fa',
        tertiaryColor: '#eef2f6',
        nodeBorder: '#007aff',
        mainBkg: '#e8f0fe',
        edgeLabelBackground: '#ffffff',
        textColor: '#1f2328',
      },
      flowchart: { curve: 'basis', htmlLabels: false },
      securityLevel: 'strict',
    };
  }

  return {
    startOnLoad: false,
    theme: 'base',
    htmlLabels: false,
    themeVariables: {
      darkMode: true,
      background: '#1e1e1e',
      primaryColor: '#2c2c2e',
      primaryTextColor: '#f0f6fc',
      primaryBorderColor: '#007aff',
      lineColor: '#8e8e93',
      secondaryColor: '#252528',
      tertiaryColor: '#161618',
      nodeBorder: '#007aff',
      mainBkg: '#2c2c2e',
      edgeLabelBackground: '#1e1e1e',
      textColor: '#f0f6fc',
    },
    flowchart: { curve: 'basis', htmlLabels: false },
    securityLevel: 'strict',
  };
}

function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid')
      .then(({ default: mermaid }) => {
        mermaid.initialize(resolveMermaidConfig());
        return mermaid;
      })
      .catch((error) => {
        mermaidPromise = null;
        throw error;
      });
  }
  return mermaidPromise;
}

function MermaidEditor({ isOpen, onClose }) {
  const [code, setCode] = useState(TEMPLATES.flowchart);
  useUnsavedChanges(code !== TEMPLATES.flowchart);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const previewRef = useRef(null);
  const renderGuard = useRef(createLatestRenderGuard());

  const renderDiagram = useCallback(async (src, request) => {
    if (!previewRef.current || !src.trim()) return;
    setError('');
    try {
      const mermaid = await loadMermaid();
      if (!renderGuard.current.isCurrent(request)) return;
      mermaid.initialize(resolveMermaidConfig());
      const id = `mermaid-preview-${request}`;
      const { svg } = await mermaid.render(id, src.trim());
      if (renderGuard.current.isCurrent(request) && previewRef.current) {
        previewRef.current.innerHTML = sanitizeMermaidSvg(svg);
      }
    } catch (e) {
      if (!renderGuard.current.isCurrent(request)) return;
      setError(e.message || 'Render error');
      if (previewRef.current) previewRef.current.innerHTML = '';
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const request = renderGuard.current.next();
    const timer = setTimeout(() => renderDiagram(code, request), 400);
    return () => clearTimeout(timer);
  }, [code, isOpen, renderDiagram]);

  useEffect(() => {
    if (!isOpen || typeof MutationObserver === 'undefined') return undefined;
    const root = document.documentElement;
    if (!root) return undefined;

    const observer = new MutationObserver(() => {
      const request = renderGuard.current.next();
      renderDiagram(code, request);
    });

    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-ui-theme', 'data-color-mode', 'data-hud-spectrum'],
    });

    return () => observer.disconnect();
  }, [code, isOpen, renderDiagram]);

  const handleCopy = async (text, key) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(''), 1200); } catch {}
  };

  const handleExportSvg = () => {
    if (!previewRef.current) return;
    const svg = sanitizeMermaidSvg(previewRef.current.innerHTML);
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'diagram.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = async () => {
    if (!previewRef.current) return;
    const svgEl = previewRef.current.querySelector('svg');
    if (!svgEl) return;
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width * 2;
      canvas.height = img.height * 2;
      ctx.scale(2, 2);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'diagram.png';
        a.click();
        URL.revokeObjectURL(url);
      });
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  if (!isOpen) return null;

  return (
    <div className="mm-overlay" onClick={onClose}>
      <div className="mm-modal" onClick={e => e.stopPropagation()}>
        <div className="mm-header">
          <div className="mm-header-left">
            <svg className="mm-header-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
            <span className="mm-header-title">Mermaid Editor</span>
          </div>
          <div className="mm-header-actions">
            <button className={`mm-tool-btn${copied === 'code' ? ' copied' : ''}`} onClick={() => handleCopy(code, 'code')}>
              {copied === 'code' ? 'Copied' : 'Copy Code'}
            </button>
            <button className="mm-tool-btn" onClick={handleExportSvg}>SVG</button>
            <button className="mm-tool-btn" onClick={handleExportPng}>PNG</button>
            <button className="mm-close-btn" onClick={onClose}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        <div className="mm-templates">
          {Object.keys(TEMPLATES).map(key => (
            <button key={key} className="mm-template-btn" onClick={() => setCode(TEMPLATES[key])}>
              {key}
            </button>
          ))}
        </div>

        {error && <div className="mm-error">{error}</div>}

        <div className="mm-body">
          <div className="mm-editor-pane">
            <div className="mm-pane-header">
              <span className="mm-pane-label">CODE</span>
              <span className="mm-char-count">{code.length} chars</span>
            </div>
            <textarea
              className="mm-textarea"
              value={code}
              onChange={e => setCode(e.target.value)}
              placeholder="Enter Mermaid diagram code..."
              spellCheck={false}
            />
          </div>
          <div className="mm-preview-pane">
            <div className="mm-pane-header">
              <span className="mm-pane-label">PREVIEW</span>
            </div>
            <div className="mm-preview" ref={previewRef} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default MermaidEditor;
