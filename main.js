const config = window.CONFIG;

const stage = document.getElementById("stage");
const startScene = document.getElementById("start");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const who = new URLSearchParams(location.search).get("who");
const call = config.viewers[who] ?? config.viewers[config.defaultViewer];
const fill = (s) => s.replaceAll("{nick}", config.babyNickname).replaceAll("{call}", call);

document.getElementById("nickTitle").textContent = config.babyNickname;
document.title = `${config.babyNickname}가 전하는 이야기`;

/* ---------- 오디오 ---------- */
let bgm = null;
function startMusic() {
  if (!config.music) return;
  bgm = new Audio(config.music);
  bgm.loop = true;
  bgm.volume = 0.7;
  bgm.play().catch(() => { bgm = null; }); // 파일 없거나 막히면 무음으로 진행
}
async function stopMusic(ms = 600) {
  if (!bgm) return;
  const a = bgm, step = a.volume / (ms / 50);
  while (a.volume > step) { a.volume = Math.max(0, a.volume - step); await sleep(50); }
  a.pause();
}

/* ---------- 장면 공통 ---------- */
function makeScene(id, html) {
  const el = document.createElement("section");
  el.className = "scene";
  if (id) el.id = id;
  el.innerHTML = html;
  stage.appendChild(el);
  return el;
}
async function show(el) {
  document.querySelectorAll(".scene.active").forEach((s) => {
    if (s !== el) { s.classList.remove("active"); setTimeout(() => s.remove(), 1100); }
  });
  await sleep(50);
  el.classList.add("active");
}

let photoCount = 0;

/* ---------- 장면 5종 ---------- */
const scenes = {
  // 고서(마법책): 표지 -> 열리며 확대 -> 오른쪽 페이지를 한 장씩 넘김 -> 책이 통째로 덮임 -> 뿅 사라짐
  async photo(list) {
    const n = list.length;
    const el = makeScene("", `<div class="book-wrap"><div class="zoom small"><div class="book closed-right">${bookHtml(list)}</div></div></div>`);
    const wrap = el.querySelector(".book-wrap"), zoom = el.querySelector(".zoom"), book = el.querySelector(".book");
    const leaves = [...el.querySelectorAll(".leaf")];
    el.querySelectorAll(".photo-page .img").forEach((box, i) => {
      const probe = new Image();
      probe.onload = () => { box.style.backgroundImage = `url("${list[i].image}")`; box.textContent = ""; };
      probe.src = list[i].image; // 실패하면 라벨이 적힌 임시 화면 유지
    });
    let turned = 0;
    const turn = async (i) => {            // i번째 장을 넘긴다
      const leaf = leaves[i];
      leaf.style.zIndex = 300;
      leaf.classList.add("turned");
      await sleep(1500);
      leaf.style.zIndex = 100 + ++turned;
    };

    await show(el);
    wrap.animate([{ transform: "scale(.4) rotate(-8deg)", opacity: 0 }, { transform: "scale(1.06) rotate(2deg)", opacity: 1, offset: .7 }, { transform: "scale(1) rotate(0)", opacity: 1 }], { duration: 900, easing: "ease-out", fill: "both" });
    await sleep(2600);                     // 덮여 있는 표지를 보여준다

    zoom.classList.remove("small");        // 표지가 열리면서 확대: 오른쪽 페이지만 크게 보인다
    book.className = "book open";
    await turn(0);
    for (let i = 0; i < n; i++) {
      await sleep(list[i].duration ?? 4500);
      if (i < n - 1) await turn(i + 1);
    }
    zoom.classList.add("small");           // 마지막 장과 뒤표지가 함께 덮이며 책이 닫힌다
    book.className = "book closed-left";
    await turn(n);
    await sleep(700);
    wrap.animate([{ transform: "scale(1) rotate(0)", opacity: 1 }, { transform: "scale(1.15) rotate(-4deg)", opacity: 1, offset: .35 }, { transform: "scale(0) rotate(14deg)", opacity: 0 }], { duration: 800, easing: "cubic-bezier(.5,0,.8,.6)", fill: "forwards" });
    await sleep(450);                      // 사라지는 도중 아기 장면이 이어진다
  },

  async baby(s) {
    const el = makeScene("", `
      <div class="baby-wrap">${babySvg()}</div>
      <div class="bubble"><span></span></div>`);
    await show(el);
    const bubble = el.querySelector(".bubble");
    for (const line of s.lines) {
      const span = document.createElement("span"); // 새로 만들어 팝 애니메이션 재생
      span.textContent = fill(line.text);
      bubble.replaceChildren(span);
      await sleep(line.duration ?? 2500);
    }
  },

  async cake(s) {
    const el = makeScene("", `
      <p class="cake-title">${s.wish}</p>
      <p class="cake-hint">${s.hint}</p>
      <div class="cake-area">${cakeSvg()}<button class="flame-hit" aria-label="촛불 끄기"></button></div>`);
    await show(el);
    await sleep(1800); // "소원을 빌어주세요" 한 박자
    await new Promise((resolve) => {
      const done = () => { el.classList.add("out"); navigator.vibrate?.(60); resolve(); };
      el.querySelector(".flame-hit").addEventListener("click", done, { once: true });
      el.querySelector(".cake-area").addEventListener("click", done, { once: true });
    });
    await sleep(s.afterBlowMs ?? 900); // 연기가 피어오르는 짧은 순간 뒤 바로 암전
  },

  async blackout(s) {
    document.body.classList.add("dark");
    await stopMusic(800);
    const el = makeScene("blackout", "");
    await show(el);
    await sleep(s.silenceMs ?? 1500);
  },

  async reveal() {
    const r = config.reveal[config.gender];
    const el = makeScene("reveal", `
      <div class="baby-wrap">${babySvg(config.gender, r.ribbon)}</div>
      <p class="reveal-text">${r.text}${catSvg(r.ribbon)}</p>`);
    el.style.setProperty("--c1", r.c1);
    el.style.setProperty("--c2", r.c2);
    await show(el);
    setTimeout(() => document.body.classList.remove("dark"), 1200);
    navigator.vibrate?.([100, 60, 200]);
    confetti(r.ribbon);
    await new Promise(() => {}); // 여운: 마지막 화면에 머문다
  },
};

