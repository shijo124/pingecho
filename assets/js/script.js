// M3 Web Components (optional future use)
// いまは "M3思想に沿ったUI" をCSSで作ってるが、将来 md-* コンポーネントへ移行しやすい構造
// import "@material/web/all.js";

/**
 * Night Echo PoC state
 * - readPings: 読まれたPing（左）
 * - queue: 待機席（未来のOn-air）
 * - onairPing: 今読んでいるPing
 */
const state = {
  readPings: [
    {
      nickname: "バットン",
      location: "東京都松原市",
      message: "どうして空は青いの？",
      badge: "Ping Badge"
    }
  ],
  queue: [],
  onairPing: null,
  mode: "ping", // ping | echo
};

const els = {
  readPingList: document.getElementById("readPingList"),
  stageLog: document.getElementById("stageLog"),
  echoStream: document.getElementById("echoStream"),
  seatChip: document.getElementById("placeStatus"),
  composerInput: document.getElementById("composerInput"),
  composerLabel: document.getElementById("composerLabel"),
  sendBtn: document.getElementById("sendBtn"),
  charCount: document.getElementById("charCount"),
  tabPing: document.getElementById("tabPing"),
  tabEcho: document.getElementById("tabEcho"),
  helpBtn: document.getElementById("helpBtn"),
  helpModal: document.getElementById("helpModal"),
  modalBackdrop: document.getElementById("modalBackdrop"),
  closeModalBtn: document.getElementById("closeModalBtn"),
};

// ---------- Render ----------
function renderLeft() {
  els.readPingList.innerHTML = "";
  state.readPings.forEach((p) => {
    const card = document.createElement("div");
    card.className = "ping-card";
    card.innerHTML = `
      <div class="ping-card__top">
        <div class="ping-card__name">
          <span class="material-symbols-outlined">person</span>
          ${escapeHtml(p.location)} / ${escapeHtml(p.nickname)}
        </div>
        <span class="badge">
          <span class="material-symbols-outlined">verified</span>
          ${escapeHtml(p.badge || "Ping Badge")}
        </span>
      </div>
      <div class="ping-card__msg">${escapeHtml(p.message)}</div>
    `;
    els.readPingList.appendChild(card);
  });
}

function stageAdd(speaker, title, text, opts = {}) {
  const item = document.createElement("div");
  item.className = `stage-item stage-item--${speaker}`;

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  if (opts.bounce) bubble.classList.add("bubble--bounce");

  bubble.innerHTML = `
    <div class="bubble__meta">
      <span class="chip">
        <span class="material-symbols-outlined">${speaker === "dj" ? "mic" : "psychology"}</span>
        ${escapeHtml(title)}
      </span>
      ${opts.echoPicked ? `<span class="chip"><span class="material-symbols-outlined">forum</span> Echo拾い</span>` : ""}
    </div>
    <div class="bubble__text">${escapeHtml(text)}</div>
  `;

  item.appendChild(bubble);
  els.stageLog.appendChild(item);

  // auto scroll to bottom (stage = "now")
  els.stageLog.scrollTop = els.stageLog.scrollHeight;
}

function echoAdd(nickname, text) {
  const item = document.createElement("div");
  item.className = "echo-item";
  item.innerHTML = `
    <div class="echo-item__meta">
      <span class="material-symbols-outlined">chat_bubble</span>
      ${escapeHtml(nickname)}
    </div>
    <div class="echo-item__text">${escapeHtml(text)}</div>
  `;
  els.echoStream.appendChild(item);
  els.echoStream.scrollTop = els.echoStream.scrollHeight;

  // keep it light: cap list
  if (els.echoStream.children.length > 60) {
    els.echoStream.removeChild(els.echoStream.firstElementChild);
  }
}

function renderSeatChip() {
  // On-air待機席：未着席 / あとN通 / 次はあなた / On-airになりました
  const q = state.queue.length;

  let label = "On-air待機席：未着席";
  let icon = "theater_comedy";

  if (q > 0) {
    icon = "confirmation_number";
    if (q >= 5) label = `On-air待機席：あと${q}通`;
    else if (q === 2) label = "On-air待機席：まもなくです";
    else if (q === 1) label = "On-air待機席：次はあなたです";
    else label = `On-air待機席：あと${q}通`;
  }
  if (state.onairPing && state.onairPing.isMine) {
    icon = "radio";
    label = "On-air待機席：On-airになりました";
  }

  els.seatChip.innerHTML = `
    <span class="material-symbols-outlined">${icon}</span>
    <span>${label}</span>
  `;
}

function updateCharCount() {
  const len = els.composerInput.value.length;
  els.charCount.textContent = `${len} / 120`;
}

// ---------- Actions ----------
function addMyPing(message) {
  const ping = {
    nickname: "あなた",
    location: "（待機席）",
    message,
    badge: "Ping Badge",
    isMine: true
  };
  state.queue.push(ping);

  renderSeatChip();

  // Stage guidance (DJ)
  stageAdd("dj", "DJ", "受け取ったよ。On-air待機席に案内するね。");
  stageAdd("dj", "DJ", `「${message}」…いいね。順番が来たら丁寧に読むよ。`);
}

