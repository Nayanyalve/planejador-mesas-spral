const tables = [
  { name: 'Mesa 1', w: 3.2, l: 60 },
  { name: 'Mesa 2', w: 3.6, l: 18 },
  { name: 'Mesa 3', w: 2.5, l: 25 },
  { name: 'Mesa 4', w: 3, l: 25 }
];

let selected = 0;
let records = [];

try {
  records = JSON.parse(localStorage.getItem('planejadorMesasProjetos') || '[]');
} catch {}

// Atualiza registos antigos para os novos campos.
records = records.map(project => ({
  ...project,
  quantity: Number(project.quantity) || 1,
  sameDay: project.sameDay || 'nao'
}));

const $ = selector => document.querySelector(selector);
const tableList = $('#tables');

function fmt(number) {
  return Number(number).toLocaleString('pt-BR', {
    maximumFractionDigits: 2
  });
}

function esc(text) {
  return String(text).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[character]));
}

tables.forEach((table, index) => {
  const element = document.createElement('div');
  element.className = 'tableopt' + (index === 0 ? ' selected' : '');
  element.innerHTML = `
    <div class="radio"></div>
    <div>
      <div class="tname">${table.name}</div>
      <div class="tdim">${fmt(table.w)} m × ${fmt(table.l)} m</div>
    </div>
  `;

  element.onclick = () => {
    selected = index;
    document.querySelectorAll('.tableopt').forEach((item, itemIndex) => {
      item.classList.toggle('selected', itemIndex === index);
    });
    render();
  };

  tableList.appendChild(element);
});

function getUsage(items) {
  return items.reduce((total, project) => {
    const lengthWithGap = Number(project.length) + Number(project.gap) / 100;
    return total + lengthWithGap * Number(project.quantity || 1);
  }, 0);
}

function render() {
  const table = tables[selected];
  const items = records.filter(project => project.table === selected);
  const used = getUsage(items);
  const percentage = used / table.l * 100;
  const over = used > table.l;
  const near = percentage >= 80 && !over;
  const widthBad = items.some(project => Number(project.width) > table.w);

  $('#summaryName').textContent = table.name;
  $('#chosen').textContent =
    `Largura ${fmt(table.w)} m · comprimento ${fmt(table.l)} m`;

  const title = over
    ? 'Comprimento da mesa excedido'
    : widthBad
      ? 'Há projeto mais largo que a mesa'
      : near
        ? 'Mesa próxima do limite'
        : items.length
          ? 'Projetos cabem na mesa'
          : 'Mesa livre';

  const message = over
    ? `O planejado ultrapassa a mesa em ${fmt(used - table.l)} m, contando as folgas e quantidades.`
    : widthBad
      ? 'Um ou mais projetos excedem a largura disponível.'
      : near
        ? `Restam ${fmt(table.l - used)} m. Revise as margens antes de confirmar a produção.`
        : `Restam ${fmt(table.l - used)} m de comprimento.`;

  $('#statusTitle').textContent = title;
  $('#statusText').textContent = message;
  $('#dot').style.background = over || widthBad
    ? '#ff9b82'
    : near
      ? '#f2c466'
      : '#d10b24';

  $('#percent').textContent = fmt(percentage);
  $('#fill').style.width = Math.min(percentage, 100) + '%';
  $('#fill').style.background = over || widthBad
    ? '#ff9b82'
    : near
      ? '#f2c466'
      : '#d10b24';

  $('#used').textContent = `Ocupado: ${fmt(used)} m`;
  $('#capacity').textContent = `Mesa: ${fmt(table.l)} m`;
  $('#projectCount').textContent =
    `${items.length} ${items.length === 1 ? 'projeto' : 'projetos'}`;
  $('#empty').style.display = items.length ? 'none' : 'block';

  const projectList = $('#projectList');
  projectList.innerHTML = '';

  items.forEach((project, index) => {
    const onePieceUsage =
      Number(project.length) + Number(project.gap) / 100;

    const projectUsage =
      onePieceUsage * Number(project.quantity || 1);

    const cumulativeUsage = items
      .slice(0, index + 1)
      .reduce((total, item) => {
        const itemUsage =
          Number(item.length) + Number(item.gap) / 100;

        return total + itemUsage * Number(item.quantity || 1);
      }, 0);

    const projectOver =
      cumulativeUsage > table.l || Number(project.width) > table.w;

    const projectNear =
      !projectOver && cumulativeUsage / table.l >= 0.8;

    const row = document.createElement('article');
    row.className = 'project';
    row.innerHTML = `
      <div>
        <div class="pname">${esc(project.company)} · ${esc(project.piece)}</div>
        <div class="pmeta">
          ${fmt(project.length)} m comp. × ${fmt(project.width)} m larg.
          · quantidade: ${fmt(project.quantity || 1)}
          · folga ${fmt(project.gap)} cm
        </div>
        <div class="pmeta">
          Reserva: ${fmt(projectUsage)} m no comprimento
        </div>
        <div class="pmeta">
          Precisa ser feito no mesmo dia que os outros:
          ${project.sameDay === 'sim' ? 'Sim' : 'Não'}
        </div>
        <div class="pdate">Planejado em ${esc(project.date)}</div>
      </div>
      <span class="pstate ${
        projectOver ? 'over' : projectNear ? 'near' : 'ok'
      }">
        ${projectOver ? 'Excede a mesa' : projectNear ? 'Próxima do limite' : 'Cabe'}
      </span>
      <button class="delete" type="button" data-id="${esc(project.id)}">
        Remover projeto
      </button>
    `;

    projectList.appendChild(row);
  });

  projectList.querySelectorAll('.delete').forEach(button => {
    button.onclick = () => {
      records = records.filter(project => project.id !== button.dataset.id);
      persist();
      render();
    };
  });
}

function persist() {
  localStorage.setItem(
    'planejadorMesasProjetos',
    JSON.stringify(records)
  );
}

$('#projectForm').addEventListener('submit', event => {
  event.preventDefault();
  $('#error').textContent = '';

  if (!event.currentTarget.reportValidity()) return;

  const company = $('#company').value.trim();
  const piece = $('#piece').value.trim();
  const length = Number($('#length').value);
  const width = Number($('#width').value);
  const quantity = Number($('#quantity').value);
  const gap = Number($('#gap').value);
  const sameDay = $('#sameDay').value;

  if (
    !company ||
    !piece ||
    length <= 0 ||
    width <= 0 ||
    quantity < 1 ||
    gap < 20 ||
    !sameDay
  ) {
    $('#error').textContent =
      'Preencha todos os campos com medidas válidas.';
    return;
  }

  const date = new Date().toLocaleDateString('pt-BR');

  records.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    table: selected,
    company,
    piece,
    length,
    width,
    quantity,
    gap,
    sameDay,
    date
  });

  persist();
  event.currentTarget.reset();
  render();
});

render();