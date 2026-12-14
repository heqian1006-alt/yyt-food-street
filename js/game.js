/* =========================================================
   袁岳庭美食街 · 核心单机游戏引擎
   纯本地存档 · 零充值 · 手机/电脑触控拖拽支持
   ========================================================= */
(() => {
  const DATA = window.GAME_DATA;
  const SOUND = window.SOUND;
  const SAVE_KEY = 'yuanyueting_food_street_save_v1';

  const TOTAL_CELLS = DATA.BOARD_COLS * DATA.BOARD_ROWS;
  const BASKET_SIZE = 4;

  let state = null;
  let selectedCell = null;
  let currentTab = 'kitchen';
  let activeShopModalId = null;
  let toastTimer = null;
  let feverTimer = null;
  let lastPopCell = -1;

  // 拖拽状态
  const drag = {
    active: false,
    pointerId: null,
    fromIdx: -1,
    startX: 0,
    startY: 0,
    moved: false,
    overCell: -1,
    overCook: null,
  };

  // DOM 缓存
  const els = {};

  function createFreshState() {
    const board = new Array(TOTAL_CELLS).fill(null);

    // 初始发射器（面点篮 + 烧烤盒）
    board[0] = { itemId: 'gen_dimsum' };
    board[1] = { itemId: 'gen_bbq' };

    // 初始可直接合成的开局食材（立刻体验合并爽感）
    board[7] = { itemId: 'dimsum_1' };
    board[8] = { itemId: 'dimsum_1' };
    board[13] = { itemId: 'bbq_1' };
    board[14] = { itemId: 'bbq_1' };
    board[19] = { itemId: 'dimsum_2' };

    // 4 个丝带礼盒锁定格（拖入相同食材立刻拆开升级！）
    board[26] = { itemId: 'dimsum_2', locked: true };
    board[27] = { itemId: 'bbq_2', locked: true };
    board[32] = { itemId: 'dimsum_3', locked: true };
    board[33] = { itemId: 'bbq_3', locked: true };

    const fresh = {
      welcomed: false,
      day: 1,
      ordersCompleted: 0,
      coins: 50,
      energy: DATA.MAX_ENERGY,
      lastEnergyTs: Date.now(),
      infiniteEnergy: false,
      muted: false,
      feverCharge: 0,
      feverEndTs: 0,
      board,
      basket: [],
      unlockedChains: ['dimsum', 'bbq'],
      cookStations: {
        cook_steamer: { unlocked: true, busy: false, startedAt: 0, durationMs: 5000, ready: false },
        cook_skillet: { unlocked: false, busy: false, startedAt: 0, durationMs: 6000, ready: false },
        cook_blender: { unlocked: false, busy: false, startedAt: 0, durationMs: 5000, ready: false },
      },
      shopLevels: {
        shop_dimsum: 0,
        shop_bbq: 0,
        shop_drink: 0,
        shop_dessert: 0,
      },
      discovered: {
        dimsum_1: 'claimed',
        dimsum_2: 'claimed',
        bbq_1: 'claimed',
      },
      orders: [],
      finaleShown: false,
      tutorialStep: 0, // 0:点发射器 1:合成 2:上菜 3:完成
    };

    // 生成首批超友好开局订单
    fresh.orders = [
      makeOrder(fresh, 0, [{ itemId: 'dimsum_2' }], 28),
      makeOrder(fresh, 1, [{ itemId: 'bbq_2' }], 32),
      makeOrder(fresh, 2, [{ itemId: 'dimsum_3' }], 48),
    ];

    return fresh;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createFreshState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.board) || parsed.board.length !== TOTAL_CELLS) {
        return createFreshState();
      }
      // 补齐可能新增字段
      parsed.basket = Array.isArray(parsed.basket) ? parsed.basket : [];
      parsed.discovered = parsed.discovered || {};
      parsed.shopLevels = Object.assign(
        { shop_dimsum: 0, shop_bbq: 0, shop_drink: 0, shop_dessert: 0 },
        parsed.shopLevels || {}
      );
      parsed.unlockedChains = parsed.unlockedChains || ['dimsum', 'bbq'];
      parsed.cookStations = Object.assign(
        {
          cook_steamer: { unlocked: true, busy: false, startedAt: 0, durationMs: 5000, ready: false },
          cook_skillet: { unlocked: false, busy: false, startedAt: 0, durationMs: 6000, ready: false },
          cook_blender: { unlocked: false, busy: false, startedAt: 0, durationMs: 5000, ready: false },
        },
        parsed.cookStations || {}
      );
      if (!Array.isArray(parsed.orders) || parsed.orders.length === 0) {
        parsed.orders = [generateSmartOrder(parsed, 0), generateSmartOrder(parsed, 1), generateSmartOrder(parsed, 2)];
      }
      return parsed;
    } catch (e) {
      return createFreshState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (e) {
      // 忽略隐私模式存储异常
    }
  }

  function getCoinMultiplier() {
    let mult = 1.0;
    if (state.shopLevels.shop_dimsum >= 2) mult += 0.1;
    if (state.shopLevels.shop_dimsum >= 3) mult += 0.15;
    if (state.shopLevels.shop_bbq >= 2) mult += 0.1;
    if (state.shopLevels.shop_drink >= 3) mult += 0.15;
    if (state.shopLevels.shop_dessert >= 2) mult += 0.2;
    return mult;
  }

  function getTotalStars() {
    return Object.values(state.shopLevels).reduce((a, b) => a + b, 0);
  }

  function isFeverActive() {
    return state.feverEndTs > Date.now();
  }

  function makeOrder(st, slotSeed, reqs, baseReward) {
    const customers = DATA.CATS.customers;
    const cat = customers[(st.ordersCompleted + slotSeed + Math.floor(Math.random() * customers.length)) % customers.length];
    return {
      id: 'ord_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      catId: cat.id,
      reqs, // [{ itemId }]
      reward: Math.round(baseReward * (st === state ? getCoinMultiplier() : 1)),
    };
  }

  function generateSmartOrder(st, slotIdx = 0) {
    const chains = st.unlockedChains;
    const day = st.day;
    const pickChain = () => chains[Math.floor(Math.random() * chains.length)];

    // 随天数平滑增加菜品等级，同时保证单人解压不卡壳
    const maxLv = Math.min(6, day <= 1 ? 3 : day <= 2 ? 4 : day <= 4 ? 5 : 6);
    const minLv = day <= 1 ? 2 : 2;
    const randLv = () => minLv + Math.floor(Math.random() * (maxLv - minLv + 1));

    const reqs = [];
    let baseReward = 0;

    // 30% 概率在已解锁烹饪槽时请求招牌精烹菜
    const unlockedSigs = [];
    Object.values(DATA.CHAINS).forEach((ch) => {
      if (st.unlockedChains.includes(ch.id) && st.cookStations[ch.cookStation.id]?.unlocked) {
        unlockedSigs.push(ch.signature.id);
      }
    });

    if (unlockedSigs.length > 0 && Math.random() < 0.34 && st.ordersCompleted >= 2) {
      const sigId = unlockedSigs[Math.floor(Math.random() * unlockedSigs.length)];
      reqs.push({ itemId: sigId });
      baseReward += 68;
      if (day >= 2 && Math.random() < 0.55) {
        const ch = pickChain();
        const lv = Math.min(3, randLv());
        const itemId = `${ch}_${lv}`;
        reqs.push({ itemId });
        baseReward += lv * 15;
      }
    } else {
      const count = day >= 2 && Math.random() < 0.62 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const ch = pickChain();
        const lv = count === 2 ? Math.min(4, randLv()) : randLv();
        const itemId = `${ch}_${lv}`;
        reqs.push({ itemId });
        baseReward += [0, 10, 24, 45, 76, 125, 210][lv] || 40;
      }
    }

    return makeOrder(st, slotIdx, reqs, baseReward);
  }

  /* ================= 渲染逻辑 ================= */
  function cacheDom() {
    els.hudDay = document.getElementById('hud-day');
    els.hudStars = document.getElementById('hud-stars');
    els.hudEnergy = document.getElementById('hud-energy');
    els.hudEnergyTimer = document.getElementById('hud-energy-timer');
    els.hudCoins = document.getElementById('hud-coins');
    els.hudCoinsWrap = document.getElementById('hud-coins-wrap');
    els.btnSound = document.getElementById('btn-sound');
    els.chefToast = document.getElementById('chef-toast');
    els.chefToastText = document.getElementById('chef-toast-text');

    els.ordersList = document.getElementById('orders-list');
    els.feverBox = document.getElementById('fever-box');
    els.feverTitle = document.getElementById('fever-title');
    els.feverCount = document.getElementById('fever-count');
    els.feverFill = document.getElementById('fever-fill');
    els.feverSub = document.getElementById('fever-sub');
    els.cookStations = document.getElementById('cook-stations');
    els.board = document.getElementById('merge-board');
    els.inspectorContent = document.getElementById('inspector-content');
    els.inspectorActions = document.getElementById('inspector-actions');
    els.basketDrawer = document.getElementById('basket-drawer');
    els.basketSlots = document.getElementById('basket-slots');
    els.basketCount = document.getElementById('basket-count');

    els.shopsLayer = document.getElementById('shops-layer');
    els.streetProgFill = document.getElementById('street-prog-fill');
    els.streetProgText = document.getElementById('street-prog-text');
    els.streetChefBubble = document.getElementById('street-chef-bubble');

    els.badgeStreet = document.getElementById('badge-street');
    els.badgeBook = document.getElementById('badge-book');
    els.dragGhost = document.getElementById('drag-ghost');
    els.fxLayer = document.getElementById('fx-layer');

    els.toggleInfinite = document.getElementById('toggle-infinite-energy');
  }

  function showChefToast(text, duration = 3200) {
    els.chefToastText.textContent = text;
    els.chefToast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.chefToast.hidden = true;
    }, duration);
  }

  function renderAll() {
    renderHud();
    renderOrders();
    renderFever();
    renderCookStations();
    renderBoard();
    renderInspector();
    renderBasket();
    if (currentTab === 'street') renderStreet();
    renderBadges();
  }

  function renderHud() {
    const stars = getTotalStars();
    els.hudDay.textContent = `第 ${state.day} 天`;
    els.hudStars.textContent = `⭐ ${stars}/12`;
    els.hudCoins.textContent = state.coins;
    els.btnSound.textContent = state.muted ? '🔇' : '🔊';

    if (state.infiniteEnergy) {
      els.hudEnergy.textContent = '∞ 无限';
      els.hudEnergyTimer.textContent = '妹妹畅玩中';
    } else {
      els.hudEnergy.textContent = `${state.energy}/${DATA.MAX_ENERGY}`;
      if (state.energy >= DATA.MAX_ENERGY) {
        els.hudEnergyTimer.textContent = '精力满满';
      } else {
        const elapsed = Math.floor((Date.now() - state.lastEnergyTs) / 1000);
        const rem = Math.max(1, DATA.ENERGY_RECOVER_SEC - (elapsed % DATA.ENERGY_RECOVER_SEC));
        els.hudEnergyTimer.textContent = `${rem}s +1`;
      }
    }
    els.toggleInfinite.checked = !!state.infiniteEnergy;
  }

  // 统计棋盘上可用（未锁定）的各类物品数量
  function getBoardItemCounts() {
    const counts = {};
    state.board.forEach((cell) => {
      if (cell && !cell.locked) {
        counts[cell.itemId] = (counts[cell.itemId] || 0) + 1;
      }
    });
    return counts;
  }

  function canFulfillOrder(order, counts) {
    const needed = {};
    for (const r of order.reqs) {
      needed[r.itemId] = (needed[r.itemId] || 0) + 1;
    }
    return Object.entries(needed).every(([id, cnt]) => (counts[id] || 0) >= cnt);
  }

  function getOrderNeededItemSet() {
    const set = new Set();
    state.orders.forEach((o) => o.reqs.forEach((r) => set.add(r.itemId)));
    return set;
  }

  function renderOrders() {
    const counts = getBoardItemCounts();
    els.ordersList.innerHTML = '';

    state.orders.forEach((order, idx) => {
      const cat = DATA.CATS.customers.find((c) => c.id === order.catId) || DATA.CATS.customers[0];
      const ready = canFulfillOrder(order, counts);

      // 逐个判断勾选状态（处理同一订单需要2个相同物品的情况）
      const tempCounts = { ...counts };
      const reqHtml = order.reqs
        .map((r) => {
          const item = DATA.ITEMS_BY_ID[r.itemId];
          const has = (tempCounts[r.itemId] || 0) > 0;
          if (has) tempCounts[r.itemId]--;
          return `
            <div class="order-req-slot ${has ? 'has-item' : ''}" title="${item ? item.name : ''}">
              <img src="${item.img}" alt="${item.name}" />
              ${has ? '<span class="req-check">✓</span>' : ''}
            </div>
          `;
        })
        .join('');

      const card = document.createElement('div');
      card.className = `order-card ${ready ? 'ready' : ''}`;
      card.dataset.orderIndex = idx;
      card.innerHTML = `
        <div class="order-cat-row">
          <img src="${cat.img}" alt="${cat.name}" class="order-avatar" />
          <div class="order-cat-meta">
            <div class="order-cat-name">${cat.name}</div>
            <div class="order-reward-mini">+🪙${order.reward}</div>
          </div>
        </div>
        <div class="order-reqs">${reqHtml}</div>
        <button class="order-serve-btn" type="button">${ready ? '上菜！' : '制作中'}</button>
      `;

      card.addEventListener('click', () => {
        if (ready) {
          serveOrder(idx, card);
        } else {
          SOUND.click();
          const wantNames = order.reqs.map((r) => DATA.ITEMS_BY_ID[r.itemId]?.name).join(' + ');
          showChefToast(`${cat.name}想吃【${wantNames}】，快去合成吧喵～`, 2600);
        }
      });

      els.ordersList.appendChild(card);
    });
  }

  function renderFever() {
    const active = isFeverActive();
    els.feverBox.classList.toggle('active', active);
    els.board.classList.toggle('fever-mode', active);

    if (active) {
      const rem = Math.max(0, Math.ceil((state.feverEndTs - Date.now()) / 1000));
      const total = state.shopLevels.shop_bbq >= 3 ? 18 : 15;
      const pct = Math.min(100, (rem / total) * 100);
      els.feverTitle.textContent = '🔥 爆炒时刻!';
      els.feverCount.textContent = `${rem}s`;
      els.feverFill.style.width = `${pct}%`;
      els.feverSub.textContent = '0体力 · 直接出2级高阶食材！';
    } else {
      const pct = Math.min(100, (state.feverCharge / DATA.FEVER_TARGET) * 100);
      els.feverTitle.textContent = '🔥 爆炒蓄力';
      els.feverCount.textContent = `${state.feverCharge}/${DATA.FEVER_TARGET}`;
      els.feverFill.style.width = `${pct}%`;
      els.feverSub.textContent = '上菜攒火苗，免费开挂出高阶！';
    }
  }

  function renderCookStations() {
    els.cookStations.innerHTML = '';
    const now = Date.now();
    const order = ['cook_steamer', 'cook_skillet', 'cook_blender'];

    order.forEach((stationId) => {
      const def = DATA.COOK_STATIONS_BY_ID[stationId];
      const st = state.cookStations[stationId];
      const slot = document.createElement('div');
      slot.className = 'cook-slot';
      slot.dataset.cookId = stationId;

      let labelText = def.name.slice(0, 4);
      let extraHtml = '';

      if (!st.unlocked) {
        slot.classList.add('locked');
        labelText = '待修缮';
      } else if (st.ready) {
        slot.classList.add('ready');
        const sig = DATA.ITEMS_BY_ID[def.produces];
        labelText = '✨出锅!';
        extraHtml = `<span class="cook-steam">✨</span>`;
        slot.innerHTML = `${extraHtml}<img src="${sig.img}" alt="${sig.name}" /><div class="cook-slot-label">${labelText}</div>`;
      } else if (st.busy) {
        slot.classList.add('cooking');
        const elapsed = now - st.startedAt;
        const pct = Math.min(100, Math.max(4, (elapsed / st.durationMs) * 100));
        const rem = Math.max(1, Math.ceil((st.durationMs - elapsed) / 1000));
        labelText = `扇火 ${rem}s`;
        extraHtml = `
          <span class="cook-steam">♨️</span>
          <div class="cook-progress-bar"><div class="cook-progress-fill" style="width:${pct}%"></div></div>
        `;
      } else {
        const acceptItem = DATA.ITEMS_BY_ID[def.accepts];
        labelText = def.shortHint || `放${acceptItem.name.slice(0, 3)}`;
      }

      if (!st.ready) {
        slot.innerHTML = `${extraHtml}<img src="${def.img}" alt="${def.name}" /><div class="cook-slot-label">${labelText}</div>`;
      }

      slot.addEventListener('click', () => handleCookSlotClick(stationId, slot));
      els.cookStations.appendChild(slot);
    });
  }

  // 仅初始化 42 个棋盘格子 DOM 一次，之后按格差量更新（60fps 不重建图片、零闪烁）
  let boardCellsDom = [];
  let boardRenderKeys = new Array(TOTAL_CELLS).fill('__init__');

  function ensureBoardGrid() {
    if (boardCellsDom.length === TOTAL_CELLS) return;
    els.board.innerHTML = '';
    boardCellsDom = [];
    for (let i = 0; i < TOTAL_CELLS; i++) {
      const r = Math.floor(i / DATA.BOARD_COLS);
      const c = i % DATA.BOARD_COLS;
      const cellEl = document.createElement('div');
      cellEl.className = `board-cell ${(r + c) % 2 === 1 ? 'alt' : ''}`;
      cellEl.dataset.idx = i;
      els.board.appendChild(cellEl);
      boardCellsDom.push(cellEl);
    }
  }

  function renderBoard() {
    ensureBoardGrid();
    const neededSet = getOrderNeededItemSet();

    for (let i = 0; i < TOTAL_CELLS; i++) {
      const cellEl = boardCellsDom[i];
      cellEl.classList.toggle('selected', selectedCell === i);

      const cellData = state.board[i];
      const def = cellData ? DATA.ITEMS_BY_ID[cellData.itemId] : null;
      const needFlag = !!(cellData && !cellData.locked && neededSet.has(cellData.itemId));
      const cookFlag = !!(
        cellData &&
        !cellData.locked &&
        def &&
        def.cookable &&
        state.cookStations[def.cookable]?.unlocked
      );
      const key = cellData
        ? `${cellData.itemId}|${cellData.locked ? 1 : 0}|${needFlag ? 1 : 0}|${cookFlag ? 1 : 0}`
        : 'empty';

      const forcePop = lastPopCell === i;
      if (boardRenderKeys[i] === key && !forcePop) {
        continue;
      }
      boardRenderKeys[i] = key;

      if (!cellData) {
        cellEl.innerHTML = '';
        continue;
      }

      const itemEl = document.createElement('div');
      itemEl.className = 'cell-item';
      if (cellData.locked) itemEl.classList.add('locked-gift');
      if (forcePop) itemEl.classList.add('pop-in');

      let badges = '';
      if (def.type === 'generator') {
        badges += `<span class="gen-bolt">⚡</span>`;
      } else if (!cellData.locked) {
        if (def.isSignature) {
          badges += `<span class="item-lv-dot sig">👑</span>`;
        } else {
          badges += `<span class="item-lv-dot">${def.level}</span>`;
        }
        if (needFlag) {
          badges += `<span class="item-need-badge">✓</span>`;
        }
        if (cookFlag) {
          badges += `<span class="item-cook-badge" title="可拖入烹饪台">🔥</span>`;
        }
      } else {
        badges += `<div class="gift-ribbon"></div>`;
      }

      itemEl.innerHTML = `<img src="${def.img}" alt="${def.name}" draggable="false" />${badges}`;
      cellEl.innerHTML = '';
      cellEl.appendChild(itemEl);
    }
    lastPopCell = -1;
  }

  function renderInspector() {
    const cell = selectedCell !== null ? state.board[selectedCell] : null;
    if (!cell) {
      els.inspectorContent.innerHTML = `
        <img src="assets/cats/cat_chef_orange.png" alt="小橘" class="insp-thumb" />
        <div class="insp-info">
          <div class="insp-name">胖橘小橘提示</div>
          <div class="insp-desc">点发射器出食材，拖动相同食材两两合成升级！</div>
        </div>
      `;
      els.inspectorActions.innerHTML = `
        <button class="mini-btn btn-basket" id="btn-open-basket" type="button">
          🧺 储物篮 <span id="basket-count">${state.basket.length}/${BASKET_SIZE}</span>
        </button>
      `;
      bindBasketOpenBtn();
      return;
    }

    const def = DATA.ITEMS_BY_ID[cell.itemId];
    const lvText =
      def.type === 'generator'
        ? '发射器'
        : def.isSignature
        ? '招牌精烹'
        : `Lv.${def.level}`;

    const descText = cell.locked
      ? `🎀 礼盒封印中：拖一个相同的【${def.name}】碰它立刻拆开升级！`
      : def.desc;

    els.inspectorContent.innerHTML = `
      <img src="${def.img}" alt="${def.name}" class="insp-thumb" />
      <div class="insp-info">
        <div class="insp-name">${def.name} <span class="insp-lv-pill">${lvText}</span></div>
        <div class="insp-desc">${descText}</div>
      </div>
    `;

    let actionsHtml = '';
    if (!cell.locked && def.type !== 'generator') {
      // 如果可烹饪且烹饪槽空闲，贴心给一个一键下锅按钮！
      if (def.cookable) {
        const st = state.cookStations[def.cookable];
        if (st && st.unlocked && !st.busy && !st.ready) {
          actionsHtml += `<button class="mini-btn btn-cook-quick" id="btn-quick-cook" type="button">🔥 精烹</button>`;
        }
      }
      if (state.basket.length < BASKET_SIZE) {
        actionsHtml += `<button class="mini-btn btn-basket" id="btn-store-item" type="button">📥 存入</button>`;
      }
      actionsHtml += `<button class="mini-btn btn-sell" id="btn-sell-item" type="button">卖 +🪙${def.sell}</button>`;
    } else {
      actionsHtml += `
        <button class="mini-btn btn-basket" id="btn-open-basket" type="button">
          🧺 储物篮 <span id="basket-count">${state.basket.length}/${BASKET_SIZE}</span>
        </button>
      `;
    }

    els.inspectorActions.innerHTML = actionsHtml;
    bindBasketOpenBtn();

    const quickCookBtn = document.getElementById('btn-quick-cook');
    if (quickCookBtn) {
      quickCookBtn.addEventListener('click', () => {
        startCooking(def.cookable, selectedCell);
      });
    }

    const storeBtn = document.getElementById('btn-store-item');
    if (storeBtn) {
      storeBtn.addEventListener('click', () => {
        storeSelectedToBasket();
      });
    }

    const sellBtn = document.getElementById('btn-sell-item');
    if (sellBtn) {
      sellBtn.addEventListener('click', () => {
        sellSelectedItem();
      });
    }
  }

  function bindBasketOpenBtn() {
    const btn = document.getElementById('btn-open-basket');
    if (btn) {
      btn.addEventListener('click', () => {
        SOUND.click();
        els.basketDrawer.hidden = !els.basketDrawer.hidden;
      });
    }
  }

  function renderBasket() {
    els.basketSlots.innerHTML = '';
    for (let i = 0; i < BASKET_SIZE; i++) {
      const itemId = state.basket[i];
      const slot = document.createElement('div');
      slot.className = `basket-slot ${itemId ? 'filled' : ''}`;
      if (itemId) {
        const def = DATA.ITEMS_BY_ID[itemId];
        slot.innerHTML = `<img src="${def.img}" alt="${def.name}" title="点击取出：${def.name}" />`;
        slot.addEventListener('click', () => takeFromBasket(i));
      } else {
        slot.innerHTML = `<span style="font-size:11px;color:#9b7653;font-weight:700;">空位</span>`;
      }
      els.basketSlots.appendChild(slot);
    }
  }

  function renderStreet() {
    const stars = getTotalStars();
    els.streetProgFill.style.width = `${(stars / 12) * 100}%`;
    els.streetProgText.textContent = `${stars}/12`;
    els.shopsLayer.innerHTML = '';

    DATA.SHOPS.forEach((shop) => {
      const lv = state.shopLevels[shop.id] || 0;
      const nextCfg = shop.levels[lv];
      const canAfford = nextCfg && state.coins >= nextCfg.cost;

      const node = document.createElement('div');
      node.className = `shop-node lv-${lv} ${canAfford ? 'can-afford' : ''}`;
      node.style.left = shop.pos.left;
      node.style.top = shop.pos.top;

      const actionLabel = nextCfg ? `${lv === 0 ? '修缮' : '升级'} 🪙${nextCfg.cost}` : '✨ 金牌满级';
      const sparkleHtml = lv >= 1 ? `<span class="shop-sparkle">${lv >= 3 ? '👑' : '✨'}</span>` : '';

      node.innerHTML = `
        <div class="shop-building-wrap">
          ${sparkleHtml}
          <img src="${shop.img}" alt="${shop.name}" class="shop-building-img" />
        </div>
        <div class="shop-tag-pill">
          <div class="shop-tag-name">${shop.name} ${lv > 0 ? '⭐'.repeat(lv) : ''}</div>
          <div class="shop-tag-action">${actionLabel}</div>
        </div>
      `;

      node.addEventListener('click', () => openShopModal(shop.id));
      els.shopsLayer.appendChild(node);
    });
  }

  function renderBadges() {
    // 检查美食街是否有可修缮/升级的店铺
    let canUpgradeAny = false;
    DATA.SHOPS.forEach((shop) => {
      const lv = state.shopLevels[shop.id] || 0;
      const nextCfg = shop.levels[lv];
      if (nextCfg && state.coins >= nextCfg.cost) {
        canUpgradeAny = true;
      }
    });
    els.badgeStreet.hidden = !canUpgradeAny;

    // 检查图鉴是否有未领取的免费奖励
    const hasClaimable = Object.values(state.discovered).some((v) => v === 'new');
    els.badgeBook.hidden = !hasClaimable;
  }

  /* ================= 核心游戏交互逻辑 ================= */
  function findNearestEmptyCell(fromIdx) {
    const fr = Math.floor(fromIdx / DATA.BOARD_COLS);
    const fc = fromIdx % DATA.BOARD_COLS;
    let bestIdx = -1;
    let bestDist = Infinity;

    for (let i = 0; i < TOTAL_CELLS; i++) {
      if (state.board[i] === null) {
        const r = Math.floor(i / DATA.BOARD_COLS);
        const c = i % DATA.BOARD_COLS;
        const d = Math.hypot(r - fr, c - fc);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
    }
    return bestIdx;
  }

  function getCellCenter(idx) {
    const cellEl = els.board.querySelector(`.board-cell[data-idx="${idx}"]`);
    if (!cellEl) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const rect = cellEl.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function spawnFromGenerator(genIdx) {
    const cell = state.board[genIdx];
    if (!cell) return;
    const def = DATA.ITEMS_BY_ID[cell.itemId];
    if (!def || def.type !== 'generator') return;

    const emptyIdx = findNearestEmptyCell(genIdx);
    if (emptyIdx === -1) {
      SOUND.bump();
      showChefToast('棋盘装满啦！先合并两个相同食材，或放进免费储物篮吧喵～', 2400);
      return;
    }

    const freeNow = state.infiniteEnergy || isFeverActive();
    if (!freeNow && state.energy <= 0) {
      SOUND.bump();
      showChefToast('小橘体力用完啦，点这里免费领一盘小鱼干补满喵～', 2600);
      openModal('modal-welfare');
      return;
    }

    if (!freeNow) {
      state.energy = Math.max(0, state.energy - 1);
      if (state.energy === DATA.MAX_ENERGY - 1) {
        state.lastEnergyTs = Date.now();
      }
    }

    const spawnId = isFeverActive() && Math.random() < 0.7 ? def.feverSpawns : def.spawns;
    const spawnDef = DATA.ITEMS_BY_ID[spawnId];

    // 发射器弹性跳动 + 飞出动画
    const fromPt = getCellCenter(genIdx);
    const toPt = getCellCenter(emptyIdx);
    launchFlyImage(spawnDef.img, fromPt, toPt);

    state.board[emptyIdx] = { itemId: spawnId };
    lastPopCell = emptyIdx;
    recordDiscovery(spawnId);
    SOUND.pop();

    if (state.tutorialStep === 0) {
      state.tutorialStep = 1;
      showChefToast('太棒了！现在把两个一样的食材拖到一起，合成更高级的美食吧～', 3600);
    }

    saveState();
    renderAll();
  }

  function recordDiscovery(itemId) {
    if (!state.discovered[itemId]) {
      state.discovered[itemId] = 'new';
      const def = DATA.ITEMS_BY_ID[itemId];
      if (def) {
        showChefToast(`✨ 解锁新美食【${def.name}】！记得去图鉴免费领金币喵～`, 2800);
      }
    }
  }

  function attemptMergeOrMove(fromIdx, toIdx) {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    const src = state.board[fromIdx];
    const dst = state.board[toIdx];
    if (!src || src.locked) return;

    const srcDef = DATA.ITEMS_BY_ID[src.itemId];

    // 空格子：直接移动
    if (!dst) {
      state.board[toIdx] = src;
      state.board[fromIdx] = null;
      selectedCell = toIdx;
      SOUND.click();
      saveState();
      renderAll();
      return;
    }

    // 相同物品且可继续升级：二合！
    if (dst.itemId === src.itemId && srcDef.nextId) {
      const nextDef = DATA.ITEMS_BY_ID[srcDef.nextId];
      const wasLocked = !!dst.locked;
      state.board[toIdx] = { itemId: nextDef.id };
      state.board[fromIdx] = null;
      selectedCell = toIdx;
      lastPopCell = toIdx;

      const pt = getCellCenter(toIdx);
      spawnSparks(pt.x, pt.y, wasLocked ? ['🎀', '✨', '⭐', '💛'] : ['✨', '⭐', '🌟']);
      spawnFloatText(pt.x, pt.y - 10, wasLocked ? `拆开礼盒! ${nextDef.name}` : nextDef.name);
      SOUND.merge(nextDef.level);
      recordDiscovery(nextDef.id);

      if (state.tutorialStep === 1) {
        state.tutorialStep = 2;
        showChefToast('哇好香！凑齐上方猫猫客人想吃的菜，点绿色【上菜！】就能赚金币哦！', 3800);
      }

      saveState();
      renderAll();
      return;
    }

    // 目标未锁定：互换位置
    if (!dst.locked) {
      state.board[toIdx] = src;
      state.board[fromIdx] = dst;
      selectedCell = toIdx;
      SOUND.click();
      saveState();
      renderAll();
      return;
    }

    // 目标是不同物品的锁定格
    SOUND.bump();
    const dstDef = DATA.ITEMS_BY_ID[dst.itemId];
    showChefToast(`礼盒里是【${dstDef.name}】，需要用相同的【${dstDef.name}】才能拆开哦！`, 2400);
  }

  /* ================= 厨具烹饪逻辑 ================= */
  function startCooking(stationId, fromBoardIdx) {
    const st = state.cookStations[stationId];
    const def = DATA.COOK_STATIONS_BY_ID[stationId];
    const cell = state.board[fromBoardIdx];
    if (!st || !def || !cell || cell.locked) return false;

    if (!st.unlocked) {
      SOUND.bump();
      showChefToast(`【${def.name}】还没修缮呢，去「美食街」升级对应小店就能解锁！`, 2600);
      return false;
    }
    if (st.busy || st.ready) {
      SOUND.bump();
      showChefToast(`【${def.name}】正在忙呢，点它扇扇火加速，或者先出锅吧～`, 2200);
      return false;
    }
    if (cell.itemId !== def.accepts) {
      SOUND.bump();
      const needName = DATA.ITEMS_BY_ID[def.accepts]?.name;
      showChefToast(`【${def.name}】需要放入【${needName}】才能精烹哦！`, 2400);
      return false;
    }

    state.board[fromBoardIdx] = null;
    if (selectedCell === fromBoardIdx) selectedCell = null;

    st.busy = true;
    st.ready = false;
    st.startedAt = Date.now();
    st.durationMs = def.duration * 1000;

    SOUND.cookStart();
    showChefToast(`🔥 ${def.verb}… 点一下【${def.name}】还能免费扇火加速哦！`, 2400);
    saveState();
    renderAll();
    return true;
  }

  function handleCookSlotClick(stationId, slotEl) {
    const st = state.cookStations[stationId];
    const def = DATA.COOK_STATIONS_BY_ID[stationId];
    if (!st || !def) return;

    if (!st.unlocked) {
      SOUND.click();
      showChefToast(`去底部【美食街】修缮对应小店，就能免费解锁【${def.name}】！`, 2600);
      return;
    }

    // 烹饪完成：出锅放到棋盘！
    if (st.ready) {
      const emptyIdx = findNearestEmptyCell(2);
      if (emptyIdx === -1) {
        SOUND.bump();
        showChefToast('棋盘满啦！先腾出一个空格子才能出锅喵～', 2200);
        return;
      }
      const sigId = def.produces;
      const sigDef = DATA.ITEMS_BY_ID[sigId];
      const rect = slotEl.getBoundingClientRect();
      launchFlyImage(sigDef.img, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, getCellCenter(emptyIdx));

      st.busy = false;
      st.ready = false;
      state.board[emptyIdx] = { itemId: sigId };
      lastPopCell = emptyIdx;
      recordDiscovery(sigId);
      SOUND.celebrate();
      spawnSparks(rect.left + rect.width / 2, rect.top + rect.height / 2, ['✨', '👑', '⭐']);
      showChefToast(`🎉 出锅啦！获得招牌菜【${sigDef.name}】！`, 2400);
      saveState();
      renderAll();
      return;
    }

    // 烹饪中：免费扇火加速 -1.5 秒！
    if (st.busy) {
      st.startedAt -= 1500;
      const rect = slotEl.getBoundingClientRect();
      spawnFloatText(rect.left + rect.width / 2, rect.top, '🔥扇火 -1.5s');
      SOUND.pop();
      tickCookStations();
      saveState();
      renderCookStations();
      return;
    }

    // 空闲：提示如何放菜
    SOUND.click();
    const acceptDef = DATA.ITEMS_BY_ID[def.accepts];
    const sigDef = DATA.ITEMS_BY_ID[def.produces];
    showChefToast(`把【${acceptDef.name}】拖进【${def.name}】，就能做出【${sigDef.name}】！`, 2800);
  }

  function tickCookStations() {
    let changed = false;
    const now = Date.now();
    Object.entries(state.cookStations).forEach(([id, st]) => {
      if (st.unlocked && st.busy && !st.ready) {
        if (now - st.startedAt >= st.durationMs) {
          st.busy = false;
          st.ready = true;
          changed = true;
          SOUND.cookReady();
        }
      }
    });
    if (changed) {
      saveState();
      renderCookStations();
    }
  }

  /* ================= 上菜 & 爆炒时刻 ================= */
  function serveOrder(orderIdx, cardEl) {
    const order = state.orders[orderIdx];
    if (!order) return;
    const counts = getBoardItemCounts();
    if (!canFulfillOrder(order, counts)) return;

    const cardRect = cardEl.getBoundingClientRect();
    const targetPt = { x: cardRect.left + cardRect.width / 2, y: cardRect.top + cardRect.height / 2 };

    // 扣除棋盘上对应食材并播放飞向食客的动画
    order.reqs.forEach((req) => {
      const idx = state.board.findIndex((c) => c && !c.locked && c.itemId === req.itemId);
      if (idx !== -1) {
        const def = DATA.ITEMS_BY_ID[req.itemId];
        launchFlyImage(def.img, getCellCenter(idx), targetPt);
        state.board[idx] = null;
        if (selectedCell === idx) selectedCell = null;
      }
    });

    // 加金币与特效
    state.coins += order.reward;
    state.ordersCompleted += 1;
    SOUND.coin();
    spawnSparks(targetPt.x, targetPt.y, ['🪙', '💖', '✨', '⭐']);
    spawnFloatText(targetPt.x, targetPt.y - 6, `+🪙${order.reward}`);

    // 猫猫开心语录
    const cat = DATA.CATS.customers.find((c) => c.id === order.catId) || DATA.CATS.customers[0];
    const quote = cat.happyQuotes[Math.floor(Math.random() * cat.happyQuotes.length)];
    showChefToast(`${cat.name}：「${quote}」`, 2600);

    if (state.tutorialStep === 2) {
      state.tutorialStep = 3;
    }

    // 推进天数（每 3 单推进 1 天，免费送体力！）
    if (state.ordersCompleted % 3 === 0) {
      state.day += 1;
      state.energy = Math.min(DATA.MAX_ENERGY, state.energy + 15);
      setTimeout(() => {
        showChefToast(`🌅 迎来第 ${state.day} 天！小橘送你 +15 免费体力，快去美食街看看能不能修缮新店～`, 3600);
      }, 900);
    }

    // 爆炒时刻蓄力
    if (!isFeverActive()) {
      state.feverCharge += 1;
      if (state.feverCharge >= DATA.FEVER_TARGET) {
        triggerFeverMode();
      }
    }

    // 刷新新订单
    state.orders[orderIdx] = generateSmartOrder(state, orderIdx);

    saveState();
    renderAll();
  }

  function triggerFeverMode() {
    const durationSec = state.shopLevels.shop_bbq >= 3 ? 18 : 15;
    state.feverCharge = 0;
    state.feverEndTs = Date.now() + durationSec * 1000;
    SOUND.fever();
    showChefToast(`🔥 爆炒时刻开启（${durationSec}秒）！狂点发射器不扣体力，直接出高阶食材喵！`, 3400);
    spawnSparks(window.innerWidth / 2, window.innerHeight * 0.45, ['🔥', '✨', '⚡', '🌟', '🔥']);
    renderFever();
  }

  /* ================= 储物篮与出售 ================= */
  function storeSelectedToBasket() {
    if (selectedCell === null) return;
    const cell = state.board[selectedCell];
    if (!cell || cell.locked) return;
    const def = DATA.ITEMS_BY_ID[cell.itemId];
    if (def.type === 'generator') return;
    if (state.basket.length >= BASKET_SIZE) {
      SOUND.bump();
      showChefToast('储物篮满啦，先取出一件吧～', 2000);
      return;
    }
    state.basket.push(cell.itemId);
    state.board[selectedCell] = null;
    selectedCell = null;
    SOUND.pop();
    saveState();
    renderAll();
  }

  function takeFromBasket(basketIdx) {
    const itemId = state.basket[basketIdx];
    if (!itemId) return;
    const emptyIdx = findNearestEmptyCell(14);
    if (emptyIdx === -1) {
      SOUND.bump();
      showChefToast('棋盘没有空位啦，先合成腾个格吧喵～', 2200);
      return;
    }
    state.basket.splice(basketIdx, 1);
    state.board[emptyIdx] = { itemId };
    lastPopCell = emptyIdx;
    SOUND.pop();
    saveState();
    renderAll();
  }

  function sellSelectedItem() {
    if (selectedCell === null) return;
    const cell = state.board[selectedCell];
    if (!cell || cell.locked) return;
    const def = DATA.ITEMS_BY_ID[cell.itemId];
    if (def.type === 'generator') return;

    const pt = getCellCenter(selectedCell);
    state.coins += def.sell;
    state.board[selectedCell] = null;
    selectedCell = null;
    SOUND.coin();
    spawnFloatText(pt.x, pt.y, `+🪙${def.sell}`);
    saveState();
    renderAll();
  }

  /* ================= 美食街修缮升级 ================= */
  function openShopModal(shopId) {
    const shop = DATA.SHOPS.find((s) => s.id === shopId);
    if (!shop) return;
    activeShopModalId = shopId;
    SOUND.click();

    const lv = state.shopLevels[shopId] || 0;
    const nextCfg = shop.levels[lv];

    document.getElementById('shop-modal-title').textContent = shop.name;
    document.getElementById('shop-modal-img').src = shop.img;
    document.getElementById('shop-modal-lv').textContent =
      lv === 0 ? 'Lv.0 待修缮' : lv >= 3 ? '⭐⭐⭐ 金牌满级' : `${'⭐'.repeat(lv)} 营业中`;

    const btn = document.getElementById('btn-confirm-upgrade');
    if (nextCfg) {
      document.getElementById('shop-modal-story').textContent = nextCfg.story;
      document.getElementById('shop-modal-reward').textContent = `🎁 奖励：${nextCfg.rewardText}`;
      const afford = state.coins >= nextCfg.cost;
      btn.disabled = !afford;
      btn.textContent = afford
        ? `${nextCfg.action}（🪙${nextCfg.cost}）`
        : `金币不足（还差 🪙${nextCfg.cost - state.coins}）`;
    } else {
      document.getElementById('shop-modal-story').textContent =
        '这家小店已经修缮到最棒的状态啦！街坊猫猫们每天都赞不绝口～';
      document.getElementById('shop-modal-reward').textContent = '✨ 已达成金牌满级 · 持续为街区带来收益加成！';
      btn.disabled = true;
      btn.textContent = '已满级 👑';
    }

    openModal('modal-shop');
  }

  function confirmShopUpgrade() {
    const shop = DATA.SHOPS.find((s) => s.id === activeShopModalId);
    if (!shop) return;
    const lv = state.shopLevels[shop.id] || 0;
    const nextCfg = shop.levels[lv];
    if (!nextCfg || state.coins < nextCfg.cost) return;

    state.coins -= nextCfg.cost;
    state.shopLevels[shop.id] = lv + 1;
    if (nextCfg.rewardEnergy) {
      state.energy = Math.min(DATA.MAX_ENERGY + 50, state.energy + nextCfg.rewardEnergy);
    }

    // 解锁烹饪台
    if (nextCfg.unlockCookStation && state.cookStations[nextCfg.unlockCookStation]) {
      state.cookStations[nextCfg.unlockCookStation].unlocked = true;
    }

    // 解锁新发射器（如：喵喵茶饮机）
    if (nextCfg.unlockGenerator) {
      if (!state.unlockedChains.includes('drink')) {
        state.unlockedChains.push('drink');
      }
      const alreadyHas = state.board.some((c) => c && c.itemId === nextCfg.unlockGenerator);
      if (!alreadyHas) {
        const emptyIdx = findNearestEmptyCell(2);
        if (emptyIdx !== -1) {
          state.board[emptyIdx] = { itemId: nextCfg.unlockGenerator };
        } else {
          state.basket.push(nextCfg.unlockGenerator);
        }
      }
    }

    SOUND.celebrate();
    closeModal('modal-shop');
    spawnSparks(window.innerWidth / 2, window.innerHeight * 0.45, ['🎉', '✨', '⭐', '🏮', '🐾', '💛']);
    els.streetChefBubble.textContent = nextCfg.story;
    showChefToast(`🎉 ${shop.name} 升级成功！${nextCfg.rewardText}`, 3600);

    // 触发妹妹专属通关贺卡
    if ((nextCfg.isGrandFinale || getTotalStars() >= 12) && !state.finaleShown) {
      state.finaleShown = true;
      setTimeout(() => {
        SOUND.celebrate();
        openModal('modal-finale');
      }, 900);
    }

    saveState();
    renderAll();
  }

  /* ================= 菜谱图鉴 ================= */
  function renderBookModal() {
    const container = document.getElementById('book-content');
    container.innerHTML = '';
    let totalCount = 0;
    let unlockedCount = 0;

    Object.values(DATA.CHAINS).forEach((chain) => {
      const list = [...chain.items, chain.signature];
      totalCount += list.length;

      const sec = document.createElement('div');
      sec.innerHTML = `<div class="book-chain-title">🍽️ ${chain.name}系列</div>`;
      const grid = document.createElement('div');
      grid.className = 'book-grid';

      list.forEach((it) => {
        const status = state.discovered[it.id];
        if (status) unlockedCount++;

        const card = document.createElement('div');
        card.className = `book-item ${!status ? 'undiscovered' : status === 'new' ? 'claimable' : ''}`;
        card.innerHTML = `
          <img src="${it.img}" alt="${status ? it.name : '未解锁'}" />
          <div class="book-item-name">${status ? it.name : '???'}</div>
          ${status === 'new' ? '<span class="book-claim-pill">领 +🪙20</span>' : ''}
        `;

        if (status === 'new') {
          card.addEventListener('click', () => {
            state.discovered[it.id] = 'claimed';
            state.coins += 20;
            SOUND.coin();
            const r = card.getBoundingClientRect();
            spawnFloatText(r.left + r.width / 2, r.top, '+🪙20');
            saveState();
            renderBookModal();
            renderHud();
            renderBadges();
          });
        }
        grid.appendChild(card);
      });

      sec.appendChild(grid);
      container.appendChild(sec);
    });

    document.getElementById('book-progress').textContent =
      `已解锁 ${unlockedCount} / ${totalCount} 道美食 · 解锁新菜免费领 🪙20！`;
  }

  /* ================= 指针拖拽与点按控制 ================= */
  function setupBoardPointerEvents() {
    els.board.addEventListener('pointerdown', (e) => {
      const cellEl = e.target.closest('.board-cell');
      if (!cellEl) return;
      const idx = Number(cellEl.dataset.idx);
      const cell = state.board[idx];
      if (!cell) {
        selectedCell = null;
        renderBoard();
        renderInspector();
        return;
      }

      if (cell.locked) {
        selectedCell = idx;
        SOUND.click();
        renderBoard();
        renderInspector();
        return;
      }

      drag.active = true;
      drag.pointerId = e.pointerId;
      drag.fromIdx = idx;
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      drag.moved = false;
      drag.overCell = idx;
      drag.overCook = null;
      els.board.setPointerCapture(e.pointerId);
    });

    els.board.addEventListener('pointermove', (e) => {
      if (!drag.active || e.pointerId !== drag.pointerId) return;
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);

      if (!drag.moved && dist > 8) {
        drag.moved = true;
        beginVisualDrag(drag.fromIdx, e.clientX, e.clientY);
      }

      if (drag.moved) {
        moveVisualDrag(e.clientX, e.clientY);
      }
    });

    const finishPointer = (e) => {
      if (!drag.active || e.pointerId !== drag.pointerId) return;
      const wasMoved = drag.moved;
      const fromIdx = drag.fromIdx;
      const targetCell = drag.overCell;
      const targetCook = drag.overCook;

      endVisualDrag();
      drag.active = false;
      drag.pointerId = null;

      if (!wasMoved) {
        // 轻点行为：选中物品，如果是发射器立刻生成食材！
        selectedCell = fromIdx;
        const cell = state.board[fromIdx];
        if (cell && DATA.ITEMS_BY_ID[cell.itemId]?.type === 'generator') {
          spawnFromGenerator(fromIdx);
        } else {
          SOUND.click();
          renderBoard();
          renderInspector();
        }
      } else {
        // 拖拽松手
        if (targetCook) {
          startCooking(targetCook, fromIdx);
        } else if (targetCell !== -1 && targetCell !== fromIdx) {
          attemptMergeOrMove(fromIdx, targetCell);
        } else {
          renderBoard();
        }
      }
    };

    els.board.addEventListener('pointerup', finishPointer);
    els.board.addEventListener('pointercancel', finishPointer);
  }

  function beginVisualDrag(idx, x, y) {
    const cell = state.board[idx];
    if (!cell) return;
    const def = DATA.ITEMS_BY_ID[cell.itemId];

    // 隐去原格物品
    const itemEl = els.board.querySelector(`.board-cell[data-idx="${idx}"] .cell-item`);
    if (itemEl) itemEl.classList.add('is-dragging');

    // 浮层图标
    els.dragGhost.innerHTML = `<img src="${def.img}" alt="${def.name}" />`;
    els.dragGhost.style.left = `${x}px`;
    els.dragGhost.style.top = `${y}px`;
    els.dragGhost.hidden = false;

    // 高亮所有可合成目标格
    if (def.nextId) {
      state.board.forEach((other, i) => {
        if (i !== idx && other && other.itemId === cell.itemId) {
          const el = els.board.querySelector(`.board-cell[data-idx="${i}"]`);
          if (el) el.classList.add('merge-hint');
        }
      });
    }

    // 高亮可接受该食材的烹饪台
    if (def.cookable) {
      const st = state.cookStations[def.cookable];
      if (st && st.unlocked && !st.busy && !st.ready) {
        const cookEl = els.cookStations.querySelector(`.cook-slot[data-cook-id="${def.cookable}"]`);
        if (cookEl) cookEl.classList.add('accept-highlight');
      }
    }
  }

  function moveVisualDrag(x, y) {
    els.dragGhost.style.left = `${x}px`;
    els.dragGhost.style.top = `${y}px`;

    // 清理上一次悬停高亮
    els.board.querySelectorAll('.board-cell.drop-over').forEach((el) => el.classList.remove('drop-over'));

    const hitEls = document.elementsFromPoint(x, y);
    const cookEl = hitEls.find((el) => el.classList && el.classList.contains('cook-slot'));
    if (cookEl) {
      drag.overCook = cookEl.dataset.cookId;
      drag.overCell = -1;
      return;
    }

    drag.overCook = null;
    const cellEl = hitEls.find((el) => el.classList && el.classList.contains('board-cell'));
    if (cellEl) {
      drag.overCell = Number(cellEl.dataset.idx);
      if (drag.overCell !== drag.fromIdx) {
        cellEl.classList.add('drop-over');
      }
    } else {
      drag.overCell = -1;
    }
  }

  function endVisualDrag() {
    els.dragGhost.hidden = true;
    els.board.querySelectorAll('.is-dragging').forEach((el) => el.classList.remove('is-dragging'));
    els.board.querySelectorAll('.merge-hint').forEach((el) => el.classList.remove('merge-hint'));
    els.board.querySelectorAll('.drop-over').forEach((el) => el.classList.remove('drop-over'));
    els.cookStations.querySelectorAll('.accept-highlight').forEach((el) => el.classList.remove('accept-highlight'));
  }

  /* ================= 粒子 & 飞入动效 ================= */
  function spawnFloatText(x, y, text) {
    const el = document.createElement('div');
    el.className = 'fx-float';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.textContent = text;
    els.fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  function spawnSparks(x, y, symbols = ['✨', '⭐']) {
    const count = 7;
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'fx-spark';
      el.textContent = symbols[i % symbols.length];
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 28 + Math.random() * 36;
      el.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      el.style.setProperty('--dy', `${Math.sin(angle) * dist - 10}px`);
      els.fxLayer.appendChild(el);
      setTimeout(() => el.remove(), 700);
    }
  }

  function launchFlyImage(src, fromPt, toPt) {
    const img = document.createElement('img');
    img.src = src;
    img.className = 'fx-fly-img';
    img.style.left = `${fromPt.x - 24}px`;
    img.style.top = `${fromPt.y - 24}px`;
    els.fxLayer.appendChild(img);

    requestAnimationFrame(() => {
      const dx = toPt.x - fromPt.x;
      const dy = toPt.y - fromPt.y;
      img.style.transform = `translate(${dx}px, ${dy}px) scale(0.75)`;
      img.style.opacity = '0.2';
    });

    setTimeout(() => img.remove(), 400);
  }

  /* ================= 弹窗 & 导航 ================= */
  function openModal(id) {
    const m = document.getElementById(id);
    if (m) m.hidden = false;
  }

  function closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.hidden = true;
  }

  function switchTab(tab) {
    currentTab = tab;
    SOUND.click();
    document.querySelectorAll('.view-pane').forEach((p) => p.classList.remove('active'));
    document.getElementById(`view-${tab}`).classList.add('active');

    document.querySelectorAll('.nav-btn[data-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    els.basketDrawer.hidden = true;

    if (tab === 'street') {
      renderStreet();
    }
  }

  function setupUiEvents() {
    // 底部导航
    document.getElementById('nav-kitchen').addEventListener('click', () => switchTab('kitchen'));
    document.getElementById('nav-street').addEventListener('click', () => switchTab('street'));
    document.getElementById('hud-day-btn').addEventListener('click', () => switchTab('street'));

    document.getElementById('nav-book').addEventListener('click', () => {
      SOUND.click();
      renderBookModal();
      openModal('modal-book');
    });

    const openWelfare = () => {
      SOUND.click();
      renderHud();
      openModal('modal-welfare');
    };
    document.getElementById('nav-welfare').addEventListener('click', openWelfare);
    document.getElementById('btn-energy-hud').addEventListener('click', openWelfare);

    // 音效开关
    els.btnSound.addEventListener('click', () => {
      state.muted = !state.muted;
      SOUND.setMuted(state.muted);
      if (!state.muted) SOUND.click();
      saveState();
      renderHud();
    });

    // 关闭储物篮
    document.getElementById('btn-close-basket').addEventListener('click', () => {
      els.basketDrawer.hidden = true;
    });

    // 欢迎开场按钮
    document.getElementById('btn-start-game').addEventListener('click', () => {
      state.welcomed = true;
      SOUND.celebrate();
      closeModal('modal-welcome');
      saveState();
      showChefToast('岳庭老板，点一下左上角【暖心面点篮】试试看喵～', 4200);
    });

    // 小鱼干免费福利按钮
    document.getElementById('btn-free-refill').addEventListener('click', () => {
      state.energy = DATA.MAX_ENERGY;
      state.lastEnergyTs = Date.now();
      SOUND.refill();
      spawnSparks(window.innerWidth / 2, window.innerHeight * 0.4, ['⚡', '🐟', '✨']);
      showChefToast('🐟 吃饱小鱼干啦！体力已免费加满到 100 喵～', 2600);
      saveState();
      renderHud();
      closeModal('modal-welfare');
    });

    document.getElementById('btn-free-fever').addEventListener('click', () => {
      closeModal('modal-welfare');
      switchTab('kitchen');
      triggerFeverMode();
      saveState();
    });

    els.toggleInfinite.addEventListener('change', (e) => {
      state.infiniteEnergy = e.target.checked;
      SOUND.refill();
      showChefToast(
        state.infiniteEnergy
          ? '♾️ 已开启【妹妹无限体力模式】！随便点点点不扣体力喵～'
          : '⚡ 已切回正常体力节奏，随时都可以免费来领体力哦！',
        2800
      );
      saveState();
      renderHud();
    });

    document.getElementById('btn-reset-save').addEventListener('click', () => {
      if (confirm('确定要清空当前存档，从第 1 天重新开始经营【袁岳庭美食街】吗？')) {
        localStorage.removeItem(SAVE_KEY);
        state = createFreshState();
        state.welcomed = true;
        selectedCell = null;
        SOUND.click();
        closeModal('modal-welfare');
        switchTab('kitchen');
        saveState();
        renderAll();
        showChefToast('全新开张啦！岳庭老板加油喵～', 2600);
      }
    });

    // 店铺升级确认按钮
    document.getElementById('btn-confirm-upgrade').addEventListener('click', confirmShopUpgrade);

    // 美食街迎宾胖橘猫互动
    document.getElementById('btn-street-chef').addEventListener('click', () => {
      SOUND.pop();
      const quotes = DATA.CATS.chef.idleQuotes;
      const nextQ = quotes[Math.floor(Math.random() * quotes.length)];
      els.streetChefBubble.textContent = nextQ;
      const rect = document.getElementById('btn-street-chef').getBoundingClientRect();
      spawnSparks(rect.left + 44, rect.top + 30, ['🐾', '💖', '✨']);
    });

    // 通用关闭弹窗按钮 & 点击遮罩关闭
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        SOUND.click();
        closeModal(btn.dataset.close);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop && backdrop.id !== 'modal-welcome') {
          SOUND.click();
          backdrop.hidden = true;
        }
      });
    });
  }

  /* ================= 主定时器（体力恢复、烹饪进度、爆炒倒计时） ================= */
  function startMainLoop() {
    setInterval(() => {
      const now = Date.now();
      let hudDirty = false;

      // 体力自然恢复
      if (!state.infiniteEnergy && state.energy < DATA.MAX_ENERGY) {
        const diffSec = Math.floor((now - state.lastEnergyTs) / 1000);
        const gained = Math.floor(diffSec / DATA.ENERGY_RECOVER_SEC);
        if (gained > 0) {
          state.energy = Math.min(DATA.MAX_ENERGY, state.energy + gained);
          state.lastEnergyTs += gained * DATA.ENERGY_RECOVER_SEC * 1000;
          saveState();
        }
        hudDirty = true;
      }

      // 烹饪进度刷新
      const hasBusyCook = Object.values(state.cookStations).some((s) => s.unlocked && s.busy);
      if (hasBusyCook) {
        tickCookStations();
        renderCookStations();
      }

      // 爆炒时刻倒计时
      if (state.feverEndTs > 0) {
        if (now >= state.feverEndTs) {
          state.feverEndTs = 0;
          saveState();
          renderFever();
        } else {
          renderFever();
        }
      }

      if (hudDirty) renderHud();
    }, 400);
  }

  /* ================= PWA 离线缓存 & iOS 桌面安装引导 ================= */
  function setupPwaAndIosGuide() {
    // 注册 Service Worker 实现全量断网离线畅玩
    if (
      'serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ) {
      navigator.serviceWorker
        .register('./sw.js')
        .then(() => {
          const el = document.getElementById('offline-status-text');
          if (el) el.textContent = '✈️ 已缓存全套素材 · 断网也能离线玩';
        })
        .catch(() => {});
    }

    // 仅在 iOS 浏览器（未添加到桌面）时显示贴心安装提示
    const ua = navigator.userAgent || '';
    const isIOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    const isWeChat = /MicroMessenger/i.test(ua);
    const bar = document.getElementById('ios-install-bar');
    const txt = document.getElementById('ios-install-text');
    const closeBtn = document.getElementById('btn-close-ios-bar');

    if (bar && isIOS && !isStandalone && !sessionStorage.getItem('yyt_ios_tip_closed')) {
      if (isWeChat && txt) {
        txt.textContent = '💡 点右上角「···」→「在默认浏览器打开」，再添加到主屏幕就能变离线 App！';
      }
      bar.hidden = false;
    }

    if (closeBtn && bar) {
      closeBtn.addEventListener('click', () => {
        bar.hidden = true;
        sessionStorage.setItem('yyt_ios_tip_closed', '1');
      });
    }
  }

  /* ================= 启动入口 ================= */
  function init() {
    cacheDom();
    state = loadState();
    SOUND.setMuted(!!state.muted);

    setupBoardPointerEvents();
    setupUiEvents();
    setupPwaAndIosGuide();
    renderAll();
    startMainLoop();

    if (!state.welcomed) {
      openModal('modal-welcome');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
