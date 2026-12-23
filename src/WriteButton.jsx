import { useEffect, useState } from 'react';
import { go } from './lib/router.js';
import { KINDS } from './lib/kinds.js';
import { Icon } from './ui.jsx';

export default function WriteButton({ board }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className={`fab ${open ? 'open' : ''}`}>
      {open && <div className="veil" onClick={() => setOpen(false)} />}
      <ul>
        {Object.entries(KINDS).map(([key, k]) => (
          <li key={key}><button onClick={() => go(key === 'morning' && board ? `write-morning-${board}` : `write-${key}`)}><span>{k.write}</span><i><Icon name={k.icon} size={25} /></i></button></li>
        ))}
      </ul>
      <button className="plus" aria-expanded={open} aria-label={open ? '글쓰기 메뉴 닫기' : '글쓰기'} onClick={() => setOpen(!open)}>
        <Icon name="plus" size={28} />
      </button>
    </div>
  );
}
