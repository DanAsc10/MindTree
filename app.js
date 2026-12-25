const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const KEY = 'mindtree_v11';
const THEME_KEY = 'mindtree_theme';
const THEMES = ['default', 'light', 'forest', 'midnight'];
const NODE_W = 178;
const BRANCH_COLORS = ['#8979f5', '#3bb3a5', '#e0a44a', '#d96c9b', '#4c9be8', '#7bc45c'];
let lastTap = {};
const edgesSvg = $('#edges');

let maps = [];
let active = null;
let selected = null;
let scale = 1;
let drag = null;
let toastTimer;

const id = () => Math.random().toString(36).slice(2, 10);

const colors = ['violet', 'teal', 'amber', 'rose'];

const starter = () => ({
    id: id(),
    title: 'Meu projeto',
    nodes: [
        {
            id: 'root',
            parent: null,
            title: 'Meu projeto',
            note: 'Objetivo principal',
            tag: 'OBJETIVO',
            color: 'violet',
            collapsed: false
        },
        {
            id: 'a',
            parent: 'root',
            title: 'Planejamento',
            note: 'Organizar as etapas',
            tag: 'ETAPA',
            color: 'teal',
            collapsed: false
        },
        {
            id: 'b',
            parent: 'root',
            title: 'Execução',
            note: 'Colocar em prática',
            tag: 'ETAPA',
            color: 'amber',
            collapsed: false
        },
        {
            id: 'c',
            parent: 'a',
            title: 'Pesquisa',
            note: 'Referências e requisitos',
            tag: 'TAREFA',
            color: 'rose',
            collapsed: false
        },
        {
            id: 'd',
            parent: 'a',
            title: 'Cronograma',
            note: 'Prazos e prioridades',
            tag: 'TAREFA',
            color: 'teal',
            collapsed: false
        },
        {
            id: 'e',
            parent: 'b',
            title: 'Desenvolvimento',
            note: 'Construção do projeto',
            tag: 'TAREFA',
            color: 'violet',
            collapsed: false
        }
    ],
    updated: Date.now()
});

function current() {
    return maps.find(m => m.id === active);
}

function save() {
    localStorage.setItem(KEY, JSON.stringify(maps));
    $('#saveStatus').textContent = '● Salvo';
}

let undoStack = [];
let snapshot = localStorage.getItem(KEY);
let lastEdit = 0;

function remember() {
    const now = JSON.stringify(maps);
    if (now === snapshot) return;

    // Digitação contínua conta como um único passo
    const typing = document.activeElement?.matches('input, textarea');
    if (snapshot && !(typing && Date.now() - lastEdit < 1000)) {
        undoStack.push(snapshot);
        if (undoStack.length > 50) undoStack.shift();
    }

    snapshot = now;
    lastEdit = Date.now();
}

function undo() {
    if (!undoStack.length) return notify('Nada para desfazer.');

    snapshot = undoStack.pop();
    maps.splice(0, maps.length, ...JSON.parse(snapshot));
    selected = null;
    save();
    render();
}

function changed() {
    remember();
    $('#saveStatus').textContent = '● Salvando…';

    clearTimeout(window.st);

    window.st = setTimeout(save, 350);
}

function notify(t) {
    let el = $('#toast');

    el.textContent = t;
    el.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        el.classList.remove('show');
    }, 1900);
}

function esc(s = '') {
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
}

function descendants(nid) {
    let out = [];

    function walk(p) {
        current().nodes
            .filter(n => n.parent === p)
            .forEach(n => {
                out.push(n.id);
                walk(n.id);
            });
    }

    walk(nid);

    return out;
}

function visibleNodes() {
    let hidden = new Set();

    current().nodes.forEach(n => {
        if (n.collapsed) {
            descendants(n.id).forEach(x => hidden.add(x));
        }
    });

    return current().nodes.filter(n => !hidden.has(n.id));
}

