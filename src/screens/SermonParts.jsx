import { useMemo, useState } from 'react';
import { parseManuscript, parseScripture, parseSummary } from '../lib/sermon.js';
import { Icon, Segments } from '../ui.jsx';

const Verse = ({ number, text }) => <div className="verse"><sup>{number}</sup><span>{text}</span></div>;

function Summary({ text }) {
  const { intro, points } = useMemo(() => parseSummary(text), [text]);
  return (
    <>
      {intro.map((p, i) => <p className="lede" key={i}>{p}</p>)}
      {points.map((p, i) => (
        <section className="point" key={i}>
          <h3>{p.title} <small>{p.range}</small></h3>
          {p.answer && <p className="answer">{p.answer}</p>}
          <ul>{p.items.map((x, j) => <li key={j}>{x}</li>)}</ul>
          {p.apply && <p className="apply"><b>적용</b>{p.apply}</p>}
        </section>
      ))}
    </>
  );
}

const Scripture = ({ text }) => (
  <div style={{ paddingTop: 14 }}>
    {parseScripture(text).map((l, i) => (l.type === 'verse' ? <Verse key={i} {...l} /> : <p key={i}>{l.text}</p>))}
  </div>
);

const BLOCKS = {
  gap: () => <div className="gap" />,
  part: ({ text }) => <h3 className="part">{text}</h3>,
  heading: ({ text }) => <h3>{text}</h3>,
  sub: ({ text }) => <h4>{text}</h4>,
  verse: Verse,
  text: ({ text }) => <p>{text}</p>,
};

function Manuscript({ text }) {
  const blocks = useMemo(() => parseManuscript(text), [text]);
  return <div className="script">{blocks.map((b, i) => { const Block = BLOCKS[b.type]; return <Block key={i} {...b} />; })}</div>;
}

const TABS = [['summary', '요약', Summary], ['scripture', '성경 본문', Scripture], ['manuscript', '설교문', Manuscript]];

export const hasSermonText = (sermon) => TABS.some(([key]) => sermon[key].trim());

export function SermonTabs({ sermon }) {
  const tabs = TABS.filter(([key]) => sermon[key].trim());
  const [tab, setTab] = useState(tabs[0][0]);
  const [, , Body] = tabs.find(([key]) => key === tab);
  return (
    <>
      <Segments options={tabs} value={tab} onChange={setTab} />
      <Body text={sermon[tab]} />
    </>
  );
}

// 묵상을 쓰는 동안 위에 붙어 있는 설교 요약. 접어도 읽던 위치가 남고, 누를 때 키보드가 닫히지 않는다.
export function SermonPeek({ sermon }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="peek" onMouseDown={(e) => e.target.closest('button') && e.preventDefault()}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="read" size={20} /><span>설교 요약</span><Icon name="down" size={20} />
      </button>
      <div className="peekbody" hidden={!open}><SermonTabs sermon={sermon} /></div>
    </div>
  );
}
