import { useState } from 'react';
import * as api from '../lib/api.js';
import { go } from '../lib/router.js';
import { boardName, errorText, when } from '../lib/format.js';
import { Avatar, Icon, Sheet, useApp } from '../ui.jsx';

export function PostBody({ post, clamp }) {
  if (post.kind === 'thanks') {
    return <ul className="th">{post.items.map((x, i) => <li key={i}><Icon name="heart" size={16} /><span>{x}</span></li>)}</ul>;
  }
  return (
    <>
      {post.ref && <p className="ref">{post.ref}</p>}
      {post.body && <p className={`txt ${clamp ? 'clamp' : ''}`}>{post.body}</p>}
    </>
  );
}

export function PostAuthor({ post, showBoard, onDeleted }) {
  const { me, say } = useApp();
  const [sheet, setSheet] = useState(null);
  const name = post.author?.name ?? '교인';

  async function remove() {
    try {
      await api.deletePost(post);
      setSheet(null);
      say('삭제했어요');
      onDeleted();
    } catch (e) {
      say(errorText(e));
    }
  }

  return (
    <div className="who">
      <Avatar name={name} />
      <div><b>{name}</b><span>{when(post.created_at)}{post.is_private && ' · 나만 보기'}{showBoard && post.sermon && ` · ${boardName(post.sermon.preached_on)} 게시판`}</span></div>
      {(post.mine || me.is_admin) && <button className="ic" aria-label="글 메뉴" onClick={() => setSheet('menu')}><Icon name="more" /></button>}
      {sheet === 'menu' && (
        <Sheet label="글 메뉴" onClose={() => setSheet(null)}>
          {post.mine && <button className="btn g" onClick={() => go(`edit-${post.id}`)}>수정하기</button>}
          <button className="btn g on" onClick={() => setSheet('delete')}>삭제하기</button>
          <button className="btn g" onClick={() => setSheet(null)}>닫기</button>
        </Sheet>
      )}
      {sheet === 'delete' && (
        <Sheet key="delete" label="삭제 확인" onClose={() => setSheet(null)}>
          <p>이 글을 삭제할까요?</p>
          <button className="btn g" onClick={() => setSheet(null)}>취소</button>
          <button className="btn" onClick={remove}>삭제</button>
        </Sheet>
      )}
    </div>
  );
}

export function PostActions({ post, onChange, onTalk }) {
  const { me, say } = useApp();
  const [busy, setBusy] = useState(false);

  async function like() {
    if (busy) return;
    setBusy(true);
    const on = !post.liked;
    onChange({ liked: on, likeCount: post.likeCount + (on ? 1 : -1) });
    try {
      await api.setLike(post.id, me.id, on);
    } catch (e) {
      onChange({ liked: post.liked, likeCount: post.likeCount });
      say(errorText(e));
    }
    setBusy(false);
  }

  return (
    <div className="act">
      <button className={post.liked ? 'on' : ''} aria-pressed={post.liked} aria-label={`좋아요 ${post.likeCount}개`} onClick={like}>
        <Icon name="heart" size={25} />{post.likeCount || ''}
      </button>
      <button aria-label={`댓글 ${post.commentCount}개`} onClick={onTalk}><Icon name="talk" size={25} />{post.commentCount || ''}</button>
    </div>
  );
}