function render() {
    const m = current();
    if (!m) return;

    $('#mapTitle').value = m.title;
    $('#crumbTitle').textContent = m.title;

    $('#mapList').innerHTML = maps.map(map => `
        <button class="map-item ${map.id === active ? 'active' : ''}" data-id="${esc(map.id)}">
            ${esc(map.title)}
        </button>
    `).join('');

    $$('.map-item').forEach(button => {
        button.onclick = () => {
            active = button.dataset.id;
            selected = null;
            render();
        };
    });

    renderTree();
    renderInspector();
}

// POSIÇÕES INICIAIS
// Cada ramo reserva a altura de que precisa, então blocos não se sobrepõem.
function layout(nodes, heights) {
    const xGap = 250;
    const yGap = 28;
    const rootGap = 56;

    const ids = new Set(nodes.map(n => n.id));
    const children = p => nodes.filter(n => n.parent === p);
    const roots = nodes.filter(n => !n.parent || !ids.has(n.parent));
    const sizes = new Map();
    const stack = list =>
        list.reduce((t, k) => t + sizes.get(k.id), 0) +
        yGap * Math.max(0, list.length - 1);

    function measure(n) {
        const kids = children(n.id);
        kids.forEach(measure);
        sizes.set(n.id, Math.max(heights.get(n.id), stack(kids)));
    }

    let maxDepth = 0;

    function place(n, depth, top) {
        const kids = children(n.id);
        const block = sizes.get(n.id);
        const h = heights.get(n.id);
        let center = top + block / 2;

        maxDepth = Math.max(maxDepth, depth);

        if (kids.length) {
            let y = top + (block - stack(kids)) / 2;

            kids.forEach(k => {
                place(k, depth + 1, y);
                y += sizes.get(k.id) + yGap;
            });

            const mid = k => k.y + heights.get(k.id) / 2;
            center = (mid(kids[0]) + mid(kids[kids.length - 1])) / 2;
            center = Math.min(Math.max(center, top + h / 2), top + block - h / 2);
        }

        n.x = depth * xGap;
        n.y = center - h / 2;
    }

    let total = 0;

    roots.forEach(r => {
        measure(r);
        place(r, 0, total);
        total += sizes.get(r.id) + rootGap;
    });

    // Centraliza o conjunto na área visível
    const canvas = $('#canvas');
    const width = maxDepth * xGap + NODE_W;
    const height = Math.max(0, total - rootGap);
    const offsetX = Math.max(40, (canvas.clientWidth / scale - width) / 2);
    const offsetY = Math.max(40, ((canvas.clientHeight - 50) / scale - height) / 2);

    nodes.forEach(n => {
        n.x += offsetX;
        n.y += offsetY;
    });
}

function branchColor(node) {
    const all = current().nodes;
    const get = i => all.find(x => x.id === i);
    let n = node;

    while (get(n.parent)?.parent) n = get(n.parent);

    const i = all.filter(x => x.parent === n.parent).indexOf(n);

    return BRANCH_COLORS[Math.max(0, i) % BRANCH_COLORS.length];
}