/* ---------- 산모수첩(스프링) ---------- */
const holes = (side) => `<span class="holes ${side}">${"<i></i>".repeat(12)}</span>`;
const coils = `<div class="coils">${"<i></i>".repeat(12)}</div>`;
const STICKERS = ["🌿", "🧸", "🌼", "🍃", "🐰", "⭐"];  // 문구 영역 오른쪽 아래에 붙이는 작은 스티커
const heart = (label) => `<span class="badge"><svg viewBox="0 0 100 90" aria-hidden="true"><path d="M50 86 C-24 36 18 -12 50 24 C82 -12 124 36 50 86Z" fill="#f9bcc2" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg><b>${label ?? ""}</b></span>`;
function bearHeadSvg() {
  return `<svg viewBox="22 14 116 112" aria-hidden="true">
    <circle cx="44" cy="40" r="17" fill="#b98560"/><circle cx="116" cy="40" r="17" fill="#b98560"/>
    <circle cx="44" cy="41" r="9" fill="#e6bfa0"/><circle cx="116" cy="41" r="9" fill="#e6bfa0"/>
    <circle cx="80" cy="76" r="44" fill="#c9966d"/>
    <ellipse cx="80" cy="90" rx="21" ry="17" fill="#ecd3b6"/>
    <ellipse cx="80" cy="83" rx="7" ry="5" fill="#5b3a2a"/>
    <path d="M80 88 v5" stroke="#5b3a2a" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M68 94 Q80 108 92 94" stroke="#5b3a2a" stroke-width="2.6" fill="#f2a5a0" stroke-linejoin="round"/>
    <path d="M56 72 Q63 64 70 72 M90 72 Q97 64 104 72" stroke="#3f2a20" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <ellipse cx="53" cy="86" rx="7" ry="4.5" fill="#f0a9a4" opacity=".6"/><ellipse cx="107" cy="86" rx="7" ry="4.5" fill="#f0a9a4" opacity=".6"/>
  </svg>`;
}
function bearSvg() {
  return `<svg viewBox="0 0 160 190" aria-hidden="true">
    <ellipse cx="80" cy="176" rx="46" ry="7" fill="rgba(90,60,50,.15)"/>
    <ellipse cx="80" cy="140" rx="38" ry="40" fill="#b98560"/><ellipse cx="80" cy="146" rx="22" ry="26" fill="#ecd3b6"/>
    <ellipse cx="46" cy="132" rx="11" ry="20" fill="#b98560" transform="rotate(18 46 132)"/><ellipse cx="114" cy="132" rx="11" ry="20" fill="#b98560" transform="rotate(-18 114 132)"/>
    <ellipse cx="56" cy="172" rx="16" ry="9" fill="#a8734f"/><ellipse cx="104" cy="172" rx="16" ry="9" fill="#a8734f"/>
    <circle cx="44" cy="40" r="17" fill="#b98560"/><circle cx="116" cy="40" r="17" fill="#b98560"/>
    <circle cx="44" cy="41" r="9" fill="#e6bfa0"/><circle cx="116" cy="41" r="9" fill="#e6bfa0"/>
    <circle cx="80" cy="76" r="44" fill="#c9966d"/>
    <ellipse cx="80" cy="90" rx="21" ry="17" fill="#ecd3b6"/>
    <ellipse cx="80" cy="83" rx="7" ry="5" fill="#5b3a2a"/>
    <path d="M80 88 v6 M72 96 Q80 102 88 96" stroke="#5b3a2a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <circle cx="63" cy="70" r="4.2" fill="#3f2a20"/><circle cx="97" cy="70" r="4.2" fill="#3f2a20"/>
    <circle cx="64.4" cy="68.6" r="1.4" fill="#fff"/><circle cx="98.4" cy="68.6" r="1.4" fill="#fff"/>
    <ellipse cx="55" cy="84" rx="7" ry="4.5" fill="#f0a9a4" opacity=".55"/><ellipse cx="105" cy="84" rx="7" ry="4.5" fill="#f0a9a4" opacity=".55"/>
    <path d="M64 114 L80 120 L96 114 L96 128 L80 122 L64 128Z" fill="#c9737a"/><circle cx="80" cy="121" r="4" fill="#b2575f"/>
  </svg>`;
}

