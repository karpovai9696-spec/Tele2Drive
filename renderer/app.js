// Tele2Drive interface (no Node: only window.api via preload)
const $ = (id) => document.getElementById(id);
const api = window.api;
let estado = null;
let telaAtual = 'unidade';
let aba = 'qr';
let qrPedido = false;
let editandoChave = false;   // public build: user asked to change the key from the login screen

const fmt = (b) => {
  if (!b) return '0 Б';
  const u = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ', 'ПБ'];
  const i = Math.min(Math.floor(Math.log(b) / Math.log(1024)), u.length - 1);
  return (b / 1024 ** i).toFixed(i ? 1 : 0) + ' ' + u[i];
};
// The engine keeps the activity type as a machine value; only the label shown in the UI is translated.
const TIPO = { enviando: 'Отправка', recebendo: 'Загрузка' };

function toast(msg, erro) {
  const t = $('toast');
  t.textContent = msg; t.className = 'toast' + (erro ? ' erro' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('oculto'), erro ? 7000 : 3500);
}

async function chamar(botao, fn, ...args) {
  if (botao) botao.disabled = true;
  const erroEl = botao && botao.closest('.cartao') ? botao.closest('.cartao').querySelector('.erro-inline') : null;
  if (erroEl) erroEl.classList.add('oculto');
  try {
    const r = await api[fn](...args);
    if (!r.ok) { toast(r.error, true); if (erroEl) { erroEl.textContent = r.error; erroEl.classList.remove('oculto'); } return null; }
    return r.data === undefined ? true : r.data;
  } finally { if (botao) botao.disabled = false; }
}

function mostrar(id) {
  for (const s of document.querySelectorAll('.tela')) s.classList.toggle('oculto', s.id !== id);
}

