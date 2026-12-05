
// ============================================================
// 补给选取（boss 关专属，每个阵容独立）
//
// 每张卡 = 一个补给选项，顺序即「优先拿哪个」。
// 拖拽调整顺序；数据存在 t.supplyPicks（每个阵容一份）。
// ============================================================

// 默认补给项（与 static/supply/ 下的中文名图片一一对应）
const SUPPLY_DEFAULTS = [
    { id: 'all',      name: '全部植物', img: '全部植物.png' },
    { id: 'orange',   name: '橙色植物', img: '橙色植物.png' },
    { id: 'purple',   name: '紫色植物', img: '紫色植物.png' },
    { id: 'blue',     name: '蓝色植物', img: '蓝色植物.png' },
    { id: 'green',    name: '绿色植物', img: '绿色植物.png' },
    { id: 'white',    name: '白色植物', img: '白色植物.png' },
    { id: 'artifact', name: '神器',     img: '神器.png' },
    { id: 'sun',      name: '能量豆',   img: '能量豆.png' }
];

// 补给图片目录（Flask static 挂在 /static/...，见 HANDOFF 约定）
const SUPPLY_IMG_DIR = 'static/supply/';

// 候选补给项（「可选补给项」图库里能选的全部图片）
const SUPPLY_VIEW = { id: 'view', name: '1000金币查看', img: '查看.png' };
const SUPPLY_CANDIDATES = SUPPLY_DEFAULTS.concat([
    { id: 'cucumber', name: '黄瓜', img: 'bomb.png' },
    SUPPLY_VIEW
]);

// 取当前阵容的补给列表（没有就按默认初始化）
function jobSupplyList(t) {
    if (!t) return [];
    if (!Array.isArray(t.supplyPicks)) {
        // 默认给前 5 项（与参考实现的 5 张卡一致）
        t.supplyPicks = SUPPLY_DEFAULTS.slice(0, 5).map(function (d) {
            return { id: d.id, name: d.name, img: d.img };
        });
    }
    return t.supplyPicks;
}

function jobToggleSupplyItem(cand) {
    const t = jobTables[currentTable];
    if (!t) return;
    const list = jobSupplyList(t);
    const key = jobSupplyItemKey(cand);
    const at = list.findIndex(function (x) { return jobSupplyItemKey(x) === key; });

    if (at >= 0) {
        list.splice(at, 1);
        setStatus('－ 已移除补给项：' + cand.name);
    } else {
        list.push({ id: cand.id, name: cand.name, img: cand.img });
        setStatus('＋ 已添加补给项：' + cand.name);
    }
    jobRenderSupply();
    jobRenderSupplyPicker();
    jobSaveLocal();
}

