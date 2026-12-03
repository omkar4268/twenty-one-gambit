(() => {
  // ===== SOUND ENGINE (Web Audio API — Procedural & Copyright-Free) =====
  const SoundFX = {
    enabled: localStorage.getItem("override21_sound") !== "false",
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
    introSnap() {
      this.playTone(523.25, 0.12, "triangle", 0.07, 0.55);
      this.playTone(783.99, 0.25, "triangle", 0.08, 0.68);
    },
    chip() { this.playTone(1250, 0.06, "triangle", 0.06); },
    deal() { this.playTone(420, 0.07, "sine", 0.07); this.playTone(620, 0.05, "triangle", 0.04, 0.03); },
    gambit() { this.playTone(740, 0.1, "sine", 0.08); this.playTone(980, 0.14, "sine", 0.07, 0.06); },
    win() {
      this.playTone(523.25, 0.12, "triangle", 0.09, 0);
      this.playTone(659.25, 0.12, "triangle", 0.09, 0.09);
      this.playTone(783.99, 0.22, "triangle", 0.1, 0.18);
    },
    bust() {
      this.playTone(180, 0.18, "sawtooth", 0.08, 0);
      this.playTone(120, 0.28, "sawtooth", 0.08, 0.12);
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

  // ===== TACTICAL GAMBITS =====
  const GAMBIT_POOL = [
    {
      id: "peek",
      name: "👁️ PEEK",
      desc: "Reveal opponent's hidden number",
      canUse: (s) => isActivePlayerPhase() && !s.opponentRevealed,
      use: () => {
        state.opponentRevealed = true;
        setDialogue("Peeked at the hidden number!");
      }
    },
    {
      id: "nudge_minus",
      name: "⚡ NUDGE -2",
      desc: "Subtract 2 from your total",
      canUse: () => isActivePlayerPhase() && sumHand(getActiveHand()) >= 3,
      use: () => {
        getActiveHand().push({ val: -2, isModifier: true, label: "-2" });
        setDialogue("Nudged total down by 2!");
      }
    },
    {
      id: "nudge_plus",
      name: "🔥 BOOST +1",
      desc: "Add +1 to your current total",
      canUse: () => isActivePlayerPhase(),
      use: () => {
        getActiveHand().push({ val: 1, isModifier: true, label: "+1" });
        setDialogue("Boosted total by +1!");
      }
    },
    {
      id: "swap",
      name: "🔄 SWAP LAST",
      desc: "Trade your last tile with opponent's",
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
        setDialogue("Swapped the last number tile!");
      }
    }
  ];

  // ===== PERSISTENT SAVE & STATE =====
  const savedOwnedThemes = JSON.parse(localStorage.getItem("override21_owned_themes") || '["theme-emerald"]');
  const savedOwnedCards = JSON.parse(localStorage.getItem("override21_owned_cards") || '["card-classic"]');

  const state = {
    mode: "SOLO", // "SOLO" | "MULTI"
    chips: Number(localStorage.getItem("override21_chips")) || 1000,
    streak: Number(localStorage.getItem("override21_streak")) || 0,
    fastMode: localStorage.getItem("override21_fast") === "true",
    equippedTheme: localStorage.getItem("override21_theme") || "theme-emerald",
    equippedCard: localStorage.getItem("override21_card") || "card-classic",
    ownedThemes: savedOwnedThemes,
    ownedCards: savedOwnedCards,

    // 2P scores
    p1Wins: 0,
    p2Wins: 0,

    pendingBet: 100,
    activeBet: 0,
    phase: "BETTING", // BETTING | P1_TURN | P2_TURN | DEALER_TURN | ROUND_OVER
    deck: [],
    p1Hand: [],
    p2Hand: [], // Also used as Dealer hand in SOLO mode
    p1Gambits: [],
    p2Gambits: [],
    opponentRevealed: false
  };

  // ===== DOM ELEMENTS =====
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
    poolPills: document.getElementById("pool-pills"),
    gambitSlots: document.getElementById("gambit-slots"),
    tableFelt: document.getElementById("table-felt"),

    bettingControls: document.getElementById("betting-controls"),
    playControls: document.getElementById("play-controls"),
    roundOverControls: document.getElementById("round-over-controls"),

    pendingBet: document.getElementById("pending-bet-display"),
    dealBtn: document.getElementById("deal-btn"),
    clearBetBtn: document.getElementById("clear-bet-btn"),
    hitBtn: document.getElementById("hit-btn"),
    standBtn: document.getElementById("stand-btn"),
    doubleBtn: document.getElementById("double-btn"),
    resultBanner: document.getElementById("result-banner"),
    nextRoundBtn: document.getElementById("next-round-btn"),

    passModal: document.getElementById("pass-modal"),
    passReadyBtn: document.getElementById("pass-ready-btn"),

    shopModal: document.getElementById("shop-modal"),
    closeShopBtn: document.getElementById("close-shop-btn"),
    shopChipsVal: document.getElementById("shop-chips-val"),
    shopThemesGrid: document.getElementById("shop-themes-grid"),
    shopCardsGrid: document.getElementById("shop-cards-grid"),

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

  // ===== THEME & SAVE HELPERS =====
  function applyCosmetics() {
    document.body.className = `${state.equippedTheme} ${state.equippedCard}`;
  }

  function saveProgress() {
    localStorage.setItem("override21_chips", String(state.chips));
    localStorage.setItem("override21_streak", String(state.streak));
    localStorage.setItem("override21_sound", String(SoundFX.enabled));
    localStorage.setItem("override21_fast", String(state.fastMode));
    localStorage.setItem("override21_theme", state.equippedTheme);
    localStorage.setItem("override21_card", state.equippedCard);
    localStorage.setItem("override21_owned_themes", JSON.stringify(state.ownedThemes));
    localStorage.setItem("override21_owned_cards", JSON.stringify(state.ownedCards));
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

  function sumHand(hand) {
    return hand.reduce((acc, c) => acc + c.val, 0);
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

  function buildShuffledDeck() {
    const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    for (let i = nums.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nums[i], nums[j]] = [nums[j], nums[i]];
    }
    return nums;
  }

  function drawFromDeck() {
    if (state.deck.length === 0) return null;
    const val = state.deck.pop();
    return { val, isModifier: false, label: String(val) };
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
    el.gameScreen.classList.add("hidden");
    el.menuScreen.classList.remove("hidden");
    el.menuChips.textContent = `$${state.chips.toLocaleString()}`;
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
    state.phase = "BETTING";

    el.menuScreen.classList.add("hidden");
    el.gameScreen.classList.remove("hidden");

    if (mode === "SOLO") {
      el.gameModeTitle.textContent = "SOLO DUEL";
      el.gameModeSub.textContent = "Vs. House Dealer";
      setDialogue("Place your bet! Let's see how close to 21 you can get.");
    } else {
      el.gameModeTitle.textContent = "2P PASS & PLAY";
      el.gameModeSub.textContent = "Local 1v1 Match";
      setDialogue("Player 1 goes first! Hit Deal Numbers to begin.");
    }

    render();
  }

  // ===== RENDERING =====
  function render() {
    // HUD
    if (state.mode === "SOLO") {
      el.p1ChipsLabel.textContent = "CHIPS";
      el.chips.textContent = `$${state.chips.toLocaleString()}`;
      el.rightStatLabel.textContent = "STREAK";
      el.streak.textContent = state.streak;
      el.pot.textContent = `$${(state.activeBet * 2).toLocaleString()}`;
    } else {
      el.p1ChipsLabel.textContent = "P1 WINS";
      el.chips.textContent = state.p1Wins;
      el.rightStatLabel.textContent = "P2 WINS";
      el.streak.textContent = state.p2Wins;
      el.pot.textContent = "1v1 HONOR DUEL";
    }

    el.pendingBet.textContent = `$${state.pendingBet.toLocaleString()}`;

    // Determine who is shown at bottom (active) vs top (opponent)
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

    // 1-11 Pool Tracker
    el.poolPills.innerHTML = "";
    for (let n = 1; n <= 11; n++) {
      const pill = document.createElement("span");
      pill.className = "pool-num";
      pill.textContent = n;
      const isInDeck = state.deck.includes(n);
      const isHiddenTopCard =
        isActivePlayerPhase() &&
        !state.opponentRevealed &&
        topHand[0] &&
        topHand[0].val === n;

      if (state.phase !== "BETTING" && !isInDeck && !isHiddenTopCard) {
        pill.classList.add("used");
      }
      el.poolPills.appendChild(pill);
    }

    // Top Cards (Dealer or Opponent)
    el.dealerCards.innerHTML = "";
    topHand.forEach((card, idx) => {
      const tile = document.createElement("div");
      const isHidden = idx === 0 && !state.opponentRevealed && isActivePlayerPhase();
      tile.className = "num-tile";
      if (isHidden) {
        tile.classList.add("hidden-tile");
        tile.textContent = "?";
      } else {
        if (idx === 0 && state.opponentRevealed && isActivePlayerPhase()) {
          tile.classList.add("peeked-tile");
        }
        tile.setAttribute("data-val", card.label);
        tile.textContent = card.label;
      }
      el.dealerCards.appendChild(tile);
    });

    // Bottom Cards (Active Player)
    el.playerCards.innerHTML = "";
    bottomHand.forEach((card) => {
      const tile = document.createElement("div");
      tile.className = "num-tile";
      if (card.isModifier) tile.classList.add("nudge-tile");
      tile.setAttribute("data-val", card.label);
      tile.textContent = card.label;
      el.playerCards.appendChild(tile);
    });

    // Bottom Score & Meter
    const bTotal = sumHand(bottomHand);
    el.playerScore.textContent = bTotal;
    el.playerBadge.classList.remove("bust", "perfect");
    if (bTotal > 21) el.playerBadge.classList.add("bust");
    else if (bTotal === 21) el.playerBadge.classList.add("perfect");

    const pct = Math.min(100, Math.max(0, (bTotal / 21) * 100));
    el.playerMeter.style.width = `${pct}%`;
    el.playerMeter.classList.remove("danger", "bust");
    if (bTotal > 21) el.playerMeter.classList.add("bust");
    else if (bTotal >= 18) el.playerMeter.classList.add("danger");

    // Top Score
    el.dealerBadge.classList.remove("bust", "perfect");
    if (topHand.length === 0) {
      el.dealerScore.textContent = "?";
    } else if (!state.opponentRevealed && isActivePlayerPhase()) {
      const visibleSum = sumHand(topHand.slice(1));
      el.dealerScore.textContent = `${visibleSum} + ?`;
    } else {
      const tTotal = sumHand(topHand);
      el.dealerScore.textContent = tTotal;
      if (tTotal > 21) el.dealerBadge.classList.add("bust");
      else if (tTotal === 21) el.dealerBadge.classList.add("perfect");
    }

    // Tactical Gambits
    const activeGambits = getActiveGambits();
    el.gambitSlots.innerHTML = "";
    if (activeGambits.length === 0) {
      el.gambitSlots.innerHTML = `<span style="font-size:0.78rem; color:rgba(255,255,255,0.75);">Deal numbers to receive Tactical Cards...</span>`;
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
      // In 2P mode, no chip betting needed—just a clean Start Round button!
      el.bettingControls.classList.remove("hidden");
      document.querySelector(".bet-chips").classList.add("hidden");
      document.querySelector(".current-bet-box").classList.add("hidden");
      el.dealBtn.disabled = false;
      el.dealBtn.textContent = "DEAL 2P ROUND";
    } else {
      document.querySelector(".bet-chips").classList.remove("hidden");
      document.querySelector(".current-bet-box").classList.remove("hidden");
      el.dealBtn.textContent = "DEAL NUMBERS";
      el.bettingControls.classList.toggle("hidden", state.phase !== "BETTING");
      el.dealBtn.disabled = state.pendingBet <= 0 || state.pendingBet > state.chips;
    }

    el.playControls.classList.toggle("hidden", !isActivePlayerPhase() && state.phase !== "DEALER_TURN");
    el.roundOverControls.classList.toggle("hidden", state.phase !== "ROUND_OVER");

    el.hitBtn.disabled = !isActivePlayerPhase() || state.deck.length === 0;
    el.standBtn.disabled = !isActivePlayerPhase();
    el.doubleBtn.classList.toggle("hidden", state.mode === "MULTI");
    el.doubleBtn.disabled =
      state.mode === "MULTI" ||
      state.phase !== "P1_TURN" ||
      state.chips < state.activeBet ||
      state.deck.length === 0;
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

    state.deck = buildShuffledDeck();
    state.p1Hand = [drawFromDeck(), drawFromDeck()];
    state.p2Hand = [drawFromDeck(), drawFromDeck()];
    state.opponentRevealed = false;
    state.phase = "P1_TURN";

    const pickTwo = () =>
      [...GAMBIT_POOL].sort(() => Math.random() - 0.5).slice(0, 2).map((g) => ({ ...g, used: false }));
    state.p1Gambits = pickTwo();
    state.p2Gambits = pickTwo();

    if (state.mode === "SOLO") {
      setDialogue("Your move! Hit for another number, or Stand.");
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

    if (total > 21) {
      SoundFX.bust();
      triggerShake();
      const hasRescueNudge = getActiveGambits().some(
        (g) => !g.used && g.id === "nudge_minus" && total - 2 <= 21
      );
      if (hasRescueNudge) {
        setDialogue(`Whoa, ${total}! Use NUDGE -2 to survive or Stand to bust!`);
        render();
        return;
      }
      setDialogue(`Over 21 (${total})! Busted.`);
      if (state.mode === "MULTI" && state.phase === "P1_TURN") {
        // Even if P1 busts, P2 gets a quick celebration or auto-win
        resolveRound();
      } else {
        resolveRound();
      }
      return;
    }

    if (total === 21) {
      setDialogue("Exact 21!! Locking your hand...");
      render();
      setTimeout(playerStand, 550);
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

    if (sumHand(state.p1Hand) > 21) {
      SoundFX.bust();
      triggerShake();
      resolveRound();
    } else {
      playerStand();
    }
  }

  async function playerStand() {
    if (!isActivePlayerPhase()) return;

    if (state.mode === "MULTI") {
      if (state.phase === "P1_TURN") {
        // Show privacy curtain before Player 2 plays
        state.phase = "P2_TURN";
        state.opponentRevealed = false;
        el.passModal.classList.remove("hidden");
        return;
      } else {
        // Player 2 finished
        resolveRound();
        return;
      }
    }

    // SOLO Mode -> Dealer Turn
    const pTotal = sumHand(state.p1Hand);
    if (pTotal > 21) {
      resolveRound();
      return;
    }

    state.phase = "DEALER_TURN";
    state.opponentRevealed = true;
    SoundFX.deal();
    setDialogue("My turn! Revealing my hidden number...");
    render();

    await sleep(750);

    while (true) {
      const dTotal = sumHand(state.p2Hand);
      if (dTotal >= 21 || state.deck.length === 0) break;

      const shouldBeatPlayer = dTotal < pTotal;
      const underThreshold = dTotal < 17;

      if (underThreshold || (shouldBeatPlayer && dTotal <= 19)) {
        const safeCards = state.deck.filter((n) => dTotal + n <= 21);
        if (safeCards.length === 0 && dTotal >= 17) break;

        setDialogue("Drawing another number...");
        await sleep(650);
        const nextCard = drawFromDeck();
        if (!nextCard) break;
        SoundFX.deal();
        state.p2Hand.push(nextCard);
        render();
        await sleep(500);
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

    if (sumHand(getActiveHand()) === 21) {
      render();
      setTimeout(playerStand, 550);
      return;
    }
    render();
  }

  function resolveRound() {
    state.phase = "ROUND_OVER";
    state.opponentRevealed = true;

    const p1 = sumHand(state.p1Hand);
    const p2 = sumHand(state.p2Hand);
    el.resultBanner.classList.remove("win", "lose", "push");

    if (state.mode === "MULTI") {
      if (p1 > 21) {
        state.p2Wins += 1;
        el.resultBanner.textContent = `P1 BUSTS (${p1}) — PLAYER 2 WINS!`;
        el.resultBanner.classList.add("win");
        SoundFX.win();
      } else if (p2 > 21) {
        state.p1Wins += 1;
        el.resultBanner.textContent = `P2 BUSTS (${p2}) — PLAYER 1 WINS!`;
        el.resultBanner.classList.add("win");
        SoundFX.win();
      } else if (p1 > p2) {
        state.p1Wins += 1;
        el.resultBanner.textContent = `P1 (${p1}) vs P2 (${p2}) — PLAYER 1 WINS!`;
        el.resultBanner.classList.add("win");
        SoundFX.win();
      } else if (p2 > p1) {
        state.p2Wins += 1;
        el.resultBanner.textContent = `P2 (${p2}) vs P1 (${p1}) — PLAYER 2 WINS!`;
        el.resultBanner.classList.add("win");
        SoundFX.win();
      } else {
        el.resultBanner.textContent = `TIE (${p1} vs ${p2}) — DRAW!`;
        el.resultBanner.classList.add("push");
        SoundFX.push();
      }
      setDialogue("Great match! Ready for the next round?");
      render();
      return;
    }

    // SOLO Result
    const pot = state.activeBet * 2;
    if (p1 > 21) {
      state.streak = 0;
      el.resultBanner.textContent = `BUST (${p1}) — LOST $${state.activeBet}`;
      el.resultBanner.classList.add("lose");
      setDialogue("Over 21! The House collects.");
      SoundFX.bust();
    } else if (p2 > 21) {
      state.chips += pot;
      state.streak += 1;
      el.resultBanner.textContent = `DEALER BUSTS (${p2}) — WIN +$${state.activeBet}!`;
      el.resultBanner.classList.add("win");
      setDialogue("Tch... I pushed too far. Well played!");
      SoundFX.win();
    } else if (p1 > p2) {
      state.chips += pot;
      state.streak += 1;
      el.resultBanner.textContent = `${p1} vs ${p2} — YOU WIN +$${state.activeBet}!`;
      el.resultBanner.classList.add("win");
      setDialogue(p1 === 21 ? "Clean 21! Enjoy the chips." : "You beat the House!");
      SoundFX.win();
    } else if (p1 < p2) {
      state.streak = 0;
      el.resultBanner.textContent = `${p1} vs ${p2} — DEALER WINS`;
      el.resultBanner.classList.add("lose");
      setDialogue("Too low! Gotta push closer to 21 next time.");
      SoundFX.bust();
    } else {
      state.chips += state.activeBet;
      el.resultBanner.textContent = `TIE (${p1} vs ${p2}) — PUSH`;
      el.resultBanner.classList.add("push");
      setDialogue("Deadlock. Your bet is returned.");
      SoundFX.push();
    }

    saveProgress();
    render();
  }

  function resetToBetting() {
    if (state.mode === "SOLO") {
      if (state.chips <= 0) {
        state.chips = 500;
        setDialogue("Bankrupt? Here's a $500 Lounge Bailout. Come back stronger!");
      } else {
        setDialogue("Place your bet for the next round.");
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
    state.phase = "BETTING";
    saveProgress();
    render();
  }

  // ===== SHOP RENDERING =====
  function renderShop() {
    el.shopChipsVal.textContent = `$${state.chips.toLocaleString()}`;

    el.shopThemesGrid.innerHTML = "";
    SHOP_THEMES.forEach((item) => {
      const owned = state.ownedThemes.includes(item.id);
      const equipped = state.equippedTheme === item.id;
      const card = document.createElement("div");
      card.className = `shop-item ${equipped ? "equipped" : ""}`;
      card.innerHTML = `
        <div class="shop-preview" style="background:${item.preview}"></div>
        <strong>${item.name}</strong>
        <button class="shop-action-btn ${equipped ? "equipped-btn" : owned ? "owned" : ""}">
          ${equipped ? "EQUIPPED ✓" : owned ? "EQUIP" : `BUY $${item.price}`}
        </button>
      `;
      card.querySelector("button").onclick = () => {
        if (equipped) return;
        if (owned) {
          SoundFX.chip();
          state.equippedTheme = item.id;
        } else if (state.chips >= item.price) {
          SoundFX.win();
          state.chips -= item.price;
          state.ownedThemes.push(item.id);
          state.equippedTheme = item.id;
        } else {
          SoundFX.bust();
          return;
        }
        applyCosmetics();
        saveProgress();
        renderShop();
        el.menuChips.textContent = `$${state.chips.toLocaleString()}`;
      };
      el.shopThemesGrid.appendChild(card);
    });

    el.shopCardsGrid.innerHTML = "";
    SHOP_CARDS.forEach((item) => {
      const owned = state.ownedCards.includes(item.id);
      const equipped = state.equippedCard === item.id;
      const card = document.createElement("div");
      card.className = `shop-item ${equipped ? "equipped" : ""}`;
      card.innerHTML = `
        <div class="shop-preview" style="background:${item.preview}"></div>
        <strong>${item.name}</strong>
        <button class="shop-action-btn ${equipped ? "equipped-btn" : owned ? "owned" : ""}">
          ${equipped ? "EQUIPPED ✓" : owned ? "EQUIP" : `BUY $${item.price}`}
        </button>
      `;
      card.querySelector("button").onclick = () => {
        if (equipped) return;
        if (owned) {
          SoundFX.chip();
          state.equippedCard = item.id;
        } else if (state.chips >= item.price) {
          SoundFX.win();
          state.chips -= item.price;
          state.ownedCards.push(item.id);
          state.equippedCard = item.id;
        } else {
          SoundFX.bust();
          return;
        }
        applyCosmetics();
        saveProgress();
        renderShop();
        el.menuChips.textContent = `$${state.chips.toLocaleString()}`;
      };
      el.shopCardsGrid.appendChild(card);
    });
  }

  // ===== SETTINGS UI =====
  function syncSettingsUI() {
    el.soundBtn.textContent = SoundFX.enabled ? "🔊" : "🔇";
    el.settingSoundToggle.textContent = SoundFX.enabled ? "ON" : "OFF";
    el.settingSoundToggle.classList.toggle("off", !SoundFX.enabled);

    el.settingFastToggle.textContent = state.fastMode ? "ON" : "OFF";
    el.settingFastToggle.classList.toggle("off", !state.fastMode);
  }

  // ===== EVENT LISTENERS =====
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
    setDialogue("Player 2's turn! Beat Player 1's score without going over 21.");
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
    state.ownedThemes = ["theme-emerald"];
    state.ownedCards = ["card-classic"];
    applyCosmetics();
    saveProgress();
    el.menuChips.textContent = "$1,000";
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

  // Init
  applyCosmetics();
  syncSettingsUI();
  if (state.chips <= 0) state.chips = 1000;
  state.pendingBet = Math.min(100, state.chips);
})();