function render(s) {
  estado = s;
  const logado = s.status === 'conectado' || s.status === 'montado';
  if (s.versao) $('versaoApp').textContent = 'v' + s.versao;
  // The header carries navigation only after sign-in. Before that the window has a single job —
  // take the app key (public build) or show the QR code — so Options and Log stay out of the way.
  document.querySelector('nav').classList.toggle('oculto', !logado);
  document.querySelectorAll('.nav').forEach((b) => b.classList.remove('oculto'));
  $('usuario').innerHTML = s.user ? `Ты вошёл как<br><b></b>` : '';
  if (s.user) $('usuario').querySelector('b').textContent = s.user.name || s.user.phone;

  const semChave = !s.hasApi;
  const publico = s.variante === 'public';
  // The key form owns the screen when there is no key yet (first run of the public build) or when
  // the user asked to change it from the login screen.
  const formChave = semChave || editandoChave;
  $('semChave').classList.toggle('oculto', !semChave);
  $('telaLogin').classList.toggle('modo-chave', semChave);
  if (!logado) {
    telaAtual = 'unidade';   // nav is hidden while signed out: never leave a dead screen open
    mostrar('telaLogin');
    $('passoChave').classList.toggle('oculto', !formChave);
    $('btCancelarChave').classList.toggle('oculto', !editandoChave);
    $('linhaTrocarChave').classList.toggle('oculto', !(publico && !formChave));
    const reconectando = s.status === 'reconectando';
    $('passoReconectando').classList.toggle('oculto', !reconectando);
    $('dicaReconectando').textContent = s.semRede ? 'Нет интернета или Telegram не отвечает. Повторяю попытку автоматически… (вход сохранён)' : 'Используется сохранённый вход. Сканировать QR-код заново не нужно.';
    const inicio = s.status === 'desconectado' || s.status === 'aguardando-qr';
    $('abas').classList.toggle('oculto', !inicio || formChave);
    $('passoQr').classList.toggle('oculto', formChave || !(inicio && aba === 'qr'));
    $('passoTel').classList.toggle('oculto', formChave || !(inicio && aba === 'tel'));
    $('passoCod').classList.toggle('oculto', s.status !== 'aguardando-codigo');
    $('passoSenha').classList.toggle('oculto', s.status !== 'aguardando-senha');
    document.querySelectorAll('.aba').forEach((x) => x.classList.toggle('ativo', x.dataset.aba === aba));
    if (s.qr) { $('qrImg').src = s.qr.dataUrl; $('qrCarregando').classList.add('oculto'); }
    else { $('qrImg').removeAttribute('src'); $('qrCarregando').classList.remove('oculto'); }
    // QR Code starts by itself, no clicking needed
    if (s.hasApi && !formChave && aba === 'qr' && s.status === 'desconectado' && !qrPedido) { qrPedido = true; api.qrIniciar(); }
    if (s.status === 'aguardando-qr') qrPedido = true;
  } else {
    qrPedido = false;
    mostrar({ unidade: 'telaUnidade', sync: 'telaSync', opcoes: 'telaOpcoes', registro: 'telaRegistro' }[telaAtual]);
    renderSync(s.sync);
  }

  // drive panel
  const m = s.mounted;
  $('disco').classList.toggle('montado', !!m);
  $('discoTitulo').textContent = m ? `Tele2Drive (${m.letter}:)` : 'Tele2Drive';
  $('discoSub').textContent = m ? 'Подключён — открывай в Проводнике как обычный диск' : (logado ? 'Готов к подключению' : 'Не подключено');
  $('discoUso').textContent = `${fmt(s.stats.bytes)} занято · место не ограничено`;
  $('btMontar').classList.toggle('oculto', !!m);
  $('btAbrir').classList.toggle('oculto', !m);
  $('btDesmontar').classList.toggle('oculto', !m);
  $('letra').disabled = !!m;
  const sel = $('letra');
  const letras = [...new Set([...(m ? [m.letter] : []), ...s.freeLetters])].sort();
  const atual = m ? m.letter : (sel.value || s.letter);
  if (sel.dataset.l !== letras.join()) {
    sel.innerHTML = letras.map((L) => `<option value="${L}">${L}:</option>`).join('');
    sel.dataset.l = letras.join();
  }
  sel.value = letras.includes(atual) ? atual : (letras.includes(s.letter) ? s.letter : letras[letras.length - 1] || '');
  $('nArq').textContent = s.stats.files.toLocaleString('ru-RU');
  $('nPastas').textContent = s.stats.dirs.toLocaleString('ru-RU');
  $('nUso').textContent = fmt(s.stats.bytes);
  $('nModo').textContent = m ? (m.mode === 'rclone' ? 'Полный' : 'Нативный') : '—';
  $('avisoWinfsp').classList.toggle('oculto', s.winfsp);
  if (s.channel) $('nomeCanal').textContent = s.channel.title;
  const mi = s.miniaturas;
  $('infoMiniaturas').textContent = !mi || !mi.ligado ? 'Выключено.' : !s.mounted ? 'Запустится, когда диск будет подключён.'
    : mi.total ? `${mi.feitos.toLocaleString('ru-RU')} из ${mi.total.toLocaleString('ru-RU')} готово${mi.rodando ? ' — готовлю…' : mi.feitos >= mi.total ? ' ✓' : ''}` : (mi.ativo ? 'Запускаю…' : '');
  $('infoPrevias').textContent = s.previas ? `Занято: ${fmt(s.previas.bytes)} из ${fmt(s.previas.limite)} (миниатюр: ${s.previas.arquivos.toLocaleString('ru-RU')})` : (s.cachePreviasMB === 0 ? 'Выключено: на диске ничего не хранится.' : '');
  $('infoPastaCache').textContent = s.pastaCache || '';
  renderCifra(s.cifra);
  renderChave(s.apiKey);

  const at = $('atividade');
  if (!s.activity.length) at.innerHTML = '<p class="vazio">Сейчас ничего не передаётся.</p>';
  else {
    at.innerHTML = '';
    for (const a of s.activity) {
      const pct = a.total ? Math.min(100, (a.done / a.total) * 100) : 0;
      const el = document.createElement('div');
      el.className = 'item';
      el.innerHTML = `<span class="tipo"></span><span class="nome"></span><span class="medida"></span>${a.cancelavel ? '<button class="sec cancelar">Отмена</button>' : '<span></span>'}<div class="barra"><i style="width:${pct.toFixed(1)}%"></i></div>`;
      el.children[0].textContent = TIPO[a.type] || a.type;
      el.children[1].textContent = a.name;
      el.children[2].textContent = a.total ? `${fmt(a.done)} / ${fmt(a.total)}` : fmt(a.done);
      const bt = el.querySelector('.cancelar');
      if (bt) bt.onclick = () => chamar(null, 'cancelarTransferencia', a.id);
      at.appendChild(el);
    }
  }
  const log = $('log');
  const fim = log.scrollTop + log.clientHeight >= log.scrollHeight - 10;
  log.textContent = s.log.join('\n');
  if (fim) log.scrollTop = log.scrollHeight;
}

