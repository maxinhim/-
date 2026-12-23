// 관리자가 붙여넣은 설교 글을 화면에 그릴 조각으로 나눈다

const lines = (text) => text.split('\n').map((l) => l.trim());

// 요약 형식
//   여는 문단
//   1. 대지 제목 (1-6절)
//   답: 한 줄 답
//   - 내용
//   적용: 적용할 점
export function parseSummary(text) {
  const intro = [];
  const points = [];
  lines(text).filter(Boolean).forEach((line) => {
    const heading = line.match(/^(\d+\.\s*.+?)\s*(\([^()]*절\))?$/);
    const point = points.at(-1);
    if (heading) points.push({ title: heading[1], range: heading[2] ?? '', answer: '', items: [], apply: '' });
    else if (!point) intro.push(line);
    else if (/^답:/.test(line)) point.answer = line.replace(/^답:\s*/, '');
    else if (/^적용:/.test(line)) point.apply = line.replace(/^적용:\s*/, '');
    else point.items.push(line.replace(/^-\s*/, ''));
  });
  return { intro, points };
}

const splitVerse = (line) => {
  const m = line.match(/^(\d{1,3}) (.+)$/);
  return m && { type: 'verse', number: m[1], text: m[2] };
};

export const parseScripture = (text) => lines(text).filter(Boolean).map((l) => splitVerse(l) ?? { type: 'text', text: l });

export const parseManuscript = (text) => lines(text).map((line) => {
  if (!line) return { type: 'gap' };
  if (/^(서론|본론|결론)$/.test(line)) return { type: 'part', text: line };
  if (/^\d+\. /.test(line)) return { type: 'heading', text: line };
  if (/^(\d+\) |예\s?\d*\)|적용$)/.test(line)) return { type: 'sub', text: line };
  return splitVerse(line) ?? { type: 'text', text: line };
});