function renderTree() {
    const m = current();
    const nodes = visibleNodes();
    const layer = $('#treeLayer');
    const canvas = $('#canvas');
    const { scrollLeft, scrollTop } = canvas;
    const heights = new Map();
    const elements = new Map();

    layer.className = 'tree-layer';
    edgesSvg.innerHTML = '';
    edgesSvg.style.top = '0';
    edgesSvg.style.transform = '';
    // As linhas ficam dentro da mesma camada dos blocos: o zoom vale para ambos
    layer.replaceChildren(edgesSvg);

    nodes.forEach(n => {
        const kids = m.nodes.some(x => x.parent === n.id);
        const el = document.createElement('div');

        el.className = 'tree-node' + (selected === n.id ? ' selected' : '') + (n.parent ? '' : ' root');
        el.dataset.id = n.id;
        el.dataset.color = n.color || 'violet';
        el.style.touchAction = 'none';

        el.innerHTML = `
            <div class="node-tag">${esc(n.tag || 'IDEIA')}</div>
            <div class="node-title">${esc(n.title)}</div>
            ${n.note ? `<div class="node-note">${esc(n.note)}</div>` : ''}
            ${kids
                ? `<button class="node-collapse" title="Recolher/expandir">${n.collapsed ? '+' : '−'} ${descendants(n.id).length}</button>`
                : ''}
        `;

        el.addEventListener('click', e => {
            if (e.target.closest('.node-collapse')) {
                n.collapsed = !n.collapsed;
                renderTree();
                changed();
                return;
            }

            selected = n.id;
            renderTree();
            renderInspector();
        });

        el.addEventListener('pointerdown', e => startDrag(e, n.id));

        layer.append(el);
        elements.set(n.id, el);
    });

    elements.forEach((el, i) => heights.set(i, el.offsetHeight || 90));

    layout(nodes, heights);

    let maxX = 0;
    let maxY = 0;

    nodes.forEach(n => {
        const el = elements.get(n.id);
        el.style.left = n.x + 'px';
        el.style.top = n.y + 'px';
        maxX = Math.max(maxX, n.x + NODE_W + 40);
        maxY = Math.max(maxY, n.y + heights.get(n.id) + 40);
    });

    layer.style.width = maxX + 'px';
    layer.style.height = maxY + 'px';
    edgesSvg.setAttribute('width', maxX);
    edgesSvg.setAttribute('height', maxY);
    edgesSvg.style.width = maxX + 'px';
    edgesSvg.style.height = maxY + 'px';

    nodes.forEach(n => {
        const p = nodes.find(x => x.id === n.parent);
        if (!p) return;

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const right = n.x >= p.x;
        const x1 = p.x + (right ? NODE_W : 0);
        const x2 = n.x + (right ? 0 : NODE_W);
        const y1 = p.y + heights.get(p.id) / 2;
        const y2 = n.y + heights.get(n.id) / 2;
        const mid = (x1 + x2) / 2;

        path.setAttribute('d', `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`);
        path.setAttribute('class', 'tree-edge');
        path.style.stroke = branchColor(n);
        edgesSvg.append(path);
    });

    layer.style.transform = `scale(${scale})`;
    canvas.scrollLeft = scrollLeft;
    canvas.scrollTop = scrollTop;
    $('#zoomValue').textContent = Math.round(scale * 100) + '%';
}

// TEMAS
function applyTheme(theme) {
    if (!THEMES.includes(theme)) theme = 'default';

    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);

    if ($('#themeSelect')) $('#themeSelect').value = theme;
}

function renderInspector() {
    let n = current().nodes.find(x => x.id === selected);
    let box = $('#inspectorBody');

    if (!n) {
        box.innerHTML = `
            <div class="empty">
                <b>⌖</b>
                <strong>Nenhum bloco selecionado</strong>
                <p>Escolha um bloco para editar ou criar subdivisões.</p>
            </div>
        `;

        return;
    }

    box.innerHTML = `
        <div class="field">
            <label>TÍTULO</label>
            <input id="editTitle" maxlength="90" value="${esc(n.title)}">
        </div>

        <div class="field">
            <label>DESCRIÇÃO</label>
            <textarea id="editNote" maxlength="240">${esc(n.note || '')}</textarea>
        </div>

        <div class="field">
            <label>ETIQUETA</label>
            <input id="editTag" maxlength="25" value="${esc(n.tag || 'IDEIA')}">
        </div>

        <div class="field">
            <label>COR</label>

            <div class="colors">
                ${colors.map(c => `
                    <button class="color ${c} ${n.color === c ? 'active' : ''}" data-color="${c}"></button>
                `).join('')}
            </div>
        </div>

        <div class="actions">
            <button class="secondary" id="childBtn">＋ Filho</button>
            <button class="secondary" id="siblingBtn">＋ Irmão</button>
        </div>

        <div class="actions">
            <button class="secondary" id="deleteBtn">Excluir bloco</button>
        </div>
    `;

    [
        ['editTitle', 'title'],
        ['editNote', 'note'],
        ['editTag', 'tag']
    ].forEach(([el, key]) => {
        $('#' + el).oninput = e => {
            n[key] = e.target.value;

            renderTree();
            changed();
        };
    });

    $$('.color').forEach(b => {
        b.onclick = () => {
            n.color = b.dataset.color;

            renderTree();
            renderInspector();
            changed();
        };
    });

    $('#childBtn').onclick = () => addNode(n.id);
    $('#siblingBtn').onclick = () => addNode(n.parent);
    $('#deleteBtn').onclick = deleteNode;
}