// ---------- events ----------
document.querySelectorAll('.nav').forEach((b) => b.addEventListener('click', async () => {
  document.querySelectorAll('.nav').forEach((x) => x.classList.toggle('ativo', x === b));
  telaAtual = b.dataset.tela;
  if (telaAtual === 'opcoes') carregarOpcoes();
  if (telaAtual === 'sync' && !conversas) carregarConversas();
  if (estado) render(estado);
}));

function normalizaTelefone(p) {
  let s = String(p || '').trim();
  let d = s.replace(/[^0-9]/g, '');
  if (s.startsWith('00')) d = d.slice(2); // 00xx -> +xx
  if (d.length < 8) return null;
  return '+' + d;
}

const previa = () => { const v = $('tel').value.trim(); const n = normalizaTelefone(v); $('telPrevia').textContent = v ? (n ? 'Код придёт на номер: ' + n : 'Номер неполный: укажи код страны, например +7 999 123-45-67.') : ''; };
$('tel').addEventListener('input', previa);
document.querySelectorAll('.aba').forEach((b) => b.addEventListener('click', () => {
  aba = b.dataset.aba;
  document.querySelectorAll('.aba').forEach((x) => x.classList.toggle('ativo', x === b));
  if (aba === 'tel') { api.qrCancelar(); setTimeout(() => $('tel').focus(), 50); }
  else qrPedido = false; // generates the QR again
  if (estado) render(estado);
}));
api.aoErro((m) => { toast(m, true); qrPedido = aba === 'qr'; setTimeout(() => { qrPedido = false; if (estado) render(estado); }, 5000); });
$('btCodigo').onclick = async () => {
  const r = await chamar($('btCodigo'), 'enviarCodigo', $('tel').value);
  if (r) { $('dicaCod').textContent = r.viaApp ? 'Код пришёл в приложение Telegram (чат «Telegram»).' : 'Код отправлен по SMS.'; setTimeout(() => $('cod').focus(), 50); }
};
$('btVoltarTel').onclick = () => { aba = 'tel'; render({ ...estado, status: 'desconectado' }); };
$('btEntrar').onclick = async () => {
  const r = await chamar($('btEntrar'), 'entrar', $('cod').value);
  if (r && !r.needPassword) toast('Вход выполнен! Подключаю диск…');
  if (r && r.needPassword) setTimeout(() => $('senha').focus(), 50);
};
$('btSenha').onclick = async () => {
  const r = await chamar($('btSenha'), 'senha', $('senha').value);
  $('senha').value = '';
  if (r) toast('Вход выполнен! Подключаю диск…');
};
for (const [inp, bt] of [['tel', 'btCodigo'], ['cod', 'btEntrar'], ['senha', 'btSenha']]) {
  $(inp).addEventListener('keydown', (e) => { if (e.key === 'Enter') $(bt).click(); });
}