function addEcho(message) {
  // Echo stream
  echoAdd("あなた", message);

  // Occasionally pick an echo and bounce (lightweight demo)
  const pick = Math.random() < 0.38;
  if (pick) {
    stageAdd("dj", "DJ", `Echo来てるよ。「${message}」`, { echoPicked: true });
    stageAdd("guest", "ゲスト", "その一言、場の温度が上がるね。", { bounce: true });
  }
}

function sanitizeEcho(text) {
  // PoC: 超簡易（刺さない/晒さない）フィルタ雰囲気
  // 本番はAI/ルールベースで強化
  const blocked = ["死ね", "消えろ", "バカ", "晒す", "住所", "電話番号"];
  const hit = blocked.some((w) => text.includes(w));
  if (hit) return { ok: false, reason: "刺さない／晒さない" };
  return { ok: true };
}

// ---------- On-air loop (demo) ----------
function startOnairLoop() {
  // 初期ログ（雰囲気を作る）
  stageAdd("dj", "DJ", "さあ、Night Echo をはじめます。今日もおつかれさま。");
  stageAdd("guest", "ゲスト", "ここは、今日をしまう場所。言葉を大事に扱うよ。");

  // デモ：一定間隔でキューから読んで番組を進める
  setInterval(() => {
    if (state.onairPing) return; // 1本ずつ
    if (state.queue.length === 0) return;

    // pop oldest from queue (先入れ先出し)
    state.onairPing = state.queue.shift();
    renderSeatChip();

    const p = state.onairPing;

    stageAdd("dj", "DJ", "さあ、次のPingです。");
    stageAdd("dj", "DJ", `${p.location}のリクネーム：${p.nickname}さん。`);
    stageAdd("dj", "DJ", `「${p.message}」`);

    // guest spice
    setTimeout(() => {
      stageAdd("guest", "ゲスト", "それ、わかる。そこ面白い。");
    }, 600);

    // small talk
    setTimeout(() => {
      stageAdd("dj", "DJ", "いい問いだね。大事にふくらませよう。");
    }, 1200);

    // finalize: move to read list, end ping
    setTimeout(() => {
      // “読まれたPing”へ移動（新しい順）
      state.readPings.unshift({
        nickname: p.nickname,
        location: p.location === "（待機席）" ? "あなた" : p.location,
        message: p.message,
        badge: "Ping Badge"
      });
      renderLeft();

      // Ending line for this ping
      stageAdd("dj", "DJ", "今日のPing、いいEchoだったね。", { bounce: true });
      stageAdd("dj", "DJ", "またPingして。", { bounce: true });

      state.onairPing = null;
      renderSeatChip();
    }, 2400);

  }, 800);
}

function setMode(mode) {
  state.mode = mode;
  const isPing = mode === "ping";

  els.tabPing.classList.toggle("seg-btn--active", isPing);
  els.tabEcho.classList.toggle("seg-btn--active", !isPing);

  els.tabPing.setAttribute("aria-selected", String(isPing));
  els.tabEcho.setAttribute("aria-selected", String(!isPing));

  els.composerLabel.textContent = isPing ? "Ping（お便り）" : "Echo（コメント）";
  els.composerInput.placeholder = isPing
    ? "軽くひとこと。今日をしまう言葉。"
    : "拾いたい一言をやさしく。";

  els.composerInput.focus();
}

els.tabPing.addEventListener("click", () => setMode("ping"));
els.tabEcho.addEventListener("click", () => setMode("echo"));

// ---------- Modal ----------
function openModal() {
  els.modalBackdrop.hidden = false;
  els.helpModal.hidden = false;
}
function closeModal() {
  els.modalBackdrop.hidden = true;
  els.helpModal.hidden = true;
}

els.sendBtn.addEventListener("click", () => {
  const text = els.composerInput.value.trim();
  if (!text) return;

  if (state.mode === "ping") {
    addMyPing(text);
    els.composerInput.value = "";
    updateCharCount();
    return;
  }

  // echo mode
  const check = sanitizeEcho(text);
  if (!check.ok) {
    stageAdd("dj", "DJ", `その言い方は今夜の温度に合わないみたい。合言葉は「${check.reason}」。`);
    return;
  }
  addEcho(text);
  els.composerInput.value = "";
  updateCharCount();
});

els.composerInput.addEventListener("input", updateCharCount);

// Enter to send (Shift+Enterなし：1行入力前提)
els.composerInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    els.sendBtn.click();
  }
});

els.helpBtn.addEventListener("click", openModal);
els.modalBackdrop.addEventListener("click", closeModal);
els.closeModalBtn.addEventListener("click", closeModal);

// ---------- Utils ----------
function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// ---------- Init ----------
function init() {
  setMode(state.mode);
  renderLeft();
  renderSeatChip();
  updateCharCount();

  // Initial echo samples
  echoAdd("観客", "その気持ちわかる");
  echoAdd("観客", "その視点いい");
  echoAdd("観客", "それは笑うw");

  // Start demo loop
  startOnairLoop();
}

init();
