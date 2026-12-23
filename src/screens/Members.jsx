import { useEffect, useState } from 'react';
import * as api from '../lib/api.js';
import { errorText, when } from '../lib/format.js';
import { Avatar, BackHeader, Empty, Failed, Sheet, useApp } from '../ui.jsx';

export default function Members() {
  const { me, say } = useApp();
  const [members, setMembers] = useState(null);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(null);

  const load = async () => {
    setFailed(false);
    try {
      setMembers(await api.listMembers());
    } catch {
      setFailed(true);
    }
  };
  useEffect(() => { if (me.is_admin) load(); }, [me.is_admin]);

  async function change(member, status) {
    setAsking(null);
    try {
      await api.setMemberStatus(member.id, status);
      await load();
      say(status === 'approved' ? `${member.name}님을 승인했어요` : `${member.name}님을 차단했어요`);
    } catch (e) {
      say(errorText(e));
    }
  }

  const group = (title, status, action) => {
    const list = members.filter((m) => m.status === status);
    return list.length > 0 && (
      <section>
        <p className="lab">{title} {list.length}</p>
        {list.map((m) => (
          <div className="member" key={m.id}>
            <Avatar name={m.name} size="s" />
            <div><b>{m.name}</b><span className="t">{m.is_admin ? '관리자' : `${when(m.created_at)} 가입`}</span></div>
            {action(m)}
          </div>
        ))}
      </section>
    );
  };
  const block = (m) => <button className="btn g" onClick={() => setAsking(m)}>차단</button>;
  const approve = (m) => <button className="btn" onClick={() => change(m, 'approved')}>승인</button>;

  return (
    <>
      <BackHeader title="교인 관리" fallback="me" />
      <main>
        {!me.is_admin && <Empty>관리자만 볼 수 있어요.</Empty>}
        {failed && !members && <Failed onRetry={load} />}
        {members && (
          <>
            {group('승인 대기', 'pending', (m) => <>{block(m)}{approve(m)}</>)}
            {group('교인', 'approved', (m) => !m.is_admin && block(m))}
            {group('차단됨', 'blocked', approve)}
          </>
        )}
      </main>
      {asking && (
        <Sheet label="차단 확인" onClose={() => setAsking(null)}>
          <p>{asking.name}님이 앱을 쓰지 못하게 할까요?</p>
          <button className="btn g" onClick={() => setAsking(null)}>취소</button>
          <button className="btn" onClick={() => change(asking, 'blocked')}>차단</button>
        </Sheet>
      )}
    </>
  );
}
