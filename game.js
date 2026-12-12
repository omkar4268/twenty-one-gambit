(() => {
  const TARGET = 27;

  // ===== SUPABASE CONFIG (Paste your Project URL & Anon Key or enter in Lobby) =====
  const DEFAULT_SUPABASE_URL = "";
  const DEFAULT_SUPABASE_KEY = "";

  function getSupabaseCreds() {
    return {
      url: DEFAULT_SUPABASE_URL || localStorage.getItem("override27_sb_url") || "",
      key: DEFAULT_SUPABASE_KEY || localStorage.getItem("override27_sb_key") || ""
    };
  }

  let sbClient = null;
  let sbChannel = null;

  function initSupabaseClient() {
    const { url, key } = getSupabaseCreds();
    if (!url || !key || !window.supabase) return null;
    if (!sbClient) {
      sbClient = window.supabase.createClient(url, key);
    }
    return sbClient;
  }

  // ===== SOUND ENGINE (Web Audio API - Procedural and Copyright-Free) =====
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
    { id: "card-platinum", name: "Platinum Slate", price: 1200, preview: "linear-gradient(135deg, #f8fafc, #cbd5e1)" }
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
      name: "PEEK",
      desc: "Flip opponent's hidden card",
      canUse: (s) => isMyTurn() && !s.opponentRevealed,
      use: () => {
        state.opponentRevealed = true;
        SoundFX.flip();
        setDialogue("Peeked! Watch that hidden card flip over.");
      }
    },
    {
      id: "nudge_minus",
      name: "NUDGE -2",
      desc: "Subtract 2 from your total",
      canUse: () => isMyTurn() && sumHand(getActiveHand()) >= 3,
      use: () => {
        getActiveHand().push(makeModifierCard(-2, "-2"));
        setDialogue("Nudged total down by 2!");
      }
    },
    {
      id: "nudge_plus",
      name: "BOOST +1",
      desc: "Add +1 to your current total",
      canUse: () => isMyTurn(),
      use: () => {
        getActiveHand().push(makeModifierCard(1, "+1"));
        setDialogue("Boosted total by +1!");
      }
    },
    {
      id: "swap",
      name: "SWAP LAST",
      desc: "Trade your last card with opponent's",
      canUse: () =>
        isMyTurn() &&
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
    mode: "SOLO", // "SOLO" | "MULTI" | "ONLINE"
    onlineRole: null, // "HOST" | "GUEST"
    roomCode: "",
    dialogueText: "Tap chips below to stack your bet on the table!",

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

    lastBet: Number(localStorage.getItem("override27_last_bet")) || 100,
    lastBonusAt: Number(localStorage.getItem("override27_bonus_at")) || 0,
    stats: JSON.parse(localStorage.getItem("override27_stats") || '{"played":0,"wins":0,"bestStreak":0,"peakChips":1000,"exact27s":0,"totalWon":0}'),

    pendingBet: 100,
    activeBet: 0,
    phase: "BETTING", // BETTING | P1_TURN | P2_TURN | DEALER_TURN | ROUND_OVER
    deck: [],
    deckCount: 52,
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
    menuOnlineBtn: document.getElementById("menu-online-btn"),
    menuMultiBtn: document.getElementById("menu-multi-btn"),
    menuShopBtn: document.getElementById("menu-shop-btn"),
    menuBonusBtn: document.getElementById("menu-bonus-btn"),
    bonusBtnText: document.getElementById("bonus-btn-text"),
    menuStatsBtn: document.getElementById("menu-stats-btn"),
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

    rebetBtn: document.getElementById("rebet-btn"),
    dealBtn: document.getElementById("deal-btn"),
    clearBetBtn: document.getElementById("clear-bet-btn"),
    hitBtn: document.getElementById("hit-btn"),
    standBtn: document.getElementById("stand-btn"),
    doubleBtn: document.getElementById("double-btn"),
    nextRoundBtn: document.getElementById("next-round-btn"),

    statsModal: document.getElementById("stats-modal"),
    closeStatsBtn: document.getElementById("close-stats-btn"),
    stPlayed: document.getElementById("st-played"),
    stWinrate: document.getElementById("st-winrate"),
    stBestStreak: document.getElementById("st-best-streak"),
    stPeakChips: document.getElementById("st-peak-chips"),
    st27s: document.getElementById("st-27s"),
    stTotalWon: document.getElementById("st-total-won"),

    victoryOverlay: document.getElementById("victory-overlay"),
    victoryCard: document.getElementById("victory-card"),
    victoryShout: document.getElementById("victory-shout"),
    victorySub: document.getElementById("victory-sub"),
    victoryScores: document.getElementById("victory-scores"),
    overlayPlayAgainBtn: document.getElementById("overlay-play-again-btn"),
    confettiLayer: document.getElementById("confetti-layer"),

    passModal: document.getElementById("pass-modal"),
    passReadyBtn: document.getElementById("pass-ready-btn"),

    loadingOverlay: document.getElementById("loading-overlay"),
    loadingTitle: document.getElementById("loading-title"),
    loadingSub: document.getElementById("loading-sub"),

    onlineModal: document.getElementById("online-modal"),
    closeOnlineBtn: document.getElementById("close-online-btn"),
    onlineLobbyActions: document.getElementById("online-lobby-actions"),
    createRoomBtn: document.getElementById("create-room-btn"),
    joinCodeInput: document.getElementById("join-code-input"),
    joinRoomBtn: document.getElementById("join-room-btn"),
    onlineWaitingBox: document.getElementById("online-waiting-box"),
    roomCodeDisplay: document.getElementById("room-code-display"),
    onlineStatusText: document.getElementById("online-status-text"),
    copyCodeBtn: document.getElementById("copy-code-btn"),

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

  function haptic(ms = 18) {
    if (navigator.vibrate) navigator.vibrate(ms);
  }

  function saveProgress() {
    localStorage.setItem("override27_chips", String(state.chips));
    localStorage.setItem("override27_streak", String(state.streak));
    localStorage.setItem("override27_last_bet", String(state.lastBet));
    localStorage.setItem("override27_bonus_at", String(state.lastBonusAt));
    localStorage.setItem("override27_stats", JSON.stringify(state.stats));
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

  function isMyTurn() {
    if (state.mode === "ONLINE") {
      if (state.onlineRole === "HOST") return state.phase === "P1_TURN";
      if (state.onlineRole === "GUEST") return state.phase === "P2_TURN";
      return false;
    }
    return isActivePlayerPhase();
  }

  function getActiveHand() {
    return state.phase === "P2_TURN" ? state.p2Hand : state.p1Hand;
  }

  function getOpponentHand() {
    return state.phase === "P2_TURN" ? state.p1Hand : state.p2Hand;
  }

  function getMyDisplayGambits() {
    if (state.mode === "ONLINE") {
      return state.onlineRole === "GUEST" ? state.p2Gambits : state.p1Gambits;
    }
    return state.phase === "P2_TURN" ? state.p2Gambits : state.p1Gambits;
  }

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
    const card = state.deck.pop();
    state.deckCount = state.deck.length;
    return card;
  }

  function setDialogue(text) {
    state.dialogueText = text;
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

  // ===== ROULETTE LOADING SCREEN =====
  function showRouletteLoader(title, sub, cb) {
    el.loadingTitle.textContent = title;
    el.loadingSub.textContent = sub;
    el.loadingOverlay.classList.remove("hidden");
    const delay = state.fastMode ? 450 : 950;
    setTimeout(() => {
      el.loadingOverlay.classList.add("hidden");
      if (cb) cb();
    }, delay);
  }

  // ===== ONLINE MULTIPLAYER ENGINE (100 ROOMS: SUPABASE OR ZERO-CONFIG PEERJS) =====
  let peerInstance = null;
  let peerConn = null;

  function leaveOnlineRoom() {
    if (sbChannel && sbClient) {
      sbClient.removeChannel(sbChannel);
    }
    if (peerConn) {
      try { peerConn.close(); } catch (_) {}
    }
    if (peerInstance) {
      try { peerInstance.destroy(); } catch (_) {}
    }
    sbChannel = null;
    peerConn = null;
    peerInstance = null;
    state.onlineRole = null;
    state.roomCode = "";
  }

  function sendOnlineMsg(event, payload) {
    if (sbChannel) {
      sbChannel.send({ type: "broadcast", event, payload });
    } else if (peerConn && peerConn.open) {
      peerConn.send({ event, payload });
    }
  }

  function broadcastState(resultPayload = null) {
    if (state.mode !== "ONLINE" || state.onlineRole !== "HOST") return;
    sendOnlineMsg("state_update", {
      phase: state.phase,
      p1Hand: state.p1Hand,
      p2Hand: state.p2Hand,
      p1Gambits: state.p1Gambits.map((g) => ({ id: g.id, name: g.name, desc: g.desc, used: g.used })),
      p2Gambits: state.p2Gambits.map((g) => ({ id: g.id, name: g.name, desc: g.desc, used: g.used })),
      deckCount: state.deck.length,
      opponentRevealed: state.opponentRevealed,
      p1Wins: state.p1Wins,
      p2Wins: state.p2Wins,
      dialogueText: state.dialogueText,
      resultPayload
    });
  }

  function handleOnlineMessage(event, payload) {
    if (event === "guest_joined" && state.onlineRole === "HOST") {
      el.onlineModal.classList.add("hidden");
      showRouletteLoader("TABLE #" + state.roomCode + " READY", "Opponent seated! Shuffling 52-card shoe...", () => {
        launchMode("ONLINE");
        startRound();
      });
    } else if (event === "guest_action" && state.onlineRole === "HOST") {
      if (payload.action === "REMATCH" && state.phase === "ROUND_OVER") {
        startRound();
        return;
      }
      if (state.phase !== "P2_TURN") return;
      if (payload.action === "HIT") playerHit();
      else if (payload.action === "STAND") playerStand();
      else if (payload.action === "GAMBIT") activateGambit(payload.index);
    } else if (event === "state_update" && state.onlineRole === "GUEST") {
      if (el.gameScreen.classList.contains("hidden")) {
        el.onlineModal.classList.add("hidden");
        launchMode("ONLINE");
      }

      const prevPhase = state.phase;
      state.phase = payload.phase;
      state.p1Hand = payload.p1Hand;
      state.p2Hand = payload.p2Hand;
      state.p1Gambits = payload.p1Gambits;
      state.p2Gambits = payload.p2Gambits;
      state.deckCount = payload.deckCount;
      state.opponentRevealed = payload.opponentRevealed;
      state.p1Wins = payload.p1Wins;
      state.p2Wins = payload.p2Wins;
      setDialogue(payload.dialogueText);

      if (prevPhase !== "ROUND_OVER" && payload.phase !== "ROUND_OVER") {
        el.victoryOverlay.classList.add("hidden");
      }

      SoundFX.deal();
      render();

      if (payload.resultPayload) {
        const rp = payload.resultPayload;
        if (rp.winner === "P2") {
          SoundFX.win();
          showResultOverlay("win", "BOOYAH!!", "YOU WIN THE ROUND!", rp.scoresText);
        } else if (rp.winner === "P1") {
          SoundFX.bust();
          showResultOverlay("loss", "DEFEATED!", "OPPONENT WINS!", rp.scoresText);
        } else {
          SoundFX.push();
          showResultOverlay("tie", "DEADLOCK!", "IT'S A DRAW!", rp.scoresText);
        }
      }
    }
  }

  function openOnlineLobby() {
    SoundFX.chip();
    el.onlineLobbyActions.classList.remove("hidden");
    el.onlineWaitingBox.classList.add("hidden");
    el.joinCodeInput.value = "";
    el.onlineModal.classList.remove("hidden");
  }

  function joinChannel(code, role) {
    leaveOnlineRoom();
    state.onlineRole = role;
    state.roomCode = code;

    el.onlineLobbyActions.classList.add("hidden");
    el.onlineWaitingBox.classList.remove("hidden");
    el.roomCodeDisplay.textContent = code;
    el.onlineStatusText.textContent =
      role === "HOST"
        ? `Table #${code} open! Share this code with your friend.`
        : `Connecting to Table #${code}...`;

    const client = initSupabaseClient();
    if (client) {
      sbChannel = client.channel(`override27-floor-${code}`, {
        config: { broadcast: { self: false } }
      });
      sbChannel.on("broadcast", { event: "guest_joined" }, () => handleOnlineMessage("guest_joined", {}));
      sbChannel.on("broadcast", { event: "guest_action" }, ({ payload }) => handleOnlineMessage("guest_action", payload));
      sbChannel.on("broadcast", { event: "state_update" }, ({ payload }) => handleOnlineMessage("state_update", payload));
      sbChannel.subscribe((status) => {
        if (status === "SUBSCRIBED" && role === "GUEST") {
          el.onlineStatusText.textContent = "Connected! Joining table...";
          sendOnlineMsg("guest_joined", {});
        }
      });
      return;
    }

    // Zero-config PeerJS 100-room fallback
    if (!window.Peer) {
      el.onlineStatusText.textContent = "Network library unavailable. Check internet connection.";
      return;
    }

    const hostPeerId = `override27-floor-room-${code}`;
    if (role === "HOST") {
      peerInstance = new window.Peer(hostPeerId);
      peerInstance.on("connection", (conn) => {
        peerConn = conn;
        conn.on("data", (msg) => handleOnlineMessage(msg.event, msg.payload));
        conn.on("open", () => handleOnlineMessage("guest_joined", {}));
      });
      peerInstance.on("error", (err) => {
        if (err.type === "unavailable-id") {
          el.onlineStatusText.textContent = `Table #${code} is busy! Try creating another table.`;
        } else {
          el.onlineStatusText.textContent = "Connection error. Retrying...";
        }
      });
    } else {
      peerInstance = new window.Peer();
      peerInstance.on("open", () => {
        peerConn = peerInstance.connect(hostPeerId);
        peerConn.on("open", () => {
          el.onlineStatusText.textContent = "Connected! Entering table...";
          sendOnlineMsg("guest_joined", {});
        });
        peerConn.on("data", (msg) => handleOnlineMessage(msg.event, msg.payload));
      });
      peerInstance.on("error", () => {
        el.onlineStatusText.textContent = `Could not find Table #${code}. Check the code & try again.`;
      });
    }
  }

  // ===== 2D CHIP STACK RENDERING ON TABLE =====
  let lastRenderedBet = -1;
  function renderChipStack(amount) {
    if (state.mode !== "SOLO") {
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
    const palettes = {
      "theme-emerald": ["#d4af37", "#10b981", "#fef3c7", "#b91c1c", "#fde047"],
      "theme-royal": ["#d4af37", "#3b82f6", "#dbeafe", "#fef3c7", "#60a5fa"],
      "theme-sunset": ["#d4af37", "#dc2626", "#fb923c", "#fef3c7", "#fde047"],
      "theme-midnight": ["#38bdf8", "#d4af37", "#e2e8f0", "#fef3c7", "#34d399"]
    };
    const colors = palettes[state.equippedTheme] || palettes["theme-emerald"];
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

  function syncBonusUI() {
    const canClaim = Date.now() - state.lastBonusAt >= 12 * 3600 * 1000;
    el.menuBonusBtn.classList.toggle("claimed", !canClaim);
    el.menuBonusBtn.disabled = !canClaim;
    el.bonusBtnText.textContent = canClaim ? "DAILY +300" : "CLAIMED ✓";
  }

  function showMenu() {
    leaveOnlineRoom();
    el.victoryOverlay.classList.add("hidden");
    el.gameScreen.classList.add("hidden");
    el.menuScreen.classList.remove("hidden");
    el.menuChips.textContent = `${state.chips.toLocaleString()} CHIPS`;
    el.menuStreak.textContent = `${state.streak} Streak`;
    syncBonusUI();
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
    state.deckCount = 52;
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
    } else if (mode === "ONLINE") {
      el.gameModeTitle.textContent = `ONLINE ROOM: ${state.roomCode}`;
      el.gameModeSub.textContent = state.onlineRole === "HOST" ? "You are Player 1 (Host)" : "You are Player 2 (Guest)";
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
      el.pot.textContent = state.mode === "ONLINE" ? `ONLINE ROOM ${state.roomCode}` : "1v1 HONOR DUEL";
    }

    el.deckCountLabel.textContent = `${state.deckCount} LEFT`;

    const tableBetAmt = state.phase === "BETTING" ? state.pendingBet : state.activeBet;
    renderChipStack(tableBetAmt);

    // Perspective: who is at bottom vs top
    const showP2AtBottom =
      (state.mode === "MULTI" && state.phase === "P2_TURN") ||
      (state.mode === "ONLINE" && state.onlineRole === "GUEST");

    const bottomHand = showP2AtBottom ? state.p2Hand : state.p1Hand;
    const topHand = showP2AtBottom ? state.p1Hand : state.p2Hand;

    if (state.mode === "SOLO") {
      el.playerName.textContent = "YOU";
      el.opponentName.textContent = "THE DEALER";
    } else if (state.mode === "ONLINE") {
      el.playerName.textContent = isMyTurn() ? "YOU (YOUR TURN)" : "YOU";
      el.opponentName.textContent = !isMyTurn() && isActivePlayerPhase() ? "OPPONENT (PLAYING...)" : "OPPONENT";
    } else if (showP2AtBottom) {
      el.playerName.textContent = "PLAYER 2 (YOUR TURN)";
      el.opponentName.textContent = "PLAYER 1";
    } else {
      el.playerName.textContent = state.phase === "ROUND_OVER" ? "PLAYER 1" : "PLAYER 1 (YOUR TURN)";
      el.opponentName.textContent = "PLAYER 2";
    }

    const hideTopFirst = !state.opponentRevealed && isActivePlayerPhase();
    renderHandCards(el.dealerCards, topHand, hideTopFirst);
    renderHandCards(el.playerCards, bottomHand, false);

    // Bottom Score & Meter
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
    const myGambits = getMyDisplayGambits();
    el.gambitSlots.innerHTML = "";
    if (myGambits.length === 0) {
      el.gambitSlots.innerHTML = `<span style="font-size:0.78rem; color:rgba(255,255,255,0.78);">Deal cards to receive Tactical Cards...</span>`;
    } else {
      myGambits.forEach((g, i) => {
        const def = GAMBIT_POOL.find((x) => x.id === g.id);
        const canUseNow = def ? def.canUse(state) : false;
        const btn = document.createElement("button");
        btn.className = "gambit-btn";
        btn.disabled = g.used || !canUseNow;
        btn.innerHTML = `<span class="gambit-name">${g.name}${g.used ? " (USED)" : ""}</span><span class="gambit-desc">${g.desc}</span>`;
        btn.onclick = () => {
          if (state.mode === "ONLINE" && state.onlineRole === "GUEST") {
            sendOnlineMsg("guest_action", { action: "GAMBIT", index: i });
          } else {
            activateGambit(i);
          }
        };
        el.gambitSlots.appendChild(btn);
      });
    }

    // Controls Visibility
    if (state.mode === "MULTI" && state.phase === "BETTING") {
      el.bettingControls.classList.remove("hidden");
      document.querySelector(".bet-chips").classList.add("hidden");
      el.dealBtn.disabled = false;
      el.dealBtn.textContent = "DEAL 2P ROUND";
    } else if (state.mode === "ONLINE") {
      el.bettingControls.classList.add("hidden");
    } else {
      document.querySelector(".bet-chips").classList.remove("hidden");
      el.dealBtn.textContent = state.pendingBet > 0 ? `DEAL (${state.pendingBet} CHIPS)` : "SELECT CHIPS TO BET";
      el.bettingControls.classList.toggle("hidden", state.phase !== "BETTING");
      el.dealBtn.disabled = state.pendingBet <= 0 || state.pendingBet > state.chips;
      el.rebetBtn.disabled = state.lastBet <= 0 || state.chips <= 0;
    }

    el.tableFelt.classList.toggle("hot-streak", state.mode === "SOLO" && state.streak >= 3);

    el.playControls.classList.toggle("hidden", !isActivePlayerPhase() && state.phase !== "DEALER_TURN");
    el.roundOverControls.classList.toggle("hidden", state.phase !== "ROUND_OVER");

    const canAct = isMyTurn();
    el.hitBtn.disabled = !canAct;
    el.standBtn.disabled = !canAct;
    el.doubleBtn.classList.toggle("hidden", state.mode !== "SOLO");
    el.doubleBtn.disabled =
      state.mode !== "SOLO" ||
      state.phase !== "P1_TURN" ||
      state.chips < state.activeBet;
  }

  // ===== GAMEPLAY FLOW =====
  function startRound() {
    if (state.mode === "SOLO" && (state.pendingBet <= 0 || state.pendingBet > state.chips)) return;

    SoundFX.deal();
    if (state.mode === "SOLO") {
      state.activeBet = state.pendingBet;
      state.lastBet = state.activeBet;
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
    } else if (state.mode === "ONLINE") {
      setDialogue("Player 1's turn! Wait or play your cards.");
    } else {
      setDialogue("Player 1's turn! Player 2, look away from the screen.");
    }

    saveProgress();
    render();
    broadcastState();
  }

  // ===== PIT BOSS HOUSE-EDGE ENGINE (Prevents infinite win farming in SOLO) =====
  function drawHouseEdgeCard(who, currentTotal, playerTarget = 0) {
    if (state.deck.length === 0) state.deck = buildShuffledDeck();
    if (state.mode !== "SOLO") return drawFromDeck();

    const heat = Math.min(0.62, 0.18 + state.streak * 0.11 + (state.activeBet >= 250 ? 0.1 : 0));

    if (who === "PLAYER" && currentTotal >= 17 && currentTotal <= 25 && Math.random() < heat) {
      // Find a busting high card (10/J/Q/K) in the shoe to defend House bankroll
      const bustIdx = state.deck.findIndex((c) => currentTotal + c.val > TARGET);
      if (bustIdx !== -1) {
        const [picked] = state.deck.splice(bustIdx, 1);
        state.deckCount = state.deck.length;
        return picked;
      }
    }

    if (who === "DEALER" && currentTotal < playerTarget && Math.random() < Math.max(0.42, heat)) {
      // Find a card that beats the player cleanly without busting 27
      const winIdx = state.deck.findIndex(
        (c) => currentTotal + c.val > playerTarget && currentTotal + c.val <= TARGET
      );
      if (winIdx !== -1) {
        const [picked] = state.deck.splice(winIdx, 1);
        state.deckCount = state.deck.length;
        return picked;
      }
    }

    return drawFromDeck();
  }

  function playerHit() {
    if (state.mode === "ONLINE" && state.onlineRole === "GUEST") {
      if (state.phase === "P2_TURN") {
        sendOnlineMsg("guest_action", { action: "HIT" });
      }
      return;
    }

    if (!isActivePlayerPhase()) return;
    const hand = getActiveHand();
    const curTotal = sumHand(hand);
    const card = state.mode === "SOLO" ? drawHouseEdgeCard("PLAYER", curTotal) : drawFromDeck();
    if (!card) return;

    SoundFX.deal();
    hand.push(card);
    const total = sumHand(hand);

    if (total > TARGET) {
      SoundFX.bust();
      triggerShake();
      const hasRescueNudge = getActiveGambitsForCurrentPhase().some(
        (g) => !g.used && g.id === "nudge_minus" && total - 2 <= TARGET
      );
      if (hasRescueNudge) {
        setDialogue(`Whoa, ${total}! Use NUDGE -2 to survive or Stand to bust!`);
        render();
        broadcastState();
        return;
      }
      setDialogue(`Over 27 (${total})! Busted.`);
      render();
      broadcastState();
      setTimeout(resolveRound, 500);
      return;
    }

    if (total === TARGET) {
      setDialogue("Exact 27!! Locking hand...");
      render();
      broadcastState();
      setTimeout(playerStand, 600);
      return;
    }

    render();
    broadcastState();
  }

  function getActiveGambitsForCurrentPhase() {
    return state.phase === "P2_TURN" ? state.p2Gambits : state.p1Gambits;
  }

  function playerDouble() {
    if (state.mode !== "SOLO" || state.phase !== "P1_TURN" || state.chips < state.activeBet) return;
    SoundFX.chip();
    state.chips -= state.activeBet;
    state.activeBet *= 2;

    const card = drawHouseEdgeCard("PLAYER", sumHand(state.p1Hand));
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
    if (state.mode === "ONLINE" && state.onlineRole === "GUEST") {
      if (state.phase === "P2_TURN") {
        sendOnlineMsg("guest_action", { action: "STAND" });
      }
      return;
    }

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

    if (state.mode === "ONLINE") {
      if (state.phase === "P1_TURN") {
        state.phase = "P2_TURN";
        state.opponentRevealed = false;
        setDialogue("Player 2's turn!");
        render();
        broadcastState();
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

    while (true) {
      const dTotal = sumHand(state.p2Hand);
      if (dTotal >= TARGET) break;

      const shouldBeatPlayer = dTotal < pTotal;
      const underThreshold = dTotal < 22;

      if (underThreshold || (shouldBeatPlayer && dTotal <= 25)) {
        setDialogue("Drawing another card...");
        await sleep(600);
        const nextCard = drawHouseEdgeCard("DEALER", dTotal, pTotal);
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
    const gambits = getActiveGambitsForCurrentPhase();
    const g = gambits[index];
    const def = g ? GAMBIT_POOL.find((x) => x.id === g.id) : null;
    if (!g || !def || g.used) return;

    SoundFX.gambit();
    g.used = true;
    def.use();

    if (sumHand(getActiveHand()) === TARGET) {
      render();
      broadcastState();
      setTimeout(playerStand, 550);
      return;
    }
    render();
    broadcastState();
  }

  function resolveRound() {
    state.phase = "ROUND_OVER";
    state.opponentRevealed = true;
    render();

    const p1 = sumHand(state.p1Hand);
    const p2 = sumHand(state.p2Hand);

    setTimeout(() => {
      if (state.mode === "ONLINE") {
        let winner = "TIE";
        let scoresText = `${p1} vs ${p2}`;
        if (p1 > TARGET) {
          winner = "P2";
          state.p2Wins += 1;
          scoresText = `P1 Busted (${p1}) vs P2 (${p2})`;
        } else if (p2 > TARGET) {
          winner = "P1";
          state.p1Wins += 1;
          scoresText = `P1 (${p1}) vs P2 Busted (${p2})`;
        } else if (p1 > p2) {
          winner = "P1";
          state.p1Wins += 1;
        } else if (p2 > p1) {
          winner = "P2";
          state.p2Wins += 1;
        }

        broadcastState({ winner, scoresText });

        if (winner === "P1") {
          SoundFX.win();
          showResultOverlay("win", "BOOYAH!!", "YOU WIN THE ROUND!", scoresText);
        } else if (winner === "P2") {
          SoundFX.bust();
          showResultOverlay("loss", "DEFEATED!", "OPPONENT WINS!", scoresText);
        } else {
          SoundFX.push();
          showResultOverlay("tie", "DEADLOCK!", "IT'S A DRAW!", scoresText);
        }
        render();
        return;
      }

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

      state.stats.played += 1;
      if (p1 === TARGET) state.stats.exact27s += 1;

      const calcWinProfit = () => {
        let profit = p1 === TARGET ? Math.round(state.activeBet * 1.5) : state.activeBet;
        if (state.streak >= 2) profit = Math.round(profit * 1.25); // 3+ Hot Streak +25%
        return profit;
      };

      if (p1 > TARGET) {
        state.streak = 0;
        SoundFX.bust();
        haptic([35, 30, 35]);
        showResultOverlay("loss", "BUSTED!", `YOU LOST ${state.activeBet} CHIPS`, `Your ${p1} went over 27`);
      } else if (p2 > TARGET || p1 > p2) {
        const profit = calcWinProfit();
        state.chips += state.activeBet + profit;
        state.streak += 1;
        state.stats.wins += 1;
        state.stats.totalWon += profit;
        if (state.streak > state.stats.bestStreak) state.stats.bestStreak = state.streak;
        if (state.chips > state.stats.peakChips) state.stats.peakChips = state.chips;
        SoundFX.win();
        haptic(35);
        const shout = p1 === TARGET ? "27! BOOYAH!" : state.streak >= 3 ? `${state.streak}X STREAK BOOYAH!` : "BOOYAH!";
        const reason = p2 > TARGET ? `You (${p1}) vs Dealer Bust (${p2})` : `Your ${p1} vs Dealer ${p2}`;
        showResultOverlay("win", shout, `YOU WON +${profit.toLocaleString()} CHIPS!`, reason);
      } else if (p1 < p2) {
        state.streak = 0;
        SoundFX.bust();
        haptic([35, 30, 35]);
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

    if (state.mode === "ONLINE") {
      if (state.onlineRole === "GUEST") {
        sendOnlineMsg("guest_action", { action: "REMATCH" });
      } else {
        startRound();
      }
      return;
    }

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

  // ===== SHOP RENDERING =====
  function renderShopSection(gridEl, catalog, ownedArr, equippedKey) {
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
    el.soundBtn.textContent = SoundFX.enabled ? "SFX: ON" : "SFX: OFF";
    el.settingSoundToggle.textContent = SoundFX.enabled ? "ON" : "OFF";
    el.settingSoundToggle.classList.toggle("off", !SoundFX.enabled);

    el.settingFastToggle.textContent = state.fastMode ? "ON" : "OFF";
    el.settingFastToggle.classList.toggle("off", !state.fastMode);
  }

  // ===== EVENTS =====
  el.introScreen.addEventListener("click", finishIntro);
  setTimeout(finishIntro, 2150);

  el.menuPlayBtn.addEventListener("click", () => {
    SoundFX.chip();
    showRouletteLoader("ENTERING SOLO TABLE", "Shuffling 52-card Monte Carlo shoe...", () => launchMode("SOLO"));
  });
  el.menuOnlineBtn.addEventListener("click", openOnlineLobby);
  el.menuMultiBtn.addEventListener("click", () => {
    SoundFX.chip();
    showRouletteLoader("SETTING UP 2P DUEL", "Preparing local casino table...", () => launchMode("MULTI"));
  });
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

  // Online Lobby Events (100-Room Casino Floor: 001 - 100)
  el.createRoomBtn.addEventListener("click", () => {
    SoundFX.chip();
    const roomNum = Math.floor(Math.random() * 100) + 1;
    const code = String(roomNum).padStart(3, "0");
    joinChannel(code, "HOST");
  });

  el.joinRoomBtn.addEventListener("click", () => {
    let raw = el.joinCodeInput.value.trim().replace(/\D/g, "");
    if (!raw) return;
    const num = Number(raw);
    if (num < 1 || num > 100) {
      alert("Please enter a valid Table Code between 001 and 100.");
      return;
    }
    const code = String(num).padStart(3, "0");
    SoundFX.chip();
    joinChannel(code, "GUEST");
  });

  el.copyCodeBtn.addEventListener("click", () => {
    if (navigator.clipboard && state.roomCode) {
      navigator.clipboard.writeText(state.roomCode);
      el.copyCodeBtn.textContent = "COPIED ✓";
      setTimeout(() => (el.copyCodeBtn.textContent = "COPY ROOM CODE"), 1500);
    }
  });

  el.closeOnlineBtn.addEventListener("click", () => {
    leaveOnlineRoom();
    el.onlineModal.classList.add("hidden");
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

  // QoL: Rebet, Daily Bonus, Career Stats
  el.rebetBtn.addEventListener("click", () => {
    if (state.phase !== "BETTING" || state.lastBet <= 0) return;
    SoundFX.chip();
    haptic(15);
    state.pendingBet = Math.min(state.chips, state.lastBet);
    render();
  });

  el.menuBonusBtn.addEventListener("click", () => {
    const canClaim = Date.now() - state.lastBonusAt >= 12 * 3600 * 1000;
    if (!canClaim) return;
    SoundFX.win();
    haptic(30);
    state.chips += 300;
    state.lastBonusAt = Date.now();
    if (state.chips > state.stats.peakChips) state.stats.peakChips = state.chips;
    saveProgress();
    el.menuChips.textContent = `${state.chips.toLocaleString()} CHIPS`;
    syncBonusUI();
  });

  function renderStatsModal() {
    const s = state.stats;
    const rate = s.played > 0 ? Math.round((s.wins / s.played) * 100) : 0;
    el.stPlayed.textContent = s.played;
    el.stWinrate.textContent = `${rate}%`;
    el.stBestStreak.textContent = s.bestStreak;
    el.stPeakChips.textContent = s.peakChips.toLocaleString();
    el.st27s.textContent = s.exact27s;
    el.stTotalWon.textContent = `+${s.totalWon.toLocaleString()}`;
  }

  el.menuStatsBtn.addEventListener("click", () => {
    SoundFX.chip();
    renderStatsModal();
    el.statsModal.classList.remove("hidden");
  });
  el.closeStatsBtn.addEventListener("click", () => el.statsModal.classList.add("hidden"));

  [el.shopModal, el.settingsModal, el.rulesModal, el.statsModal].forEach((m) => {
    m.addEventListener("click", (e) => {
      if (e.target === m) m.classList.add("hidden");
    });
  });

  // QoL: Desktop Keyboard Shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    const k = e.key.toLowerCase();

    if (k === "escape") {
      [el.shopModal, el.settingsModal, el.rulesModal, el.statsModal, el.onlineModal].forEach((m) =>
        m.classList.add("hidden")
      );
      return;
    }

    if (el.gameScreen.classList.contains("hidden")) return;

    if (!el.victoryOverlay.classList.contains("hidden")) {
      if (k === "enter" || k === " ") {
        e.preventDefault();
        resetToBetting();
      }
      return;
    }

    if (state.phase === "BETTING") {
      if (k === "enter" || k === " ") {
        e.preventDefault();
        startRound();
      } else if (k === "r") {
        el.rebetBtn.click();
      }
      return;
    }

    if (isMyTurn()) {
      if (k === "h" || k === " ") {
        e.preventDefault();
        playerHit();
      } else if (k === "s" || k === "enter") {
        e.preventDefault();
        playerStand();
      } else if (k === "d") {
        playerDouble();
      } else if (k === "1" || k === "2") {
        const idx = Number(k) - 1;
        const btns = el.gambitSlots.querySelectorAll("button");
        if (btns[idx] && !btns[idx].disabled) btns[idx].click();
      }
    }
  });

  applyCosmetics();
  syncSettingsUI();
  syncBonusUI();
  if (state.chips <= 0) state.chips = 1000;
  state.pendingBet = Math.min(100, state.chips);
})();
