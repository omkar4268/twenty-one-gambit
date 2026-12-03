(() => {
  // ===== SOUND ENGINE (Web Audio API — 100% Procedural & Copyright-Free) =====
  const SoundFX = {
    enabled: true,
    ctx: null,
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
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

  // ===== TACTICAL GAMBIT DEFINITIONS =====
  const GAMBIT_POOL = [
    {
      id: "peek",
      name: "👁️ PEEK",
      desc: "Reveal Dealer's hidden number",
      canUse: (s) => s.phase === "PLAYER_TURN" && !s.dealerRevealed,
      use: () => {
        state.dealerRevealed = true;
        setDialogue("Hmph... peeking behind the curtain won't save you.");
      }
    },
    {
      id: "nudge_minus",
      name: "⚡ NUDGE -2",
      desc: "Subtract 2 from your total",
      canUse: (s) => s.phase === "PLAYER_TURN" && sumHand(s.playerHand) >= 3,
      use: () => {
        state.playerHand.push({ val: -2, isModifier: true, label: "-2" });
        setDialogue("Clever adjustment. Let's see if it's enough.");
      }
    },
    {
      id: "nudge_plus",
      name: "🔥 BOOST +1",
      desc: "Add +1 to your current total",
      canUse: (s) => s.phase === "PLAYER_TURN",
      use: () => {
        state.playerHand.push({ val: 1, isModifier: true, label: "+1" });
        setDialogue("Chasing 21 one point at a time?");
      }
    },
    {
      id: "swap",
      name: "🔄 SWAP LAST",
      desc: "Trade your last tile with Dealer's",
      canUse: (s) =>
        s.phase === "PLAYER_TURN" &&
        lastNaturalTile(s.playerHand) !== null &&
        s.dealerHand.length >= 2,
      use: () => {
        const pIdx = findLastNaturalIndex(state.playerHand);
        const dIdx = state.dealerHand.length - 1;
        const temp = state.playerHand[pIdx];
        state.playerHand[pIdx] = state.dealerHand[dIdx];
        state.dealerHand[dIdx] = temp;
        setDialogue("Wait—that was my number! Dirty play.");
      }
    }
  ];

  // ===== GAME STATE =====
  const state = {
    chips: Number(localStorage.getItem("override21_chips")) || 1000,
    streak: Number(localStorage.getItem("override21_streak")) || 0,
    pendingBet: 100,
    activeBet: 0,
    phase: "BETTING", // BETTING | PLAYER_TURN | DEALER_TURN | ROUND_OVER
    deck: [],
    playerHand: [],
    dealerHand: [],
    dealerRevealed: false,
    gambits: []
  };

  // ===== DOM ELEMENTS =====
  const el = {
    chips: document.getElementById("chips-display"),
    streak: document.getElementById("streak-display"),
    pot: document.getElementById("pot-display"),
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

    soundBtn: document.getElementById("sound-btn"),
    rulesBtn: document.getElementById("rules-btn"),
    rulesModal: document.getElementById("rules-modal"),
    closeRulesBtn: document.getElementById("close-rules-btn")
  };

  // ===== HELPERS =====
  function saveProgress() {
    localStorage.setItem("override21_chips", String(state.chips));
    localStorage.setItem("override21_streak", String(state.streak));
  }

  function sumHand(hand) {
    return hand.reduce((acc, card) => acc + card.val, 0);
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
    return new Promise((res) => setTimeout(res, ms));
  }

  // ===== RENDERING =====
  function render() {
    el.chips.textContent = `$${state.chips.toLocaleString()}`;
    el.streak.textContent = state.streak;
    el.pot.textContent = `$${(state.activeBet * 2).toLocaleString()}`;
    el.pendingBet.textContent = `$${state.pendingBet.toLocaleString()}`;

    // Render 1-11 Pool Tracker
    el.poolPills.innerHTML = "";
    for (let n = 1; n <= 11; n++) {
      const pill = document.createElement("span");
      pill.className = "pool-num";
      pill.textContent = n;
      // Show as used if it's NOT in the remaining deck AND not hidden
      const isStillInDeck = state.deck.includes(n);
      const isHiddenDealerCard =
        state.phase === "PLAYER_TURN" &&
        !state.dealerRevealed &&
        state.dealerHand[0] &&
        state.dealerHand[0].val === n;

      if (state.phase !== "BETTING" && !isStillInDeck && !isHiddenDealerCard) {
        pill.classList.add("used");
      }
      el.poolPills.appendChild(pill);
    }

    // Render Dealer Cards
    el.dealerCards.innerHTML = "";
    state.dealerHand.forEach((card, idx) => {
      const tile = document.createElement("div");
      const isHidden = idx === 0 && !state.dealerRevealed && state.phase === "PLAYER_TURN";
      tile.className = "num-tile";
      if (isHidden) {
        tile.classList.add("hidden-tile");
        tile.textContent = "?";
      } else {
        if (idx === 0 && state.dealerRevealed && state.phase === "PLAYER_TURN") {
          tile.classList.add("peeked-tile");
        }
        tile.setAttribute("data-val", card.label);
        tile.textContent = card.label;
      }
      el.dealerCards.appendChild(tile);
    });

    // Render Player Cards
    el.playerCards.innerHTML = "";
    state.playerHand.forEach((card) => {
      const tile = document.createElement("div");
      tile.className = "num-tile player-tile";
      if (card.isModifier) tile.classList.add("nudge-tile");
      tile.setAttribute("data-val", card.label);
      tile.textContent = card.label;
      el.playerCards.appendChild(tile);
    });

    // Scores
    const pTotal = sumHand(state.playerHand);
    el.playerScore.textContent = pTotal;
    el.playerBadge.classList.remove("bust", "perfect");
    if (pTotal > 21) el.playerBadge.classList.add("bust");
    else if (pTotal === 21) el.playerBadge.classList.add("perfect");

    // 21 Meter
    const pct = Math.min(100, Math.max(0, (pTotal / 21) * 100));
    el.playerMeter.style.width = `${pct}%`;
    el.playerMeter.classList.remove("danger", "bust");
    if (pTotal > 21) el.playerMeter.classList.add("bust");
    else if (pTotal >= 18) el.playerMeter.classList.add("danger");

    // Dealer Score Display
    el.dealerBadge.classList.remove("bust", "perfect");
    if (state.dealerHand.length === 0) {
      el.dealerScore.textContent = "?";
    } else if (!state.dealerRevealed && state.phase === "PLAYER_TURN") {
      const visibleSum = sumHand(state.dealerHand.slice(1));
      el.dealerScore.textContent = `${visibleSum} + ?`;
    } else {
      const dTotal = sumHand(state.dealerHand);
      el.dealerScore.textContent = dTotal;
      if (dTotal > 21) el.dealerBadge.classList.add("bust");
      else if (dTotal === 21) el.dealerBadge.classList.add("perfect");
    }

    // Gambits
    el.gambitSlots.innerHTML = "";
    if (state.gambits.length === 0) {
      el.gambitSlots.innerHTML = `<span style="font-size:0.78rem; color:#64748b;">Deal numbers to receive Tactical Cards...</span>`;
    } else {
      state.gambits.forEach((g, i) => {
        const btn = document.createElement("button");
        btn.className = "gambit-btn";
        btn.disabled = g.used || !g.canUse(state);
        btn.innerHTML = `<span class="gambit-name">${g.name}${g.used ? " (USED)" : ""}</span><span class="gambit-desc">${g.desc}</span>`;
        btn.onclick = () => activateGambit(i);
        el.gambitSlots.appendChild(btn);
      });
    }

    // Toggle Action Bars
    el.bettingControls.classList.toggle("hidden", state.phase !== "BETTING");
    el.playControls.classList.toggle("hidden", state.phase !== "PLAYER_TURN" && state.phase !== "DEALER_TURN");
    el.roundOverControls.classList.toggle("hidden", state.phase !== "ROUND_OVER");

    el.dealBtn.disabled = state.pendingBet <= 0 || state.pendingBet > state.chips;
    el.hitBtn.disabled = state.phase !== "PLAYER_TURN" || state.deck.length === 0;
    el.standBtn.disabled = state.phase !== "PLAYER_TURN";
    el.doubleBtn.disabled =
      state.phase !== "PLAYER_TURN" ||
      state.chips < state.activeBet ||
      state.deck.length === 0;
  }

  // ===== GAMEPLAY FLOW =====
  function startRound() {
    if (state.pendingBet <= 0 || state.pendingBet > state.chips) return;

    SoundFX.deal();
    state.activeBet = state.pendingBet;
    state.chips -= state.activeBet;
    state.deck = buildShuffledDeck();
    state.playerHand = [drawFromDeck(), drawFromDeck()];
    state.dealerHand = [drawFromDeck(), drawFromDeck()];
    state.dealerRevealed = false;
    state.phase = "PLAYER_TURN";

    // Deal 2 random distinct tactical gambits
    const shuffledGambits = [...GAMBIT_POOL].sort(() => Math.random() - 0.5);
    state.gambits = shuffledGambits.slice(0, 2).map((g) => ({ ...g, used: false }));

    const pTotal = sumHand(state.playerHand);
    if (pTotal === 21) {
      setDialogue("21 on the draw?! Let's see if I can match that.");
    } else {
      setDialogue("Your move. Hit for another number, or Stand if you're scared.");
    }

    saveProgress();
    render();
  }

  function playerHit() {
    if (state.phase !== "PLAYER_TURN") return;
    const card = drawFromDeck();
    if (!card) return;

    SoundFX.deal();
    state.playerHand.push(card);
    const total = sumHand(state.playerHand);

    if (total > 21) {
      SoundFX.bust();
      triggerShake();
      setDialogue(`Over 21 (${total})! Greed always claims the reckless.`);
      // Check if player still has a NUDGE -2 card they can use!
      const hasRescueNudge = state.gambits.some(
        (g) => !g.used && g.id === "nudge_minus" && total - 2 <= 21
      );
      if (hasRescueNudge) {
        setDialogue(`You hit ${total}! Use your NUDGE -2 card to survive or Stand to bust!`);
        render();
        return;
      }
      resolveRound();
      return;
    }

    if (total === 21) {
      setDialogue("Exact 21. Impressive... now it's my turn.");
      render();
      setTimeout(playerStand, 550);
      return;
    }

    render();
  }

  function playerDouble() {
    if (state.phase !== "PLAYER_TURN" || state.chips < state.activeBet) return;
    SoundFX.chip();
    state.chips -= state.activeBet;
    state.activeBet *= 2;

    const card = drawFromDeck();
    if (card) state.playerHand.push(card);

    const total = sumHand(state.playerHand);
    if (total > 21) {
      SoundFX.bust();
      triggerShake();
      resolveRound();
    } else {
      playerStand();
    }
  }

  async function playerStand() {
    if (state.phase !== "PLAYER_TURN") return;
    const pTotal = sumHand(state.playerHand);
    if (pTotal > 21) {
      resolveRound();
      return;
    }

    state.phase = "DEALER_TURN";
    state.dealerRevealed = true;
    SoundFX.deal();
    setDialogue("My turn. Let's reveal what I've been holding.");
    render();

    await sleep(750);

    // Smart Dealer AI: Hits if under 17, or if behind player and safe odds exist
    while (true) {
      const dTotal = sumHand(state.dealerHand);
      if (dTotal >= 21 || state.deck.length === 0) break;

      const shouldBeatPlayer = dTotal < pTotal;
      const underThreshold = dTotal < 17;

      if (underThreshold || (shouldBeatPlayer && dTotal <= 19)) {
        // Check if every remaining card in deck would bust the dealer
        const safeCards = state.deck.filter((n) => dTotal + n <= 21);
        if (safeCards.length === 0 && dTotal >= 17) break;

        setDialogue("Drawing another number...");
        await sleep(650);
        const nextCard = drawFromDeck();
        if (!nextCard) break;
        SoundFX.deal();
        state.dealerHand.push(nextCard);
        render();
        await sleep(500);
      } else {
        break;
      }
    }

    resolveRound();
  }

  function activateGambit(index) {
    const g = state.gambits[index];
    if (!g || g.used || !g.canUse(state)) return;

    SoundFX.gambit();
    g.used = true;
    g.use();

    if (sumHand(state.playerHand) === 21) {
      render();
      setTimeout(playerStand, 550);
      return;
    }
    render();
  }

  function resolveRound() {
    state.phase = "ROUND_OVER";
    state.dealerRevealed = true;

    const pTotal = sumHand(state.playerHand);
    const dTotal = sumHand(state.dealerHand);
    const pot = state.activeBet * 2;

    el.resultBanner.classList.remove("win", "lose", "push");

    if (pTotal > 21) {
      state.streak = 0;
      el.resultBanner.textContent = `BUST (${pTotal}) — YOU LOSE $${state.activeBet}`;
      el.resultBanner.classList.add("lose");
      setDialogue("Over 21. The house takes your chips.");
      SoundFX.bust();
    } else if (dTotal > 21) {
      state.chips += pot;
      state.streak += 1;
      el.resultBanner.textContent = `DEALER BUSTS (${dTotal}) — WIN +$${state.activeBet}!`;
      el.resultBanner.classList.add("win");
      setDialogue("Tch... I pushed too far. Take the pot.");
      SoundFX.win();
    } else if (pTotal > dTotal) {
      state.chips += pot;
      state.streak += 1;
      el.resultBanner.textContent = `${pTotal} vs ${dTotal} — YOU WIN +$${state.activeBet}!`;
      el.resultBanner.classList.add("win");
      setDialogue(pTotal === 21 ? "A clean 21. Well played." : "You outplayed me this round.");
      SoundFX.win();
    } else if (pTotal < dTotal) {
      state.streak = 0;
      el.resultBanner.textContent = `${pTotal} vs ${dTotal} — DEALER WINS`;
      el.resultBanner.classList.add("lose");
      setDialogue("Too low. You have to risk more to beat me.");
      SoundFX.bust();
    } else {
      state.chips += state.activeBet;
      el.resultBanner.textContent = `TIE (${pTotal} vs ${dTotal}) — PUSH`;
      el.resultBanner.classList.add("push");
      setDialogue("A standoff. Your bet is returned.");
      SoundFX.push();
    }

    saveProgress();
    render();
  }

  function resetToBetting() {
    if (state.chips <= 0) {
      state.chips = 500;
      setDialogue("Bankrupt? Here's a $500 emergency bailout. Don't waste it.");
    } else {
      setDialogue("Place your bet for the next round.");
    }
    state.activeBet = 0;
    state.pendingBet = Math.min(100, state.chips);
    state.playerHand = [];
    state.dealerHand = [];
    state.gambits = [];
    state.phase = "BETTING";
    saveProgress();
    render();
  }

  // ===== EVENT LISTENERS =====
  document.querySelectorAll(".chip-btn[data-bet]").forEach((btn) => {
    btn.addEventListener("click", () => {
      SoundFX.chip();
      const val = btn.getAttribute("data-bet");
      if (val === "all") {
        state.pendingBet = state.chips;
      } else {
        state.pendingBet = Math.min(state.chips, state.pendingBet + Number(val));
      }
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
    el.soundBtn.textContent = SoundFX.enabled ? "🔊" : "🔇";
  });

  el.rulesBtn.addEventListener("click", () => el.rulesModal.classList.remove("hidden"));
  el.closeRulesBtn.addEventListener("click", () => el.rulesModal.classList.add("hidden"));
  el.rulesModal.addEventListener("click", (e) => {
    if (e.target === el.rulesModal) el.rulesModal.classList.add("hidden");
  });

  // Ensure valid initial bet
  if (state.chips <= 0) state.chips = 1000;
  state.pendingBet = Math.min(100, state.chips);
  render();
})();
