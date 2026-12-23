import { useEffect, useState } from 'react';
import logo from '../assets/logo.png';
import { supabase } from '../lib/supabase.js';
import * as api from '../lib/api.js';
import { go } from '../lib/router.js';
import { errorText } from '../lib/format.js';
import { KINDS } from '../lib/kinds.js';
import { Avatar, BackHeader, Segments, useApp } from '../ui.jsx';
import { showMine } from './Feed.jsx';

export default function Me({ tab }) {
  const { me, loadMe, say, font, setFont } = useApp();
  const [name, setName] = useState(me.name);
  const [counts, setCounts] = useState({});
  const [pending, setPending] = useState(0);

  useEffect(() => {
    api.countMine(me.id).then(setCounts);
    if (me.is_admin) api.countPending().then(setPending);
  }, [me.id, me.is_admin]);

  async function save(e) {
    e.preventDefault();
    if (!name.trim()) return say('이름을 입력해주세요');
    try {
      await api.rename(me.id, name.trim());
      await loadMe();
      say('저장했어요');
    } catch (err) {
      say(errorText(err));
    }
  }

  return (
    <>
      <BackHeader title="내 정보" fallback={tab} />
      <main>
        <form className="me" onSubmit={save}>
          <Avatar name={me.name} size="l" />
          <div className="nm">
            <input className="f" aria-label="이름" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn g">이름 저장</button>
          </div>
        </form>
        <div className="cnt">
          {Object.entries(KINDS).map(([key, k]) => (
            <button key={key} onClick={() => { showMine(key); go(key); }}><b>{counts[key] ?? '-'}</b>{k.name}</button>
          ))}
        </div>
        {me.is_admin && (
          <><p className="lab">관리자</p>
            <button className={`btn ${pending ? '' : 'g'}`} onClick={() => go('members')}>교인 관리{pending > 0 && ` · 승인 대기 ${pending}명`}</button></>
        )}
        <p className="lab">글자 크기</p>
        <Segments options={[['normal', '보통'], ['large', '크게'], ['huge', '아주 크게']]} value={font} onChange={setFont} />
        <div className="church"><img src={logo} alt="대한예수교장로회 사랑이 꽃피는교회" /></div>
        <button className="link" onClick={() => supabase.auth.signOut({ scope: 'local' })}>로그아웃</button>
      </main>
    </>
  );
}
