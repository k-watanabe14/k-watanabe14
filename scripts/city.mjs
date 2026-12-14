// プロフィールの README に貼る「端末の中の草の街」の SVG を作る。
//
//   GITHUB_TOKEN=... node scripts/city.mjs --login k-watanabe14 --out city.svg
//   node scripts/city.mjs --input raw.json --out city.svg   (GraphQL の応答を保存したもの)

import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
  options: {
    login: { type: 'string', default: 'k-watanabe14' },
    input: { type: 'string' },
    out: { type: 'string', default: 'city.svg' },
  },
});

const QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
    }
  }
}`;

async function load() {
  if (args.input) return JSON.parse(readFileSync(args.input, 'utf8'));
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN か --input が要る');
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { login: args.login } }),
  });
  if (!res.ok) throw new Error(`GraphQL ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json;
}

const raw = await load();
const calendar = raw.data.user.contributionsCollection.contributionCalendar;
const days = calendar.weeks.flatMap((week, w) =>
  week.contributionDays.map((day) => ({ date: day.date, n: day.contributionCount, w, d: day.weekday })),
);
const total = calendar.totalContributions;
const active = days.filter((day) => day.n > 0).length;
const max = Math.max(1, ...days.map((day) => day.n));
const peak = days.reduce((best, day) => (day.n > best.n ? day : best), days[0]);
const first = days[0].date;

const WIDTH = 830;
const HEIGHT = 760;
const MONO = `'JetBrains Mono',SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace`;
const JA = `'Hiragino Sans','Hiragino Kaku Gothic ProN','Yu Gothic','Noto Sans JP',sans-serif`;
const C = {
  window: '#0a0e14', bar: '#11151c', edge: '#1f2630', dim: '#6c7380', rule: '#3a4350',
  text: '#d9dee6', green: '#aad94c', amber: '#e6b450', blue: '#59c2ff',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pt = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
const stops = [[24, 52, 80], [89, 194, 255], [170, 217, 76], [230, 180, 80]];
const empty = [22, 28, 38];
const shade = (t) => {
  const p = t * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(p));
  const f = p - i;
  return stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
};
const rgb = (c, m = 1) => `rgb(${c.map((v) => Math.round(v * m)).join(',')})`;

// 草の街。古い週が奥、新しい週が手前。高さは数の平方根に比例する。
const A = 9;
const S = A * 0.82;
const RISE = 118;
const X0 = 90;
const Y0 = 160;
let peakXY = [0, 0];
let peakDone = 0;
const blocks = [...days]
  .sort((p, q) => p.w + p.d - (q.w + q.d))
  .map(({ n, w, d, date }) => {
    const x = X0 + (w - d) * A;
    const y = Y0 + ((w + d) * A) / 2;
    const t = n > 0 ? Math.sqrt(n / max) : 0;
    const h = n > 0 ? 2.5 + t * RISE : 1.2;
    const c = n > 0 ? shade(t) : empty;
    if (date === peak.date) {
      peakXY = [x, y - h - 9];
      peakDone = w * 0.035 + 0.9;
    }
    const top = [pt(x - S, y - h), pt(x, y - h - S / 2), pt(x + S, y - h), pt(x, y - h + S / 2)];
    const left = [pt(x - S, y - h), pt(x, y - h + S / 2), pt(x, y + S / 2), pt(x - S, y)];
    const right = [pt(x, y - h + S / 2), pt(x + S, y - h), pt(x + S, y), pt(x, y + S / 2)];
    return `<g class="b" style="animation-delay:${(w * 0.035).toFixed(2)}s"><polygon points="${left.join(' ')}" fill="${rgb(c, 0.5)}"/><polygon points="${right.join(' ')}" fill="${rgb(c, 0.72)}"/><polygon points="${top.join(' ')}" fill="${rgb(c)}"/></g>`;
  })
  .join('');

// 頂点の丸は、いちばん高い棒が伸びきってから出す。
const beaconDelay = `animation-delay:${peakDone.toFixed(2)}s,${(peakDone + 0.3).toFixed(2)}s`;

// 最後の行で URL を1文字ずつ打つ。文字列の幅は textLength で固定する。
const URL_TEXT = 'open https://kazumawatanabe.com';
const URL_X = 180;
const URL_W = 242;
const step = URL_W / URL_TEXT.length;
const typed = Array.from({ length: URL_TEXT.length + 1 }, (_, i) => (i * step).toFixed(1));
const typeValues = [...typed, ...Array(14).fill(URL_W.toFixed(1)), '0'].join(';');
const caretValues = typeValues.split(';').map((v) => (URL_X + Number(v) + 2).toFixed(1)).join(';');