function bookHtml(list) {
  const n = list.length;
  const leaf = (front, back) => `<div class="leaf"><div class="face front">${front}</div><div class="face back">${back}</div></div>`;
  const blank = `<div class="page left-page">${holes("r")}</div>`;  // 왼쪽 페이지는 아주 일부만 보이므로 꾸미지 않는다
  const cover = `<div class="page cover">${holes("l")}<span class="frame"></span>
    <div class="bear">${bearSvg()}</div>
    <div class="label"><h2 class="cover-title">${fill(config.coverTitle)}</h2></div></div>`;
  const photoPage = (s, k) => `<div class="page photo-page">${holes("l")}
    <div class="pic"><div class="img">${s.label ?? ""}</div></div>
    <p class="note">${fill(s.caption)}</p>${heart(s.label)}<span class="stk">${STICKERS[k % STICKERS.length]}</span></div>`;
  const backCover = `<div class="page cover back-cover">${holes("r")}<span class="frame"></span><div class="bear head">${bearHeadSvg()}</div></div>`;
  const out = [leaf(cover, blank)];
  list.forEach((s, i) => out.push(leaf(photoPage(s, i), i === n - 1 ? backCover : blank)));
  const leaves = out.map((h, i) => h.replace('class="leaf"', `class="leaf" style="z-index:${50 - i}"`)).join("");
  return leaves + coils;
}