$('btMontar').onclick = async () => {
  toast('Подключаю диск…');
  if (await chamar($('btMontar'), 'montar', $('letra').value)) toast('Диск подключён! Открывай в Проводнике.');
};
$('btAbrir').onclick = () => api.abrirUnidade();
$('btOutraConta').onclick = () => { qrPedido = false; api.pararReconexao(); };
$('btWinfsp').onclick = async () => { toast('Устанавливаю WinFsp… подтверди запрос Windows.'); if (await chamar($('btWinfsp'), 'instalarWinfsp')) toast('WinFsp установлен! Теперь диск принимает файлы любого размера.'); };
$('btDesmontar').onclick = () => chamar($('btDesmontar'), 'desmontar');
$('letra').addEventListener('focus', () => api.letras());

let pastaCacheEscolhida; // undefined = unchanged; '' = default
const modoEscolhido = () => (document.querySelector('input[name=modoEnvio]:checked') || {}).value || 'direto';
const atualizaModo = () => $('lblCache').classList.toggle('oculto', modoEscolhido() !== 'cache');
document.querySelectorAll('input[name=modoEnvio]').forEach((r) => r.addEventListener('change', atualizaModo));
async function carregarOpcoes() {
  const o = await chamar(null, 'opcoes');
  if (!o) return;
  $('optAutoMount').checked = o.autoMount;
  $('optAutoStart').checked = o.autoStart;
  $('optCache').value = o.cacheSizeGB;
  $('optMiniaturas').checked = o.miniaturas;
  document.querySelectorAll('input[name=modoEnvio]').forEach((r) => { r.checked = r.value === o.modoEnvio; });
  const sel = $('optPrevias');
  if (![...sel.options].some((x) => Number(x.value) === o.cachePreviasMB)) sel.add(new Option(`${o.cachePreviasMB} МБ`, String(o.cachePreviasMB)));
  sel.value = String(o.cachePreviasMB);
  pastaCacheEscolhida = undefined;
  $('infoPastaCache').textContent = o.pastaCache;
  atualizaModo();
}
$('btPastaCache').onclick = async () => {
  const p = await chamar($('btPastaCache'), 'escolherPastaCache');
  if (p) { pastaCacheEscolhida = p; $('infoPastaCache').textContent = p + '  (нажми «Сохранить»)'; }
};
$('btPastaPadrao').onclick = () => { pastaCacheEscolhida = ''; $('infoPastaCache').textContent = 'Папка по умолчанию (нажми «Сохранить»)'; };
$('btSalvarOpc').onclick = async () => {
  const o = { autoMount: $('optAutoMount').checked, autoStart: $('optAutoStart').checked, cacheSizeGB: Number($('optCache').value), miniaturas: $('optMiniaturas').checked, modoEnvio: modoEscolhido(), cachePreviasMB: Number($('optPrevias').value) };
  if (pastaCacheEscolhida !== undefined) o.pastaCache = pastaCacheEscolhida;
  const r = await chamar($('btSalvarOpc'), 'salvarOpcoes', o);
  if (!r) return;
  pastaCacheEscolhida = undefined;
  toast(r.remontar === 'feito' ? 'Настройки сохранены. Диск переподключён в новом режиме.' : r.remontar === 'depois' ? 'Настройки сохранены. Новый режим заработает, когда загрузки закончатся и диск подключат заново.' : 'Настройки сохранены.');
  carregarOpcoes();
};

