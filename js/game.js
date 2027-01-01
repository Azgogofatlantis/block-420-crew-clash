/* Block 420 Crew Clash — Core Game Engine (v2: Landscape, Long-Press Boss Impact & Re-Rip) */
(function () {
  const CHICLETS = Array.isArray(window.CHICLETS_DATA) ? window.CHICLETS_DATA : [];
  const SAVE_KEY = 'b420_crew_clash_v1';
  const LIVE_URL = 'https://azgogofatlantis.github.io/block-420-crew-clash/';

  const TIER_CLASS = {
    'Common': 'tier-Common',
    'Uncommon': 'tier-Uncommon',
    'Rare': 'tier-Rare',
    'Epic': 'tier-Epic',
    'Legendary': 'tier-Legendary',
    'Mythic 1/1': 'tier-Mythic'
  };

  const TIER_BASE = {
    'Common': 19,
    'Uncommon': 24,
    'Rare': 30,
    'Epic': 37,
    'Legendary': 46,
    'Mythic 1/1': 58
  };

  const MYTHIC_ULTS = {
    1: {
      name: 'Cosmic Abduction',
      desc: '+28 beam dmg & cuts boss next attack by 40%',
      bonusDmg: 28,
      weaken: 0.4
    },
    50: {
      name: 'Unbreakable Facet',
      desc: '+32 Glass-Gum Shield & +22 piercing dmg',
      bonusDmg: 22,
      shield: 32
    },
    138: {
      name: 'Executive Order',
      desc: 'Heals +24 Squad HP & shatters boss shield',
      heal: 24,
      breakShield: true
    },
    162: {
      name: 'Royal Decree',
      desc: 'Auto Crew Synergy (+45% dmg) & +18 Shield',
      forceSynergy: 1.45,
      shield: 18
    },
    420: {
      name: '4:20 Sonic Blast',
      desc: '+36 sonic dmg & cuts boss next attack by 50%',
      bonusDmg: 36,
      weaken: 0.5
    }
  };

  /* ==================== iOS ZOOM & CONTEXT MENU GUARDS ==================== */
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gestureend', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouchEnd <= 280) {
      e.preventDefault();
    }
    lastTouchEnd = now;
  }, { passive: false });

  /* Deterministic Halifax Date Key (YYYY-MM-DD) */
  function getHalifaxDateKey() {
    try {
      const fmt = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Halifax',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      return fmt.format(new Date());
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function formatShortDate(key) {
    const parts = key.split('-');
    if (parts.length !== 3) return key;
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const m = months[Math.max(0, parseInt(parts[1], 10) - 1)] || '';
    return m + ' ' + parseInt(parts[2], 10);
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function loadStats() {
    const def = {
      dailyStreak: 0,
      lastDailyWin: '',
      dailyBest: 0,
      freeRuns: 0,
      freeBest: 0
    };
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return def;
      return Object.assign(def, JSON.parse(raw));
    } catch (_) {
      return def;
    }
  }

  function saveStats(stats) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(stats)); } catch (_) {}
  }

  function cardImageUrl(n) {
    return 'https://stonedchiclets.xyz/assets/t/' + String(n).padStart(3, '0') + '.webp';
  }

  function getFlavourFamily(flavour) {
    if (!flavour) return 'Classic';
    return flavour.split('/')[0].trim();
  }

  function computeCardPower(c) {
    const base = TIER_BASE[c.tier] || 20;
    const scoreBoost = Math.min(11, Math.round((Number(c.score) || 180) / 90));
    return base + scoreBoost;
  }

  function getCardAbilities(c) {
    const list = [];
    if (MYTHIC_ULTS[c.n]) {
      const u = MYTHIC_ULTS[c.n];
      list.push({
        icon: '🌈',
        pill: 'Mythic',
        pillClass: 'pill-mythic',
        label: 'Mythic 1/1 Ultimate — ' + u.name,
        detail: u.desc,
        kind: 'mythic'
      });
    }
    if (c.aura) {
      list.push({
        icon: '🛡️',
        pill: 'Shield',
        pillClass: 'pill-shield',
        label: 'Glass-Gum Shield (' + c.aura + ')',
        detail: 'blocks 22 boss dmg',
        kind: 'aura',
        shield: 22
      });
    } else if (/Sparkle|Holo|Chrome|Gold/i.test(c.finish || '')) {
      list.push({
        icon: '🛡️',
        pill: 'Shield',
        pillClass: 'pill-shield',
        label: 'Glass-Gum Shield (' + c.finish + ')',
        detail: 'blocks 12 boss dmg',
        kind: 'aura',
        shield: 12
      });
    }
    if (c.companion) {
      list.push({
        icon: '🐾',
        pill: 'Buddy',
        pillClass: 'pill-buddy',
        label: 'Buddy Strike (' + c.companion + ')',
        detail: '+16 bonus hit',
        kind: 'companion',
        dmg: 16
      });
    }
    if (c.gag) {
      list.push({
        icon: '😵',
        pill: 'Confuse',
        pillClass: 'pill-confuse',
        label: 'Baked Confusion (' + c.gag + ')',
        detail: 'cuts boss\'s next attack by 35%',
        kind: 'gag',
        weaken: 0.35
      });
    }
    return list;
  }

  function createBossLineup(rng) {
    const finalIsMinty = rng() < 0.5;
    const boss3 = finalIsMinty
      ? {
          id: 'mayor-minty',
          name: 'Mayor Minty',
          stageTitle: 'FINAL BOSS • CITY HALL',
          maxHp: 270,
          img: cardImageUrl(138),
          medallion: true,
          quips: [
            '"Everything in Block 420 is completely normal."',
            '"Those flames are just decorative."',
            '"That hit is out of order!"',
            '"Signing an emergency chill decree!"'
          ],
          moves: [
            { name: 'Mint Gavel', dmg: 23, shield: 0, icon: '🔨' },
            { name: 'City Hall Audit', dmg: 19, shield: 18, icon: '🏛️' },
            { name: 'Everything Is Fine', dmg: 27, shield: 0, icon: '🔥' }
          ]
        }
      : {
          id: 'overlord-zorp',
          name: 'Overlord Zorp',
          stageTitle: 'FINAL BOSS • MOTHERSHIP',
          maxHp: 276,
          img: cardImageUrl(165),
          medallion: true,
          quips: [
            '"Prepare for the Munchie Ray!"',
            '"Your snacks belong to the dome."',
            '"My glass brain did not foresee that!"',
            '"Charging maximum munchie frequency!"'
          ],
          moves: [
            { name: 'Snack Beam', dmg: 21, shield: 0, icon: '🛸' },
            { name: 'Dome Shield', dmg: 16, shield: 22, icon: '🧠' },
            { name: 'Munchie Mega Ray', dmg: 29, shield: 0, icon: '⚡' }
          ]
        };

    return [
      {
        id: 'half-baked-chef',
        name: 'Half-Baked Chef',
        stageTitle: 'BOSS 1 OF 3 • LATE-NIGHT KITCHEN',
        maxHp: 155,
        img: 'assets/half_baked_chef.webp',
        medallion: false,
        quips: [
          '"Five more minutes and you are brownies."',
          '"Who turned up the oven?!"',
          '"Hot tray coming through!"',
          '"Order up — extra crispy!"'
        ],
        moves: [
          { name: 'Pan Slam', dmg: 16, shield: 0, icon: '🍳' },
          { name: 'Brownie Tray', dmg: 19, shield: 0, icon: '🔥' },
          { name: 'Oven Steam', dmg: 14, shield: 10, icon: '💨' }
        ]
      },
      {
        id: 'og-kush-king',
        name: 'OG Kush King',
        stageTitle: 'BOSS 2 OF 3 • THE THRONE ROOM',
        maxHp: 213,
        img: 'assets/og_kush_king.webp',
        medallion: false,
        quips: [
          '"Has anyone seen my golden scepter?"',
          '"Bow before the Block 420 crown!"',
          '"Guard the throne! Wait, I am holding it."',
          '"A royal headache, that one!"'
        ],
        moves: [
          { name: 'Scepter Scatter', dmg: 20, shield: 0, icon: '👑' },
          { name: 'Royal Guard', dmg: 14, shield: 20, icon: '🛡️' },
          { name: 'Iron Fist', dmg: 24, shield: 0, icon: '⚔️' }
        ]
      },
      boss3
    ];
  }

  /* ==================== GAME STATE ==================== */
  const state = {
    mode: 'daily',
    dateKey: getHalifaxDateKey(),
    rng: Math.random,
    stats: loadStats(),
    allowPortrait: false,
    squad: [],
    bosses: [],
    bossIdx: 0,
    bossHp: 0,
    bossMaxHp: 0,
    bossShield: 0,
    bossWeak: 0,
    bossMoveIdx: 0,
    playerHp: 100,
    playerMaxHp: 100,
    playerShield: 0,
    lastCrew: null,
    lastFlavour: null,
    drawPile: [],
    discardPile: [],
    hand: [],
    selectedHandIdx: -1,
    turn: 1,
    score: 0,
    busy: false,
    packContext: 'initial',
    packCards: [],
    reripUsed: false,
    reripMode: false,
    mvpDamage: {},
    combatLog: [],
    holdModalActive: false,
    suppressClickUntil: 0,
    bountyWallet: '',
    bountyPaid: false,
    bountyRetry: false,
    bountyCollected: false
  };

  /* ==================== DOM REFS ==================== */
  const $ = (id) => document.getElementById(id);
  const screens = {
    title: $('screen-title'),
    pack: $('screen-pack'),
    battle: $('screen-battle'),
    end: $('screen-end'),
    bounty: $('screen-bounty')
  };

  function showScreen(name) {
    Object.keys(screens).forEach((k) => {
      screens[k].classList.toggle('active', k === name);
    });
    placeToast();
  }

  function visibleBox(el) {
    if (!el || el.classList.contains('hidden')) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    return r;
  }

  function placeToast() {
    const t = $('toast');
    if (!t || t.classList.contains('hidden')) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tw = t.offsetWidth || 220;
    const th = t.offsetHeight || 36;
    let top = Math.round(vh * 0.42);
    let left = Math.round((vw - tw) / 2);

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    if (screens.pack.classList.contains('active')) {
      const grid = visibleBox($('pack-cards-grid'));
      const sealed = visibleBox($('pack-sealed-stage'));
      const foil = visibleBox($('btn-foil-pack'));
      const tip = visibleBox($('pack-tip'));
      const summary = visibleBox($('pack-summary-strip'));
      if (sealed && foil) {
        const header = document.querySelector('#screen-pack .top-utility');
        const headerBottom = header ? header.getBoundingClientRect().bottom : 48;
        const gapAbove = foil.top - headerBottom;
        const gapBelow = vh - foil.bottom;
        if (gapAbove > th + 16) top = Math.round(headerBottom + (gapAbove - th) / 2);
        else if (gapBelow > th + 12) top = Math.round(foil.bottom + (gapBelow - th) / 2);
        else top = Math.round(Math.min(vh - th - 10, foil.bottom + 8));
      } else if (grid) {
        const lower = (summary && summary.top) || (tip && tip.top) || (vh - 12);
        const gap = lower - grid.bottom;
        if (gap > th + 8) top = Math.round(grid.bottom + (gap - th) / 2);
        else {
          const header = document.querySelector('#screen-pack .top-utility');
          const headerBottom = header ? header.getBoundingClientRect().bottom : 48;
          const above = grid.top - headerBottom;
          if (above > th + 8) top = Math.round(headerBottom + (above - th) / 2);
          else top = Math.round(grid.bottom + 8);
        }
      }
    } else if (screens.battle.classList.contains('active')) {
      const landscape = vw > vh && vw >= 700;
      if (landscape) {
        const log = visibleBox($('combat-log'));
        const hand = visibleBox($('hand-container'));
        const leftPanel = document.querySelector('.squad-bar');
        if (log) {
          top = Math.round(log.top + Math.max(0, (log.height - th) / 2));
          left = Math.round(log.left + (log.width - tw) / 2);
        } else if (leftPanel && hand) {
          const lb = leftPanel.getBoundingClientRect();
          top = Math.round(lb.bottom + 16);
          left = Math.round(lb.left + (lb.width - tw) / 2);
        }
      } else {
        const img = visibleBox($('boss-img'));
        const quip = visibleBox($('boss-quip'));
        const squad = visibleBox(document.querySelector('.squad-bar'));
        const anchorBottom = Math.max(img ? img.bottom : 0, quip ? quip.bottom : 0);
        if (squad && anchorBottom && squad.top - anchorBottom > th + 10) {
          top = Math.round(anchorBottom + (squad.top - anchorBottom - th) / 2);
        } else if (squad) {
          top = Math.round(squad.top - th - 12);
        }
      }
    } else if (screens.end.classList.contains('active')) {
      const card = visibleBox(document.querySelector('.end-card'));
      if (card) {
        if (vh - card.bottom > th + 10) top = Math.round(card.bottom + (vh - card.bottom - th) / 2);
        else if (card.top > th + 10) top = Math.round((card.top - th) / 2);
        else {
          const leftCol = visibleBox(document.querySelector('.end-left'));
          if (leftCol && card.bottom - leftCol.bottom > th + 12) {
            top = Math.round(leftCol.bottom + (card.bottom - leftCol.bottom - th) / 2);
            left = Math.round(leftCol.left + (leftCol.width - tw) / 2);
          } else {
            top = Math.round(vh - th - 8);
          }
        }
      }
    }

    top = clamp(top, 6, vh - th - 6);
    left = clamp(left, 8, vw - tw - 8);
    t.style.top = top + 'px';
    t.style.left = left + 'px';
    t.style.bottom = 'auto';
    t.style.transform = 'none';
  }

  function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    placeToast();
    requestAnimationFrame(placeToast);
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.add('hidden'), 2400);
  }

  function syncSoundIcons() {
    const icon = window.ClashAudio.isMuted() ? '🔇' : '🔊';
    ['btn-sound-title', 'btn-sound-pack', 'btn-sound-battle'].forEach((id) => {
      const el = $(id);
      if (el) el.textContent = icon;
    });
  }

  function updateRotateOverlay() {
    const isMobilePortrait = window.innerHeight > window.innerWidth && window.innerWidth <= 900;
    const shouldShow = isMobilePortrait && !state.allowPortrait;
    $('rotate-overlay').classList.toggle('hidden', !shouldShow);
  }

  function updateTitleStats() {
    state.dateKey = getHalifaxDateKey();
    $('daily-date-label').textContent = formatShortDate(state.dateKey);
    $('stat-daily-streak').textContent = String(state.stats.dailyStreak);
    $('stat-daily-best').textContent = String(state.stats.dailyBest);
    $('stat-free-runs').textContent = String(state.stats.freeRuns);
    $('stat-free-best').textContent = String(state.stats.freeBest);
  }

  function pushCombatLog(text) {
    state.combatLog.push(text);
    if (state.combatLog.length > 3) state.combatLog.shift();
    const el = $('combat-log');
    if (!el) return;
    el.innerHTML = state.combatLog.map((line) => '<div class="log-entry">' + escapeHtml(line) + '</div>').join('');
  }

  /* ==================== PACK ROLLING ==================== */
  function pickUniqueCard(rng, excludeSet, filterFn) {
    let pool = CHICLETS.filter((c) => !excludeSet.has(c.n) && (!filterFn || filterFn(c)));
    if (!pool.length) pool = CHICLETS.filter((c) => !excludeSet.has(c.n));
    const idx = Math.floor(rng() * pool.length);
    const chosen = pool[idx];
    excludeSet.add(chosen.n);
    return chosen;
  }

  function rollOpeningPack(rng) {
    const exclude = new Set();
    const cards = [];
    const highRoll = rng();
    const slot1Filter = highRoll < 0.05
      ? (c) => c.tier === 'Mythic 1/1'
      : highRoll < 0.18
        ? (c) => c.tier === 'Legendary'
        : highRoll < 0.48
          ? (c) => c.tier === 'Epic'
          : (c) => c.tier === 'Rare';
    cards.push(pickUniqueCard(rng, exclude, slot1Filter));
    cards.push(pickUniqueCard(rng, exclude, (c) => Boolean(c.aura || c.companion || c.gag)));
    const fam = getFlavourFamily(cards[0].flavour);
    cards.push(pickUniqueCard(rng, exclude, (c) => getFlavourFamily(c.flavour) === fam || (cards[0].crew !== 'Solo Classic' && c.crew === cards[0].crew)));
    cards.push(pickUniqueCard(rng, exclude));
    cards.push(pickUniqueCard(rng, exclude));
    return cards;
  }

  function rollRewardPack(rng, bossClearedIndex) {
    const exclude = new Set(state.squad.map((c) => c.n));
    const cards = [];
    const guaranteedRarePlus = bossClearedIndex >= 1;
    for (let i = 0; i < 3; i++) {
      const r = rng();
      let filter = null;
      if (guaranteedRarePlus) {
        filter = r < 0.09
          ? (c) => c.tier === 'Mythic 1/1'
          : r < 0.28
            ? (c) => c.tier === 'Legendary'
            : r < 0.62
              ? (c) => c.tier === 'Epic'
              : (c) => c.tier === 'Rare';
      } else {
        filter = r < 0.04
          ? (c) => c.tier === 'Mythic 1/1'
          : r < 0.16
            ? (c) => c.tier === 'Legendary'
            : r < 0.45
              ? (c) => c.tier === 'Epic' || c.tier === 'Rare'
              : null;
      }
      cards.push(pickUniqueCard(rng, exclude, filter));
    }
    return cards;
  }

  /* ==================== CARD RENDERING & LONG-PRESS ==================== */
  function attachImgFallback(imgEl, card) {
    imgEl.addEventListener('error', () => {
      const wrap = imgEl.parentElement;
      if (!wrap) return;
      imgEl.remove();
      const fb = document.createElement('div');
      fb.className = 'card-fallback';
      fb.textContent = '#' + String(card.n).padStart(3, '0');
      wrap.prepend(fb);
    }, { once: true });
  }

  function isSynergyMatch(card) {
    if (MYTHIC_ULTS[card.n] && MYTHIC_ULTS[card.n].forceSynergy) return true;
    if (!state.lastCrew && !state.lastFlavour) return false;
    const sameCrew = state.lastCrew && state.lastCrew !== 'Solo Classic' && card.crew === state.lastCrew;
    const sameFlavour = state.lastFlavour && getFlavourFamily(card.flavour) === state.lastFlavour;
    return Boolean(sameCrew || sameFlavour);
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function attachLongPress(el, card, contextMode) {
    let timer = null;
    let startX = 0;
    let startY = 0;

    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      startX = e.clientX;
      startY = e.clientY;
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        state.holdModalActive = true;
        state.suppressClickUntil = Date.now() + 450;
        openBossImpact(card, { mode: contextMode, holdOpened: true });
      }, 340);
    });

    el.addEventListener('pointermove', (e) => {
      if (!timer) return;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 12) {
        clearTimeout(timer);
        timer = null;
      }
    });

    const cancelTimer = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };
    el.addEventListener('pointerup', cancelTimer);
    el.addEventListener('pointercancel', cancelTimer);
    el.addEventListener('pointerleave', cancelTimer);
  }

  window.addEventListener('pointerup', () => {
    if (state.holdModalActive) {
      state.holdModalActive = false;
      closeInspector();
    }
  });
  window.addEventListener('pointercancel', () => {
    if (state.holdModalActive) {
      state.holdModalActive = false;
      closeInspector();
    }
  });

  function createCardElement(card, opts = {}) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chiclet-card ' + (TIER_CLASS[card.tier] || 'tier-Common');
    if (opts.selected) btn.classList.add('selected');
    if (opts.synergy) btn.classList.add('synergy-ready');
    if (opts.reripTarget) btn.classList.add('rerip-target');
    if (typeof opts.delayMs === 'number') {
      btn.style.animationDelay = opts.delayMs + 'ms';
    }

    const pwr = computeCardPower(card);
    const abils = getCardAbilities(card);
    const pillsHtml = abils.slice(0, 2).map((a) =>
      '<span class="trait-mini-pill ' + a.pillClass + '">' + a.pill + '</span>'
    ).join('');

    btn.innerHTML =
      '<div class="card-art-box">' +
        '<img class="card-art-img" loading="eager" draggable="false" alt="' + escapeHtml(card.name) + '" src="' + cardImageUrl(card.n) + '" />' +
        '<span class="card-pwr-badge">⚔' + pwr + '</span>' +
        '<span class="card-tier-strip">' + escapeHtml(card.tier.replace(' 1/1', '')) + '</span>' +
      '</div>' +
      '<div class="card-info-col">' +
        '<div class="card-name">' + escapeHtml(card.name) + '</div>' +
        '<div class="card-pills-row">' +
          pillsHtml +
          '<span class="pill-id">#' + String(card.n).padStart(3, '0') + '</span>' +
        '</div>' +
        (opts.rewardPick ? '<div class="reward-pick-tag">+ DRAFT</div>' : '') +
        (opts.reripTarget ? '<div class="rerip-swap-tag">🔄 SWAP</div>' : '') +
      '</div>';

    const img = btn.querySelector('img');
    if (img) attachImgFallback(img, card);
    if (opts.longPressMode) {
      attachLongPress(btn, card, opts.longPressMode);
    }
    return btn;
  }

  /* ==================== TACTICAL BOSS IMPACT OVERLAY ==================== */
  function openBossImpact(card, opts = {}) {
    window.ClashAudio.select();
    const isBattle = opts.mode === 'battle' && screens.battle.classList.contains('active');
    const pwr = computeCardPower(card);
    const abils = getCardAbilities(card);
    const ult = MYTHIC_ULTS[card.n];
    const buddyDmg = card.companion ? 16 : 0;
    const ultDmg = ult && ult.bonusDmg ? ult.bonusDmg : 0;

    let impactHtml = '';
    if (isBattle) {
      const boss = currentBoss();
      const syn = isSynergyMatch(card);
      const mult = ult && ult.forceSynergy ? ult.forceSynergy : (syn ? 1.35 : 1);
      const baseHit = Math.round(pwr * mult);
      const totalHit = baseHit + buddyDmg + ultDmg;
      const effectiveShield = (ult && ult.breakShield) ? 0 : state.bossShield;
      const hpDmg = Math.max(0, totalHit - effectiveShield);
      const isKO = hpDmg >= state.bossHp;

      const breakdownParts = ['Base ' + pwr];
      if (syn) breakdownParts.push('Synergy +' + (baseHit - pwr));
      if (buddyDmg) breakdownParts.push('Buddy +' + buddyDmg);
      if (ultDmg) breakdownParts.push('Mythic +' + ultDmg);
      if (effectiveShield > 0) breakdownParts.push('Boss Shield -' + Math.min(effectiveShield, totalHit));

      impactHtml =
        '<div class="boss-impact-box">' +
          '<div class="impact-header-row">' +
            '<span class="impact-label">⚔️ LIVE IMPACT VS ' + escapeHtml(boss.name.toUpperCase()) + '</span>' +
            (isKO ? '<span class="ko-badge">💥 KO HIT!</span>' : '') +
          '</div>' +
          '<div class="impact-dmg-main">' + totalHit + ' Total DMG' + (effectiveShield > 0 ? ' (' + hpDmg + ' to HP)' : '') + '</div>' +
          '<div class="impact-dmg-sub">' + breakdownParts.join(' · ') + '</div>' +
        '</div>';
    } else {
      const synMult = ult && ult.forceSynergy ? ult.forceSynergy : 1.35;
      const synHit = Math.round(pwr * synMult) + buddyDmg + ultDmg;
      const rawHit = pwr + buddyDmg + ultDmg;
      const boss1 = state.bosses[0] ? state.bosses[0].name : 'Half-Baked Chef';
      impactHtml =
        '<div class="boss-impact-box">' +
          '<div class="impact-header-row">' +
            '<span class="impact-label">⚔️ BOSS IMPACT PREVIEW VS ' + escapeHtml(boss1.toUpperCase()) + '</span>' +
          '</div>' +
          '<div class="impact-dmg-main">' + rawHit + ' DMG <span style="color:#ffd166;font-size:16px">(' + synHit + ' w/ Synergy)</span></div>' +
          '<div class="impact-dmg-sub">Base Power ' + pwr + (buddyDmg ? ' · Buddy +16' : '') + (ultDmg ? ' · Mythic +' + ultDmg : '') + ' · +35% w/ matching ' + escapeHtml(getFlavourFamily(card.flavour)) + ' or Crew</div>' +
        '</div>';
    }

    const abilHtml = abils.length
      ? abils.map((a) => '<div class="ability-row">' + a.icon + ' <strong>' + escapeHtml(a.label) + '</strong>: ' + escapeHtml(a.detail) + '</div>').join('')
      : '<div class="ability-row">⚡ <strong>Crew Striker</strong>: Chains +35% Boss DMG with matching Crew or ' + escapeHtml(getFlavourFamily(card.flavour)) + ' Flavour!</div>';

    $('inspect-body').innerHTML =
      '<div class="inspect-grid-wide">' +
        '<div>' +
          '<div class="inspect-top">' +
            '<img class="inspect-img" draggable="false" src="' + cardImageUrl(card.n) + '" alt="' + escapeHtml(card.name) + '" />' +
            '<div>' +
              '<h3 id="inspect-name" class="inspect-title">' + escapeHtml(card.name) + '</h3>' +
              '<div class="inspect-sub">#' + String(card.n).padStart(3, '0') + ' • ' + escapeHtml(card.tier) + ' • Rank #' + card.rank + '/420</div>' +
              '<div class="inspect-sub">Crew: ' + escapeHtml(card.crew) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="inspect-meta-grid">' +
            '<div class="trait-pill"><span>Flavour</span>' + escapeHtml(getFlavourFamily(card.flavour)) + '</div>' +
            '<div class="trait-pill"><span>Finish</span>' + escapeHtml(card.finish) + '</div>' +
            '<div class="trait-pill"><span>Rarity</span>' + card.score + '</div>' +
          '</div>' +
          '<p class="inspect-bio">"' + escapeHtml(card.bio) + '"</p>' +
        '</div>' +
        '<div>' +
          impactHtml +
          '<div class="inspect-abilities">' + abilHtml + '</div>' +
        '</div>' +
      '</div>';

    const img = $('inspect-body').querySelector('img');
    if (img) attachImgFallback(img, card);
    $('inspect-hold-hint').textContent = opts.holdOpened ? 'Release finger to close' : 'Tap outside or ✕ to close';
    $('inspect-modal').classList.remove('hidden');
  }

  function closeInspector() {
    state.holdModalActive = false;
    $('inspect-modal').classList.add('hidden');
  }

  /* ==================== SQUAD SUMMARY & PACK FLOW ==================== */
  function renderPackSummary() {
    const strip = $('pack-summary-strip');
    if (state.packContext !== 'initial') {
      strip.classList.add('hidden');
      return;
    }
    strip.classList.remove('hidden');

    const cards = state.packCards;
    const flavCounts = {};
    const crewCounts = {};
    let shields = 0, buddies = 0, confuses = 0, mythics = 0;

    cards.forEach((c) => {
      const f = getFlavourFamily(c.flavour);
      flavCounts[f] = (flavCounts[f] || 0) + 1;
      if (c.crew && c.crew !== 'Solo Classic') crewCounts[c.crew] = (crewCounts[c.crew] || 0) + 1;
      if (c.aura || /Sparkle|Holo|Chrome|Gold/i.test(c.finish || '')) shields++;
      if (c.companion) buddies++;
      if (c.gag) confuses++;
      if (MYTHIC_ULTS[c.n]) mythics++;
    });

    const hasCombo = Object.values(flavCounts).some((v) => v >= 2) || Object.values(crewCounts).some((v) => v >= 2);
    const chips = [];
    if (hasCombo) chips.push('<span class="combo-chip gold">⚡ Crew Combo Ready!</span>');
    if (mythics) chips.push('<span class="combo-chip violet">🌈 ' + mythics + '× Mythic 1/1</span>');
    if (buddies) chips.push('<span class="combo-chip emerald">🐾 ' + buddies + '× Buddy Strike</span>');
    if (shields) chips.push('<span class="combo-chip cyan">🛡️ ' + shields + '× Shield</span>');
    if (confuses) chips.push('<span class="combo-chip violet">😵 ' + confuses + '× Confuse</span>');
    if (!chips.length) chips.push('<span class="combo-chip gold">⚔️ Balanced Block 420 Squad</span>');

    $('pack-combos-row').innerHTML = chips.join('');
    $('pack-bosses-row').innerHTML =
      '<span>GAUNTLET:</span>' +
      state.bosses.map((b, i) => '<span class="boss-preview-tag">' + (i + 1) + '. ' + escapeHtml(b.name) + '</span>').join('');
  }

  function startNewRun(mode) {
    if (mode === 'bounty') {
      if (!isWalletConnected() || !state.bountyPaid) {
        state.bountyPaid = false;
        openBountyScreen();
        return;
      }
      // Each preview entry covers one Boss Bounty run.
      state.bountyPaid = false;
      state.bountyRetry = true;
    }
    window.ClashAudio.unlock();
    window.ClashAudio.select();
    state.mode = mode;
    state.dateKey = getHalifaxDateKey();
    state.rng = (mode === 'daily' || mode === 'bounty')
      ? mulberry32(hashString('b420-crew-clash-' + state.dateKey))
      : mulberry32((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);

    if (mode === 'free') {
      state.stats.freeRuns += 1;
      saveStats(state.stats);
    }

    state.squad = [];
    state.bosses = createBossLineup(state.rng);
    state.bossIdx = 0;
    state.playerHp = 100;
    state.playerMaxHp = 100;
    state.playerShield = 0;
    state.score = 0;
    state.mvpDamage = {};
    state.reripUsed = false;
    state.reripMode = false;
    state.packContext = 'initial';
    state.packCards = rollOpeningPack(state.rng);

    openPackScreen('initial');
  }

  function openPackScreen(context) {
    state.packContext = context;
    state.reripMode = false;
    $('pack-mode-pill').textContent = state.mode === 'daily'
      ? 'DAILY • ' + formatShortDate(state.dateKey).toUpperCase()
      : state.mode === 'bounty'
        ? 'BOUNTY PREVIEW • ' + formatShortDate(state.dateKey).toUpperCase()
        : 'FREE DRAFT';

    if (context === 'initial') {
      $('pack-heading').textContent = 'Rip Your Squad Pack';
      $('pack-sub').textContent = 'Tap the foil pack to reveal 5 real Stoned Chiclets.';
    } else {
      const rareGuarantee = state.bossIdx >= 2 ? ' (Guaranteed Rare+!)' : '';
      $('pack-heading').textContent = 'Boss KO Reward Pack!';
      $('pack-sub').textContent = 'Rip a 3-card upgrade pack' + rareGuarantee + ' (+30 HP heal).';
    }

    $('btn-foil-pack').classList.remove('ripping');
    $('pack-sealed-stage').classList.remove('hidden');
    $('pack-reveal-stage').classList.add('hidden');
    showScreen('pack');
  }

  function ripPackNow() {
    if ($('btn-foil-pack').classList.contains('ripping')) return;
    window.ClashAudio.unlock();
    window.ClashAudio.packRip();
    $('btn-foil-pack').classList.add('ripping');

    setTimeout(() => {
      $('pack-sealed-stage').classList.add('hidden');
      $('pack-reveal-stage').classList.remove('hidden');
      if (state.packContext === 'initial') {
        $('pack-sub').textContent = 'Hold a Chiclet to inspect it, or re-rip one card.';
      } else {
        $('pack-sub').textContent = 'Tap 1 Chiclet to draft it and heal +30 HP.';
      }
      renderRevealedPack(true);
      placeToast();
      requestAnimationFrame(placeToast);
    }, 390);
  }

  function renderRevealedPack(playAudio = false) {
    const grid = $('pack-cards-grid');
    grid.innerHTML = '';
    const isReward = state.packContext === 'reward';
    grid.classList.toggle('reward-mode', isReward);

    state.packCards.forEach((card, i) => {
      const el = createCardElement(card, {
        delayMs: playAudio ? i * 75 : 0,
        rewardPick: isReward,
        reripTarget: !isReward && state.reripMode,
        longPressMode: 'pack'
      });

      el.addEventListener('click', () => {
        if (Date.now() < state.suppressClickUntil) return;
        if (isReward) {
          state.squad.push(card);
          state.playerHp = Math.min(state.playerMaxHp, state.playerHp + 30);
          window.ClashAudio.synergy();
          showToast('Drafted ' + card.name + ' & healed +30 HP!');
          startBossBattle(state.bossIdx);
        } else if (state.reripMode && !state.reripUsed) {
          const exclude = new Set(state.packCards.map((c) => c.n));
          const replacement = pickUniqueCard(state.rng, exclude);
          state.packCards[i] = replacement;
          state.reripUsed = true;
          state.reripMode = false;
          window.ClashAudio.packRip();
          showToast('Re-Ripped into ' + replacement.name + ' (' + replacement.tier + ')!');
          renderRevealedPack(false);
        } else {
          openBossImpact(card, { mode: 'pack', holdOpened: false });
        }
      });

      grid.appendChild(el);
      if (playAudio) setTimeout(() => window.ClashAudio.cardFlip(i), i * 75);
    });

    const reripBtn = $('btn-rerip');
    if (isReward) {
      $('pack-tip').textContent = 'Hold any Chiclet for Boss Impact • Tap 1 to draft & advance!';
      $('btn-pack-continue').classList.add('hidden');
      reripBtn.classList.add('hidden');
    } else {
      $('btn-pack-continue').classList.remove('hidden');
      $('btn-pack-continue').textContent = 'Enter Gauntlet — Clash! ⚔️';
      reripBtn.classList.remove('hidden');
      reripBtn.disabled = state.reripUsed;
      reripBtn.classList.toggle('active-mode', state.reripMode);
      if (state.reripUsed) {
        reripBtn.textContent = 'Re-Rip Used ✓';
        $('pack-tip').textContent = 'Hold any Chiclet to preview its exact impact against the boss';
      } else if (state.reripMode) {
        reripBtn.textContent = 'Cancel Re-Rip';
        $('pack-tip').textContent = 'Tap any 1 Chiclet above to swap it for a fresh pull!';
      } else {
        reripBtn.textContent = '🔄 Re-Rip 1 Card';
        $('pack-tip').textContent = 'Hold any Chiclet to preview its exact impact against the boss';
      }
    }

    renderPackSummary();
  }

  /* ==================== BATTLE ENGINE ==================== */
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(state.rng() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function drawCards(count) {
    while (state.hand.length < count) {
      if (!state.drawPile.length) {
        if (!state.discardPile.length) break;
        state.drawPile = shuffle(state.discardPile);
        state.discardPile = [];
      }
      state.hand.push(state.drawPile.pop());
    }
  }

  function startBossBattle(idx) {
    state.bossIdx = idx;
    const boss = state.bosses[idx];
    state.bossHp = boss.maxHp;
    state.bossMaxHp = boss.maxHp;
    state.bossShield = 0;
    state.bossWeak = 0;
    state.bossMoveIdx = 0;
    state.playerShield = 0;
    state.lastCrew = null;
    state.lastFlavour = null;
    state.turn = 1;
    state.busy = false;
    state.selectedHandIdx = -1;
    state.combatLog = [];

    state.drawPile = shuffle(state.squad);
    state.discardPile = [];
    state.hand = [];
    drawCards(4);

    $('boss-stage-label').textContent = boss.stageTitle;
    $('boss-name').textContent = boss.name;
    const img = $('boss-img');
    img.src = boss.img;
    img.alt = boss.name;
    $('boss-avatar-wrap').classList.toggle('framed-medallion', Boolean(boss.medallion));
    $('boss-quip').textContent = boss.quips[0];

    const dots = $('stage-pills').querySelectorAll('.stage-dot');
    dots.forEach((d, i) => {
      d.classList.toggle('cleared', i < idx);
      d.classList.toggle('active', i === idx);
    });

    pushCombatLog('⚔️ ' + boss.name + ' stepped up! Hold any card for exact Boss Impact.');
    showScreen('battle');
    renderBattleUI();
  }

  function currentBoss() {
    return state.bosses[state.bossIdx];
  }

  function currentBossMove() {
    const b = currentBoss();
    return b.moves[state.bossMoveIdx % b.moves.length];
  }

  function renderBattleUI() {
    const move = currentBossMove();

    $('battle-score').textContent = String(state.score);
    $('battle-turn-pill').textContent = 'T' + state.turn;

    const bossPct = Math.max(0, (state.bossHp / state.bossMaxHp) * 100);
    $('boss-hp-fill').style.width = bossPct + '%';
    $('boss-hp-trail').style.width = bossPct + '%';
    $('boss-hp-text').textContent = Math.max(0, state.bossHp) + ' / ' + state.bossMaxHp + ' HP';

    const effectiveMoveDmg = state.bossWeak > 0
      ? Math.max(4, Math.round(move.dmg * (1 - state.bossWeak)))
      : move.dmg;
    $('boss-intent-pill').querySelector('.intent-icon').textContent = move.icon;
    $('boss-intent-text').textContent = move.name + ' ' + effectiveMoveDmg + (move.shield ? ' +🛡️' + move.shield : '');

    $('boss-shield-badge').textContent = '🛡️ ' + state.bossShield;
    $('boss-shield-badge').classList.toggle('hidden', state.bossShield <= 0);
    $('boss-weak-badge').textContent = '😵 -' + Math.round(state.bossWeak * 100) + '%';
    $('boss-weak-badge').classList.toggle('hidden', state.bossWeak <= 0);

    const pPct = Math.max(0, (state.playerHp / state.playerMaxHp) * 100);
    $('player-hp-fill').style.width = pPct + '%';
    $('player-hp-text').textContent = Math.max(0, state.playerHp) + ' / ' + state.playerMaxHp;
    $('player-shield-val').textContent = String(state.playerShield);
    $('chain-label').textContent = state.lastFlavour || 'Any';

    const handEl = $('hand-container');
    handEl.innerHTML = '';
    state.hand.forEach((card, idx) => {
      const syn = isSynergyMatch(card);
      const el = createCardElement(card, {
        selected: idx === state.selectedHandIdx,
        synergy: syn,
        longPressMode: 'battle'
      });
      el.addEventListener('click', () => {
        if (Date.now() < state.suppressClickUntil) return;
        onHandCardTap(idx);
      });
      handEl.appendChild(el);
    });

    updateActionStrip();
    placeToast();
  }

  function updateActionStrip() {
    const clashBtn = $('btn-clash');
    const inspectBtn = $('btn-inspect-selected');
    const preview = $('action-preview-text');

    if (state.selectedHandIdx < 0 || !state.hand[state.selectedHandIdx]) {
      preview.innerHTML = 'Tap a Chiclet to select • Hold for Boss Breakdown';
      clashBtn.disabled = true;
      inspectBtn.classList.add('hidden');
      return;
    }

    const card = state.hand[state.selectedHandIdx];
    const pwr = computeCardPower(card);
    const syn = isSynergyMatch(card);
    const ult = MYTHIC_ULTS[card.n];
    const mult = ult && ult.forceSynergy ? ult.forceSynergy : (syn ? 1.35 : 1);
    const calcDmg = Math.round(pwr * mult) + (ult && ult.bonusDmg ? ult.bonusDmg : 0) + (card.companion ? 16 : 0);

    const tags = [];
    if (syn) tags.push('<span class="syn-hl">⚡SYNERGY</span>');
    if (ult) tags.push('<span class="syn-hl">🌈' + escapeHtml(ult.name) + '</span>');
    if (card.aura) tags.push('🛡️+22');
    else if (/Sparkle|Holo|Chrome|Gold/i.test(card.finish || '')) tags.push('🛡️+12');
    if (card.companion) tags.push('🐾+16');
    if (card.gag) tags.push('😵-35%');

    preview.innerHTML =
      '<strong>' + escapeHtml(card.name) + '</strong> • <strong>' + calcDmg + ' DMG</strong>' +
      (tags.length ? ' • ' + tags.join(' ') : '');
    clashBtn.disabled = state.busy;
    inspectBtn.classList.remove('hidden');
  }

  function onHandCardTap(idx) {
    if (state.busy) return;
    window.ClashAudio.unlock();
    if (state.selectedHandIdx === idx) {
      playSelectedCard();
    } else {
      state.selectedHandIdx = idx;
      window.ClashAudio.select();
      renderBattleUI();
    }
  }

  function spawnFx(text, cls, offsetY = 0) {
    const layer = $('fx-layer');
    const el = document.createElement('div');
    el.className = 'fx-pop ' + cls;
    el.textContent = text;
    el.style.top = (46 + offsetY) + '%';
    layer.appendChild(el);
    setTimeout(() => el.remove(), 980);
  }

  function shakeArena() {
    const a = $('boss-arena');
    a.classList.remove('shake');
    void a.offsetWidth;
    a.classList.add('shake');
  }

  function playSelectedCard() {
    if (state.busy || state.selectedHandIdx < 0) return;
    const card = state.hand[state.selectedHandIdx];
    if (!card) return;

    state.busy = true;
    $('btn-clash').disabled = true;

    const pwr = computeCardPower(card);
    const syn = isSynergyMatch(card);
    const ult = MYTHIC_ULTS[card.n];
    const mult = ult && ult.forceSynergy ? ult.forceSynergy : (syn ? 1.35 : 1);

    let totalDmg = Math.round(pwr * mult);
    let shieldGain = 0;
    let buddyDmg = 0;
    let weakenAmt = 0;

    if (card.aura) shieldGain += 22;
    else if (/Sparkle|Holo|Chrome|Gold/i.test(card.finish || '')) shieldGain += 12;
    if (card.companion) buddyDmg = 16;
    if (card.gag) weakenAmt = Math.max(weakenAmt, 0.35);

    if (ult) {
      if (ult.bonusDmg) totalDmg += ult.bonusDmg;
      if (ult.shield) shieldGain += ult.shield;
      if (ult.weaken) weakenAmt = Math.max(weakenAmt, ult.weaken);
      if (ult.heal) {
        state.playerHp = Math.min(state.playerMaxHp, state.playerHp + ult.heal);
        spawnFx('💚 +' + ult.heal + ' HP', 'buddy', 18);
      }
      if (ult.breakShield && state.bossShield > 0) {
        state.bossShield = 0;
        spawnFx('💥 SHIELD SHATTERED!', 'mythic', -24);
      }
    }

    const fullHit = totalDmg + buddyDmg;

    let remaining = fullHit;
    if (state.bossShield > 0) {
      const absorbed = Math.min(state.bossShield, remaining);
      state.bossShield -= absorbed;
      remaining -= absorbed;
    }
    state.bossHp = Math.max(0, state.bossHp - remaining);
    state.playerShield += shieldGain;
    if (weakenAmt > 0) state.bossWeak = Math.max(state.bossWeak, weakenAmt);

    state.mvpDamage[card.n] = (state.mvpDamage[card.n] || 0) + fullHit + shieldGain;
    state.score += fullHit * 10 + (syn ? 120 : 0) + (ult ? 250 : 0);

    pushCombatLog('⚔️ ' + card.name + ' dealt ' + fullHit + ' DMG' + (syn ? ' (⚡Synergy!)' : '') + (shieldGain ? ' +🛡️' + shieldGain : ''));

    if (ult) {
      window.ClashAudio.mythic();
      shakeArena();
      spawnFx('🌈 ' + ult.name.toUpperCase() + '!', 'mythic', -22);
    } else if (syn) {
      window.ClashAudio.synergy();
      window.ClashAudio.bigHit();
      shakeArena();
      spawnFx('⚡ CREW SYNERGY +35%!', 'synergy', -20);
    } else {
      window.ClashAudio.clashHit();
    }

    $('boss-avatar-wrap').classList.add('hit');
    setTimeout(() => $('boss-avatar-wrap').classList.remove('hit'), 260);
    spawnFx('-' + fullHit + '!', 'dmg', 0);

    if (buddyDmg > 0) {
      setTimeout(() => {
        window.ClashAudio.buddy();
        spawnFx('🐾 BUDDY +' + buddyDmg, 'buddy', 16);
      }, 150);
    }
    if (shieldGain > 0) {
      setTimeout(() => {
        window.ClashAudio.shield();
        spawnFx('🛡️ +' + shieldGain + ' SHIELD', 'shield', 28);
      }, 220);
    }
    if (weakenAmt > 0) {
      setTimeout(() => {
        window.ClashAudio.weaken();
        spawnFx('😵 BAKED CONFUSION!', 'weak', -8);
      }, 260);
    }

    state.lastCrew = card.crew;
    state.lastFlavour = getFlavourFamily(card.flavour);

    const [played] = state.hand.splice(state.selectedHandIdx, 1);
    state.discardPile.push(played);
    state.selectedHandIdx = -1;

    const boss = currentBoss();
    $('boss-quip').textContent = boss.quips[(state.turn) % boss.quips.length];
    renderBattleUI();

    if (state.bossHp <= 0) {
      setTimeout(() => handleBossKO(), 540);
      return;
    }

    setTimeout(() => executeBossTurn(), 600);
  }

  function executeBossTurn() {
    const move = currentBossMove();
    const rawDmg = move.dmg;
    const dmg = state.bossWeak > 0 ? Math.max(4, Math.round(rawDmg * (1 - state.bossWeak))) : rawDmg;
    state.bossWeak = 0;

    if (move.shield > 0) {
      state.bossShield += move.shield;
    }

    $('boss-avatar-wrap').classList.add('attack');
    setTimeout(() => $('boss-avatar-wrap').classList.remove('attack'), 280);

    let netDmg = dmg;
    let blocked = 0;
    if (state.playerShield > 0) {
      blocked = Math.min(state.playerShield, netDmg);
      state.playerShield -= blocked;
      netDmg -= blocked;
    }

    state.playerHp = Math.max(0, state.playerHp - netDmg);
    window.ClashAudio.bossHit();
    if (netDmg > 0) {
      shakeArena();
      spawnFx(move.icon + ' -' + netDmg + ' SQUAD HP', 'player-hit', 14);
      pushCombatLog(move.icon + ' ' + currentBoss().name + ' used ' + move.name + ' (-' + netDmg + ' HP)');
    } else {
      spawnFx('🛡️ BLOCKED ' + blocked + '!', 'shield', 14);
      pushCombatLog('🛡️ Glass-Gum Shield blocked ' + move.name + '!');
    }

    state.bossMoveIdx += 1;
    state.turn += 1;

    if (state.playerHp <= 0) {
      renderBattleUI();
      setTimeout(() => finishRun(false), 560);
      return;
    }

    drawCards(4);
    state.busy = false;
    renderBattleUI();
  }

  function handleBossKO() {
    window.ClashAudio.bossKO();
    state.score += 500 + state.bossIdx * 250 + state.playerHp * 4;
    const clearedBossNum = state.bossIdx + 1;
    showToast(currentBoss().name + ' KO\'d! +' + (500 + state.bossIdx * 250) + ' pts');

    if (clearedBossNum >= state.bosses.length) {
      setTimeout(() => finishRun(true), 580);
      return;
    }

    state.bossIdx += 1;
    state.packCards = rollRewardPack(state.rng, clearedBossNum - 1);
    openPackScreen('reward');
  }

  /* ==================== END SCREEN & X SHARE ==================== */
  function finishRun(won) {
    if (state.mode === 'bounty') {
      state.bountyPaid = false;
      state.bountyRetry = true;
    }
    if (won) window.ClashAudio.victory();
    else window.ClashAudio.defeat();

    const bossesDefeated = won ? state.bosses.length : state.bossIdx;

    if (state.mode === 'daily') {
      if (state.score > state.stats.dailyBest) state.stats.dailyBest = state.score;
      if (won && state.stats.lastDailyWin !== state.dateKey) {
        state.stats.dailyStreak += 1;
        state.stats.lastDailyWin = state.dateKey;
      }
    } else if (state.mode === 'free') {
      if (state.score > state.stats.freeBest) state.stats.freeBest = state.score;
    }
    saveStats(state.stats);
    updateTitleStats();

    const badge = $('end-banner-badge');
    badge.textContent = won ? 'BLOCK 420 CHAMPION' : 'COOKED IN THE GAUNTLET';
    badge.classList.toggle('cooked', !won);
    $('end-title').textContent = won ? 'GAUNTLET CLEARED!' : 'SQUAD COOKED!';
    $('end-subtitle').textContent = won
      ? 'Your Stoned Chiclets crew swept all 3 Block 420 bosses.'
      : 'Stopped by ' + currentBoss().name + ' — rip a fresh pack and run it back!';

    $('end-score').textContent = String(state.score);
    $('end-bosses').textContent = bossesDefeated + ' / ' + state.bosses.length;
    const streakLabel = $('end-streak-label');
    if (state.mode === 'daily') {
      if (streakLabel) streakLabel.textContent = 'DAILY STREAK';
      $('end-streak').textContent = state.stats.dailyStreak + ' 🔥';
    } else if (state.mode === 'bounty') {
      if (streakLabel) streakLabel.textContent = 'MODE';
      $('end-streak').textContent = 'BOUNTY';
    } else {
      if (streakLabel) streakLabel.textContent = 'MODE';
      $('end-streak').textContent = 'FREE';
    }

    renderBountyEnd(won);

    let mvpCard = state.squad[0];
    let bestVal = -1;
    state.squad.forEach((c) => {
      const v = state.mvpDamage[c.n] || 0;
      if (v > bestVal) {
        bestVal = v;
        mvpCard = c;
      }
    });

    $('mvp-content').innerHTML =
      '<img class="mvp-thumb" draggable="false" src="' + cardImageUrl(mvpCard.n) + '" alt="' + escapeHtml(mvpCard.name) + '" />' +
      '<div class="mvp-info">' +
        '<h4>' + escapeHtml(mvpCard.name) + ' <span style="color:#ffd166">#' + String(mvpCard.n).padStart(3, '0') + '</span></h4>' +
        '<p>' + escapeHtml(mvpCard.tier) + ' • ' + escapeHtml(mvpCard.crew) + ' • ' + Math.max(0, bestVal) + ' Impact</p>' +
      '</div>';
    const mvpImg = $('mvp-content').querySelector('img');
    if (mvpImg) attachImgFallback(mvpImg, mvpCard);

    const strip = $('end-squad-strip');
    strip.innerHTML = '';
    state.squad.forEach((c) => {
      const div = document.createElement('div');
      div.className = 'mini-squad-chip';
      div.innerHTML =
        '<img draggable="false" src="' + cardImageUrl(c.n) + '" alt="' + escapeHtml(c.name) + '" />' +
        '<span>' + escapeHtml(c.name) + '</span>';
      const im = div.querySelector('img');
      if (im) attachImgFallback(im, c);
      div.addEventListener('click', () => openBossImpact(c, { mode: 'pack', holdOpened: false }));
      strip.appendChild(div);
    });

    state._lastShareText =
      (won ? '🏆 Cleared' : '🔥 Battled') + ' Block 420 Crew Clash (' +
      (state.mode === 'daily' ? 'Daily ' + formatShortDate(state.dateKey) : state.mode === 'bounty' ? 'Boss Bounty Preview ' + formatShortDate(state.dateKey) : 'Free Draft') + ')!\n' +
      '⚔️ Score: ' + state.score + ' | Bosses: ' + bossesDefeated + '/3\n' +
      '⭐ MVP: ' + mvpCard.name + ' (#' + String(mvpCard.n).padStart(3, '0') + ', ' + mvpCard.tier + ')\n' +
      'Rip your own @Stonedchiclets squad: ' + LIVE_URL;

    showScreen('end');
  }

  function shareOnX() {
    const text = state._lastShareText || ('Playing Block 420 Crew Clash! ' + LIVE_URL);
    const url = 'https://x.com/intent/tweet?text=' + encodeURIComponent(text);
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => showToast('Result copied for X!')).catch(() => {});
    }
  }


  /* ==================== BOSS BOUNTY (real wallet connect; payment and mint are preview only) ==================== */
  const WALLET_NAMES = ['Phantom', 'Solflare', 'Backpack'];
  const WALLET_STD = [];
  const bountyWalletState = {
    connecting: false,
    kind: null,
    name: '',
    address: '',
    provider: null,
    std: null,
    message: '',
    openFor: null
  };

  function registerWalletStandard() {
    function onRegister() {
      [].slice.call(arguments).forEach((w) => {
        if (w && typeof w === 'object' && WALLET_STD.indexOf(w) < 0) WALLET_STD.push(w);
      });
      return function () {};
    }
    const api = Object.freeze({ register: onRegister });
    try {
      window.addEventListener('wallet-standard:register-wallet', (e) => {
        try { if (e && typeof e.detail === 'function') e.detail(api); } catch (x) {}
      });
      window.dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: api }));
    } catch (e) {}
  }

  function allowedWalletName(n) {
    const s = String(n || '').toLowerCase();
    return WALLET_NAMES.filter((a) => s === a.toLowerCase() || s.indexOf(a.toLowerCase()) === 0)[0] || null;
  }

  function stdWalletOk(w) {
    try {
      const f = w.features || {};
      return (w.chains || []).some((c) => c === 'solana:mainnet') &&
        f['standard:connect'] && typeof f['standard:connect'].connect === 'function';
    } catch (e) { return false; }
  }

  function walletList() {
    const out = [];
    const have = {};
    WALLET_STD.forEach((w) => {
      const nm = allowedWalletName(w.name);
      if (nm && !have[nm] && stdWalletOk(w)) { have[nm] = 1; out.push({ kind: nm.toLowerCase(), name: nm, std: w }); }
    });
    try { const ph = window.phantom && window.phantom.solana; if (!have.Phantom && ph && ph.isPhantom) out.push({ kind: 'phantom', name: 'Phantom', p: ph }); } catch (e) {}
    try { const sf = window.solflare; if (!have.Solflare && sf && sf.isSolflare) out.push({ kind: 'solflare', name: 'Solflare', p: sf }); } catch (e) {}
    try { const bp = window.backpack; if (!have.Backpack && bp && bp.isBackpack) out.push({ kind: 'backpack', name: 'Backpack', p: bp }); } catch (e) {}
    return out;
  }

  function isMobileBrowser() {
    return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  }

  function fromWalletDeepLink() {
    try { return new URLSearchParams(location.search).get('wallet') === '1'; } catch (e) { return false; }
  }

  function walletDeepLink(base) {
    const u = new URL(location.href);
    u.hash = '';
    u.searchParams.delete('fresh');
    u.searchParams.set('wallet', '1');
    return base + encodeURIComponent(u.href) + '?ref=' + encodeURIComponent(location.origin);
  }

  function shortWalletAddress(pk) {
    return pk && pk.length > 12 ? pk.slice(0, 4) + '…' + pk.slice(-4) : (pk || '');
  }

  function walletRejected(e) {
    const c = e && (e.code || (e.error && e.error.code));
    return c === 4001 || /reject|denied|cancel|declin/i.test(String((e && (e.message || e)) || ''));
  }

  function keyToString(pk) {
    if (!pk) return '';
    if (typeof pk === 'string') return pk;
    if (typeof pk.toBase58 === 'function') return pk.toBase58();
    return String(pk.toString ? pk.toString() : pk);
  }

  function isWalletConnected() {
    return Boolean(bountyWalletState.address);
  }

  function clearWalletConnection() {
    bountyWalletState.kind = null;
    bountyWalletState.name = '';
    bountyWalletState.address = '';
    bountyWalletState.provider = null;
    bountyWalletState.std = null;
    state.bountyWallet = '';
    state.bountyPaid = false;
  }

  function listenWallet(x) {
    const p = x.p;
    if (!p || typeof p.on !== 'function') return;
    try {
      p.on('disconnect', () => {
        if (bountyWalletState.provider !== p) return;
        clearWalletConnection();
        bountyWalletState.message = 'Wallet disconnected.';
        renderBountySetup();
      });
    } catch (e) {}
    try {
      p.on('accountChanged', (pk) => {
        if (bountyWalletState.provider !== p) return;
        const k = keyToString(pk);
        if (!k) {
          clearWalletConnection();
          bountyWalletState.message = 'Wallet disconnected.';
        } else {
          bountyWalletState.address = k;
          state.bountyWallet = bountyWalletState.name;
        }
        renderBountySetup();
      });
    } catch (e) {}
  }

  function connectBountyWallet(x, fromDeep) {
    if (bountyWalletState.connecting) return Promise.resolve();
    if (isWalletConnected()) {
      if (bountyWalletState.kind === x.kind) return Promise.resolve();
      // Switching wallets: drop the current one first.
      disconnectBountyWallet(true, true);
    }
    bountyWalletState.connecting = true;
    bountyWalletState.message = 'Approve the connection in ' + x.name + '…';
    bountyWalletState.openFor = null;
    renderBountySetup();

    const done = (pk) => {
      const k = keyToString(pk);
      if (!k) throw new Error('no public key');
      bountyWalletState.connecting = false;
      bountyWalletState.kind = x.kind;
      bountyWalletState.name = x.name;
      bountyWalletState.address = k;
      bountyWalletState.provider = x.p || null;
      bountyWalletState.std = x.std || null;
      state.bountyWallet = x.name;
      bountyWalletState.message = '';
      listenWallet(x);
      window.ClashAudio.select();
      renderBountySetup();
    };
    const fail = (e) => {
      bountyWalletState.connecting = false;
      clearWalletConnection();
      bountyWalletState.message = walletRejected(e)
        ? 'Connection cancelled in ' + x.name + '. No wallet is connected.'
        : 'Could not connect ' + x.name + '. No wallet is connected. Try again.';
      renderBountySetup();
    };

    let r;
    if (x.std) {
      try { r = x.std.features['standard:connect'].connect(); } catch (e) { fail(e); return Promise.resolve(); }
      return Promise.resolve(r).then((res) => {
        const accs = (res && res.accounts) || x.std.accounts || [];
        const acc = accs.filter((a) => a && (!a.chains || a.chains.indexOf('solana:mainnet') >= 0))[0] || accs[0];
        done(acc && acc.address);
      }).catch(fail);
    }
    try { r = x.p.connect(); } catch (e) { fail(e); return Promise.resolve(); }
    return Promise.resolve(r).then((res) => { done((res && res.publicKey) || x.p.publicKey); }).catch(fail);
  }

  function disconnectBountyWallet(silent) {
    const p = bountyWalletState.provider;
    const sw = bountyWalletState.std;
    const wasPaid = state.bountyPaid;
    clearWalletConnection();
    bountyWalletState.connecting = false;
    bountyWalletState.openFor = null;
    if (!silent) {
      bountyWalletState.message = 'Disconnected.' + (wasPaid ? ' The preview entry was reset.' : '');
      window.ClashAudio.select();
    }
    renderBountySetup();
    if (sw) { try { const dc = sw.features['standard:disconnect']; if (dc && typeof dc.disconnect === 'function') Promise.resolve(dc.disconnect()).catch(() => {}); } catch (e) {} }
    if (p && typeof p.disconnect === 'function') { try { Promise.resolve(p.disconnect()).catch(() => {}); } catch (e) {} }
  }

  function renderOpenInWallet(container, tappedName) {
    container.textContent = '';
    const intro = document.createElement('p');
    intro.className = 'bounty-open-intro';
    intro.textContent = 'On a phone, wallets connect inside their own app. Open this page in your wallet app to connect:';
    container.appendChild(intro);
    [['Solflare', 'https://solflare.com/ul/v1/browse/'], ['Phantom', 'https://phantom.app/ul/browse/']].forEach(([name, base]) => {
      const a = document.createElement('a');
      a.className = 'bounty-open-link' + (tappedName === name ? ' highlight' : '');
      a.href = walletDeepLink(base);
      a.rel = 'noopener noreferrer';
      a.textContent = 'Open in ' + name;
      a.setAttribute('data-wallet-open', name);
      container.appendChild(a);
    });
    const bp = document.createElement('p');
    bp.className = 'bounty-open-note';
    bp.textContent = 'Backpack has no reliable link to open a page inside its app. Use the Backpack extension on desktop instead.';
    container.appendChild(bp);
  }

  function renderBountySetup() {
    const connected = isWalletConnected();
    $('bounty-retry-note').classList.toggle('hidden', !state.bountyRetry);
    screens.bounty.classList.toggle('bounty-retry', state.bountyRetry);
    const name = bountyWalletState.name;
    document.querySelectorAll('.wallet-btn').forEach((btn) => {
      const sel = connected && btn.getAttribute('data-wallet') === name;
      btn.classList.toggle('selected', sel);
      btn.setAttribute('aria-pressed', sel ? 'true' : 'false');
      btn.disabled = bountyWalletState.connecting;
    });

    const connBox = $('bounty-wallet-connected');
    connBox.classList.toggle('hidden', !connected);
    $('bounty-wallet-connected-label').textContent = connected
      ? 'Connected: ' + name + ' · ' + shortWalletAddress(bountyWalletState.address)
      : '';

    const openBox = $('bounty-wallet-open');
    const showOpen = !connected && Boolean(bountyWalletState.openFor);
    openBox.classList.toggle('hidden', !showOpen);
    if (showOpen) renderOpenInWallet(openBox, bountyWalletState.openFor === 'any' ? null : bountyWalletState.openFor);

    const status = $('bounty-wallet-status');
    if (showOpen && !bountyWalletState.message) {
      status.textContent = '';
    } else if (showOpen && bountyWalletState.openFor !== 'any' && /not available in this phone browser/.test(bountyWalletState.message)) {
      status.textContent = 'No wallet is connected.';
    } else if (bountyWalletState.message) {
      status.textContent = bountyWalletState.message;
    } else if (connected) {
      status.textContent = 'Connected to ' + name + '. Only your public address is shared. Payment and the mint are still a preview.';
    } else {
      status.textContent = 'Tap Phantom, Solflare, or Backpack to connect. Only your public address is shared.';
    }

    const payBtn = $('btn-bounty-pay');
    payBtn.disabled = !connected || state.bountyPaid;
    payBtn.textContent = state.bountyPaid ? 'Preview Entry Paid ✓' : 'Preview Pay — 0.042 SOL + network fee';
    payBtn.classList.toggle('paid', state.bountyPaid);
    $('bounty-pay-status').textContent = state.bountyPaid
      ? 'Entry marked as paid for this preview only. No SOL was sent.'
      : connected
        ? 'Marks the entry as paid for this preview only. No transaction is sent.'
        : 'Connect a wallet first. No transaction is sent.';

    $('btn-bounty-start').disabled = !(connected && state.bountyPaid);
    $('bounty-step-wallet').classList.toggle('done', connected);
    $('bounty-step-pay').classList.toggle('done', state.bountyPaid);
  }

  function openBountyScreen() {
    window.ClashAudio.unlock();
    window.ClashAudio.select();
    if (!isWalletConnected() && !bountyWalletState.openFor && isMobileBrowser() && !walletList().length) {
      bountyWalletState.openFor = 'any';
    }
    renderBountySetup();
    showScreen('bounty');
    screens.bounty.scrollTop = 0;
  }

  function chooseBountyWallet(name) {
    if (bountyWalletState.connecting) return;
    window.ClashAudio.select();
    const hit = walletList().filter((x) => x.name === name)[0];
    if (hit) {
      connectBountyWallet(hit, false);
      return;
    }
    if (isWalletConnected()) {
      bountyWalletState.message = name + ' is not available in this browser. You are still connected to ' + bountyWalletState.name + '.';
      renderBountySetup();
      return;
    }
    if (isMobileBrowser()) {
      bountyWalletState.openFor = name;
      bountyWalletState.message = name === 'Backpack'
        ? 'Backpack is not available in this phone browser, and Backpack has no reliable link to open a page inside its app. No wallet is connected.'
        : name + ' is not available in this phone browser. Open this page in the ' + name + ' app to connect. No wallet is connected.';
    } else {
      bountyWalletState.openFor = null;
      bountyWalletState.message = 'The ' + name + ' wallet extension is not installed in this browser. Install the ' + name + ' extension, then reload this page. No wallet is connected.';
    }
    renderBountySetup();
  }

  function autoConnectFromDeepLink() {
    if (!fromWalletDeepLink()) return;
    try {
      const u = new URL(location.href);
      u.searchParams.delete('wallet');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}
    showScreen('bounty');
    let tries = 0;
    (function look() {
      if (isWalletConnected() || bountyWalletState.connecting) return;
      const list = walletList();
      if (list.length) {
        bountyWalletState.openFor = null;
        connectBountyWallet(list[0], true);
        return;
      }
      if (++tries < 15) { setTimeout(look, 200); return; }
      bountyWalletState.message = 'No wallet was found in this browser, so nothing is connected. Open this page inside the Phantom or Solflare app.';
      if (isMobileBrowser()) bountyWalletState.openFor = 'any';
      renderBountySetup();
    })();
  }

  function previewPayBounty() {
    if (!isWalletConnected() || state.bountyPaid) return;
    window.ClashAudio.select();
    state.bountyPaid = true;
    renderBountySetup();
  }

  function bountyPrizeText() {
    return 'The free mint goes only to the top score of the day among wallets that beat all 3 bosses, and the earlier finish wins a tie. The day\'s free mint will only be awarded when that day\'s Boss Bounty entries add up to at least 0.35 SOL (9 paid tries at 0.042 SOL each). The heavily discounted mint at 0.175 SOL (half of 0.35 SOL) goes only to the next 3 scores of the day among wallets that beat all 3 bosses. If there are fewer than 9 paid tries that day, no free mint goes out, and the top score gets the heavily discounted mint at 0.175 SOL instead. Other wallets that beat all 3 bosses do not get a discount. One claim per wallet per day. Your connected wallet' +
      (isWalletConnected() ? ' (' + bountyWalletState.name + ' ' + shortWalletAddress(bountyWalletState.address) + ')' : '') +
      ' would be checked for this. This is a preview, so nothing is sent.';
  }

  function renderBountyEnd(won) {
    const box = $('bounty-end-box');
    const isBounty = state.mode === 'bounty';
    state.bountyCollected = false;
    box.classList.toggle('hidden', !isBounty);
    screens.end.classList.toggle('bounty-end', isBounty);
    $('bounty-win-block').classList.toggle('hidden', !(isBounty && won));
    $('bounty-loss-note').classList.toggle('hidden', !(isBounty && !won));
    const collectBtn = $('btn-bounty-collect');
    collectBtn.disabled = false;
    collectBtn.textContent = 'Collect 🎁';
    const result = $('bounty-collect-result');
    result.textContent = bountyPrizeText();
    result.classList.add('hidden');
  }

  function collectBountyPreview() {
    if (state.mode !== 'bounty') return;
    window.ClashAudio.select();
    state.bountyCollected = true;
    const collectBtn = $('btn-bounty-collect');
    collectBtn.disabled = true;
    collectBtn.textContent = 'Collected (Preview) ✓';
    const result = $('bounty-collect-result');
    result.textContent = bountyPrizeText();
    result.classList.remove('hidden');
  }

  /* ==================== WIRE EVENTS ==================== */
  function init() {
    syncSoundIcons();
    updateTitleStats();
    updateRotateOverlay();

    window.addEventListener('resize', () => { updateRotateOverlay(); placeToast(); });
    window.addEventListener('orientationchange', updateRotateOverlay);
    $('btn-portrait-anyway').addEventListener('click', () => {
      state.allowPortrait = true;
      updateRotateOverlay();
    });

    ['btn-sound-title', 'btn-sound-pack', 'btn-sound-battle'].forEach((id) => {
      const el = $(id);
      if (el) el.addEventListener('click', () => {
        window.ClashAudio.toggleMute();
        syncSoundIcons();
      });
    });

    $('btn-daily').addEventListener('click', () => startNewRun('daily'));
    $('btn-free').addEventListener('click', () => startNewRun('free'));
    $('btn-bounty').addEventListener('click', openBountyScreen);
    $('btn-bounty-home').addEventListener('click', () => {
      updateTitleStats();
      showScreen('title');
    });
    document.querySelectorAll('.wallet-btn').forEach((btn) => {
      btn.addEventListener('click', () => chooseBountyWallet(btn.getAttribute('data-wallet')));
    });
    $('btn-bounty-disconnect').addEventListener('click', () => disconnectBountyWallet(false));
    $('btn-bounty-pay').addEventListener('click', previewPayBounty);
    $('btn-bounty-start').addEventListener('click', () => {
      if (!state.bountyPaid) return;
      startNewRun('bounty');
    });
    $('btn-bounty-collect').addEventListener('click', collectBountyPreview);
    $('btn-foil-pack').addEventListener('click', ripPackNow);
    $('btn-rerip').addEventListener('click', () => {
      if (state.reripUsed) return;
      window.ClashAudio.select();
      state.reripMode = !state.reripMode;
      renderRevealedPack(false);
    });
    $('btn-pack-continue').addEventListener('click', () => {
      window.ClashAudio.select();
      state.reripMode = false;
      state.squad = state.packCards.slice();
      startBossBattle(0);
    });

    $('btn-pack-home').addEventListener('click', () => {
      updateTitleStats();
      showScreen('title');
    });
    $('btn-battle-home').addEventListener('click', () => {
      updateTitleStats();
      showScreen('title');
    });
    $('btn-end-home').addEventListener('click', () => {
      updateTitleStats();
      showScreen('title');
    });

    $('btn-clash').addEventListener('click', playSelectedCard);
    $('btn-inspect-selected').addEventListener('click', () => {
      if (state.selectedHandIdx >= 0 && state.hand[state.selectedHandIdx]) {
        openBossImpact(state.hand[state.selectedHandIdx], { mode: 'battle', holdOpened: false });
      }
    });

    $('btn-share-x').addEventListener('click', shareOnX);
    $('btn-play-again').addEventListener('click', () => {
      if (state.mode === 'bounty') {
        openBountyScreen();
        return;
      }
      startNewRun(state.mode);
    });

    $('btn-close-inspect').addEventListener('click', closeInspector);
    $('btn-faq-title').addEventListener('click', () => {
      window.ClashAudio.select();
      $('faq-modal').classList.remove('hidden');
    });
    const closeFaq = () => $('faq-modal').classList.add('hidden');
    $('btn-close-faq').addEventListener('click', closeFaq);
    $('btn-faq-done').addEventListener('click', closeFaq);
    $('faq-backdrop').addEventListener('click', closeFaq);

    $('inspect-backdrop').addEventListener('click', closeInspector);
  }

  registerWalletStandard();
  init();
  autoConnectFromDeepLink();
})();
