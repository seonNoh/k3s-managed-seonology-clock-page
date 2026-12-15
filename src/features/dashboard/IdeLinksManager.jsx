import { ArrowDown, ArrowUp, Check, Code2, ExternalLink, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import LoadingProgress from '../../components/LoadingProgress.jsx';
import { DEFAULT_IDE_LINKS, MAX_IDE_LINKS, getSafeLaunchUrl, isWebUrl, loadIdeLinks, saveIdeLinks } from './ideLinks.js';
import '../bookmarks/bookmarks.css';

const EMPTY_FORM = Object.freeze({ name: '', url: '' });

function IdeLinkForm({ initialValue = EMPTY_FORM, submitLabel, onCancel, onSubmit }) {
  const [form, setForm] = useState(initialValue);
  return (
    <form className="bookmark-form" onSubmit={async (event) => { event.preventDefault(); await onSubmit(form); }}>
      <label><span>이름</span><input aria-label="IDE 이름" value={form.name} maxLength={40} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
      <label className="bookmark-form-url"><span>실행 링크</span><input aria-label="IDE 실행 링크" value={form.url} placeholder="vscode://" onChange={(event) => setForm({ ...form, url: event.target.value })} required /></label>
      <div className="bookmark-form-actions">
        <button type="submit" className="bookmark-primary-action">{submitLabel}</button>
        <button type="button" onClick={onCancel}>취소</button>
      </div>
    </form>
  );
}

function IdeLinkCard({ link, index, count, editing, onSave, onMove, onDelete }) {
  const [editingValue, setEditingValue] = useState(false);
  const safeUrl = getSafeLaunchUrl(link.url);

  if (editingValue) {
    return (
      <IdeLinkForm
        initialValue={{ name: link.name, url: link.url }}
        submitLabel="저장"
        onCancel={() => setEditingValue(false)}
        onSubmit={async (form) => { if (await onSave(form)) setEditingValue(false); }}
      />
    );
  }

  return (
    <article className="bookmark-card">
      <a href={safeUrl || undefined} {...(isWebUrl(safeUrl) ? { target: '_blank', rel: 'noopener noreferrer' } : {})} aria-disabled={!safeUrl}>
        <span className="bookmark-card-mark"><Code2 size={20} aria-hidden="true" /></span>
        <span className="bookmark-card-copy"><b>{link.name}</b><small>{safeUrl ?? '실행할 수 없는 링크'}</small></span>
        <ExternalLink size={17} aria-hidden="true" />
      </a>
      {editing && (
        <div className="bookmark-card-actions">
          <button type="button" aria-label={`${link.name} 위로`} disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp size={16} aria-hidden="true" /></button>
          <button type="button" aria-label={`${link.name} 아래로`} disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDown size={16} aria-hidden="true" /></button>
          <button type="button" aria-label={`${link.name} 수정`} onClick={() => setEditingValue(true)}><Pencil size={16} aria-hidden="true" /></button>
          <button type="button" className="bookmark-danger-action" aria-label={`${link.name} 삭제`} onClick={onDelete}><Trash2 size={16} aria-hidden="true" /></button>
        </div>
      )}
    </article>
  );
}

export default function IdeLinksManager() {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);

  const reload = useCallback(async ({ signal } = {}) => {
    try {
      setLinks(await loadIdeLinks({ signal }));
      setError('');
    } catch (nextError) {
      if (nextError.name !== 'AbortError') setError(nextError.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => reload({ signal: controller.signal }));
    return () => controller.abort();
  }, [reload]);

  const commit = async (next) => {
    const invalid = next.find((link) => !link.name.trim() || !getSafeLaunchUrl(link.url));
    if (invalid) {
      setError('이름과 실행 링크(예: vscode://, jetbrains://idea/)를 확인해 주세요.');
      return false;
    }
    setError('');
    try {
      setLinks(await saveIdeLinks(next));
      return true;
    } catch (nextError) {
      setError(nextError.message);
      return false;
    }
  };

  const move = (index, offset) => {
    const next = [...links];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    void commit(next);
  };

  if (loading) {
    return <LoadingProgress className="bookmark-loading-progress" label="IDE 숏컷을 불러오는 중입니다." detail="서버 응답을 기다리고 있습니다." />;
  }

  return (
    <div className="bookmarks-manager" data-capability="ide-links">
      <div className="bookmarks-manager-toolbar">
        <div><b>IDE 숏컷</b><span>{links.length}개 · 홈 화면의 IDE 줄에 이 순서대로 표시됩니다</span></div>
        <div>
          <button type="button" onClick={() => { setEditing(!editing); setAdding(false); }}>{editing ? <Check size={17} aria-hidden="true" /> : <Pencil size={17} aria-hidden="true" />}{editing ? '완료' : '편집'}</button>
          {editing && <button type="button" disabled={links.length >= MAX_IDE_LINKS} onClick={() => setAdding(true)}><Plus size={17} aria-hidden="true" />IDE 추가</button>}
          {editing && <button type="button" onClick={() => commit(DEFAULT_IDE_LINKS.map((link) => ({ ...link })))}><RotateCcw size={17} aria-hidden="true" />기본값</button>}
        </div>
      </div>

      {error && <div className="bookmark-error" role="alert"><span>{error}</span><button type="button" onClick={() => reload()}>다시 시도</button></div>}

      {adding && (
        <IdeLinkForm
          submitLabel="추가"
          onCancel={() => { setAdding(false); setError(''); }}
          onSubmit={async (form) => { if (await commit([...links, { id: `ide-${Date.now()}`, ...form }])) setAdding(false); }}
        />
      )}

      {links.length === 0 && !adding && <div className="bookmark-empty">편집을 눌러 IDE 숏컷을 추가해 주세요.</div>}

      <div className="bookmark-grid">
        {links.map((link, index) => (
          <IdeLinkCard
            key={link.id}
            link={link}
            index={index}
            count={links.length}
            editing={editing}
            onSave={(form) => commit(links.map((item) => (item.id === link.id ? { ...item, ...form } : item)))}
            onMove={(offset) => move(index, offset)}
            onDelete={() => commit(links.filter((item) => item.id !== link.id))}
          />
        ))}
      </div>
    </div>
  );
}
