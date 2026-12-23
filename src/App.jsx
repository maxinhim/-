import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase.js';
import * as api from './lib/api.js';
import { go, useRoute } from './lib/router.js';
import { KINDS } from './lib/kinds.js';
import { AppContext, Empty, Failed, Icon } from './ui.jsx';
import WriteButton from './WriteButton.jsx';
import Auth, { Waiting } from './screens/Auth.jsx';
import Feed, { Board, clearFeeds } from './screens/Feed.jsx';
import Post from './screens/Post.jsx';
import Write from './screens/Write.jsx';
import Alerts from './screens/Alerts.jsx';
import Me from './screens/Me.jsx';
import Members from './screens/Members.jsx';
import Sermon from './screens/Sermon.jsx';
import SermonForm from './screens/SermonForm.jsx';

const FONT_SIZES = { normal: '16px', large: '18px', huge: '20.5px' };
const loadFont = () => {
  const saved = localStorage.getItem('font');
  return saved in FONT_SIZES ? saved : 'normal';
};

export default function App() {
  const [userId, setUserId] = useState(undefined);
  const [me, setMe] = useState(null);
  const [failed, setFailed] = useState(false);
  const [font, setFont] = useState(loadFont);
  const [toast, setToast] = useState('');
  const timer = useRef();

  const say = useCallback((text) => {
    setToast(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 2200);
  }, []);

  useEffect(() => {
    document.documentElement.style.fontSize = FONT_SIZES[font];
    localStorage.setItem('font', font);
  }, [font]);

  useEffect(() => {
    if (!supabase) return undefined;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  const loadMe = useCallback(async () => {
    try {
      const profile = await api.getProfile(userId);
      setFailed(false);
      // 계정이 삭제되었으면 이 기기의 로그인도 지운다
      if (!profile) await supabase.auth.signOut({ scope: 'local' });
      else setMe(profile);
    } catch {
      setFailed(true);
    }
  }, [userId]);

  useEffect(() => {
    clearFeeds();
    setMe(null);
    setFailed(false);
    if (!userId) return undefined;
    loadMe();
    const onShow = () => document.visibilityState === 'visible' && loadMe();
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [userId, loadMe]);

  const ctx = useMemo(() => ({ me, loadMe, say, font, setFont }), [me, loadMe, say, font]);

  let screen;
  if (!supabase) screen = <main><Empty>Supabase 연결 정보가 없습니다.<br />환경 변수를 설정해주세요.</Empty></main>;
  else if (userId === null) screen = <Auth />;
  else if (userId === undefined || !me || me.id !== userId) screen = <main>{failed && <Failed onRetry={loadMe} />}</main>;
  else if (me.status !== 'approved') screen = <Waiting />;
  else screen = <Main />;

  return (
    <AppContext.Provider value={ctx}>
      <div id="app">
        {screen}
        {toast && <div id="toast" role="status">{toast}</div>}
      </div>
    </AppContext.Provider>
  );
}

function Main() {
  const route = useRoute();
  const [page, arg, board] = route.split('-');
  const lastTab = useRef('morning');
  if (KINDS[page]) lastTab.current = page;
  if (page === 'board' || page === 'sermon') lastTab.current = 'morning';
  const tab = lastTab.current;

  let screen;
  let nav = true;
  if (page === 'post' && arg) {
    screen = <Post key={arg} id={arg} tab={tab} />;
    nav = false;
  } else if (page === 'write' && KINDS[arg]) {
    screen = <Write key={route} kind={arg} sermonId={arg === 'morning' ? board : undefined} />;
    nav = false;
  } else if (page === 'edit' && arg) {
    screen = <Write key={route} id={arg} />;
    nav = false;
  } else if (page === 'newboard' || (page === 'editboard' && arg)) {
    screen = <SermonForm key={route} id={arg} />;
    nav = false;
  } else if (page === 'board' && arg) screen = <Board key={route} id={arg} />;
  else if (page === 'sermon' && arg) screen = <Sermon key={route} id={arg} />;
  else if (page === 'alerts') screen = <Alerts tab={tab} />;
  else if (page === 'me') screen = <Me tab={tab} />;
  else if (page === 'members') screen = <Members />;
  else screen = <Feed key={tab} kind={tab} />;

  return (
    <>
      {screen}
      {nav && <WriteButton key={`write-button-${route}`} board={page === 'board' || page === 'sermon' ? arg : undefined} />}
      {nav && (
        <nav aria-label="주요 메뉴">
          {Object.entries(KINDS).map(([key, k]) => (
            <button key={key} aria-current={key === (page === 'board' || page === 'sermon' ? 'morning' : page) ? 'page' : undefined}
              onClick={() => (key === page ? document.querySelector('main')?.scrollTo(0, 0) : go(key))}>
              <i><Icon name={k.icon} size={26} /></i>{k.name}
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