function addNode(parent) {
    let n = {
        id: id(),
        parent,
        title: 'Nova ideia',
        note: 'Descreva esta ideia',
        tag: 'IDEIA',
        color: 'violet',
        collapsed: false
    };

    current().nodes.push(n);

    if (parent) {
        let p = current().nodes.find(x => x.id === parent);

        if (p) {
            p.collapsed = false;
        }
    }

    selected = n.id;

    render();
    changed();

    $('#editTitle').focus();
    $('#editTitle').select();
}

function deleteNode() {
    if (!selected) return;

    let ids = [selected, ...descendants(selected)];

    current().nodes = current().nodes.filter(
        n => !ids.includes(n.id)
    );

    selected = null;

    render();
    changed();

    notify('Bloco e suas subdivisões removidos.');
}

// Os eventos ficam na janela: soltar o botão sempre é detectado
function startDrag(e, nid) {
    if (e.button !== 0 || e.target.closest('button')) return;

    e.preventDefault(); // impede a seleção de texto e o arraste nativo
    document.activeElement?.blur();

    drag = { id: nid, x: e.clientX, y: e.clientY, moved: false };

    window.addEventListener('pointermove', moveDrag);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', cancelDrag);
}

function stopListening() {
    window.removeEventListener('pointermove', moveDrag);
    window.removeEventListener('pointerup', endDrag);
    window.removeEventListener('pointercancel', cancelDrag);
}

function cancelDrag() {
    stopListening();
    drag = null;
    renderTree();
}

// Primeiro bloco sob o ponteiro, ignorando o que está sendo arrastado
function nodeAt(x, y, moving) {
    return document.elementsFromPoint(x, y)
        .map(el => el.closest('.tree-node'))
        .find(el => el && el.dataset.id !== moving);
}

function moveDrag(e) {
    if (!drag) return;

    // Botão já solto sem aviso do navegador: conclui agora
    if (e.pointerType === 'mouse' && e.buttons === 0) return endDrag(e);

    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;

    if (Math.abs(dx) + Math.abs(dy) > 7) drag.moved = true;
    if (!drag.moved) return;

    const source = current().nodes.find(n => n.id === drag.id);
    const el = $(`.tree-node[data-id="${drag.id}"]`);
    const box = $('#treeLayer').getBoundingClientRect();
    const x1 = source.x + NODE_W / 2;
    const y1 = source.y + el.offsetHeight / 2;
    let line = $('#dragLine');

    if (!line) {
        line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        line.id = 'dragLine';
        line.setAttribute('class', 'tree-edge');
        line.setAttribute('stroke-dasharray', '6 5');
        edgesSvg.append(line);
    }

    line.setAttribute('d',
        `M${x1},${y1} L${(e.clientX - box.left) / scale},${(e.clientY - box.top) / scale}`);

    const target = nodeAt(e.clientX, e.clientY, drag.id);

    $$('.tree-node').forEach(x => x.classList.toggle('drop-target', x === target));
}

function endDrag(e) {
    if (!drag) return;

    stopListening();

    // Arrastar de A até B: B vira uma ramificação de A
    const source = drag.id;
    const wasMoved = drag.moved;
    const target = wasMoved ? nodeAt(e.clientX, e.clientY, source) : null;

    if (target) {
        const child = current().nodes.find(n => n.id === target.dataset.id);

        if (!descendants(source).includes(child.id) && source !== child.id) {
            child.parent = source;
            current().nodes.find(n => n.id === source).collapsed = false;
            notify('Ramificação criada.');
        } else {
            notify('Não é possível criar uma relação circular.');
        }
    }

    selected = source;
    drag = null;

    render();
    if (target) changed();

    // Duplo clique: editar o título
    if (!wasMoved) {
        if (lastTap.id === source && Date.now() - lastTap.time < 350) editTitle();
        lastTap = { id: source, time: Date.now() };
    }
}

function editTitle() {
    $('#editTitle')?.focus();
    $('#editTitle')?.select();
}

