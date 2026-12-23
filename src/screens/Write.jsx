import { useEffect, useRef, useState } from 'react';
import * as api from '../lib/api.js';
import { back, finish } from '../lib/router.js';
import { boardName, errorText } from '../lib/format.js';
import { KINDS } from '../lib/kinds.js';
import { BackHeader, Empty, Failed, Icon, Photo, Segments, useApp } from '../ui.jsx';
import { forget } from './Feed.jsx';
import { hasSermonText, SermonPeek } from './SermonParts.jsx';

const BLANK = { ref: '', body: '', items: ['', '', ''], title: '', place: '', is_private: false };
const draftKey = (me, kind) => `draft-${me}-${kind}`;

function loadDraft(key) {
  try {
    return { ...BLANK, ...JSON.parse(localStorage.getItem(key)) };
  } catch {
    return BLANK;
  }
}

// kind가 있으면 새 글, id가 있으면 수정. 묵상은 sermonId의 게시판(없으면 가장 최근 게시판)에 올린다
export default function Write({ kind, id, sermonId }) {
  const { me } = useApp();
  const [ready, setReady] = useState(kind && kind !== 'morning' ? {} : null);
  const [failed, setFailed] = useState(false);
  const load = async () => {
    setFailed(false);
    try {
      const original = id ? await api.getPost(id, me.id) : undefined;
      const board = original?.sermon_id ?? sermonId;
      const sermon = kind === 'morning' || original?.sermon_id ? await (board ? api.getSermon(board) : api.latestSermon()) : undefined;
      setReady({ original, sermon });
    } catch {
      setFailed(true);
    }
  };
  useEffect(() => { if (!ready) load(); }, []);

  const problem = id && !ready?.original?.mine ? '수정할 수 없는 글이에요.' : kind === 'morning' && !ready?.sermon && '아직 이번 주 게시판이 없어요.';
  if (!ready || problem) {
    return <><BackHeader title={id ? '글 수정' : KINDS[kind].write} fallback="morning" /><main>{failed ? <Failed onRetry={load} /> : ready && <Empty>{problem}</Empty>}</main></>;
  }
  const { original, sermon } = ready;
  if (!id) {
    const draft = loadDraft(draftKey(me.id, kind));
    return <Editor kind={kind} sermon={sermon} initial={{ ...draft, ref: draft.body ? draft.ref : sermon?.passage ?? '' }} />;
  }
  const { ref, body, items, title, place, is_private } = original;
  return <Editor kind={original.kind} original={original} sermon={sermon} initial={{ ref, body, items, title, place, is_private }} />;
}

function Editor({ kind, original, sermon, initial }) {
  const { me, say } = useApp();
  const [d, setD] = useState(initial);
  const [photo, setPhoto] = useState(null);
  const [keepPhoto, setKeepPhoto] = useState(!!original?.image_path);
  const [busy, setBusy] = useState(false);
  const focusLast = useRef(false);
  const set = (change) => setD((prev) => ({ ...prev, ...change }));

  useEffect(() => {
    if (!original) localStorage.setItem(draftKey(me.id, kind), JSON.stringify(d));
  }, [d]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  async function pick(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const blob = await api.shrink(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      say('이 사진은 열 수 없어요');
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (kind === 'morning' && !d.body.trim()) return say('묵상을 적어주세요');
    if (kind === 'thanks' && !d.items.some((x) => x.trim())) return say('감사한 일을 적어주세요');
    if (kind === 'share' && !d.title.trim()) return say('물건 이름을 적어주세요');
    setBusy(true);
    try {
      await api.savePost(me.id, kind, { ...d, photo: photo?.blob, keepPhoto }, { original, sermonId: sermon?.id });
      if (original) {
        say('저장했어요');
        back(`post-${original.id}`);
      } else {
        localStorage.removeItem(draftKey(me.id, kind));
        const list = sermon ? `board-${sermon.id}` : kind;
        forget(list);
        say('올렸어요');
        finish(list);
      }
    } catch (err) {
      say(errorText(err));
      setBusy(false);
    }
  }

  const field = (key, label, placeholder) => (
    <><label htmlFor={key}>{label}</label>
      <input className="f" id={key} maxLength={60} placeholder={placeholder} value={d[key]} onChange={(e) => set({ [key]: e.target.value })} /></>
  );
  const area = (label, placeholder) => (
    <><label htmlFor="body">{label}</label>
      <textarea className="f" id="body" rows={7} maxLength={3000} placeholder={placeholder} value={d.body} onChange={(e) => set({ body: e.target.value })} /></>
  );
  const preview = photo?.url ?? (keepPhoto ? original?.image : null);

  return (
    <>
      <BackHeader title={original ? '글 수정' : KINDS[kind].write} fallback={original ? `post-${original.id}` : kind}>
        <button className="done" form="write" disabled={busy}>{busy ? '올리는 중' : original ? '저장' : '올리기'}</button>
      </BackHeader>
      {sermon && hasSermonText(sermon) && <SermonPeek sermon={sermon} />}
      <main>
        <form id="write" onSubmit={submit}>
          {sermon && <div className="mine"><h2>내 묵상</h2><span className="t">{boardName(sermon.preached_on)} 게시판</span></div>}
          {kind === 'morning' && <>{field('ref', '말씀', '예: 시편 23편 1절')}{area('묵상', '말씀을 읽고 든 생각을 적어보세요')}</>}
          {kind === 'thanks' && (
            <>
              <p className="lab">오늘의 감사</p>
              {d.items.map((x, i) => (
                <div className="g3" key={i}><Icon name="heart" size={20} />
                  <input className="f" maxLength={200} aria-label={`감사 ${i + 1}`} placeholder="감사한 일" value={x}
                    ref={(el) => { if (el && focusLast.current && i === d.items.length - 1) { focusLast.current = false; el.focus(); } }}
                    onChange={(e) => set({ items: d.items.map((y, j) => (j === i ? e.target.value : y)) })} />
                </div>
              ))}
              {d.items.length < 10 && (
                <button type="button" className="add" onClick={() => { focusLast.current = true; set({ items: [...d.items, ''] }); }}>
                  <Icon name="plus" size={22} />한 줄 더
                </button>
              )}
            </>
          )}
          {kind === 'share' && <>{field('title', '물건 이름', '예: 원목 의자')}{area('설명', '물건 상태와 전달 가능한 때를 적어주세요')}{field('place', '전달 장소', '예: 교회 1층 로비')}</>}
          {preview
            ? <div className="pv"><Photo src={preview} /><button type="button" onClick={() => { setPhoto(null); setKeepPhoto(false); }}>사진 빼기</button></div>
            : <label className="photo"><Icon name="camera" />사진 추가<input type="file" accept="image/*" onChange={pick} /></label>}
          {kind !== 'share' && (
            <><p className="lab">공개 범위</p>
              <Segments options={[[false, '교인 모두'], [true, '나만 보기']]} value={d.is_private} onChange={(v) => set({ is_private: v })} /></>
          )}
        </form>
      </main>
    </>
  );
}