// 渲染卡片堆叠
function jobRenderSupply() {
    const stage = document.getElementById('supplyStage');
    const badge = document.getElementById('supplyCount');
    if (!stage) return;

    const t = jobTables[currentTable];
    stage.innerHTML = '';
    if (!t) return;

    const list = jobSupplyList(t);
    if (badge) badge.textContent = String(list.length);

    if (!list.length) {
        const empty = document.createElement('div');
        empty.className = 'supply-empty';
        empty.textContent = '还没有补给项，点下面的图库添加';
        stage.appendChild(empty);
        return;
    }

    list.forEach(function (item, i) {
        const card = document.createElement('div');
        const name = jobSupplyItemKey(item) === SUPPLY_VIEW.id ? SUPPLY_VIEW.name : item.name;
        card.className = 'supply-card';
        card.draggable = true;
        card.dataset.idx = String(i);
        // ★ 关键：把序号写进 CSS 变量，位移由 CSS 一次算出
        card.style.setProperty('--i', String(i));
        card.title = name + '（拖拽调整顺序）';

        const img = document.createElement('div');
        img.className = 'sc-img';
        if (item.img) {
            const el = document.createElement('img');
            el.src = SUPPLY_IMG_DIR + encodeURIComponent(item.img);
            el.alt = name || '';
            el.draggable = false;          // 让拖拽事件落在卡片上，不是图片上
            el.onerror = function () {
                // 图片缺失时退化成 emoji，不显示破图
                this.style.display = 'none';
                img.textContent = item.icon || '📦';
            };
            img.appendChild(el);
        } else {
            img.textContent = item.icon || '📦';
        }
        card.appendChild(img);

        const ord = document.createElement('span');
        ord.className = 'sc-order';
        ord.textContent = String(i + 1);
        card.appendChild(ord);

        // 删除按钮：从补给列表里去掉这一项
        const del = document.createElement('button');
        del.className = 'sc-del';
        del.textContent = '×';
        del.title = '删除这一项';
        del.addEventListener('click', function (e) {
            e.stopPropagation();
            list.splice(list.indexOf(item), 1);
            jobRenderSupply();
            jobRenderSupplyPicker();
            jobSaveLocal();
        });
        card.appendChild(del);

        const nm = document.createElement('div');
        nm.className = 'sc-name';
        nm.textContent = name;
        card.appendChild(nm);

        // ★ ← / → 移一位（2026-11-02）：**触屏浏览器不支持 HTML5 draggable**，
        //   手机端「补给顺序」原本完全改不了（这是全仓最后一个只能拖的地方）。
        //   ★ 桌面不显示（拖动更好用），只在 `body.m-app` 下出现（见 base.css）。
        const nav = document.createElement('div');
        nav.className = 'sc-nav';
        [-1, 1].forEach(function (d) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sc-nav-btn';
            btn.textContent = (d < 0) ? '←' : '→';
            btn.title = (d < 0) ? '往前挪一位（先拿）' : '往后挪一位（后拿）';
            btn.addEventListener('click', function (e) {
                e.stopPropagation();                       // 别触发「点卡片打开补给库」
                const j = i + d;
                if (j < 0 || j >= list.length) {
                    setStatus('⚠️ 已经是' + (d < 0 ? '第一个' : '最后一个') + '了');
                    return;
                }
                jobCommitSupplyOrder(list, i, j);
            });
            nav.appendChild(btn);
        });
        card.appendChild(nav);

        // ---- 拖拽排序 ----
        card.addEventListener('dragstart', function (e) {
            e.dataTransfer.setData('text/plain', String(i));
            e.dataTransfer.effectAllowed = 'move';
            card.style.opacity = '0.4';
        });
        card.addEventListener('dragend', function () { card.style.opacity = ''; });
        card.addEventListener('dragover', function (e) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
        });
        card.addEventListener('drop', function (e) {
            e.preventDefault();
            const from = parseInt(e.dataTransfer.getData('text/plain'), 10);
            const to = i;
            jobCommitSupplyOrder(list, from, to);
        });

        // 悬停时按「距离」给所有卡下发位移：离得越远退得越多（扇子张开）
        // 被悬停那张单独加 .sc-lifted（上浮 + 微旋 + 放大）
        card.addEventListener('mouseenter', function () { jobSupplyHover(i, true); });
        card.addEventListener('mouseleave', function () { jobSupplyHover(i, false); });

        // 点卡片 -> 打开选择弹窗（便于换掉这一项）
        card.addEventListener('click', function () {
            jobOpenSupplyPicker();
        });

        stage.appendChild(card);
    });

    // 空白区提示
    const hint = document.getElementById('supplyHint');
    if (hint) hint.textContent = '按序号选取，排到金币时才翻第 4 张';
}

// 拖拽和触屏箭头共用同一个优先级列表。
function jobCommitSupplyOrder(list, from, to) {
    if (!Number.isInteger(from) || from < 0 || from >= list.length
        || !Number.isInteger(to) || to < 0 || to >= list.length || from === to) return;
    const moved = list.splice(from, 1)[0];
    list.splice(to, 0, moved);
    jobRenderSupply();
    jobSaveLocal();
    setStatus('↔ 已调整补给顺序：第 ' + (from + 1) + ' 位 → 第 ' + (to + 1) + ' 位');
}

// 悬停/离开时重算所有卡片的让位
//   hoverIdx 那张：加 .sc-lifted（CSS 负责上浮+旋转+放大）
//   其余：shift = (自己的序号 - hoverIdx) * 基准位移
//         负数往左退、正数往右退，越远退越多 -> 整叠像扇子张开
//
// ⚠️ 为什么用 left 而不是 transform：
//   实测 `transition: transform` + JS 写 transform 时，inline 值虽然对了，
//   但卡片在屏幕上的渲染位置完全不变（Chromium 的合成层问题）。
//   改成过渡 `left`（布局属性）实测可靠，且视觉上同样是平滑位移。
function jobSupplyHover(hoverIdx, on) {
    const stage = document.getElementById('supplyStage');
    if (!stage) return;
    const sec = document.getElementById('supplySection');
    let shiftBase = 34;
    if (sec) {
        const parsed = parseFloat(getComputedStyle(sec).getPropertyValue('--sc-shift'));
        if (!isNaN(parsed)) shiftBase = parsed;
    }

    Array.from(stage.querySelectorAll('.supply-card')).forEach(function (c) {
        const i = parseInt(c.style.getPropertyValue('--i'), 10) || 0;
        if (!on || i === hoverIdx) {
            // 复位；抽出那张的位移交给 .sc-lifted
            if (on && i === hoverIdx) c.classList.add('sc-lifted');
            else c.classList.remove('sc-lifted');
            c.style.setProperty('--shift-x', '0px');
        } else {
            c.classList.remove('sc-lifted');
            c.style.setProperty('--shift-x', ((i - hoverIdx) * shiftBase) + 'px');
        }
    });
}
