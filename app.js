const STORAGE_KEY = 'gastrokonserzh-payment-flow-v5';
const state = { data: null, original: null, editMode: false, selectedId: null, zoom: 1 };
const $ = (selector) => document.querySelector(selector);
const actor = (id) => state.data.participants.find((item) => item.id === id);
const typeInfo = (type) => state.data.legend.find((item) => item.type === type);

async function loadData() {
  const response = await fetch('data.json?v=5');
  if (!response.ok) throw new Error('Не удалось загрузить data.json');
  const original = await response.json();
  state.original = structuredClone(original);
  const saved = localStorage.getItem(STORAGE_KEY);
  state.data = saved ? JSON.parse(saved) : original;
  render();
  setStatus(saved ? 'Загружены изменения из этого браузера' : 'Показана исходная версия схемы');
}

function save(message = 'Изменения сохранены в браузере') {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
  render();
  setStatus(message);
}

function setStatus(message) { $('#status').textContent = message; }
function escapeHtml(value = '') { const div = document.createElement('div'); div.textContent = value; return div.innerHTML; }

function render() {
  document.title = `${state.data.meta.title} — Гастроконсьерж`;
  $('#pageTitle').textContent = state.data.meta.title;
  $('#titleInput').value = state.data.meta.title;
  $('#commissionInput').value = state.data.meta.commission ?? '';
  $('#supplierShareInput').value = state.data.meta.supplierShare ?? '';
  $('#participantGrid').innerHTML = state.data.participants.map((p) => `<article class="participant" style="--actor-color:${p.color}"><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.description)}</p></article>`).join('');
  $('#legend').innerHTML = state.data.legend.map((item) => `<span class="legend-item"><span class="legend-swatch" style="--legend-color:${item.color}"></span>${escapeHtml(item.label)}</span>`).join('');
  $('#flow').innerHTML = state.data.stages.map((stage, index) => {
    const owner = actor(stage.actor); const type = typeInfo(stage.type);
    const shareLabel = stage.id === 'split' ? `<p class="note"><strong>Площадка: ${state.data.meta.commission ?? 'не задано'}${state.data.meta.commission == null ? '' : '%'} · Paradis Exotic: остаток по согласованной формуле · Глобус: ${state.data.meta.supplierShare ?? 'не задано'}${state.data.meta.supplierShare == null ? '' : '%'} (только если есть его товары)</strong></p>` : '';
    const card = `<button class="flow-card" data-id="${stage.id}" data-editable="${state.editMode}" style="--actor-color:${owner.color};--type-color:${type.color}" aria-label="Этап ${index + 1}: ${escapeHtml(stage.title)}"><span class="stage-number">${index + 1}</span><h3>${escapeHtml(stage.title)}</h3><p>${escapeHtml(stage.text)}</p>${shareLabel}${stage.note ? `<p class="note">${escapeHtml(stage.note)}</p>` : ''}<span class="type-badge">${escapeHtml(type.label)}</span></button>`;
    const arrow = index < state.data.stages.length - 1 ? `<span class="arrow" aria-hidden="true" style="--type-color:${type.color}"><svg viewBox="0 0 48 24"><path d="M2 12h39m-7-7 7 7-7 7"/></svg></span>` : '';
    return `<div class="stage-wrap">${card}${arrow}</div>`;
  }).join('');
  $('#alternatives').hidden = !state.data.meta.alternativesVisible;
  document.querySelector('#alternativesSection .section-copy').hidden = !state.data.meta.alternativesVisible;
  $('#alternatives').innerHTML = state.data.alternatives.map((item,index) => `<article class="alternative" data-number="${index+1}"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p><span class="unconfirmed">Требуется ответ Т‑Банка</span></article>`).join('');
  $('#questions').innerHTML = state.data.questions.map((q) => `<li>${escapeHtml(q)}</li>`).join('');
  $('#sources').innerHTML = (state.data.sources || []).map((item) => `<a class="participant" style="--actor-color:#5c6f91;color:inherit;text-decoration:none" href="${item.url}" target="_blank" rel="noreferrer"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.note)}</p></a>`).join('');
  $('#toggleAlternatives').textContent = state.data.meta.alternativesVisible ? 'Скрыть варианты' : 'Показать варианты';
  $('#toggleAlternatives').setAttribute('aria-expanded', state.data.meta.alternativesVisible);
  $('#diagramCanvas').style.setProperty('--zoom', state.zoom);
  $('#zoomValue').textContent = `${Math.round(state.zoom * 100)}%`;
  bindCards();
}

