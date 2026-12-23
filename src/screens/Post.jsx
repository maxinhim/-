import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../lib/api.js';
import { back } from '../lib/router.js';
import { boardName, errorText, when } from '../lib/format.js';
import { KINDS, SHARE_STATUS, WANT_TEXT } from '../lib/kinds.js';
import { Avatar, BackHeader, Empty, Failed, Icon, Photo, Segments, ShareBadge, useApp } from '../ui.jsx';
import WriteButton from '../WriteButton.jsx';
import { PostActions, PostAuthor, PostBody } from './PostParts.jsx';

export default function Post({ id, tab }) {
  const { me, say } = useApp();
  const [post, setPost] = useState(undefined);
  const [comments, setComments] = useState([]);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const end = useRef(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [p, c] = await Promise.all([api.getPost(id, me.id), api.listComments(id)]);
      setPost(p);
      setComments(c);
    } catch {
      setFailed(true);
    }
  }, [id, me.id]);

  useEffect(() => { load(); }, [load]);

  async function run(action, done) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await load();
      done?.();
    } catch (e) {
      say(errorText(e));
    }
    setBusy(false);
  }

  const send = (e) => {
    e.preventDefault();
    const body = text.trim();
    if (body) run(() => api.addComment(id, body), () => { setText(''); end.current?.scrollIntoView({ block: 'end' }); });
  };

  const fallback = post?.sermon_id ? `board-${post.sermon_id}` : post?.kind ?? tab;
  const header = <BackHeader title={post?.sermon ? boardName(post.sermon.preached_on) : post ? KINDS[post.kind].name : ''} fallback={fallback} />;
  if (!post) {
    return <>{header}<main>{failed ? <Failed onRetry={load} /> : post === null && <Empty>삭제되었거나 볼 수 없는 글이에요.</Empty>}</main></>;
  }

  const share = post.kind === 'share';
  const wanted = comments.some((c) => c.author_id === me.id && c.body === WANT_TEXT);

  return (
    <>
      {header}
      <main>
        {share && (
          <>
            <Photo src={post.image} alt={post.title} />
            <h2 className="big">{post.title}</h2>
            <div className="meta" style={{ margin: '0 0 16px' }}>{!post.mine && <ShareBadge status={post.share_status} />}{post.place && <span>{post.place}</span>}</div>
          </>
        )}
        <PostAuthor post={post} onDeleted={() => back(fallback)} />
        <div className="open"><PostBody post={post} />{!share && <Photo src={post.image} />}</div>
        {share && post.mine && (
          <><p className="lab">나눔 상태</p>
            <Segments options={Object.entries(SHARE_STATUS)} value={post.share_status}
              onChange={(s) => run(() => api.setShareStatus(post.id, s), () => say('나눔 상태를 바꿨어요'))} /></>
        )}
        {share && !post.mine && (
          <div className="want">
            <button className="btn" disabled={busy || wanted || post.share_status !== 'open'}
              onClick={() => run(() => api.addComment(id, WANT_TEXT), () => say('댓글로 전했어요'))}>
              {post.share_status !== 'open' ? { reserved: '예약된 물건이에요', done: '나눔이 끝났어요' }[post.share_status] : wanted ? '받고 싶다고 전했어요' : '받고 싶어요'}
            </button>
          </div>
        )}
        <PostActions post={post} onChange={(c) => setPost((p) => ({ ...p, ...c }))} onTalk={() => input.current.focus()} />
        <h2 className="ch">댓글 {comments.length}</h2>
        {comments.length === 0 && <p className="t" style={{ padding: '14px 0' }}>따뜻한 첫 댓글을 남겨보세요.</p>}
        {comments.map((c) => (
          <div className="cm" key={c.id}>
            <Avatar name={c.author?.name ?? '교인'} size="s" />
            <div><b>{c.author?.name ?? '교인'}</b><span className="t">{when(c.created_at)}</span><p className="txt">{c.body}</p></div>
            {(c.author_id === me.id || me.is_admin) && <button onClick={() => run(() => api.deleteComment(c.id))}>삭제</button>}
          </div>
        ))}
        <div ref={end} />
      </main>
      <WriteButton board={post.sermon_id} />
      <form className="bar" onSubmit={send}>
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} autoComplete="off" aria-label="댓글" placeholder="댓글을 입력하세요" />
        <button className="send" aria-label="댓글 보내기" disabled={busy}><Icon name="send" /></button>
      </form>
    </>
  );
}