// ATALHOS (como no MindMapFlow)
document.addEventListener('keydown', e => {
    if (e.target.id === 'editTitle' && (e.key === 'Enter' || e.key === 'Escape')) {
        e.preventDefault();
        e.target.blur();
        return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' &&
        !e.target.closest('input, textarea')) {
        e.preventDefault();
        undo();
        return;
    }

    if ($('#editorView').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, button, a')) return;

    const n = current().nodes.find(x => x.id === selected);
    if (!n) return;

    const actions = {
        Tab: () => addNode(n.id),
        Enter: () => addNode(n.parent),
        F2: editTitle,
        Delete: deleteNode,
        ' ': () => {
            n.collapsed = !n.collapsed;
            renderTree();
            changed();
        }
    };

    if (actions[e.key]) {
        e.preventDefault();
        actions[e.key]();
    }
});

// Arrastar o fundo move a visão (no celular o toque já faz isso)
$('#canvas').addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (e.target.closest('.tree-node, .toolbar')) return;

    e.preventDefault();

    const canvas = $('#canvas');
    const start = { x: e.clientX + canvas.scrollLeft, y: e.clientY + canvas.scrollTop };
    const move = ev => {
        canvas.scrollLeft = start.x - ev.clientX;
        canvas.scrollTop = start.y - ev.clientY;
    };
    const stop = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', stop);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
});

function newMap() {
    let m = {
        id: id(),
        title: 'Novo mapa',
        nodes: []
    };

    maps.unshift(m);

    active = m.id;
    selected = null;

    render();
    changed();

    notify('Novo mapa criado.');
}

function view(v) {
    $('#editorView').hidden = v !== 'editor';
    $('#templatesView').hidden = v !== 'templates';

    $$('.nav').forEach(b => {
        b.classList.toggle('active', b.dataset.view === v);
    });
}

const samples = {
    project: [
        'Organização de projetos',
        [
            'Objetivos',
            'Planejamento',
            'Execução',
            'Recursos',
            'Cronograma',
            'Resultados'
        ]
    ],

    app: [
        'Desenvolvimento de aplicativos',
        [
            'Pesquisa',
            'Produto',
            'Interface',
            'Programação',
            'Testes',
            'Publicação'
        ]
    ],

    study: [
        'Mapa de estudos',
        [
            'Conceitos',
            'Contexto',
            'Características',
            'Exemplos',
            'Resumo',
            'Questões'
        ]
    ]
};

function template(k) {
    let [title, items] = samples[k];

    let root = {
        id: id(),
        parent: null,
        title,
        note: 'Objetivo central',
        tag: 'PROJETO',
        color: 'violet',
        collapsed: false
    };

    let nodes = [
        root,

        ...items.map((t, i) => ({
            id: id(),
            parent: root.id,
            title: t,
            note: 'Adicione detalhes aqui',
            tag: 'CATEGORIA',
            color: colors[i % 4],
            collapsed: false
        }))
    ];

    maps.unshift({
        id: id(),
        title,
        nodes
    });

    active = maps[0].id;
    selected = null;

    view('editor');
    render();
    changed();

    notify('Modelo criado.');
}

function exportJSON() {
    let blob = new Blob(
        [JSON.stringify(current(), null, 2)],
        { type: 'application/json' }
    );

    let a = document.createElement('a');

    a.href = URL.createObjectURL(blob);

    a.download = current().title.replace(
        /[^a-z0-9-_]/gi,
        '_'
    ) + '.json';

    a.click();

    setTimeout(() => URL.revokeObjectURL(a.href), 0);
}

// EVENTOS

$('#newMap').onclick = newMap;

$('#addRoot').onclick = () => addNode(null);

$('#addChild').onclick = () => {
    selected
        ? addNode(selected)
        : notify('Selecione um bloco primeiro.');
};

$('#addSibling').onclick = () => {
    let n = current().nodes.find(x => x.id === selected);

    if (n) {
        addNode(n.parent);
    } else {
        notify('Selecione um bloco primeiro.');
    }
};