/* ---------- 그래픽(SVG, 중립색) ---------- */
function babySvg(gender, ribbon) {
  const accessory = !ribbon ? "" : gender === "girl"
    ? `<g transform="translate(100 30)"><path d="M0 0 C-14 -22 -42 -16 -38 2 C-36 16 -12 12 0 0Z" fill="${ribbon}"/><path d="M0 0 C14 -22 42 -16 38 2 C36 16 12 12 0 0Z" fill="${ribbon}"/><path d="M-26 -8 q8 -6 16 -2 M26 -8 q-8 -6 -16 -2" stroke="#fff" stroke-opacity=".6" stroke-width="3" fill="none" stroke-linecap="round"/><circle r="8" fill="${ribbon}" stroke="#fff" stroke-opacity=".5" stroke-width="2"/></g>`
    : `<g transform="translate(100 184)"><path d="M0 0 L-26 -12 L-26 12Z M0 0 L26 -12 L26 12Z" fill="${ribbon}"/><circle r="7" fill="${ribbon}" stroke="#fff" stroke-opacity=".5" stroke-width="2"/></g>`;
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="108" r="78" fill="#f4dcc0"/>
    <circle cx="100" cy="36" r="14" fill="#f4dcc0"/>
    <circle cx="66" cy="132" r="14" fill="#f0c9a0" opacity=".6"/>
    <circle cx="134" cy="132" r="14" fill="#f0c9a0" opacity=".6"/>
    <ellipse cx="72" cy="104" rx="8" ry="11" fill="#3b3a45"/>
    ${ribbon ? '<path d="M116 108 Q128 94 140 108" stroke="#3b3a45" stroke-width="5" fill="none" stroke-linecap="round"/>' : '<ellipse cx="128" cy="104" rx="8" ry="11" fill="#3b3a45"/>'}
    <circle cx="75" cy="100" r="3" fill="#fff"/>${ribbon ? "" : '<circle cx="131" cy="100" r="3" fill="#fff"/>'}
    <path d="M84 136 Q100 154 116 136" stroke="#3b3a45" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${ribbon ? "" : '<path d="M100 22 Q96 8 108 6" stroke="#c9a96e" stroke-width="4" fill="none" stroke-linecap="round"/>'}
    ${accessory}
  </svg>`;
}
function catSvg(bow) { // 직접 그린 하얀 고양이 얼굴 + 리본 (캐릭터 저작권 이미지는 아님)
  return `<svg viewBox="0 0 120 100" aria-hidden="true">
    <path d="M20 40 L24 8 L52 26Z M100 40 L96 8 L68 26Z" fill="#fff" stroke="#4a3f35" stroke-width="4" stroke-linejoin="round"/>
    <ellipse cx="60" cy="58" rx="46" ry="36" fill="#fff" stroke="#4a3f35" stroke-width="4"/>
    <ellipse cx="40" cy="56" rx="4.5" ry="6" fill="#4a3f35"/><ellipse cx="80" cy="56" rx="4.5" ry="6" fill="#4a3f35"/>
    <ellipse cx="60" cy="66" rx="6" ry="4.5" fill="#f5b400"/>
    <path d="M10 56 L30 60 M10 68 L30 66 M110 56 L90 60 M110 68 L90 66" stroke="#4a3f35" stroke-width="3" stroke-linecap="round"/>
    <g transform="translate(92 26)"><path d="M0 0 C-8 -14 -22 -8 -18 2 C-16 10 -4 8 0 0Z M0 0 C8 -14 22 -8 18 2 C16 10 4 8 0 0Z" fill="${bow}" stroke="#4a3f35" stroke-width="2"/><circle r="4.5" fill="${bow}" stroke="#4a3f35" stroke-width="2"/></g>
  </svg>`;
}
function cakeSvg() {
  return `<svg viewBox="0 0 240 240" aria-hidden="true">
    <ellipse cx="120" cy="214" rx="104" ry="14" fill="#000" opacity=".15"/>
    <rect x="30" y="140" width="180" height="70" rx="12" fill="#ffffff" stroke="#e3e3ea" stroke-width="2"/>
    <rect x="50" y="102" width="140" height="44" rx="10" fill="#ffffff" stroke="#e3e3ea" stroke-width="2"/>
    <path d="M50 118 q15 20 30 0 q15 20 30 0 q15 20 30 0 q15 20 30 0" fill="#f4f4f8" stroke="#dcdce6" stroke-width="2"/>
    <rect x="114" y="62" width="12" height="44" rx="3" fill="#c9a96e"/>
    <g transform="translate(70 86) scale(1)"><circle cx="0" cy="12" r="12" fill="#fff" stroke="#e3e3ea" stroke-width="1.5"/><path d="M0 -12 C11 -16 18 -5 13 6 C10 15 3 20 0 22 C-3 20 -10 15 -13 6 C-18 -5 -11 -16 0 -12Z" fill="#e8344a"/><path d="M-5 -2 C-6 4 -3 12 0 16" stroke="#fff" stroke-opacity=".45" stroke-width="3" fill="none" stroke-linecap="round"/><g fill="#ffe27a"><circle cx="-5" cy="3" r="1.3"/><circle cx="4" cy="2" r="1.3"/><circle cx="0" cy="9" r="1.3"/><circle cx="-4" cy="13" r="1.2"/><circle cx="5" cy="11" r="1.2"/></g><path d="M0 -12 l-8 -6 l6 1 l2 -6 l2 6 l6 -1z" fill="#3fae5a"/></g>
    <g transform="translate(170 86) scale(1)"><circle cx="0" cy="12" r="12" fill="#fff" stroke="#e3e3ea" stroke-width="1.5"/><path d="M0 -12 C11 -16 18 -5 13 6 C10 15 3 20 0 22 C-3 20 -10 15 -13 6 C-18 -5 -11 -16 0 -12Z" fill="#e8344a"/><path d="M-5 -2 C-6 4 -3 12 0 16" stroke="#fff" stroke-opacity=".45" stroke-width="3" fill="none" stroke-linecap="round"/><g fill="#ffe27a"><circle cx="-5" cy="3" r="1.3"/><circle cx="4" cy="2" r="1.3"/><circle cx="0" cy="9" r="1.3"/><circle cx="-4" cy="13" r="1.2"/><circle cx="5" cy="11" r="1.2"/></g><path d="M0 -12 l-8 -6 l6 1 l2 -6 l2 6 l6 -1z" fill="#3fae5a"/></g>
    <g class="flame"><path d="M120 22 C134 40 134 56 120 62 C106 56 106 40 120 22Z" fill="#ffb347"/>
      <path d="M120 38 C127 48 127 56 120 60 C113 56 113 48 120 38Z" fill="#fff3b0"/></g>
    <path class="smoke" d="M120 54 q-7 -9 0 -18 q7 -9 0 -18" stroke="#000" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`;
}

function confetti(main = "#fff") {
  // 아래에서 위로 폭죽처럼 터졌다가 공중에 멈춘 뒤 서서히 사라진다
  const colors = ["#fff", "#ffe08a", main, "#ffffffcc"];
  const W = innerWidth, H = innerHeight;
  for (let i = 0; i < 70; i++) {
    const c = document.createElement("i");
    c.className = "confetti";
    c.style.left = W / 2 + "px";
    c.style.top = H + "px";
    c.style.background = colors[i % colors.length];
    document.body.appendChild(c);
    const angle = (-90 + (Math.random() - 0.5) * 120) * Math.PI / 180; // 위쪽 부채꼴
    const dist = H * (0.35 + Math.random() * 0.5);
    const x = Math.cos(angle) * dist, y = Math.sin(angle) * dist;
    const rot = (Math.random() - 0.5) * 540;
    const burst = 1500 + Math.random() * 600, hold = 1200, fade = 2500;
    const anim = c.animate([
      { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
      { transform: `translate(${x}px,${y}px) rotate(${rot}deg)`, opacity: 1, offset: burst / (burst + hold + fade), easing: "linear" },
      { transform: `translate(${x}px,${y}px) rotate(${rot}deg)`, opacity: 1, offset: (burst + hold) / (burst + hold + fade) },
      { transform: `translate(${x}px,${y - 12}px) rotate(${rot}deg)`, opacity: 0 },
    ], { duration: burst + hold + fade, easing: "cubic-bezier(.1,.8,.3,1)", fill: "forwards" });
    anim.onfinish = () => c.remove();
  }
}

/* ---------- 실행 ---------- */
async function run() {
  startMusic();
  await show(makeScene("", ""));   // 시작 화면 페이드아웃
  await sleep(1000);
  const queue = [...config.scenes];
  while (queue.length) {
    const s = queue.shift();
    const fn = scenes[s.type];
    if (!fn) { console.warn("알 수 없는 장면:", s.type); continue; }
    if (s.type === "photo") {
      const group = [s];
      while (queue[0]?.type === "photo") group.push(queue.shift());
      await fn(group);
    } else {
      await fn(s);
    }
    if (!["photo", "cake", "blackout", "reveal"].includes(s.type)) await sleep(config.gapMs);
  }
}

document.getElementById("startBtn").addEventListener("click", () => {
  document.getElementById("startBtn").disabled = true;
  run();
}, { once: true });
