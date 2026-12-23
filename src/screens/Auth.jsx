import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { errorText } from '../lib/format.js';
import emblem from '../assets/emblem.png';
import logo from '../assets/logo.png';
import { Leaf, useApp } from '../ui.jsx';

const HERO_LEAVES = [[7, 16, 26], [17, 44, 18], [6, 66, 20], [24, 14, 16], [86, 14, 20], [78, 36, 26], [89, 54, 18], [91, 80, 16]];

const Hero = () => (
  <div className="hero">
    {HERO_LEAVES.map(([left, top, size], i) => <Leaf key={left} i={i} size={size} style={{ left: `${left}%`, top: `${top}%` }} />)}
    <img className="emblem" src={emblem} alt="" />
    <img className="word" src={logo} alt="대한예수교장로회 사랑이 꽃피는교회" />
  </div>
);

export default function Auth() {
  const { say } = useApp();
  const [joining, setJoining] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = form.get('email').trim();
    const password = form.get('password');
    const name = form.get('name')?.trim();
    if (joining && !name) return setError('이름을 입력해주세요.');
    setBusy(true);
    setError('');
    const { data, error: failed } = joining
      ? await supabase.auth.signUp({ email, password, options: { data: { name } } })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (failed) return setError(errorText(failed));
    if (joining && !data.session) {
      setJoining(false);
      say('메일을 확인한 뒤 로그인해주세요');
    }
  }

  return (
    <>
      <Hero />
      <main>
        <form className="auth" onSubmit={submit}>
          <h1>꽃피는톡</h1>
          <p className="lead">{joining ? '가입하면 관리자가 확인한 뒤 승인해요.' : '묵상과 감사, 나눔을 함께해요.'}</p>
          {joining && <><label htmlFor="name">이름</label><input className="f" id="name" name="name" autoComplete="name" maxLength={20} required placeholder="교회에서 쓰는 이름" /></>}
          <label htmlFor="email">이메일</label>
          <input className="f" id="email" name="email" type="email" autoComplete="email" required placeholder="example@email.com" />
          <label htmlFor="password">비밀번호</label>
          <input className="f" id="password" name="password" type="password" minLength={joining ? 8 : undefined} required
            autoComplete={joining ? 'new-password' : 'current-password'} placeholder={joining ? '8자 이상' : ''} />
          {error && <p className="err" role="alert">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? '잠시만요' : joining ? '가입하기' : '로그인'}</button>
          <button type="button" className="link" onClick={() => { setJoining(!joining); setError(''); }}>
            {joining ? '이미 가입했어요. 로그인하기' : '처음이신가요? 가입하기'}
          </button>
        </form>
      </main>
    </>
  );
}

export function Waiting() {
  const { me, loadMe } = useApp();
  const blocked = me.status === 'blocked';
  return (
    <>
      <Hero />
      <main>
        <div className="auth">
          <h1>{blocked ? '이용할 수 없는 계정이에요' : '승인을 기다리고 있어요'}</h1>
          <p className="lead">
            {blocked ? '교회 관리자에게 문의해주세요.' : <>{me.name}님, 가입해주셔서 감사합니다.<br />관리자가 확인하면 바로 이용할 수 있어요.</>}
          </p>
          {!blocked && <button className="btn" onClick={loadMe}>승인되었는지 확인</button>}
          <button className="link" onClick={() => supabase.auth.signOut({ scope: 'local' })}>로그아웃</button>
        </div>
      </main>
    </>
  );
}