const peakDate = new Date(`${peak.date}T00:00:00Z`);
const peakLabel = `${peakDate.getUTCMonth() + 1}/${peakDate.getUTCDate()} · ${peak.n}`;
const legend = [0, 0.25, 0.5, 0.75, 1]
  .map((t, i) => `<rect x="${600 + i * 21}" y="388" width="18" height="10" fill="${rgb(t === 0 ? empty : shade(t))}"/>`)
  .join('');
const info = [
  [C.amber, 'total', total.toLocaleString('en-US')],
  [C.amber, 'days ', String(active)],
  [C.amber, 'peak ', peakLabel],
]
  .map(([color, key, value], i) => `<text x="600" y="${292 + i * 21}"><tspan fill="${color}">${key}</tspan><tspan fill="${C.text}">  ${esc(value)}</tspan></text>`)
  .join('');

// 右上は連続記録。今日まだ書いていない日は、昨日までの連続を数える。
const byDate = [...days].sort((p, q) => (p.date < q.date ? -1 : 1));
let streak = 0;
for (let i = byDate.length - 1; i >= 0; i -= 1) {
  if (byDate[i].n > 0) streak += 1;
  else if (i < byDate.length - 1) break;
}
let longest = 0;
for (let i = 0, run = 0; i < byDate.length; i += 1) {
  run = byDate[i].n > 0 ? run + 1 : 0;
  longest = Math.max(longest, run);
}
const thisWeek = byDate.slice(-7).reduce((sum, day) => sum + day.n, 0);
const recent = byDate
  .slice(-14)
  .map((day, i) => `<rect x="${600 + i * 14}" y="176" width="10" height="10" rx="2" fill="${rgb(day.n > 0 ? shade(Math.sqrt(day.n / max)) : empty)}"/>`)
  .join('');
const streakPanel = `<text x="600" y="102" fill="${C.blue}" font-weight="700">streak</text>
<text x="600" y="150" fill="${C.amber}" style="font-size:40px;font-weight:700">${streak}</text>
<text x="${610 + String(streak).length * 25}" y="150" fill="${C.text}">${streak === 1 ? 'day' : 'days'} in a row</text>
<text x="600" y="168" fill="${C.dim}" style="font-size:11px">longest ${longest} · this week ${thisWeek.toLocaleString('en-US')}</text>
${recent}
<text x="600" y="204" fill="${C.dim}" style="font-size:9px">last 14 days</text>`;

// 草の街の下で `glow about.md` を打ち、自己紹介を Markdown を表示した形で出す。
const ABOUT_Y = 470;
const OPEN_Y = 730;
const ABOUT_JA = '要件やスコープが決まる前の構想から、提案、PoC、設計、開発まで対応できます。';
const ABOUT_EN = ['AI consulting and development, from shaping the idea before requirements', 'and scope are set to proposals, PoCs, design and development.'];
const ABOUT_LABEL = `渡部和馬 / Kazuma Watanabe。AI コンサルティング・開発。${ABOUT_JA}${ABOUT_EN.join(' ')} この1年の contributions ${total}、続けて書いている日数 ${streak}。`;
const phaseColors = ['#59c2ff', '#7fd1c7', '#aad94c', '#d6c35a', '#e6b450'];
let chipX = 34;
const chips = ['構想', '提案', 'PoC', '設計', '開発']
  .map((label, i) => {
    const w = label === 'PoC' ? 58 : 56;
    const chip = `<rect x="${chipX}" y="${ABOUT_Y + 116}" width="${w}" height="26" rx="13" fill="none" stroke="${phaseColors[i]}"/><text x="${chipX + w / 2}" y="${ABOUT_Y + 134}" text-anchor="middle" class="ja" fill="${phaseColors[i]}">${label}</text>` +
      (i < 4 ? `<text x="${chipX + w + 12}" y="${ABOUT_Y + 134}" text-anchor="middle" fill="${C.rule}">→</text>` : '');
    chipX += w + 24;
    return chip;
  })
  .join('');