function bindCards() {
  document.querySelectorAll('.flow-card').forEach((card) => card.addEventListener('click', () => {
    if (!state.editMode) return;
    state.selectedId = card.dataset.id;
    const item = state.data.stages.find((stage) => stage.id === state.selectedId);
    $('#nodeTitleInput').value = item.title; $('#nodeTextInput').value = item.text; $('#nodeNoteInput').value = item.note || '';
    $('#nodeEditor').hidden = false; openPanel();
  }));
}

function openPanel() { $('#editPanel').hidden = false; $('#scrim').hidden = false; $('#closePanel').focus(); }
function closePanel() { $('#editPanel').hidden = true; $('#scrim').hidden = true; $('#editToggle').focus(); }
function updateSelected() { const item = state.data.stages.find((stage) => stage.id === state.selectedId); if (!item) return; item.title=$('#nodeTitleInput').value; item.text=$('#nodeTextInput').value; item.note=$('#nodeNoteInput').value; save(); }
function moveSelected(direction) { const index = state.data.stages.findIndex((stage) => stage.id === state.selectedId); const target=index+direction; if(index<0||target<0||target>=state.data.stages.length)return; [state.data.stages[index],state.data.stages[target]]=[state.data.stages[target],state.data.stages[index]]; save('Порядок этапов изменён'); }

$('#editToggle').addEventListener('click', () => { state.editMode=!state.editMode; $('#editToggle').setAttribute('aria-pressed',state.editMode); $('#editToggle').textContent=state.editMode?'Завершить редактирование':'Режим редактирования'; render(); if(state.editMode)openPanel(); else closePanel(); });
$('#closePanel').addEventListener('click',closePanel); $('#scrim').addEventListener('click',closePanel);
document.addEventListener('keydown',(event)=>{if(event.key==='Escape'&&!$('#editPanel').hidden)closePanel();});
$('#titleInput').addEventListener('input',(event)=>{state.data.meta.title=event.target.value.trim()||state.original.meta.title;save();});
$('#commissionInput').addEventListener('input',(event)=>{state.data.meta.commission=event.target.value===''?null:Math.min(100,Math.max(0,Number(event.target.value)||0));save();});
$('#supplierShareInput').addEventListener('input',(event)=>{state.data.meta.supplierShare=event.target.value===''?null:Math.min(100,Math.max(0,Number(event.target.value)||0));save();});
['#nodeTitleInput','#nodeTextInput','#nodeNoteInput'].forEach((id)=>$(id).addEventListener('input',updateSelected));
$('#moveUp').addEventListener('click',()=>moveSelected(-1)); $('#moveDown').addEventListener('click',()=>moveSelected(1));
$('#toggleAlternatives').addEventListener('click',()=>{state.data.meta.alternativesVisible=!state.data.meta.alternativesVisible;save();});
$('#zoomIn').addEventListener('click',()=>{state.zoom=Math.min(1.5,state.zoom+.1);render();}); $('#zoomOut').addEventListener('click',()=>{state.zoom=Math.max(.6,state.zoom-.1);render();});
$('#fitView').addEventListener('click',()=>{state.zoom=Math.max(.6,Math.min(1,$('#diagramViewport').clientWidth/960));render();});
$('#printPage').addEventListener('click',()=>window.print());
$('#exportJson').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(state.data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='gastrokonserzh-payment-flow.json';a.click();URL.revokeObjectURL(url);setStatus('JSON экспортирован');});
$('#importJson').addEventListener('change',async(event)=>{try{const imported=JSON.parse(await event.target.files[0].text());if(!imported.meta||!Array.isArray(imported.stages)||!Array.isArray(imported.participants))throw new Error();state.data=imported;save('JSON импортирован и сохранён');}catch{setStatus('Ошибка: выбранный JSON не соответствует структуре схемы');}event.target.value='';});
$('#resetData').addEventListener('click',()=>{if(!confirm('Удалить локальные изменения и вернуть исходную схему?'))return;localStorage.removeItem(STORAGE_KEY);state.data=structuredClone(state.original);state.selectedId=null;$('#nodeEditor').hidden=true;render();setStatus('Исходная версия восстановлена');});

loadData().catch((error)=>setStatus(`Ошибка: ${error.message}. Откройте страницу через локальный сервер.`));
