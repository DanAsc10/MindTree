
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const KEY = 'mindtree_v11';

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

function changed() {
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

function layout() {
    let m = current();
    let visible = visibleNodes();

    let children = p => visible.filter(n => n.parent === p);
    let root = visible.filter(n => !n.parent);

    let xGap = 235;
    let yGap = 125;
    let cursor = 0;

    function place(n, depth) {
        let kids = children(n.id);

        if (kids.length) {
            kids.forEach(k => place(k, depth + 1));

            let ys = kids.map(k => k.y);

            n.y = (Math.min(...ys) + Math.max(...ys)) / 2;
        } else {
            n.y = 80 + cursor * yGap;
            cursor++;
        }

        n.x = 75 + depth * xGap;
    }

    root.forEach(r => place(r, 0));

    if (root.length === 1) {
        root[0].y = Math.max(100, root[0].y);
    }

    return visible;
}

function render() {
    let m = current();

    $('#mapTitle').value = m.title;
    $('#crumbTitle').textContent = m.title;

    $('#mapList').innerHTML = maps.map(x => `
        <button class="map-item ${x.id === active ? 'active' : ''}" data-id="${x.id}">
            ${esc(x.title)}
        </button>
    `).join('');

    $$('.map-item').forEach(b => {
        b.onclick = () => {
            active = b.dataset.id;
            selected = null;
            render();
        };
    });

    renderTree();
    renderInspector();
}

function renderTree() {
    let m = current();
    let nodes = layout();

    let layer = $('#treeLayer');
    let svg = $('#edges');

    layer.className = 'tree-layer';
    layer.innerHTML = '';
    svg.innerHTML = '';

    let maxX = 900;
    let maxY = 600;

    nodes.forEach(n => {
        maxX = Math.max(maxX, n.x + 210);
        maxY = Math.max(maxY, n.y + 120);
    });

    layer.style.width = maxX + 'px';
    layer.style.height = maxY + 'px';

    svg.setAttribute('width', maxX);
    svg.setAttribute('height', maxY);

    svg.style.width = maxX + 'px';
    svg.style.height = maxY + 'px';

    m.nodes
        .filter(n =>
            nodes.some(v => v.id === n.id) &&
            n.parent &&
            nodes.some(v => v.id === n.parent)
        )
        .forEach(n => {
            let p = m.nodes.find(x => x.id === n.parent);

            let path = document.createElementNS(
                'http://www.w3.org/2000/svg',
                'path'
            );

            let x1 = p.x + 178;
            let y1 = p.y + 35;
            let x2 = n.x;
            let y2 = n.y + 35;

            let mid = (x1 + x2) / 2;

            path.setAttribute(
                'd',
                `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`
            );

            path.setAttribute('class', 'tree-edge');

            svg.append(path);
        });

    nodes.forEach(n => {
        let kids = m.nodes.filter(x => x.parent === n.id).length;

        let el = document.createElement('div');

        el.className = 'tree-node' + (
            selected === n.id ? ' selected' : ''
        );

        el.dataset.id = n.id;
        el.dataset.color = n.color || 'violet';

        el.style.left = n.x + 'px';
        el.style.top = n.y + 'px';

        el.innerHTML = `
            <div class="node-tag">${esc(n.tag || 'IDEIA')}</div>

            <div class="node-title">${esc(n.title)}</div>

            ${n.note
                ? `<div class="node-note">${esc(n.note)}</div>`
                : ''
            }

            ${kids
                ? `<button class="node-collapse" title="Recolher/expandir">
                    ${n.collapsed ? '+' : '−'} ${descendants(n.id).length}
                </button>`
                : ''
            }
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

        el.addEventListener('pointerdown', e => {
            startDrag(e, n.id);
        });

        layer.append(el);
    });

    // ZOOM DOS BLOCOS E DAS LINHAS SVG

    layer.style.transform = `scale(${scale})`;

    svg.style.transform = `scale(${scale})`;
    svg.style.transformOrigin = '0 0';

    $('#zoomValue').textContent = Math.round(scale * 100) + '%';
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

            let node = $(`.tree-node[data-id="${n.id}"]`);

            if (node) {
                let target = node.querySelector(
                    key === 'title'
                        ? '.node-title'
                        : key === 'note'
                            ? '.node-note'
                            : '.node-tag'
                );

                if (target) {
                    target.textContent = e.target.value;
                } else {
                    renderTree();
                }
            }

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

function startDrag(e, nid) {
    if (e.target.closest('button')) return;

    let el = e.currentTarget;

    drag = {
        id: nid,
        x: e.clientX,
        y: e.clientY,
        moved: false
    };

    el.setPointerCapture(e.pointerId);

    el.addEventListener('pointermove', moveDrag);
    el.addEventListener('pointerup', endDrag, { once: true });
}

function moveDrag(e) {
    if (!drag) return;

    let dx = e.clientX - drag.x;
    let dy = e.clientY - drag.y;

    if (Math.abs(dx) + Math.abs(dy) > 7) {
        drag.moved = true;
    }

    if (!drag.moved) return;

    let el = $(`.tree-node[data-id="${drag.id}"]`);

    el.style.transform = `translate(${dx}px,${dy}px)`;
    el.style.zIndex = 9;

    let target = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest('.tree-node');

    $$('.tree-node').forEach(x => {
        x.classList.toggle(
            'drop-target',
            !!target &&
            x === target &&
            x.dataset.id !== drag.id
        );
    });
}

function endDrag(e) {
    if (!drag) return;

    let moving = drag.id;
    let wasMoved = drag.moved;

    let target = wasMoved
        ? document.elementFromPoint(e.clientX, e.clientY)?.closest('.tree-node')
        : null;

    $$('.tree-node').forEach(x => {
        x.style.transform = '';
        x.style.zIndex = '';
        x.classList.remove('drop-target');
    });

    if (wasMoved && target && target.dataset.id !== moving) {
        let blocked = [moving, ...descendants(moving)];

        if (!blocked.includes(target.dataset.id)) {
            current().nodes.find(n => n.id === moving).parent = target.dataset.id;

            target.dataset.id && (
                current().nodes.find(n => n.id === target.dataset.id).collapsed = false
            );

            notify('Bloco movido para dentro da categoria.');
        } else {
            notify('Não é possível criar uma relação circular.');
        }
    } else if (wasMoved && !target) {
        let n = current().nodes.find(x => x.id === moving);

        n.parent = null;

        notify('Bloco movido para o nível principal.');
    }

    selected = moving;
    drag = null;

    render();
    changed();
}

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

    URL.revokeObjectURL(a.href);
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

// INICIALIZAÇÃO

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
