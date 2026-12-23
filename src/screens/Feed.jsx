import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import emblem from '../assets/emblem-small.png';
import * as api from '../lib/api.js';
import { go } from '../lib/router.js';
import { when } from '../lib/format.js';
import { KINDS } from '../lib/kinds.js';
import { Avatar, Empty, Failed, Icon, Photo, ShareBadge, useApp } from '../ui.jsx';
import { PostActions, PostAuthor, PostBody } from './PostParts.jsx';

const FILTER_KEYS = { 전체: 'all', 나눔중: 'open' };
const filterKey = (label) => FILTER_KEYS[label] ?? 'mine';

// 글을 보고 돌아왔을 때 목록과 스크롤 위치를 그대로 보여주기 위해 기억해 둔다
const memory = {};
export const clearFeeds = () => Object.keys(memory).forEach((k) => delete memory[k]);
export const showMine = (kind) => { memory[kind] = { filter: 'mine', scroll: 0 }; };
export const showAll = (kind) => { memory[kind] = { filter: 'all', scroll: 0 }; };

export default function Feed({ kind }) {
  const { me } = useApp();
  const k = KINDS[kind];
  const saved = (memory[kind] ??= { filter: 'all', scroll: 0 });
  const [filter, setFilter] = useState(saved.filter);
  const [data, setData] = useState(saved.data);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [unread, setUnread] = useState(0);
  const [pending, setPending] = useState(0);
  const view = useRef(null);
  const latest = useRef(0);

  const load = useCallback(async (count) => {
    const call = ++latest.current;
    setFailed(false);
    try {
      const next = await api.listPosts(kind, filter, me.id, count);
      if (call === latest.current) setData(next);
    } catch {
      if (call === latest.current) setFailed(true);
    }
  }, [kind, filter, me.id]);

  useEffect(() => { memory[kind] = { ...memory[kind], filter, data }; }, [kind, filter, data]);
  useLayoutEffect(() => { view.current.scrollTop = saved.scroll; }, []);

  useEffect(() => {
    const refresh = () => {
      load(Math.max(20, memory[kind]?.data?.posts.length ?? 0));
      api.countUnread().then(setUnread);
      if (me.is_admin) api.countPending().then(setPending);
    };
    refresh();
    const onShow = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      latest.current += 1;
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [load, kind, me.is_admin]);

  const choose = (key) => {
    if (key === filter) return;
    memory[kind].data = undefined;
    setData(undefined);
    setFilter(key);
    view.current.scrollTop = 0;
  };
  const patch = (id, change) => setData((d) => ({ ...d, posts: d.posts.map((p) => (p.id === id ? { ...p, ...change } : p)) }));
  const drop = (id) => setData((d) => ({ ...d, posts: d.posts.filter((p) => p.id !== id) }));
  const more = async () => {
    setBusy(true);
    await load(data.posts.length + 20);
    setBusy(false);
  };

  return (
    <>
      <header>
        <h1 className="logo"><img src={emblem} alt="" />꽃피는톡</h1>
        <button className="ic" onClick={() => go('alerts')} aria-label={unread ? `알림 ${unread}개` : '알림'}>
          <Icon name="bell" size={25} />{unread > 0 && <span className="dot">{unread > 99 ? '99+' : unread}</span>}
        </button>
        <button className="ic" onClick={() => go('me')} aria-label={pending ? `내 정보, 승인 대기 ${pending}명` : '내 정보'}>
          <Avatar name={me.name} size="s" />{pending > 0 && <span className="dot">{pending}</span>}
        </button>
      </header>
      <main ref={view} className="glow" onScroll={(e) => { memory[kind].scroll = e.currentTarget.scrollTop; }}>
        <p className="hello">{k.hello}</p>
        <div className="chips">
          {k.filters.map((label) => (
            <button key={label} className="chip" aria-pressed={filterKey(label) === filter} onClick={() => choose(filterKey(label))}>{label}</button>
          ))}
        </div>
        {failed && !data && <Failed onRetry={() => load(20)} />}
        {data?.posts.length === 0 && <Empty>아직 글이 없어요.<br />첫 글을 남겨보세요.</Empty>}
        {data?.posts.map((p) => (kind === 'share'
          ? <ShareRow key={p.id} post={p} />
          : (
            <article key={p.id}>
              <PostAuthor post={p} onDeleted={() => drop(p.id)} />
              <div className="open" role="link" tabIndex={0} style={{ cursor: 'pointer' }}
                onClick={() => go(`post-${p.id}`)} onKeyDown={(e) => e.key === 'Enter' && go(`post-${p.id}`)}>
                <PostBody post={p} clamp /><Photo src={p.image} />
              </div>
              <PostActions post={p} onChange={(c) => patch(p.id, c)} onTalk={() => go(`post-${p.id}`)} />
            </article>
          )))}
        {data?.more && <button className="link" disabled={busy} onClick={more}>더 보기</button>}
      </main>
    </>
  );
}

const ShareRow = ({ post }) => (
  <button className="item" onClick={() => go(`post-${post.id}`)}>
    {post.image ? <Photo src={post.image} alt={post.title} /> : <span className="pic noimg"><Icon name="gift" size={32} /></span>}
    <div>
      <h2>{post.title}</h2>
      <span className="t">{post.place && `${post.place} · `}{when(post.created_at)}</span>
      <div className="meta">
        <ShareBadge status={post.share_status} />
        <span><Icon name="heart" size={17} />{post.likeCount}</span>
        <span><Icon name="talk" size={17} />{post.commentCount}</span>
      </div>
    </div>
  </button>
);
