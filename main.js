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

// 사진 화면 상단의 가랜드(깃발 줄) 제목
function garlandSvg(text) {
  const chars = [...text], n = chars.length;
  const colors = ["#ff8fab", "#ffc23d", "#5cc8ff", "#7bd88f", "#b69cff", "#ff9a5c"];
  let flags = "", k = 0;
  chars.forEach((ch, i) => {
    if (ch === " ") return;
    const t = 0.07 + 0.86 * (i + 0.5) / n;
    const x = (1 - t) ** 2 * -10 + 2 * t * (1 - t) * 180 + t ** 2 * 370;
    const y = (1 - t) ** 2 * 8 + 2 * t * (1 - t) * 58 + t ** 2 * 8;
    const a = Math.atan2(100 * (1 - 2 * t), 380) * 180 / Math.PI;
    const c = colors[k++ % colors.length];
    const mark = ch === "♥"
      ? `<path d="M0 32 C-16 20 -14 7 -6 7 C-2 7 0 10 0 12 C0 10 2 7 6 7 C14 7 16 20 0 32 Z" fill="#ff5c7a"/>`
      : `<text x="0" y="27" text-anchor="middle" fill="${c}">${ch}</text>`;
    flags += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})">
      <rect x="-19" y="-2" width="38" height="42" rx="4" fill="#fff" stroke="#e6d9c4" stroke-width="1.5"/>${mark}</g>`;
  });
  return `<svg class="garland" viewBox="0 0 360 120" aria-label="${text.replace("♥", "")}" role="img">
    <path d="M-10 8 Q180 58 370 8" fill="none" stroke="#9a7650" stroke-width="3" stroke-linecap="round"/>${flags}</svg>`;
}

/* ---------- 장면 5종 ---------- */
const scenes = {
  // 폴라로이드 9장을 한 화면에 보여준다. 사진을 누르면 가운데로 확대(뒷배경 dim), 다시 누르면 축소. "다음"을 누르면 다음 장면.
  async photo(list) {
    const tilts = [-3, 2, -1.5, 2.5, -2, 3, -2.5, 1.5, -3.5];
    const thumbs = list.map((s, i) => `
      <div class="thumb" role="button" tabindex="0" aria-label="${s.label ?? ""} 사진 크게 보기" style="--tilt:${tilts[i % tilts.length]}deg">
        <div class="img">${s.label ?? ""}</div><p class="tag">${s.label ?? ""}</p>
      </div>`).join("");
    const el = makeScene("", `<div class="photos">${garlandSvg("WELCOME♥")}<div class="grid">${thumbs}</div><button class="next-btn" type="button">다음</button></div>`);
    const cards = [...el.querySelectorAll(".thumb")];
    cards.forEach((card, i) => {
      const probe = new Image();
      probe.onload = () => { const box = card.querySelector(".img"); box.style.backgroundImage = `url("${list[i].image}")`; box.textContent = ""; };
      probe.src = list[i].image; // 실패하면 라벨이 적힌 임시 화면 유지
    });

    let busy = false;
    const open = async (i) => {
      if (busy) return;
      busy = true;
      const thumb = cards[i], s = list[i];
      const dim = document.createElement("div");
      dim.className = "dim";
      const big = document.createElement("div");
      big.className = "zoomcard";
      big.innerHTML = `<div class="img">${s.label ?? ""}</div><p class="cap">${fill(s.caption)}</p>`;
      const bg = thumb.querySelector(".img").style.backgroundImage;
      if (bg) { const bi = big.querySelector(".img"); bi.style.backgroundImage = bg; bi.textContent = ""; }
      el.append(dim, big);
      const from = thumb.getBoundingClientRect(), to = big.getBoundingClientRect();
      const tilt = parseFloat(getComputedStyle(thumb).getPropertyValue("--tilt")) || 0;
      const fromTf = `translate(${from.left + from.width / 2 - (to.left + to.width / 2)}px, ${from.top + from.height / 2 - (to.top + to.height / 2)}px) rotate(${tilt}deg) scale(${from.width / to.width}, ${from.height / to.height})`;
      thumb.style.visibility = "hidden";
      const opts = { duration: 520, easing: "cubic-bezier(.3,.8,.3,1)", fill: "forwards" };
      dim.animate([{ opacity: 0 }, { opacity: 1 }], opts);
      big.querySelector(".cap").animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }], opts);
      await big.animate([{ transform: fromTf }, { transform: "none" }], opts).finished;
      busy = false;
      const close = async () => {
        if (busy) return;
        busy = true;
        const back = { ...opts, duration: 420 };
        dim.animate([{ opacity: 1 }, { opacity: 0 }], back);
        big.querySelector(".cap").animate([{ opacity: 1 }, { opacity: 0, offset: .5 }, { opacity: 0 }], back);
        await big.animate([{ transform: "none" }, { transform: fromTf }], back).finished;
        thumb.style.visibility = "";
        dim.remove(); big.remove();
        busy = false;
      };
      big.addEventListener("click", close, { once: true });
      dim.addEventListener("click", close, { once: true });
    };
    cards.forEach((card, i) => {
      card.addEventListener("click", () => open(i));
      card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") open(i); });
    });

    await show(el);
    await new Promise((resolve) => el.querySelector(".next-btn").addEventListener("click", resolve, { once: true }));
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