// ---------- Telegram app key (api_id / api_hash) ----------
function renderChave(k) {
  if (!k) return;
  $('chaveStatus').textContent = k.source === 'user' ? `Используется твой ключ (api_id ${k.apiId}).`
    : k.source === 'builtin' ? `Используется ключ, встроенный в эту сборку (api_id ${k.apiId}).`
    : 'Ключа приложения пока нет: введи свой ниже, чтобы войти.';
  $('chaveIntro').textContent = k.source === 'none'
    ? 'В этой сборке нет ключа приложения. Зарегистрируй свой на my.telegram.org (API development tools) и вставь api_id и api_hash ниже.'
    : 'Tele2Drive общается с Telegram с помощью ключа приложения (api_id и api_hash), зарегистрированного на my.telegram.org. В эту сборку один уже входит, но ты можешь использовать свой.';
  $('chaveDetalhes').open = k.source !== 'builtin';
  $('btLimparChave').disabled = k.source !== 'user';
}
const recarregarEstado = () => chamar(null, 'estado').then((x) => x && render(x));
async function salvarChave(idEl, hashEl, botao, primeiraVez) {
  const id = $(idEl).value.trim();
  const hash = $(hashEl).value.trim();
  if (!id || !hash) return toast('Заполни и api_id, и api_hash.', true);
  if (!primeiraVez && !confirm('Сохранить этот ключ приложения? Если ты вошёл в аккаунт, придётся выйти и заново отсканировать QR-код.')) return;
  const cartao = $(idEl).closest('.cartao');
  const erroEl = cartao && cartao.querySelector('.erro-inline');
  if (erroEl) erroEl.classList.add('oculto');
  const rotulo = botao && botao.textContent;
  if (primeiraVez && botao) { botao.disabled = true; botao.textContent = 'Проверяю через Telegram…'; }
  try {
    if (primeiraVez) {
      // Ask Telegram first: a wrong key would otherwise leave the user staring at a QR code
      // that never loads, with no hint about what is wrong.
      const r = await api.validarChaveApi(id, hash);
      if (!r.ok) {
        if (erroEl) { erroEl.textContent = r.error; erroEl.classList.remove('oculto'); }
        toast(r.error, true);
        return;
      }
    }
    if (await chamar(botao, 'salvarChaveApi', id, hash)) {
      $(idEl).value = ''; $(hashEl).value = '';
      toast('Ключ принят. Отсканируй QR-код, чтобы войти.');
      editandoChave = false;
      telaAtual = 'unidade';       // the drive screen now shows the QR code
      qrPedido = false;            // let the QR code start on the next update
      carregarOpcoes(); recarregarEstado();
    }
  } finally {
    if (primeiraVez && botao) { botao.disabled = false; if (rotulo) botao.textContent = rotulo; }
  }
}
$('btSalvarChave').onclick = () => salvarChave('apiId', 'apiHash', $('btSalvarChave'), false);
$('btSalvarChaveLogin').onclick = () => salvarChave('apiIdLogin', 'apiHashLogin', $('btSalvarChaveLogin'), !(estado && estado.hasApi));
$('btTrocarChave').onclick = () => { editandoChave = true; recarregarEstado(); };
$('btCancelarChave').onclick = () => { editandoChave = false; qrPedido = false; recarregarEstado(); };
$('btLimparChave').onclick = async () => {
  if (!confirm('Вернуться к ключу, встроенному в эту сборку? Если ты в аккаунте, придётся выйти.')) return;
  if (await chamar($('btLimparChave'), 'limparChaveApi')) {
    toast('Снова используется встроенный ключ.');
    carregarOpcoes(); recarregarEstado();
  }
};

