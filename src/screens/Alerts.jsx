import { useEffect, useState } from 'react';
import * as api from '../lib/api.js';
import { go } from '../lib/router.js';
import { when } from '../lib/format.js';
import { KINDS } from '../lib/kinds.js';
import { Avatar, BackHeader, Empty, Failed } from '../ui.jsx';

const TEXT = {
  like: (post) => `님이 내 ${KINDS[post.kind].name} 글을 좋아해요`,
  comment: (post) => `님이 내 ${KINDS[post.kind].name} 글에 댓글을 남겼어요`,
  reply: (post) => `님이 함께 이야기한 ${KINDS[post.kind].name} 글에 댓글을 남겼어요`,
};

export default function Alerts({ tab }) {
  const [alerts, setAlerts] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = async () => {
    setFailed(false);
    try {
      const list = await api.listAlerts();
      setAlerts(list);
      if (list.some((a) => !a.is_read)) await api.markRead();
    } catch {
      setFailed(true);
    }
  };
  useEffect(() => { load(); }, []);

  return (
    <>
      <BackHeader title="알림" fallback={tab} />
      <main>
        {failed && !alerts && <Failed onRetry={load} />}
        {alerts?.length === 0 && <Empty>아직 알림이 없어요.</Empty>}
        {alerts?.map((a) => (
          <button key={a.id} className={`al ${a.is_read ? '' : 'new'}`} onClick={() => go(`post-${a.post_id}`)}>
            <Avatar name={a.actor?.name ?? '교인'} />
            <span><b>{a.actor?.name ?? '교인'}</b>{TEXT[a.kind](a.post)}<span className="t">{when(a.created_at)}</span></span>
          </button>
        ))}
      </main>
    </>
  );
}
