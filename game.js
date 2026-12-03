(() => {
  const TARGET = 27;

  // ===== SOUND ENGINE (Web Audio API — Procedural & Copyright-Free) =====
  const SoundFX = {
    enabled: localStorage.getItem("override27_sound") !== "false",
    ctx: null,
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    },
    playTone(freq, duration, type = "sine", gainVal = 0.08, delay = 0) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = this.ctx.currentTime + delay;

      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(gainVal, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    },
    chip() { this.playTone(1320, 0.055, "triangle", 0.065); },
    deal() { this.playTone(440, 0.07, "sine", 0.07); this.playTone(660, 0.05, "triangle", 0.04, 0.03); },
    flip() { this.playTone(580, 0.08, "triangle", 0.06); this.playTone(880, 0.08, "sine", 0.05, 0.05); },
    gambit() { this.playTone(740, 0.1, "sine", 0.08); this.playTone(980, 0.14, "sine", 0.07, 0.06); },
    win() {
      this.playTone(523.25, 0.11, "triangle", 0.09, 0);
      this.playTone(659.25, 0.11, "triangle", 0.09, 0.09);
      this.playTone(783.99, 0.14, "triangle", 0.1, 0.18);
      this.playTone(1046.5, 0.28, "triangle", 0.11, 0.28);
    },
    bust() {
      this.playTone(190, 0.18, "sawtooth", 0.08, 0);
      this.playTone(125, 0.28, "sawtooth", 0.08, 0.12);
    },
    push() {
      this.playTone(440, 0.12, "sine", 0.06, 0);
      this.playTone(440, 0.15, "sine", 0.06, 0.15);
    }
  };

  // ===== SHOP CATALOG =====
  const SHOP_THEMES = [
    { id: "theme-emerald", name: "Emerald Lounge", price: 0, preview: "linear-gradient(135deg, #10b981, #047857)" },
    { id: "theme-royal", name: "Royal Sapphire", price: 500, preview: "linear-gradient(135deg, #3b82f6, #1e3a8a)" },
    { id: "theme-sunset", name: "Sunset Amber", price: 900, preview: "linear-gradient(135deg, #f97316, #9a3412)" },
    { id: "theme-midnight", name: "Midnight Neon", price: 1200, preview: "linear-gradient(135deg, #0f172a, #22d3ee)" }
  ];

  const SHOP_CARDS = [
    { id: "card-classic", name: "Classic Ivory", price: 0, preview: "linear-gradient(135deg, #ffffff, #e2e8f0)" },
    { id: "card-gold", name: "24K Gold Foil", price: 750, preview: "linear-gradient(135deg, #fef3c7, #f59e0b)" },
    { id: "card-holo", name: "Pearl Holo", price: 1200, preview: "linear-gradient(135deg, #e0f2fe, #f3e8ff, #fce7f3)" }
  ];

  const SHOP_RINGS = [
    { id: "ring-gold", name: "Classic Gold Ring", price: 0, preview: "radial-gradient(circle, #fef3c7, #f59e0b)" },
    { id: "ring-emerald", name: "Emerald Pulse", price: 400, preview: "radial-gradient(circle, #a7f3d0, #10b981)" },
    { id: "ring-diamond", name: "Royal Diamond", price: 800, preview: "radial-gradient(circle, #e0f2fe, #38bdf8)" },
    { id: "ring-flame", name: "Inferno Ring", price: 1500, preview: "radial-gradient(circle, #fde047, #ef4444)" }
  ];

  // ===== TACTICAL GAMBITS =====
  const GAMBIT_POOL = [
    {
      id: "peek",
      name: "👁️ PEEK",
      desc: "Flip opponent's hidden card",
      canUse: (s) => isActivePlayerPhase() && !s.opponentRevealed,
      use: () => {
        state.opponentRevealed = true;
        SoundFX.flip();
        setDialogue("Peeked! Watch that hidden card flip over.");
      }
    },
    {
      id: "nudge_minus",
      name: "⚡ NUDGE -2",
      desc: "Subtract 2 from your total",
      canUse: () => isActivePlayerPhase() && sumHand(getActiveHand()) >= 3,
      use: () => {
        getActiveHand().push(makeModifierCard(-2, "-2"));
        setDialogue("Nudged total down by 2!");
      }
    },
    {
      id: "nudge_plus",
      name: "🔥 BOOST +1",
      desc: "Add +1 to your current total",
      canUse: () => isActivePlayerPhase(),
      use: () => {
        getActiveHand().push(makeModifierCard(1, "+1"));
        setDialogue("Boosted total by +1!");
      }
    },
    {
      id: "swap",
      name: "🔄 SWAP LAST",
      desc: "Trade your last card with opponent's",
      canUse: () =>
        isActivePlayerPhase() &&
        lastNaturalTile(getActiveHand()) !== null &&
        getOpponentHand().length >= 2,
      use: () => {
        const myHand = getActiveHand();
        const oppHand = getOpponentHand();
        const pIdx = findLastNaturalIndex(myHand);
        const dIdx = oppHand.length - 1;
        const temp = myHand[pIdx];
        myHand[pIdx] = oppHand[dIdx];
        oppHand[dIdx] = temp;
        setDialogue("Swapped the last card!");
      }
    }
  ];

  // ===== 52-CARD DECK & STATE =====
  let cardUid = 1;
  function makeModifierCard(val, label) {
    return { id: `c_${cardUid++}`, rank: label, suit: "", val, isAce: false, isModifier: true, label };
  }

  function buildShuffledDeck() {
    const suits = [
      { sym: "♠", color: "black" },
      { sym: "♥", color: "red" },
      { sym: "♦", color: "red" },
      { sym: "♣", color: "black" }
    ];
    const ranks = [
      { r: "A", val: 11, isAce: true },
      { r: "2", val: 2, isAce: false },
      { r: "3", val: 3, isAce: false },
      { r: "4", val: 4, isAce: false },
      { r: "5", val: 5, isAce: false },
      { r: "6", val: 6, isAce: false },
      { r: "7", val: 7, isAce: false },
      { r: "8", val: 8, isAce: false },
      { r: "9", val: 9, isAce: false },
      { r: "10", val: 10, isAce: false },
      { r: "J", val: 10, isAce: false },
      { r: "Q", val: 10, isAce: false },
      { r: "K", val: 10, isAce: false }
    ];

    const deck = [];
    for (const s of suits) {
      for (const rk of ranks) {
        deck.push({
          id: `c_${cardUid++}`,
          rank: rk.r,
          suit: s.sym,
          suitColor: s.color,
          val: rk.val,
          isAce: rk.isAce,
          isModifier: false,
          label: `${rk.r}${s.sym}`
        });
      }
    }

    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  const savedOwnedThemes = JSON.parse(localStorage.getItem("override27_owned_themes") || '["theme-emerald"]');
  const savedOwnedCards = JSON.parse(localStorage.getItem("override27_owned_cards") || '["card-classic"]');
  const savedOwnedRings = JSON.parse(localStorage.getItem("override27_owned_rings") || '["ring-gold"]');

  const state = {
    mode: "SOLO",
    chips: Number(localStorage.getItem("override27_chips")) || 1000,
    streak: Number(localStorage.getItem("override27_streak")) || 0,
    fastMode: localStorage.getItem("override27_fast") === "true",
    equippedTheme: localStorage.getItem("override27_theme") || "theme-emerald",
    equippedCard: localStorage.getItem("override27_card") || "card-classic",
    equippedRing: localStorage.getItem("override27_ring") || "ring-gold",
    ownedThemes: savedOwnedThemes,
    ownedCards: savedOwnedCards,
    ownedRings: savedOwnedRings,

    p1Wins: 0,
    p2Wins: 0,

    pendingBet: 100,
    activeBet: 0,
    phase: "BETTING",
    deck: [],
    p1Hand: [],
    p2Hand: [],
    p1Gambits: [],
    p2Gambits: [],
    opponentRevealed: false,
    revealedCardIds: new Set()
  };

  // ===== DOM =====
  const el = {
    introScreen: document.getElementById("intro-screen"),
    menuScreen: document.getElementById("menu-screen"),
    gameScreen: document.getElementById("game-screen"),

    menuChips: document.getElementById("menu-chips"),
    menuStreak: document.getElementById("menu-streak"),
    menuPlayBtn: document.getElementById("menu-play-btn"),
    menuMultiBtn: document.getElementById("menu-multi-btn"),
    menuShopBtn: document.getElementById("menu-shop-btn"),
    menuSettingsBtn: document.getElementById("menu-settings-btn"),
    menuRulesBtn: document.getElementById("menu-rules-btn"),

    backMenuBtn: document.getElementById("back-menu-btn"),
    gameModeTitle: document.getElementById("game-mode-title"),
    gameModeSub: document.getElementById("game-mode-sub"),

    chips: document.getElementById("chips-display"),
    p1ChipsLabel: document.getElementById("p1-chips-label"),
    rightStatLabel: document.getElementById("right-stat-label"),
    streak: document.getElementById("streak-display"),
    pot: document.getElementById("pot-display"),
    deckCountLabel: document.getElementById("deck-count-label"),

    opponentName: document.getElementById("opponent-name"),
    playerName: document.getElementById("player-name"),
    dealerCards: document.getElementById("dealer-cards"),
    playerCards: document.getElementById("player-cards"),
    dealerScore: document.getElementById("dealer-score"),
    playerScore: document.getElementById("player-score"),
    dealerBadge: document.getElementById("dealer-score-badge"),
    playerBadge: document.getElementById("player-score-badge"),
    playerMeter: document.getElementById("player-meter"),
    dealerDialogue: document.getElementById("dealer-dialogue"),
    gambitSlots: document.getElementById("gambit-slots"),
    tableFelt: document.getElementById("table-felt"),

    tableBetSpot: document.getElementById("table-bet-spot"),
    chipStackArea: document.getElementById("chip-stack-area"),
    betSpotLabel: document.getElementById("bet-spot-label"),

    bettingControls: document.getElementById("betting-controls"),
    playControls: document.getElementById("play-controls"),
    roundOverControls: document.getElementById("round-over-controls"),

    dealBtn: document.getElementById("deal-btn"),
    clearBetBtn: document.getElementById("clear-bet-btn"),
    hitBtn: document.getElementById("hit-btn"),
    standBtn: document.getElementById("stand-btn"),
    doubleBtn: document.getElementById("double-btn"),
    nextRoundBtn: document.getElementById("next-round-btn"),

    victoryOverlay: document.getElementById("victory-overlay"),
    victoryCard: document.getElementById("victory-card"),
    victoryShout: document.getElementById("victory-shout"),
    victorySub: document.getElementById("victory-sub"),
    victoryScores: document.getElementById("victory-scores"),
    overlayPlayAgainBtn: document.getElementById("overlay-play-again-btn"),
    confettiLayer: document.getElementById("confetti-layer"),

    passModal: document.getElementById("pass-modal"),
    passReadyBtn: document.getElementById("pass-ready-btn"),

    shopModal: document.getElementById("shop-modal"),
    closeShopBtn: document.getElementById("close-shop-btn"),
    shopChipsVal: document.getElementById("shop-chips-val"),
    shopThemesGrid: document.getElementById("shop-themes-grid"),
    shopCardsGrid: document.getElementById("shop-cards-grid"),
    shopRingsGrid: document.getElementById("shop-rings-grid"),

    settingsModal: document.getElementById("settings-modal"),
    closeSettingsBtn: document.getElementById("close-settings-btn"),
    settingSoundToggle: document.getElementById("setting-sound-toggle"),
    settingFastToggle: document.getElementById("setting-fast-toggle"),
    resetSaveBtn: document.getElementById("reset-save-btn"),

    soundBtn: document.getElementById("sound-btn"),
    rulesBtn: document.getElementById("rules-btn"),
    rulesModal: document.getElementById("rules-modal"),
    closeRulesBtn: document.getElementById("close-rules-btn")
  };

  // ===== HELPERS =====
  function applyCosmetics() {
    document.body.className = `${state.equippedTheme} ${state.equippedCard} ${state.equippedRing}`;
  }

  function saveProgress() {
    localStorage.setItem("override27_chips", String(state.chips));
    localStorage.setItem("override27_streak", String(state.streak));
    localStorage.setItem("override27_sound", String(SoundFX.enabled));
    localStorage.setItem("override27_fast", String(state.fastMode));
    localStorage.setItem("override27_theme", state.equippedTheme);
    localStorage.setItem("override27_card", state.equippedCard);
    localStorage.setItem("override27_ring", state.equippedRing);
    localStorage.setItem("override27_owned_themes", JSON.stringify(state.ownedThemes));
    localStorage.setItem("override27_owned_cards", JSON.stringify(state.ownedCards));
    localStorage.setItem("override27_owned_rings", JSON.stringify(state.ownedRings));
  }

  function isActivePlayerPhase() {
    return state.phase === "P1_TURN" || state.phase === "P2_TURN";
  }

  function getActiveHand() {
    return state.phase === "P2_TURN" ? state.p2Hand : state.p1Hand;
  }

  function getOpponentHand() {
    return state.phase === "P2_TURN" ? state.p1Hand : state.p2Hand;
  }

  function getActiveGambits() {
    return state.phase === "P2_TURN" ? state.p2Gambits : state.p1Gambits;
  }

  // Dynamic Ace logic (11 or 1) for Target 27!
  function sumHand(hand) {
    let total = 0;
    let aces = 0;
    for (const c of hand) {
      if (c.isAce) {
        aces += 1;
        total += 11;
      } else {
        total += c.val;
      }
    }
    while (total > TARGET && aces > 0) {
      total -= 10;
      aces -= 1;
    }
    return total;
  }

  function lastNaturalTile(hand) {
    for (let i = hand.length - 1; i >= 0; i--) {
      if (!hand[i].isModifier) return hand[i];
    }
    return null;
  }

  function findLastNaturalIndex(hand) {
    for (let i = hand.length - 1; i >= 0; i--) {
      if (!hand[i].isModifier) return i;
    }
    return -1;
  }

  function drawFromDeck() {
    if (state.deck.length === 0) state.deck = buildShuffledDeck();
    return state.deck.pop();
  }

  function setDialogue(text) {
    el.dealerDialogue.textContent = `"${text}"`;
  }

  function triggerShake() {
    el.tableFelt.classList.remove("shake");
    void el.tableFelt.offsetWidth;
    el.tableFelt.classList.add("shake");
  }

  function sleep(ms) {
    return new Promise((res) => setTimeout(res, state.fastMode ? ms * 0.45 : ms));
  }

  // ===== 2D CHIP STACK RENDERING ON TABLE =====
  let lastRenderedBet = -1;
  function renderChipStack(amount) {
    if (state.mode === "MULTI") {
      el.tableBetSpot.classList.add("hidden");
      return;
    }
    el.tableBetSpot.classList.remove("hidden");
    el.betSpotLabel.textContent = `BET: ${amount.toLocaleString()} CHIPS`;

    if (amount === lastRenderedBet) return;
    lastRenderedBet = amount;

    el.chipStackArea.innerHTML = "";
    if (amount <= 0) return;

    const chipsList = [];
    let rem = amount;
    const denoms = [500, 250, 100, 50];
    for (const d of denoms) {
      while (rem >= d && chipsList.length < 14) {
        chipsList.push(d);
        rem -= d;
      }
    }
    if (rem > 0 && chipsList.length < 14) chipsList.push(50);

    chipsList.forEach((val, idx) => {
      const chip = document.createElement("div");
      chip.className = `casino-chip c-${val}`;
      chip.textContent = val;
      const offsetY = -(idx * 3.5);
      const offsetX = (idx % 2 === 0 ? -1 : 1) * (idx % 3);
      chip.style.setProperty("--stack-y", `${offsetY}px`);
      chip.style.setProperty("--stack-x", `${offsetX}px`);
      chip.style.zIndex = String(idx + 1);
      el.chipStackArea.appendChild(chip);
    });
  }

  // ===== 3D REAL PLAYING CARD RENDERING =====
  function renderHandCards(container, hand, hideFirstCard) {
    container.innerHTML = "";
    hand.forEach((card, idx) => {
      const shouldHide = idx === 0 && hideFirstCard;
      const wrapper = document.createElement("div");
      wrapper.className = "card-3d";
      if (card.isModifier) wrapper.classList.add("nudge");
      if (idx === 0 && state.opponentRevealed && isActivePlayerPhase() && !shouldHide) {
        wrapper.classList.add("peeked");
      }

      let frontContent = "";
      let suitClass = "";
      if (card.isModifier) {
        frontContent = `<span class="card-center-suit">${card.label}</span>`;
      } else {
        suitClass = card.suitColor === "red" ? "suit-red" : "suit-black";
        const isRoyal = ["J", "Q", "K", "A"].includes(card.rank);
        const centerDisplay = isRoyal ? `${card.rank}${card.suit}` : card.suit;
        frontContent = `
          <div class="card-corner-tl"><span>${card.rank}</span><span>${card.suit}</span></div>
          <div class="card-center-suit">${centerDisplay}</div>
          <div class="card-corner-br"><span>${card.rank}</span><span>${card.suit}</span></div>
        `;
      }

      wrapper.innerHTML = `
        <div class="card-inner">
          <div class="card-face card-back">?</div>
          <div class="card-face card-front ${suitClass}">${frontContent}</div>
        </div>
      `;

      if (!shouldHide) {
        if (state.revealedCardIds.has(card.id)) {
          wrapper.classList.add("flipped");
        } else {
          state.revealedCardIds.add(card.id);
          requestAnimationFrame(() => {
            requestAnimationFrame(() => wrapper.classList.add("flipped"));
          });
        }
      }

      container.appendChild(wrapper);
    });
  }

  // ===== CONFETTI & VICTORY OVERLAY =====
  function spawnConfetti() {
    el.confettiLayer.innerHTML = "";
    const colors = ["#10b981", "#f59e0b", "#3b82f6", "#ec4899", "#fde047"];
    for (let i = 0; i < 45; i++) {
      const piece = document.createElement("div");
      piece.className = "confetti-piece";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = `${Math.random() * 0.6}s`;
      piece.style.animationDuration = `${1.8 + Math.random() * 1.2}s`;
      el.confettiLayer.appendChild(piece);
    }
  }

  function showResultOverlay(type, shout, sub, scoresText) {
    el.victoryCard.classList.remove("loss-card", "tie-card");
    if (type === "loss") el.victoryCard.classList.add("loss-card");
    if (type === "tie") el.victoryCard.classList.add("tie-card");

    el.victoryShout.textContent = shout;
    el.victorySub.textContent = sub;
    el.victoryScores.textContent = scoresText;

    if (type === "win") spawnConfetti();
    else el.confettiLayer.innerHTML = "";

    el.victoryOverlay.classList.remove("hidden");
  }

  // ===== INTRO & NAVIGATION =====
  let introDone = false;
  function finishIntro() {
    if (introDone) return;
    introDone = true;
    el.introScreen.classList.add("fade-out");
    setTimeout(() => {
      el.introScreen.classList.add("hidden");
      showMenu();
    }, 450);
  }

  function showMenu() {
    el.victoryOverlay.classList.add("hidden");
    el.gameScreen.classList.add("hidden");
    el.menuScreen.classList.remove("hidden");
    el.menuChips.textContent = `${state.chips.toLocaleString()} CHIPS`;
    el.menuStreak.textContent = `${state.streak} Streak`;
  }

  function launchMode(mode) {
    SoundFX.chip();
    state.mode = mode;
    state.p1Wins = 0;
    state.p2Wins = 0;
    state.activeBet = 0;
    state.pendingBet = Math.min(100, state.chips);
    state.p1Hand = [];
    state.p2Hand = [];
    state.p1Gambits = [];
    state.p2Gambits = [];
    state.deck = buildShuffledDeck();
    state.revealedCardIds.clear();
    lastRenderedBet = -1;
    state.phase = "BETTING";

    el.victoryOverlay.classList.add("hidden");
    el.menuScreen.classList.add("hidden");
    el.gameScreen.classList.remove("hidden");

    if (mode === "SOLO") {
      el.gameModeTitle.textContent = "SOLO DUEL";
      el.gameModeSub.textContent = "Vs. House Dealer";
      setDialogue("Tap chips below to stack your bet on the table!");
    } else {
      el.gameModeTitle.textContent = "2P PASS & PLAY";
      el.gameModeSub.textContent = "Local 1v1 Match";
      setDialogue("Player 1 goes first! Hit Deal Cards to begin.");
    }

    render();
  }

  // ===== MAIN RENDER =====
  function render() {
    if (state.mode === "SOLO") {
      el.p1ChipsLabel.textContent = "YOUR CHIPS";
      el.chips.textContent = state.chips.toLocaleString();
      el.rightStatLabel.textContent = "STREAK";
      el.streak.textContent = state.streak;
      const shownPot = state.phase === "BETTING" ? state.pendingBet * 2 : state.activeBet * 2;
      el.pot.textContent = `${shownPot.toLocaleString()} CHIPS`;
    } else {
      el.p1ChipsLabel.textContent = "P1 WINS";
      el.chips.textContent = state.p1Wins;
      el.rightStatLabel.textContent = "P2 WINS";
      el.streak.textContent = state.p2Wins;
      el.pot.textContent = "1v1 HONOR DUEL";
    }

    el.deckCountLabel.textContent = `${state.deck.length} LEFT`;

    const tableBetAmt = state.phase === "BETTING" ? state.pendingBet : state.activeBet;
    renderChipStack(tableBetAmt);

    const isP2Perspective = state.mode === "MULTI" && state.phase === "P2_TURN";
    const bottomHand = isP2Perspective ? state.p2Hand : state.p1Hand;
    const topHand = isP2Perspective ? state.p1Hand : state.p2Hand;

    if (state.mode === "SOLO") {
      el.playerName.textContent = "YOU";
      el.opponentName.textContent = "THE DEALER";
    } else if (isP2Perspective) {
      el.playerName.textContent = "PLAYER 2 (YOUR TURN)";
      el.opponentName.textContent = "PLAYER 1";
    } else {
      el.playerName.textContent = state.phase === "ROUND_OVER" ? "PLAYER 1" : "PLAYER 1 (YOUR TURN)";
      el.opponentName.textContent = "PLAYER 2";
    }

    const hideTopFirst = !state.opponentRevealed && isActivePlayerPhase();
    renderHandCards(el.dealerCards, topHand, hideTopFirst);
    renderHandCards(el.playerCards, bottomHand, false);

    // Bottom Score & Meter (out of 27)
    const bTotal = sumHand(bottomHand);
    el.playerScore.textContent = bTotal;
    el.playerBadge.classList.remove("bust", "perfect");
    if (bTotal > TARGET) el.playerBadge.classList.add("bust");
    else if (bTotal === TARGET) el.playerBadge.classList.add("perfect");

    const pct = Math.min(100, Math.max(0, (bTotal / TARGET) * 100));
    el.playerMeter.style.width = `${pct}%`;
    el.playerMeter.classList.remove("danger", "bust");
    if (bTotal > TARGET) el.playerMeter.classList.add("bust");
    else if (bTotal >= 23) el.playerMeter.classList.add("danger");

    // Top Score
    el.dealerBadge.classList.remove("bust", "perfect");
    if (topHand.length === 0) {
      el.dealerScore.textContent = "?";
    } else if (hideTopFirst) {
      el.dealerScore.textContent = `${sumHand(topHand.slice(1))} + ?`;
    } else {
      const tTotal = sumHand(topHand);
      el.dealerScore.textContent = tTotal;
      if (tTotal > TARGET) el.dealerBadge.classList.add("bust");
      else if (tTotal === TARGET) el.dealerBadge.classList.add("perfect");
    }

    // Tactical Gambits
    const activeGambits = getActiveGambits();
    el.gambitSlots.innerHTML = "";
    if (activeGambits.length === 0) {
      el.gambitSlots.innerHTML = `<span style="font-size:0.78rem; color:rgba(255,255,255,0.78);">Deal cards to receive Tactical Cards...</span>`;
    } else {
      activeGambits.forEach((g, i) => {
        const btn = document.createElement("button");
        btn.className = "gambit-btn";
        btn.disabled = g.used || !g.canUse(state);
        btn.innerHTML = `<span class="gambit-name">${g.name}${g.used ? " (USED)" : ""}</span><span class="gambit-desc">${g.desc}</span>`;
        btn.onclick = () => activateGambit(i);
        el.gambitSlots.appendChild(btn);
      });
    }

    // Controls Visibility
    if (state.mode === "MULTI" && state.phase === "BETTING") {
      el.bettingControls.classList.remove("hidden");
      document.querySelector(".bet-chips").classList.add("hidden");
      el.dealBtn.disabled = false;
      el.dealBtn.textContent = "DEAL 2P ROUND";
    } else {
      document.querySelector(".bet-chips").classList.remove("hidden");
      el.dealBtn.textContent = state.pendingBet > 0 ? `DEAL (${state.pendingBet} CHIPS)` : "SELECT CHIPS TO BET";
      el.bettingControls.classList.toggle("hidden", state.phase !== "BETTING");
      el.dealBtn.disabled = state.pendingBet <= 0 || state.pendingBet > state.chips;
    }

    el.playControls.classList.toggle("hidden", !isActivePlayerPhase() && state.phase !== "DEALER_TURN");
    el.roundOverControls.classList.toggle("hidden", state.phase !== "ROUND_OVER");

    el.hitBtn.disabled = !isActivePlayerPhase();
    el.standBtn.disabled = !isActivePlayerPhase();
    el.doubleBtn.classList.toggle("hidden", state.mode === "MULTI");
    el.doubleBtn.disabled =
      state.mode === "MULTI" ||
      state.phase !== "P1_TURN" ||
      state.chips < state.activeBet;
  }

  // ===== GAMEPLAY FLOW =====
  function startRound() {
    if (state.mode === "SOLO" && (state.pendingBet <= 0 || state.pendingBet > state.chips)) return;

    SoundFX.deal();
    if (state.mode === "SOLO") {
      state.activeBet = state.pendingBet;
      state.chips -= state.activeBet;
    } else {
      state.activeBet = 0;
    }

    state.revealedCardIds.clear();
    if (state.deck.length < 14) state.deck = buildShuffledDeck();
    state.p1Hand = [drawFromDeck(), drawFromDeck()];
    state.p2Hand = [drawFromDeck(), drawFromDeck()];
    state.opponentRevealed = false;
    state.phase = "P1_TURN";

    const pickTwo = () =>
      [...GAMBIT_POOL].sort(() => Math.random() - 0.5).slice(0, 2).map((g) => ({ ...g, used: false }));
    state.p1Gambits = pickTwo();
    state.p2Gambits = pickTwo();

    if (state.mode === "SOLO") {
      setDialogue("Your move! Draw closer to 27, or Stand.");
    } else {
      setDialogue("Player 1's turn! Player 2, look away from the screen.");
    }

    saveProgress();
    render();
  }

  function playerHit() {
    if (!isActivePlayerPhase()) return;
    const card = drawFromDeck();
    if (!card) return;

    SoundFX.deal();
    const hand = getActiveHand();
    hand.push(card);
    const total = sumHand(hand);

    if (total > TARGET) {
      SoundFX.bust();
      triggerShake();
      const hasRescueNudge = getActiveGambits().some(
        (g) => !g.used && g.id === "nudge_minus" && total - 2 <= TARGET
      );
      if (hasRescueNudge) {
        setDialogue(`Whoa, ${total}! Use NUDGE -2 to survive or Stand to bust!`);
        render();
        return;
      }
      setDialogue(`Over 27 (${total})! Busted.`);
      render();
      setTimeout(resolveRound, 500);
      return;
    }

    if (total === TARGET) {
      setDialogue("Exact 27!! Locking your hand...");
      render();
      setTimeout(playerStand, 600);
      return;
    }

    render();
  }

  function playerDouble() {
    if (state.mode !== "SOLO" || state.phase !== "P1_TURN" || state.chips < state.activeBet) return;
    SoundFX.chip();
    state.chips -= state.activeBet;
    state.activeBet *= 2;

    const card = drawFromDeck();
    if (card) state.p1Hand.push(card);

    if (sumHand(state.p1Hand) > TARGET) {
      SoundFX.bust();
      triggerShake();
      render();
      setTimeout(resolveRound, 550);
    } else {
      playerStand();
    }
  }

  async function playerStand() {
    if (!isActivePlayerPhase()) return;

    if (state.mode === "MULTI") {
      if (state.phase === "P1_TURN") {
        state.phase = "P2_TURN";
        state.opponentRevealed = false;
        el.passModal.classList.remove("hidden");
        return;
      } else {
        resolveRound();
        return;
      }
    }

    const pTotal = sumHand(state.p1Hand);
    if (pTotal > TARGET) {
      resolveRound();
      return;
    }

    state.phase = "DEALER_TURN";
    state.opponentRevealed = true;
    SoundFX.flip();
    setDialogue("My turn! Flipping my hidden card...");
    render();

    await sleep(800);

    // Dealer AI for Target 27: Hits below 22, or if behind player up to 25
    while (true) {
      const dTotal = sumHand(state.p2Hand);
      if (dTotal >= TARGET) break;

      const shouldBeatPlayer = dTotal < pTotal;
      const underThreshold = dTotal < 22;

      if (underThreshold || (shouldBeatPlayer && dTotal <= 25)) {
        setDialogue("Drawing another card...");
        await sleep(600);
        const nextCard = drawFromDeck();
        if (!nextCard) break;
        SoundFX.deal();
        state.p2Hand.push(nextCard);
        render();
        await sleep(550);
      } else {
        break;
      }
    }

    resolveRound();
  }

  function activateGambit(index) {
    const gambits = getActiveGambits();
    const g = gambits[index];
    if (!g || g.used || !g.canUse(state)) return;

    SoundFX.gambit();
    g.used = true;
    g.use();

    if (sumHand(getActiveHand()) === TARGET) {
      render();
      setTimeout(playerStand, 550);
      return;
    }
    render();
  }

  function resolveRound() {
    state.phase = "ROUND_OVER";
    state.opponentRevealed = true;
    render();

    const p1 = sumHand(state.p1Hand);
    const p2 = sumHand(state.p2Hand);

    setTimeout(() => {
      if (state.mode === "MULTI") {
        if (p1 > TARGET) {
          state.p2Wins += 1;
          SoundFX.win();
          showResultOverlay("win", "BOOYAH!!", "PLAYER 2 WINS THE ROUND!", `P1 Busted (${p1}) vs P2 (${p2})`);
        } else if (p2 > TARGET) {
          state.p1Wins += 1;
          SoundFX.win();
          showResultOverlay("win", "BOOYAH!!", "PLAYER 1 WINS THE ROUND!", `P1 (${p1}) vs P2 Busted (${p2})`);
        } else if (p1 > p2) {
          state.p1Wins += 1;
          SoundFX.win();
          showResultOverlay("win", "BOOYAH!!", "PLAYER 1 TAKES THE WIN!", `${p1} vs ${p2}`);
        } else if (p2 > p1) {
          state.p2Wins += 1;
          SoundFX.win();
          showResultOverlay("win", "BOOYAH!!", "PLAYER 2 TAKES THE WIN!", `${p2} vs ${p1}`);
        } else {
          SoundFX.push();
          showResultOverlay("tie", "DEADLOCK!", "IT'S A DRAW!", `${p1} vs ${p2}`);
        }
        render();
        return;
      }

      const pot = state.activeBet * 2;
      if (p1 > TARGET) {
        state.streak = 0;
        SoundFX.bust();
        showResultOverlay("loss", "BUSTED!", `YOU LOST ${state.activeBet} CHIPS`, `Your ${p1} went over 27`);
      } else if (p2 > TARGET) {
        state.chips += pot;
        state.streak += 1;
        SoundFX.win();
        showResultOverlay("win", "BOOYAH!!", `YOU WON +${state.activeBet} CHIPS!`, `You (${p1}) vs Dealer Bust (${p2})`);
      } else if (p1 > p2) {
        state.chips += pot;
        state.streak += 1;
        SoundFX.win();
        const shout = p1 === TARGET ? "27! BOOYAH!!" : "BOOYAH!!";
        showResultOverlay("win", shout, `YOU WON +${state.activeBet} CHIPS!`, `Your ${p1} vs Dealer ${p2}`);
      } else if (p1 < p2) {
        state.streak = 0;
        SoundFX.bust();
        showResultOverlay("loss", "HOUSE WINS", `YOU LOST ${state.activeBet} CHIPS`, `Your ${p1} vs Dealer ${p2}`);
      } else {
        state.chips += state.activeBet;
        SoundFX.push();
        showResultOverlay("tie", "PUSH!", `${state.activeBet} CHIPS RETURNED`, `Tied at ${p1} vs ${p2}`);
      }

      saveProgress();
      render();
    }, 350);
  }

  function resetToBetting() {
    el.victoryOverlay.classList.add("hidden");
    lastRenderedBet = -1;

    if (state.mode === "SOLO") {
      if (state.chips <= 0) {
        state.chips = 500;
        setDialogue("Out of chips? Here's 500 FREE CHIPS! Stack 'em up.");
      } else {
        setDialogue("Tap chips below to place your bet on the table!");
      }
      state.pendingBet = Math.min(100, state.chips);
    } else {
      setDialogue("Player 1 goes first! Hit Deal 2P Round.");
    }

    state.activeBet = 0;
    state.p1Hand = [];
    state.p2Hand = [];
    state.p1Gambits = [];
    state.p2Gambits = [];
    state.revealedCardIds.clear();
    state.phase = "BETTING";
    saveProgress();
    render();
  }

  // ===== SHOP RENDERING (THEMES + CARDS + RINGS) =====
  function renderShopSection(gridEl, catalog, ownedArr, equippedKey, equipField, storageArr) {
    gridEl.innerHTML = "";
    catalog.forEach((item) => {
      const owned = ownedArr.includes(item.id);
      const equipped = state[equippedKey] === item.id;
      const card = document.createElement("div");
      card.className = `shop-item ${equipped ? "equipped" : ""}`;
      card.innerHTML = `
        <div class="shop-preview" style="background:${item.preview}"></div>
        <strong>${item.name}</strong>
        <button class="shop-action-btn ${equipped ? "equipped-btn" : owned ? "owned" : ""}">
          ${equipped ? "EQUIPPED ✓" : owned ? "EQUIP" : `${item.price} CHIPS`}
        </button>
      `;
      card.querySelector("button").onclick = () => {
        if (equipped) return;
        if (owned) {
          SoundFX.chip();
          state[equippedKey] = item.id;
        } else if (state.chips >= item.price) {
          SoundFX.win();
          state.chips -= item.price;
          ownedArr.push(item.id);
          state[equippedKey] = item.id;
        } else {
          SoundFX.bust();
          return;
        }
        applyCosmetics();
        saveProgress();
        renderShop();
        el.menuChips.textContent = `${state.chips.toLocaleString()} CHIPS`;
      };
      gridEl.appendChild(card);
    });
  }

  function renderShop() {
    el.shopChipsVal.textContent = `${state.chips.toLocaleString()} CHIPS`;
    renderShopSection(el.shopThemesGrid, SHOP_THEMES, state.ownedThemes, "equippedTheme");
    renderShopSection(el.shopCardsGrid, SHOP_CARDS, state.ownedCards, "equippedCard");
    renderShopSection(el.shopRingsGrid, SHOP_RINGS, state.ownedRings, "equippedRing");
  }

  function syncSettingsUI() {
    el.soundBtn.textContent = SoundFX.enabled ? "🔊" : "🔇";
    el.settingSoundToggle.textContent = SoundFX.enabled ? "ON" : "OFF";
    el.settingSoundToggle.classList.toggle("off", !SoundFX.enabled);

    el.settingFastToggle.textContent = state.fastMode ? "ON" : "OFF";
    el.settingFastToggle.classList.toggle("off", !state.fastMode);
  }

  // ===== EVENTS =====
  el.introScreen.addEventListener("click", finishIntro);
  setTimeout(finishIntro, 2150);

  el.menuPlayBtn.addEventListener("click", () => launchMode("SOLO"));
  el.menuMultiBtn.addEventListener("click", () => launchMode("MULTI"));
  el.menuShopBtn.addEventListener("click", () => {
    SoundFX.chip();
    renderShop();
    el.shopModal.classList.remove("hidden");
  });
  el.menuSettingsBtn.addEventListener("click", () => {
    SoundFX.chip();
    syncSettingsUI();
    el.settingsModal.classList.remove("hidden");
  });
  el.menuRulesBtn.addEventListener("click", () => el.rulesModal.classList.remove("hidden"));

  el.backMenuBtn.addEventListener("click", () => {
    SoundFX.chip();
    showMenu();
  });

  el.passReadyBtn.addEventListener("click", () => {
    SoundFX.deal();
    el.passModal.classList.add("hidden");
    setDialogue("Player 2's turn! Beat Player 1's score without going over 27.");
    render();
  });

  document.querySelectorAll(".chip-btn[data-bet]").forEach((btn) => {
    btn.addEventListener("click", () => {
      SoundFX.chip();
      const val = btn.getAttribute("data-bet");
      if (val === "all") state.pendingBet = state.chips;
      else state.pendingBet = Math.min(state.chips, state.pendingBet + Number(val));
      render();
    });
  });

  el.clearBetBtn.addEventListener("click", () => {
    SoundFX.chip();
    state.pendingBet = 0;
    render();
  });

  el.dealBtn.addEventListener("click", startRound);
  el.hitBtn.addEventListener("click", playerHit);
  el.standBtn.addEventListener("click", playerStand);
  el.doubleBtn.addEventListener("click", playerDouble);
  el.nextRoundBtn.addEventListener("click", resetToBetting);
  el.overlayPlayAgainBtn.addEventListener("click", resetToBetting);

  el.soundBtn.addEventListener("click", () => {
    SoundFX.enabled = !SoundFX.enabled;
    saveProgress();
    syncSettingsUI();
  });

  el.settingSoundToggle.addEventListener("click", () => {
    SoundFX.enabled = !SoundFX.enabled;
    saveProgress();
    syncSettingsUI();
  });

  el.settingFastToggle.addEventListener("click", () => {
    state.fastMode = !state.fastMode;
    saveProgress();
    syncSettingsUI();
  });

  el.resetSaveBtn.addEventListener("click", () => {
    state.chips = 1000;
    state.streak = 0;
    state.equippedTheme = "theme-emerald";
    state.equippedCard = "card-classic";
    state.equippedRing = "ring-gold";
    state.ownedThemes = ["theme-emerald"];
    state.ownedCards = ["card-classic"];
    state.ownedRings = ["ring-gold"];
    applyCosmetics();
    saveProgress();
    el.menuChips.textContent = "1,000 CHIPS";
    el.menuStreak.textContent = "0 Streak";
    el.settingsModal.classList.add("hidden");
    render();
  });

  el.closeShopBtn.addEventListener("click", () => el.shopModal.classList.add("hidden"));
  el.closeSettingsBtn.addEventListener("click", () => el.settingsModal.classList.add("hidden"));
  el.rulesBtn.addEventListener("click", () => el.rulesModal.classList.remove("hidden"));
  el.closeRulesBtn.addEventListener("click", () => el.rulesModal.classList.add("hidden"));

  [el.shopModal, el.settingsModal, el.rulesModal].forEach((m) => {
    m.addEventListener("click", (e) => {
      if (e.target === m) m.classList.add("hidden");
    });
  });

  applyCosmetics();
  syncSettingsUI();
  if (state.chips <= 0) state.chips = 1000;
  state.pendingBet = Math.min(100, state.chips);
})();