// ---------- optional encryption ----------
function renderCifra(c) {
  if (!c) return;
  $('cifraNova').classList.toggle('oculto', c.existe);
  $('cifraDesbloq').classList.toggle('oculto', !c.precisaSenha);
  $('cifraAtiva').classList.toggle('oculto', !(c.existe && c.desbloqueada));
  if (document.activeElement !== $('optCifrar')) $('optCifrar').checked = c.ligado;
  $('cifraStatus').textContent = !c.existe ? 'Выключено.'
    : c.precisaSenha ? 'В аккаунте есть зашифрованные файлы. Введи пароль, чтобы открыть их на этом компьютере.'
    : c.ligado ? '🔒 Включено: следующие загружаемые файлы будут зашифрованы.' : 'Выключено для следующих загрузок (уже зашифрованные файлы по-прежнему открываются).';
}
const limpaSenhas = () => ['cifraSenha1', 'cifraSenha2', 'cifraSenhaDesbloq', 'cifraAtual', 'cifraNova1', 'cifraNova2'].forEach((id) => { $(id).value = ''; });
$('btCifraLigar').onclick = async () => {
  if ($('cifraSenha1').value.length < 6) return toast('Пароль должен быть не короче 6 символов.', true);
  if ($('cifraSenha1').value !== $('cifraSenha2').value) return toast('Пароли не совпадают.', true);
  if (!confirm('Запиши этот пароль в надёжное место. Если забудешь — зашифрованные файлы не откроет никто. Включить шифрование?')) return;
  if (await chamar($('btCifraLigar'), 'cifraLigar', $('cifraSenha1').value)) { limpaSenhas(); toast('Шифрование включено.'); }
};
$('btCifraDesbloq').onclick = async () => {
  if (await chamar($('btCifraDesbloq'), 'cifraDesbloquear', $('cifraSenhaDesbloq').value)) { limpaSenhas(); toast('Пароль принят: зашифрованные файлы теперь открываются здесь.'); }
};
$('optCifrar').onchange = async () => {
  const r = await chamar(null, $('optCifrar').checked ? 'cifraLigar' : 'cifraDesligar', '');
  if (r) toast($('optCifrar').checked ? 'Следующие файлы будут зашифрованы.' : 'Шифрование следующих загрузок выключено.');
};
$('btCifraTrocar').onclick = async () => {
  if ($('cifraNova1').value !== $('cifraNova2').value) return toast('Новые пароли не совпадают.', true);
  if (await chamar($('btCifraTrocar'), 'cifraTrocar', $('cifraAtual').value, $('cifraNova1').value)) { limpaSenhas(); toast('Пароль изменён.'); }
};
$('btBackup').onclick = async () => { if (await chamar($('btBackup'), 'backup')) toast('Индекс сохранён в канале.'); };
$('btDados').onclick = () => api.abrirDados();
$('btLimparPrevias').onclick = async () => { if (await chamar($('btLimparPrevias'), 'limparPrevias')) toast('Кэш чтения очищен.'); };
$('btSair').onclick = async () => {
  if (!confirm('Выйти из аккаунта? Диск будет отключён. Файлы останутся в канале Telegram.')) return;
  await chamar($('btSair'), 'sair');
};