$('#collapseAll').onclick = () => {
    current().nodes.forEach(n => {
        if (current().nodes.some(x => x.parent === n.id)) {
            n.collapsed = true;
        }
    });

    renderTree();
    changed();
};

$('#expandAll').onclick = () => {
    current().nodes.forEach(n => {
        n.collapsed = false;
    });

    renderTree();
    changed();
};

$('#save').onclick = () => {
    save();
    notify('Mapa salvo neste dispositivo.');
};

$('#saveNow').onclick = () => {
    save();
    notify('Salvo.');
};

$('#mapTitle').oninput = e => {
    current().title = e.target.value;

    $('#crumbTitle').textContent = e.target.value;

    $('#mapList').querySelectorAll('.map-item').forEach(b => {
        if (b.dataset.id === active) {
            b.textContent = e.target.value;
        }
    });

    changed();
};

$('#export').onclick = exportJSON;

$('#zoomIn').onclick = () => {
    scale = Math.min(1.5, scale + 0.1);
    renderTree();
};

$('#zoomOut').onclick = () => {
    scale = Math.max(0.55, scale - 0.1);
    renderTree();
};

$('#resetZoom').onclick = () => {
    scale = 1;
    renderTree();
};

$$('.nav').forEach(b => {
    b.onclick = () => {
        view(b.dataset.view);
        $('#sidebar').classList.remove('open');
    };
});

$$('.template').forEach(b => {
    b.onclick = () => template(b.dataset.template);
});

$('#back').onclick = () => view('editor');

$('#menu').onclick = () => {
    $('#sidebar').classList.toggle('open');
};

if ($('#themeSelect')) $('#themeSelect').onchange = e => applyTheme(e.target.value);

window.addEventListener('resize', () => {
    if (!drag) renderTree();
});

function exportPng() {
    const nodes = $$('.tree-node');
    if (!nodes.length) return notify('O mapa está vazio.');

    const layer = $('#treeLayer');
    const out = document.createElement('canvas');
    const width = parseFloat(layer.style.width);
    const height = parseFloat(layer.style.height);
    out.width = width * 2;
    out.height = height * 2;

    const c = out.getContext('2d');
    c.scale(2, 2);
    c.fillStyle = getComputedStyle($('#canvas')).backgroundColor;
    c.fillRect(0, 0, width, height);
    c.lineWidth = 2;

    $$('#edges path').forEach(p => {
        c.strokeStyle = p.style.stroke;
        c.stroke(new Path2D(p.getAttribute('d')));
    });

    nodes.forEach(el => {
        const x = el.offsetLeft;
        const y = el.offsetTop;
        const style = getComputedStyle(el);

        c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--node');
        c.strokeStyle = style.borderColor;
        c.beginPath();
        c.rect(x, y, el.offsetWidth, el.offsetHeight);
        c.fill();
        c.stroke();

        c.fillStyle = style.color;
        el.querySelectorAll('.node-tag, .node-title, .node-note').forEach(t => {
            const s = getComputedStyle(t);
            c.font = `${s.fontWeight} ${s.fontSize} sans-serif`;

            let line = '';
            let ty = y + t.offsetTop + parseFloat(s.fontSize);

            t.textContent.split(' ').forEach(word => {
                if (line && c.measureText(line + ' ' + word).width > t.offsetWidth) {
                    c.fillText(line, x + t.offsetLeft, ty, t.offsetWidth);
                    line = word;
                    ty += parseFloat(s.fontSize) * 1.3;
                } else {
                    line = line ? line + ' ' + word : word;
                }
            });

            c.fillText(line, x + t.offsetLeft, ty, t.offsetWidth);
        });
    });

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = 'mindtree.png';
    a.click();
}

if ($('#exportPng')) $('#exportPng').onclick = exportPng;

// INICIALIZAÇÃO

applyTheme(localStorage.getItem(THEME_KEY));

try {
    maps = JSON.parse(localStorage.getItem(KEY) || '[]');
} catch {
    maps = [];
}

if (!maps.length) {
    maps = [starter()];
    save();
}

active = maps[0].id;

render();

// Recalcula as alturas depois que as fontes carregam
document.fonts?.ready.then(renderTree);