const aboutBlock = `<text x="22" y="${ABOUT_Y}"><tspan fill="${C.green}">kazuma@watanabe</tspan><tspan fill="${C.dim}"> ~ </tspan><tspan fill="${C.amber}">$</tspan><tspan fill="${C.text}"> glow about.md</tspan></text>
<rect x="34" y="${ABOUT_Y + 24}" width="4" height="34" fill="#f07178"/>
<text x="50" y="${ABOUT_Y + 50}" class="ja" fill="#ffffff" style="font-size:26px;font-weight:700">渡部和馬</text>
<text x="166" y="${ABOUT_Y + 50}" fill="${C.dim}" style="font-size:15px">/ Kazuma Watanabe</text>
<rect x="34" y="${ABOUT_Y + 72}" width="196" height="26" rx="4" fill="${C.blue}"/>
<text x="46" y="${ABOUT_Y + 90}" class="ja" fill="${C.window}" style="font-size:14px;font-weight:700">AI コンサルティング・開発</text>
${chips}
<text x="34" y="${ABOUT_Y + 176}" class="ja" fill="${C.text}" style="font-size:14px">${ABOUT_JA}</text>
${ABOUT_EN.map((line, i) => `<text x="34" y="${ABOUT_Y + 202 + i * 18}" fill="#8a93a3" style="font-style:italic">${line}</text>`).join('\n')}`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${esc(ABOUT_LABEL)}">
<style>
@keyframes rise{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes show{to{opacity:1}}
@keyframes beacon{0%,100%{opacity:.3}50%{opacity:1}}
.b{transform-box:fill-box;transform-origin:50% 100%;animation:rise .9s cubic-bezier(.2,.9,.2,1) both}
.beacon{opacity:0;animation:show .3s ease-out forwards,beacon 1.6s ease-in-out .3s infinite}
text{font-family:${MONO};font-size:13px}
.ja{font-family:${JA}}
@media (prefers-reduced-motion:reduce){.b,.beacon{animation:none}.beacon{opacity:1}}
</style>
<defs>
<clipPath id="win"><rect width="${WIDTH}" height="${HEIGHT}" rx="12"/></clipPath>
<clipPath id="typed"><rect x="${URL_X}" y="${OPEN_Y - 16}" width="0" height="22"><animate attributeName="width" values="${typeValues}" dur="7s" calcMode="discrete" repeatCount="indefinite"/></rect></clipPath>
<pattern id="scan" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#fff" opacity=".02"/></pattern>
</defs>
<g clip-path="url(#win)">
<rect width="${WIDTH}" height="${HEIGHT}" fill="${C.window}"/>
<rect width="${WIDTH}" height="40" fill="${C.bar}"/>
<line x1="0" y1="40.5" x2="${WIDTH}" y2="40.5" stroke="${C.edge}"/>
<circle cx="22" cy="20" r="6" fill="#ff5f57"/><circle cx="42" cy="20" r="6" fill="#febc2e"/><circle cx="62" cy="20" r="6" fill="#28c840"/>
<text x="${WIDTH / 2}" y="24.5" text-anchor="middle" fill="${C.dim}" style="font-size:12px">kazuma@watanabe: ~ — zsh</text>
<text x="22" y="70"><tspan fill="${C.green}">kazuma@watanabe</tspan><tspan fill="${C.dim}"> ~ </tspan><tspan fill="${C.amber}">$</tspan><tspan fill="${C.text}"> contrib --3d --since ${first}</tspan></text>
${blocks}
<circle class="beacon" style="${beaconDelay}" cx="${peakXY[0].toFixed(1)}" cy="${peakXY[1].toFixed(1)}" r="3.5" fill="${C.amber}"/>
<circle class="beacon" style="${beaconDelay}" cx="${peakXY[0].toFixed(1)}" cy="${peakXY[1].toFixed(1)}" r="10" fill="none" stroke="${C.amber}"/>
${streakPanel}
<text x="600" y="262" fill="${C.rule}">──────────────</text>
${info}
<text x="600" y="378" fill="${C.dim}" style="font-size:11px">low → high</text>
${legend}
${aboutBlock}
<text x="22" y="${OPEN_Y}"><tspan fill="${C.green}">kazuma@watanabe</tspan><tspan fill="${C.dim}"> ~ </tspan><tspan fill="${C.amber}">$</tspan></text>
<text x="${URL_X}" y="${OPEN_Y}" fill="${C.text}" textLength="${URL_W}" lengthAdjust="spacingAndGlyphs" clip-path="url(#typed)">${URL_TEXT}</text>
<rect y="${OPEN_Y - 13}" width="8" height="16" fill="${C.text}"><animate attributeName="x" values="${caretValues}" dur="7s" calcMode="discrete" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="1s" calcMode="discrete" repeatCount="indefinite"/></rect>
<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#scan)"/>
</g>
<rect x=".5" y=".5" width="${WIDTH - 1}" height="${HEIGHT - 1}" rx="12" fill="none" stroke="${C.edge}"/>
</svg>
`;

writeFileSync(args.out, svg);
console.log(`${args.out}: ${svg.length} bytes, ${total} contributions, ${active} days, peak ${peak.date} (${peak.n})`);