// ---------- sync ----------
let conversas = null;
const quando = (t) => (t ? new Date(t).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) : '');
function renderSync(sy) {
  if (!sy) return;
  const st = $('syncStatus');
  if (sy.rodando) {
    const p = sy.progresso;
    st.textContent = p ? `Синхронизация «${p.conversa}»… Проверено: ${p.vistos}, новых: ${p.novos}` : 'Синхронизация…';
  } else if (sy.ultimo) st.textContent = `Последняя синхронизация: ${quando(sy.ultimo)} · выбрано чатов: ${sy.marcadas}`;
  else st.textContent = sy.marcadas ? `Выбрано чатов: ${sy.marcadas}. Нажми «Синхронизировать сейчас».` : 'Ещё не синхронизировано. Выбери чаты ниже и нажми «Синхронизировать сейчас».';
  $('syncBarra').classList.toggle('oculto', !sy.rodando);
  $('btSincronizar').disabled = !!sy.rodando;
  if (document.activeElement !== $('optSyncAuto')) $('optSyncAuto').checked = sy.auto;
  if (!agendaMexida) {
    $('syncModo').value = sy.modo;
    const si = $('syncIntervalo');
    if (![...si.options].some((x) => Number(x.value) === sy.intervaloMin)) si.add(new Option(`${sy.intervaloMin} мин`, String(sy.intervaloMin)));
    si.value = String(sy.intervaloMin);
    $('syncHorario').value = sy.horario;
    atualizaAgenda();
  }
  $('syncProxima').textContent = !sy.auto ? 'Автосинхронизация выключена.' : !sy.marcadas ? 'Выбери хотя бы один чат, чтобы автосинхронизация работала.' : sy.proxima ? `Следующая синхронизация: ${quando(Math.max(sy.proxima, Date.now()))}` : '';
  desenharPastas(sy.pastas || []);
}
let pastasAssin = '';
function desenharPastas(lista) {
  const assin = JSON.stringify(lista);
  if (assin === pastasAssin) return;
  pastasAssin = assin;
  const el = $('listaPastas');
  if (!lista.length) { el.innerHTML = '<p class="vazio">Папок пока нет. Создай папку на диске или приватный канал в Telegram.</p>'; return; }
  el.innerHTML = '';
  for (const p of lista) {
    const row = document.createElement('div');
    row.className = 'conv';
    row.innerHTML = '<span class="t"></span><span class="tag"></span>';
    row.querySelector('.t').textContent = p.path.slice(1) + (p.title && p.title !== p.path.slice(1) ? `  (канал «${p.title}»)` : '');
    row.querySelector('.tag').textContent = p.apagado ? 'канал удалён в Telegram' : p.off ? 'не на диске' : `файлов: ${p.arquivos} · синхронизировано`;
    if (p.off && !p.apagado) {
      const b = document.createElement('button');
      b.className = 'sec'; b.textContent = 'Вернуть';
      b.onclick = async () => { if (await chamar(b, 'reativarPasta', p.chave)) toast('Папка снова на диске. Файлы появятся по мере загрузки.'); };
      row.appendChild(b);
    }
    if (p.off || p.apagado) {
      const f = document.createElement('button');
      f.className = 'sec'; f.textContent = 'Убрать из списка';
      f.onclick = async () => {
        if (!confirm(`Убрать «${p.path.slice(1)}» из этого списка? Канал в Telegram не трогаем: если он ещё существует с файлами, они останутся там.`)) return;
        if (await chamar(f, 'esquecerPasta', p.chave)) toast('Убрано из списка.');
      };
      row.appendChild(f);
    }
    el.appendChild(row);
  }
}
const rotulo = { salvas: 'Избранное', canal: 'Канал', grupo: 'Группа' };
function desenharConversas() {
  const lista = $('listaConv');
  const f = $('filtroConv').value.trim().toLowerCase();
  lista.innerHTML = '';
  const mostrar = conversas.filter((c) => !f || c.title.toLowerCase().includes(f));
  if (!mostrar.length) { lista.innerHTML = '<p class="vazio">Чаты не найдены.</p>'; return; }
  for (const c of mostrar) {
    const el = document.createElement('label');
    el.className = 'conv';
    el.innerHTML = '<input type="checkbox"><span class="t"></span><span class="tag"></span>';
    el.querySelector('input').checked = c.on;
    el.querySelector('input').onchange = (e) => { c.on = e.target.checked; };
    el.querySelector('.t').textContent = c.kind === 'salvas' ? 'Избранное' : c.title;
    el.querySelector('.tag').textContent = [rotulo[c.kind], c.kind !== 'salvas' && c.criador ? 'твой' : '', c.jaSincronizada ? 'синхронизирован' : ''].filter(Boolean).join(' · ');
    lista.appendChild(el);
  }
}
async function carregarConversas() {
  $('listaConv').innerHTML = '<p class="vazio">Загружаю твои чаты…</p>';
  const r = await chamar(null, 'conversas');
  if (!r) { $('listaConv').innerHTML = '<p class="vazio">Не удалось загрузить чаты.</p>'; return; }
  conversas = r;
  desenharConversas();
}
const escolha = () => (conversas || []).map(({ key, title, kind, ref, on }) => ({ key, title, kind, ref, on }));
$('filtroConv').addEventListener('input', () => conversas && desenharConversas());
$('btMarcarMeus').onclick = () => { if (!conversas) return; conversas.forEach((c) => { c.on = c.kind === 'salvas' || c.criador; }); desenharConversas(); };
$('btDesmarcar').onclick = () => { if (!conversas) return; conversas.forEach((c) => { c.on = false; }); desenharConversas(); };
$('btSalvarConv').onclick = async () => { if (conversas && await chamar($('btSalvarConv'), 'salvarSync', { conversas: escolha() })) toast('Выбор сохранён.'); };
$('optSyncAuto').onchange = () => chamar(null, 'salvarSync', { conversas: [], auto: $('optSyncAuto').checked });
let agendaMexida = false;
function atualizaAgenda() {
  $('lblIntervalo').classList.toggle('oculto', $('syncModo').value !== 'intervalo');
  $('lblHorario').classList.toggle('oculto', $('syncModo').value !== 'horario');
}
for (const id of ['syncModo', 'syncIntervalo', 'syncHorario']) $(id).addEventListener('input', () => { agendaMexida = true; atualizaAgenda(); });
$('btSalvarAgenda').onclick = async () => {
  const r = await chamar($('btSalvarAgenda'), 'salvarSync', { conversas: [], auto: $('optSyncAuto').checked, modo: $('syncModo').value, intervaloMin: Number($('syncIntervalo').value), horario: $('syncHorario').value });
  if (r) { agendaMexida = false; toast($('syncModo').value === 'horario' ? `Расписание сохранено: каждый день в ${$('syncHorario').value}.` : 'Расписание сохранено.'); }
};
$('btSincronizar').onclick = async () => {
  if (conversas && !(await chamar($('btSincronizar'), 'salvarSync', { conversas: escolha() }))) return;
  if (conversas && !conversas.some((c) => c.on)) return toast('Выбери хотя бы один чат.', true);
  if (await chamar($('btSincronizar'), 'sincronizar')) toast('Синхронизирую… файлы появятся в папке Telegram на диске.');
};
$('btBuscar').onclick = async () => {
  const r = await chamar($('btBuscar'), 'buscarMudancas');
  if (r !== null) toast(r === true ? 'Изменения с другого компьютера применены.' : 'Всё уже одинаково.');
};

api.aoMudarEstado(render);
chamar(null, 'estado').then((s) => s && render(s));

// --- newer version banner --------------------------------------------------------------------
// The main process asks GitHub at most once a day and answers with { disponivel, versao, url }.
// Nothing is downloaded automatically: the user gets a link to the release page.
function mostrarAtualizacao(r) {
  const caixa = $('avisoAtualizacao');
  if (!caixa || !r || !r.disponivel) return;
  caixa.dataset.versao = r.versao;
  $('txtAtualizacao').textContent = `Доступна версия ${r.versao} — у тебя ${r.atual}.`;
  caixa.classList.remove('oculto');
}
async function checarAtualizacao(forcar = false, botao = null) {
  const r = await chamar(botao, 'verificarAtualizacao', forcar);
  if (!r) return;
  mostrarAtualizacao(r);
  if (forcar) toast(r.fork ? 'Это русская сборка — автообновление отключено.' : `У тебя последняя версия (v${r.atual}).`);
}
$('btChecarAtualizacao').onclick = () => checarAtualizacao(true, $('btChecarAtualizacao'));
$('btBaixarAtualizacao').onclick = () => chamar($('btBaixarAtualizacao'), 'abrirAtualizacao');
$('btIgnorarAtualizacao').onclick = async () => {
  const caixa = $('avisoAtualizacao');
  const versao = caixa.dataset.versao;
  caixa.classList.add('oculto');
  if (versao) await chamar(null, 'ignorarAtualizacao', versao);
};
checarAtualizacao();

// Used by build/verify-login-flow.js, which loads this page in a hidden window.
export { render, salvarChave, checarAtualizacao };
