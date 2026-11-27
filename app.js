// ARQUIVO ÁLIBI — Central de Investigação (site estático, sem backend).
// Dois modos: NA TELA (tudo no celular) e NO PAPEL (folhas impressas + celular só para conferir).
// Regra de ouro: uma ação principal por tela, linguagem simples, botão voltar do celular sempre funciona.
import { sha, derivar, chaveBruta, decifrar, decifrarBytes, normCodigo, canonCampos, canonResposta, b64, unb64 } from "./cripto.js";
import qrcode from "./qr.js";
import { renderProva } from "./render.js";
import { htmlVitrine } from "./vitrine.js";

const $app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const INTERROGATORIO_ATIVO = false; // fase 2 do produto: "Sala de Interrogatório" (desligada)
const EM_IFRAME = (() => { try { return window.self !== window.top; } catch { return true; } })();
const MSG_CODIGO = "Esse código não está certo. Use o botão “Começar a jogar” na sua área de membros da Kiwify.";

// ── progresso no navegador (falha em silêncio se o navegador bloquear) ──
const salvar = (slug, st) => { try { localStorage.setItem(`arquivo-alibi:${slug}`, JSON.stringify(st)); } catch {} };
const carregar = (slug) => { try { return JSON.parse(localStorage.getItem(`arquivo-alibi:${slug}`) || "null"); } catch { return null; } };
const guarda = () => salvar(S.armazem || S.slug, S.est);

let VITRINE = null;
const S = { sala: null, armazem: null, slug: null, codigo: null, caso: null, chaveCaso: null, pacote: null, est: null, conteudos: {}, chaves: {}, filtro: "todas", busca: "", realce: null, tela: null };
const urls = new Map();

async function vitrine() { if (!VITRINE) VITRINE = await (await fetch("casos.json")).json(); return VITRINE; }
const casoPorCodigo = (v, cod) => { const n = normCodigo(cod), pre = n.slice(0, -8); return v.casos.find((c) => c.disponivel && normCodigo(c.prefixo) === pre) || null; };

// ── ícones simples (SVG em linha) ──
const IC = {
  docs: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h9l5 5v15H6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14 2v6h6M9 13h8M9 17h8" stroke="currentColor" stroke-width="2"/></svg>',
  alvo: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  lapis: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  tela: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 18h4" stroke="currentColor" stroke-width="2"/></svg>',
  papel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V2h12v7M6 18H4v-8h16v8h-2M7 14h10v8H7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  grupo: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17" cy="9" r="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 14.2c2.9.2 5 2.4 5 5.3" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v12H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  som: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8a5 5 0 010 8M18.5 5a9 9 0 010 14" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
};

// ── navegação: cada tela é um endereço (#/caso/<slug>/<tela>), então o "voltar" do celular funciona ──
const ir = (tela) => { const h = `#/caso/${S.slug}/${tela}`; if (location.hash === h) desenhaTela(tela); else location.hash = h; };
function cabecalhoCaso(extra = "") {
  const at = atual(), total = S.caso.objetivos.length;
  const situ = at ? `Objetivo ${at.n} de ${total}` : "Caso encerrado";
  const outro = S.est.modo === "papel" ? "tela" : "papel";
  return `<div class="caso-cab"><div class="caso-linha"><small>CASO Nº ${esc(S.caso.numero)}</small><span class="situ">${situ}</span></div>
  <h1>${esc(S.caso.titulo)}</h1>${extra}
  ${S.sala ? `<button type="button" class="chip-sala" id="ir-sala">${IC.grupo}<span>${rotuloSala()}</span></button>` : S.est.modo ? `<div class="cab-botoes"><div class="modo-seg" role="group" aria-label="Como você está jogando">
    <span class="modo-rot">Você está jogando:</span>
    <div class="modo-ops">${[["tela", "Na tela", IC.tela], ["papel", "No papel", IC.papel]].map(([m, t, i]) => `<button type="button" class="modo-op${S.est.modo === m ? " ativo" : ""}" ${S.est.modo === m ? 'aria-pressed="true" aria-current="true"' : `aria-pressed="false" id="troca-modo" data-para="${m}"`}>${i}<span>${t}</span>${S.est.modo === m ? '<b class="modo-check" aria-hidden="true">✓</b>' : ""}</button>`).join("")}</div></div>
    ${VITRINE?.salas && S.codigo && S.tela !== "grupo" ? `<button type="button" class="btn-grupo-cab" id="ir-grupo">${IC.grupo}<span>Jogar em grupo</span></button>` : ""}</div>` : ""}</div>`;
}
function ligarCabecalho() {
  document.getElementById("ir-sala")?.addEventListener("click", () => ir("sala"));
  document.getElementById("ir-grupo")?.addEventListener("click", () => ir("grupo"));
  document.getElementById("troca-modo")?.addEventListener("click", (e) => {
    S.est.modo = e.currentTarget.dataset.para; guarda();
    aviso(S.est.modo === "papel" ? "Pronto! Agora você está jogando NO PAPEL." : "Pronto! Agora você está jogando NA TELA.");
    ir(S.est.semComo ? entrada() : "como");
  });
}
const entrada = () => (S.sala && !S.sala.est?.iniciado ? "sala" : !atual() ? "final" : S.est.modo === "papel" ? "papel" : "objetivo");

// ── HOME: entrada do jogador (sem venda) ──
async function telaHome(msgErro) {
  S.tela = "home";
  const v = await vitrine();
  const salvos = v.casos.filter((c) => c.disponivel && carregar(c.slug)?.codigo).map((c) => ({ ...c, feitos: Object.keys(carregar(c.slug).resolvidos || {}).length }));
  document.body.classList.add("na-vitrine");
  $app.innerHTML = htmlVitrine(v, salvos, msgErro);
  document.querySelectorAll("[data-rola]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); document.getElementById(a.dataset.rola)?.scrollIntoView({ behavior: "smooth", block: "start" }); }));
  if (msgErro) document.getElementById("entrar")?.scrollIntoView({ block: "start" });
  const at = salaAtiva.ler();
  if (at) document.querySelector(".vt")?.insertAdjacentHTML("afterbegin", `<div class="sala-ativa"><span>${IC.grupo}</span><p>Você está na sala <b>${esc(at.id)}</b>.</p><a class="btn btn-p" href="#/caso/${esc(at.slug)}/sala">Voltar para a sala</a></div>`);
  const f = document.getElementById("f-cod"), inp = document.getElementById("cod");
  inp.addEventListener("input", () => { const n = formatar(inp.value); if (n !== inp.value) inp.value = n; });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const c = casoPorCodigo(v, inp.value), err = document.getElementById("err");
    if (!inp.value.trim()) { err.textContent = "Digite o código do seu caso."; return; }
    if (/^[A-Z0-9]{6}$/.test(normCodigo(inp.value)) && !c) return telaEntrar(normCodigo(inp.value));
    if (!c) { err.textContent = MSG_CODIGO; return; }
    err.textContent = "Abrindo o caso…"; f.querySelector("button").disabled = true;
    if (!(await abrirCaso(c.slug, inp.value))) { err.textContent = MSG_CODIGO; f.querySelector("button").disabled = false; }
  };
}
function formatar(v) { const n = normCodigo(v); if (n.length <= 8) return v.toUpperCase(); const pre = n.slice(0, -8), r = n.slice(-8); return `${pre}-${r.slice(0, 4)}-${r.slice(4)}`; }

async function abrirCaso(slug, codigoDigitado, tela) {
  const codigo = normCodigo(codigoDigitado);
  let pacote, chave, caso;
  try {
    pacote = await (await fetch(`data/${slug}.json`)).json();
    chave = await derivar(codigo, `${slug}|caso`);
    caso = await decifrar(chave, pacote.caso);
  } catch { return false; }
  const est = carregar(slug) || {};
  Object.assign(est, { resolvidos: {}, dicas: {}, tentativas: {}, sel: {}, tempo: {}, notas: "", inicio: Date.now(), fim: null, briefing: false, modo: null, semComo: false, papel: { baixou: false, continuou: {} }, ...est, codigo });
  salvar(slug, est);
  Object.assign(S, { armazem: null, slug, codigo, caso, chaveCaso: chave, pacote, est, conteudos: {}, chaves: {}, filtro: "todas", busca: "", realce: null });
  for (const o of caso.objetivos) if (est.resolvidos[o.n]) await desbloquear(o, est.resolvidos[o.n]);
  const destino = tela || (!est.modo ? "modo" : !est.briefing ? "briefing" : entrada());
  const h = `#/caso/${slug}/${destino}`;
  if (location.hash === h) desenhaTela(destino); else location.hash = h;
  return true;
}

// tenta abrir o conteúdo do objetivo com a resposta canônica (só a resposta certa decifra)
async function desbloquear(o, canon) {
  const chave = await derivar(`${canon}|${S.codigo}`, `${S.slug}|obj${o.n}`);
  for (const emb of o.embrulhos) {
    try { const k = await chaveBruta(await decifrarBytes(chave, emb)); S.conteudos[o.n] = await decifrar(k, S.pacote.blocos[o.n]); S.chaves[o.n] = k; return true; } catch {}
  }
  return false;
}

// ── mídia criptografada (fotos, áudios e PDFs de imprimir) ──
async function midia(nome) {
  if (urls.has(nome)) return urls.get(nome);
  let info = S.caso.midia[nome], chave = S.chaveCaso;
  if (!info) for (const n of Object.keys(S.conteudos)) if (S.conteudos[n].midia?.[nome]) { info = S.conteudos[n].midia[nome]; chave = S.chaves[n]; }
  if (!info) return "";
  const p = (async () => {
    const buf = new Uint8Array(await (await fetch(`data/${S.slug}/${info.f}`)).arrayBuffer());
    const dados = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, chave, buf.slice(12));
    return URL.createObjectURL(new Blob([dados], { type: info.t }));
  })();
  urls.set(nome, p);
  return p;
}
let tocando = null;
function hidratar(raiz) {
  raiz.querySelectorAll("img[data-midia]:not([src])").forEach(async (im) => { im.src = await midia(im.dataset.midia); });
  raiz.querySelectorAll("img.zoomavel").forEach((im) => { im.onclick = () => abrirImagem(im.src, im.alt); });
  raiz.querySelectorAll(".audio-prova[data-audio]").forEach((box) => {
    if (box.dataset.ok) return; box.dataset.ok = 1;
    const bt = box.querySelector(".audio-play"), tempo = box.querySelector(".audio-tempo");
    let au = null;
    const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
    bt.onclick = async () => {
      if (!au) {
        tempo.textContent = "carregando…";
        au = new Audio(await midia(box.dataset.audio));
        au.ontimeupdate = () => { tempo.textContent = `${fmt(au.currentTime)} / ${fmt(au.duration || 0)}`; box.style.setProperty("--prog", `${(au.currentTime / (au.duration || 1)) * 100}%`); };
        au.onended = () => { bt.textContent = "▶"; box.classList.remove("tocando"); };
      }
      if (au.paused) { if (tocando && tocando !== au) tocando.pause(); tocando = au; await au.play().catch(() => {}); bt.textContent = "❚❚"; box.classList.add("tocando"); }
      else { au.pause(); bt.textContent = "▶"; box.classList.remove("tocando"); }
    };
    box.querySelector(".audio-info").onclick = (e) => { if (!au || !au.duration) return; const r = e.currentTarget.getBoundingClientRect(); au.currentTime = ((e.clientX - r.left) / r.width) * au.duration; };
  });
}

// ── janelas (documento, foto, ajuda): o "voltar" do celular fecha a janela ──
const pilha = [];
window.addEventListener("popstate", () => { const m = pilha.pop(); if (m) m.fecharSemHistorico(); });
function modal(html) {
  const el = document.createElement("div"); el.className = "modal"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
  el.innerHTML = html; document.body.appendChild(el); document.body.classList.add("sem-rolagem");
  const reg = { fecharSemHistorico: () => { el.remove(); if (!document.querySelector(".modal")) document.body.classList.remove("sem-rolagem"); if (tocando) tocando.pause(); } };
  pilha.push(reg); history.pushState({ modal: pilha.length }, "");
  el.querySelectorAll("[data-fechar]").forEach((b) => (b.onclick = () => history.back()));
  return { el };
}
function zoomControles(el, alvo) {
  let z = 1;
  const aplica = () => { alvo.style.width = `${100 * z}%`; el.querySelector("[data-z]").textContent = `${Math.round(z * 100)}%`; };
  el.querySelector("[data-mais]").onclick = () => { z = Math.min(3, z + 0.5); aplica(); };
  el.querySelector("[data-menos]").onclick = () => { z = Math.max(1, z - 0.5); aplica(); };
  aplica();
}
const barra = (titulo, zoom = true) => `<div class="modal-barra"><b>${titulo}</b><div class="modal-acoes">${zoom ? `<button type="button" class="btn-ic" data-menos aria-label="Diminuir letra">−</button><span data-z>100%</span><button type="button" class="btn-ic" data-mais aria-label="Aumentar letra">+</button>` : ""}<button type="button" class="btn-fechar" data-fechar>Fechar</button></div></div>`;
function abrirDoc(p) {
  if (!p) return;
  if (S.sala) { enviar({ t: "abriu", doc: p.id }); marcaAberto(p.id); }
  const { el } = modal(`${barra(`${esc(p.id)} · ${esc(p.titulo)}`)}<div class="modal-corpo"><div class="modal-doc">${renderProva(p)}</div></div>`);
  zoomControles(el, el.querySelector(".modal-doc"));
  hidratar(el);
}
function abrirImagem(src, alt) {
  if (!src) return;
  const { el } = modal(`${barra(esc(alt || "Foto"))}<div class="modal-corpo modal-img"><img src="${esc(src)}" alt="${esc(alt || "")}"></div>`);
  zoomControles(el, el.querySelector(".modal-img img"));
}
function abrirLista(titulo, provas, intro = "") {
  const { el } = modal(`${barra(esc(titulo), false)}<div class="modal-corpo">${intro ? `<p class="intro">${intro}</p>` : ""}<div class="doc-grid">${provas.map(cardDoc).join("")}</div></div>`);
  el.querySelectorAll("[data-doc]").forEach((b) => (b.onclick = () => abrirDoc(todasProvas().find((p) => p.id === b.dataset.doc))));
}

// ── AJUDA (em todas as telas): passo a passo curto com imagens ──
const AJUDA = {
  home: { t: "Como abrir o seu caso", p: [["1", "Entre na sua área de membros da Kiwify e toque em <b>“Começar a jogar”</b>. O caso abre sozinho."], ["2", "Se o botão não abrir, copie o código que aparece embaixo dele e digite aqui."], ["3", "Seu progresso fica salvo neste celular. Para voltar depois, é só abrir o mesmo endereço."]] },
  tela: { t: "Como jogar na tela", p: [["ajuda/tela-1.webp", "Em <b>Objetivo</b>, leia a pergunta e escolha a sua resposta."], ["ajuda/tela-2.webp", "Marque as provas que mostram que você tem razão. Toque em <b>ver</b> para ler o documento sem sair da tela."], ["ajuda/tela-3.webp", "Em <b>Documentos</b> estão todos os papéis, fotos e áudios do caso. Use + e − para aumentar a letra."], ["ajuda/tela-4.webp", "Toque em <b>Conferir resposta</b>. Travou? Toque em <b>Pedir dica</b>. Suas anotações ficam em <b>Anotações</b>."]] },
  grupo: { t: "Como jogar em grupo", p: [] },
  papel: { t: "Como jogar no papel", p: [["ajuda/papel-1.webp", "Toque em <b>Baixar o essencial para imprimir</b> e imprima as folhas."], ["ajuda/papel-2.webp", "Leia as folhas. No celular, toque na resposta que você acha certa."], ["ajuda/papel-3.webp", "Digite os números das provas (por exemplo, <b>5</b> para a prova E-05) e toque em <b>Conferir resposta</b>."], ["ajuda/papel-4.webp", "Acertou? Imprima as provas novas e toque em <b>Já imprimi, continuar</b>. Os áudios você ouve no celular."]] },
};
function abrirAjuda() {
  const k = !S.caso || S.tela === "home" ? "home" : S.sala || ["grupo", "entrar"].includes(S.tela) ? "grupo" : S.est.modo === "papel" ? "papel" : "tela";
  const a = AJUDA[k];
  const { el } = modal(`${barra(esc(a.t), false)}<div class="modal-corpo">${k === "grupo" ? passosGrupo() : ""}<ol class="ajuda">${a.p.map(([img, txt]) => `<li>${img.includes("/") ? `<img src="${img.replace("ajuda/", `ajuda/${S.slug}/`)}" alt="" loading="lazy">` : ""}<p>${txt}</p></li>`).join("")}</ol>
  <p class="intro">Ainda com dúvida? Mande uma mensagem para ${esc(VITRINE?.perfil || "@alibi.criminal")}.</p><button type="button" class="btn btn-p btn-grande" data-fechar>Entendi</button></div>`);
  el.querySelectorAll("[data-fechar]").forEach((b) => (b.onclick = () => history.back()));
}
document.getElementById("ajuda")?.addEventListener("click", abrirAjuda);

// ── telas do caso ──
const atual = () => S.caso.objetivos.find((o) => !S.est.resolvidos[o.n]);
const bonusLiberadas = () => Object.keys(S.conteudos).sort().flatMap((n) => S.conteudos[n].bonus);
const todasProvas = () => [...S.caso.provas, ...bonusLiberadas()];
const temAudio = (p) => p.tipo === "audio" || !!p.conteudo?.audio;

function desenhaTela(tela) {
  document.body.classList.remove("na-vitrine", "modo-confissao");
  if (tocando) tocando.pause();
  S.tela = tela;
  if (S.sala) S.sala.aoMudar = null;
  document.body.classList.toggle("com-abas", S.est.modo === "tela" && ["docs", "objetivo", "notas", "chat"].includes(tela));
  ({ grupo: telaGrupo, sala: telaSala, chat: telaChat, modo: telaModo, como: telaComo, briefing: telaBriefing, docs: telaDocs, objetivo: telaObjetivo, notas: telaNotas, papel: telaPapel, final: telaFinal }[tela] || (() => ir(entrada())))();
  window.scrollTo({ top: 0 });
}
function abasBaixo(ativa) {
  const abas = [["docs", "Documentos", IC.docs], ["objetivo", "Objetivo", IC.alvo], ["notas", "Anotações", IC.lapis]];
  if (S.sala) abas.push(["chat", "Chat", IC.chat]);
  return `<nav class="abas-baixo${S.sala ? " quatro" : ""}" aria-label="Seções do caso">${abas.map(([k, t, i]) => `<a href="#/caso/${S.slug}/${k}" ${k === ativa ? 'aria-current="page"' : ""}>${i}<span>${t}</span>${k === "chat" ? `<i class="nao-lidas" id="nao-lidas">${naoLidas() || ""}</i>` : ""}</a>`).join("")}</nav>`;
}

// 1) escolha do modo
function telaModo() {
  $app.innerHTML = `${cabecalhoCaso()}<section class="cartao centro"><h2 class="h-grande">Como você vai jogar?</h2>
    <button type="button" class="opcao-modo" data-modo="tela"><span class="ic">${IC.tela}</span><span><b>Na tela <em>Recomendado</em></b>Celular, tablet ou computador. Não precisa imprimir nada.</span></button>
    <button type="button" class="opcao-modo" data-modo="papel"><span class="ic">${IC.papel}</span><span><b>No papel</b>Imprima os documentos e use o celular só para conferir as respostas.</span></button>
    ${VITRINE?.salas && S.codigo ? `<button type="button" class="opcao-modo" id="modo-grupo"><span class="ic">${IC.grupo}</span><span><b>Em grupo</b>Até 8 pessoas, cada uma no seu celular. Seus amigos entram de graça.</span></button>` : ""}
    <p class="intro">Você pode trocar depois, no topo da tela.</p></section>`;
  document.getElementById("modo-grupo")?.addEventListener("click", () => ir("grupo"));
  $app.querySelectorAll("[data-modo]").forEach((b) => (b.onclick = () => { S.est.modo = b.dataset.modo; guarda(); ir(S.est.semComo ? (!S.est.briefing ? "briefing" : entrada()) : "como"); }));
}

// 2) como jogar (4 passos do modo escolhido)
function telaComo() {
  const papel = S.est.modo === "papel";
  const passos = papel
    ? ["Baixe e imprima os documentos (um botão faz isso).", "Leia as folhas com calma. Cada documento tem um número, como E-05.", "No celular, escolha a resposta e digite os números das provas.", "Acertou? A Central libera provas novas para imprimir. Os áudios você ouve no celular."]
    : ["Leia o objetivo: é a pergunta que você precisa responder.", "Abra os documentos, fotos e áudios em Documentos.", "Escolha a resposta e marque as provas que mostram que você tem razão.", "Acertou? Provas novas aparecem. Travou? Peça uma dica."];
  $app.innerHTML = `${cabecalhoCaso()}<section class="cartao"><h2 class="h-grande">Como jogar ${papel ? "no papel" : "na tela"}</h2>
    <ol class="passos-4">${passos.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>
    <div class="segredo"><b>O segredo do jogo</b><p>As pessoas podem mentir. Os registros (câmeras, alarmes, celulares, recibos) não mentem. Compare o que cada um <b>disse</b> com o que os registros <b>mostram</b>.</p></div>
    <div class="obj-lista"><b>Os ${S.caso.objetivos.length} objetivos, um de cada vez:</b><ol>${S.caso.objetivos.map((o) => `<li>${esc(o.titulo)}</li>`).join("")}</ol><p>Cada acerto libera provas novas para o próximo.</p></div>
    <button type="button" class="btn btn-p btn-grande" id="entendi">Entendi, começar</button>
    <label class="marcar"><input type="checkbox" id="nao-mostrar"> Não mostrar de novo</label></section>`;
  ligarCabecalho();
  document.getElementById("entendi").onclick = () => { S.est.semComo = document.getElementById("nao-mostrar").checked; guarda(); ir(!S.est.briefing ? "briefing" : entrada()); };
}

// 3) briefing da delegada (só na primeira vez)
function telaBriefing() {
  const b = S.caso.briefing, v = S.caso.vitima;
  $app.innerHTML = `${cabecalhoCaso()}<section class="briefing">
    <div class="brief-cab"><div class="distintivo" aria-hidden="true">★</div><div><small>RECADO DA DELEGADA</small><h2>${esc(b.de)}</h2><span>${esc(b.cargo)}</span></div></div>
    <div class="audio-prova" data-audio="${esc(b.audio)}"><button type="button" class="audio-play" aria-label="Ouvir o recado">▶</button><div class="audio-info"><b>Ouvir o recado</b><span class="audio-tempo">toque para ouvir</span></div></div>
    <div class="brief-texto">${b.texto.map((t) => `<p>${esc(t)}</p>`).join("")}</div>
    <div class="brief-fotos"><img class="zoomavel" data-midia="${esc(v.foto.rosto)}" alt="${esc(v.nome)}"><div><b>A vítima</b><br>${esc(v.nome)}, ${esc(v.idade)} anos<br><span>${esc(v.relacao)}</span></div></div>
    <button class="btn btn-p btn-grande" id="comecar">Começar a investigar</button></section>`;
  ligarCabecalho(); hidratar($app);
  document.getElementById("comecar").onclick = () => { S.est.briefing = true; S.est.inicio = Date.now(); guarda(); ir(entrada()); };
}

// ── MODO TELA ──
function categoria(p) {
  if (p.origem !== "pdf") return "Provas novas";
  if (p.tipo === "depoimento") return "Depoimentos";
  if (p.tipo === "audio") return "Áudios";
  if (p.tipo === "foto" || p.tipo === "ilustracao") return "Fotos";
  if (p.tipo === "oficio" && /laudo|informação técnica/i.test(p.titulo)) return "Laudos";
  if (["log", "app", "extrato", "recibo", "chat", "email", "agenda", "lista"].includes(p.tipo)) return "Registros";
  return "Documentos";
}
const CATS = ["Provas novas", "Laudos", "Depoimentos", "Registros", "Fotos", "Áudios", "Documentos"];
const cardDoc = (p) => `<button type="button" class="doc-card${p.origem !== "pdf" ? " bonus" : ""}${S.realce?.includes(p.id) ? " realce" : ""}" data-doc="${esc(p.id)}"><b>${esc(p.id)}</b><span>${esc(p.titulo)}</span><i>${temAudio(p) ? "áudio" : p.tipo === "foto" || p.conteudo?.anexo ? "foto" : ""}</i>${S.sala ? `<em class="ini-doc" data-ini="${esc(p.id)}">${esc(iniDoc(p.id))}</em>` : ""}</button>`;

function telaDocs() {
  const lista0 = todasProvas();
  $app.innerHTML = `${cabecalhoCaso()}<section>
    <h2 class="h-sec">Documentos</h2>
    <input type="search" id="busca-docs" class="busca" placeholder="Buscar nº ou palavra" aria-label="Buscar documento">
    <button type="button" class="btn btn-s btn-grande" id="ver-pessoas">Ver as pessoas do caso</button>
    <div id="lista-docs"></div></section>${abasBaixo("docs")}`;
  ligarCabecalho();
  const desenha = () => {
    const q = (document.getElementById("busca-docs").value || "").trim().toLowerCase().replace(/^([eb])-?0?/, "$1-0");
    const lista = lista0.filter((p) => !q || `${p.id} ${p.titulo}`.toLowerCase().includes(q) || p.id.toLowerCase().endsWith(q.padStart(2, "0")));
    const box = document.getElementById("lista-docs");
    box.innerHTML = CATS.map((cat) => { const l = lista.filter((p) => categoria(p) === cat); return l.length ? `<h3 class="cat">${cat}${cat === "Provas novas" ? " (não estão no começo do caso)" : ""}</h3><div class="doc-grid">${l.map(cardDoc).join("")}</div>` : ""; }).join("") || `<p class="vazio">Nenhum documento com “${esc(q)}”.</p>`;
    box.querySelectorAll("[data-doc]").forEach((b) => (b.onclick = () => abrirDoc(lista0.find((p) => p.id === b.dataset.doc))));
  };
  document.getElementById("busca-docs").oninput = desenha;
  document.getElementById("ver-pessoas").onclick = abrirPessoas;
  desenha();
  if (S.realce) { document.querySelector(".doc-card.realce")?.scrollIntoView({ block: "center" }); S.realce = null; }
}
function abrirPessoas() {
  const v = S.caso.vitima;
  const { el } = modal(`${barra("As pessoas do caso", false)}<div class="modal-corpo"><article class="pessoa vitima"><img class="zoomavel" data-midia="${esc(v.foto.ficha)}" alt="${esc(v.nome)}"><div class="pessoa-txt"><small>A VÍTIMA</small><h3>${esc(v.nome)}, ${esc(v.idade)}</h3><p>${esc(v.relacao)}</p></div></article>
  <div class="pessoas">${S.caso.suspeitos.map((s) => `<article class="pessoa"><img class="zoomavel" data-midia="${esc(s.foto.ficha)}" alt="${esc(s.nome)} — foto de identificação">
    <div class="pessoa-txt"><h3>${esc(s.nome)}, ${esc(s.idade)}</h3><p>${esc(s.relacao)}</p></div>
    ${!s.foto.dia ? "" : s.foto.cracha ? `<div class="cracha"><div class="cr-top">${esc(s.foto.cracha.empresa)}</div><img class="zoomavel cr-foto" data-midia="${esc(s.foto.dia)}" alt="${esc(s.nome)} — crachá"><b>${esc(s.nome.toUpperCase())}</b><span>${esc(s.foto.cracha.cargo)}</span></div>` : `<figure class="dia"><img class="zoomavel" data-midia="${esc(s.foto.dia)}" alt="${esc(s.nome)} — foto pessoal"><figcaption>Foto pessoal entregue à polícia</figcaption></figure>`}
  </article>`).join("")}</div><p class="intro">Todas as pessoas e imagens são fictícias, criadas para o jogo.</p></div>`);
  hidratar(el);
}

function telaObjetivo() {
  const o = atual();
  if (!o) return ir("final");
  const usadas = S.est.dicas[o.n] || 0;
  $app.innerHTML = `${cabecalhoCaso()}<section class="obj-tela">
    <h2 class="h-sec">${esc(o.titulo)}</h2>
    <div class="pergunta">${esc(o.pergunta)}</div>
    <form id="f-obj">
    ${o.campos.map((c) => `<fieldset><legend>${esc(c.label)}</legend>${c.opcoes.map((op) => `<label class="opc"><input type="radio" name="${esc(c.id)}" value="${esc(op.id)}" required${S.est.campos?.[o.n]?.[c.id] === op.id ? " checked" : ""}> <span>${esc(op.texto)}</span></label>`).join("")}</fieldset>`).join("")}
    <fieldset><legend>Marque ${o.n_provas} provas que mostram que você tem razão</legend>
      <div class="marcadas" id="marcadas"></div>
      <input type="search" id="busca" class="busca" placeholder="Buscar nº ou palavra" value="${esc(S.busca)}" aria-label="Buscar prova">
      <div class="provas-sel" id="lista-provas"></div>
    </fieldset>
    <div id="resp" aria-live="polite"></div>
    <button class="btn btn-p btn-grande" id="enviar">${S.sala ? (S.sala.est?.votos?.[o.n]?.[PID] ? "Mudar meu voto" : "Enviar meu voto") : "Conferir resposta"}</button>
    ${S.sala ? `<div id="painel-votos" class="painel-votos">${painelVotos(o)}</div>` : ""}
    <div id="caixa-dicas">${htmlDicas(o)}</div></form>
  </section>${abasBaixo("objetivo")}`;
  ligarCabecalho();
  const f = document.getElementById("f-obj");
  const sel = new Set(S.est.sel[o.n] || []);
  f.querySelectorAll('input[type="radio"]').forEach((r) => (r.onchange = () => { (S.est.campos ||= {})[o.n] = Object.fromEntries(o.campos.map((c) => [c.id, f.querySelector(`input[name="${c.id}"]:checked`)?.value]).filter(([, v]) => v)); guarda(); }));
  const memo = () => { S.est.sel[o.n] = [...sel]; guarda(); };
  const desenhaMarcadas = () => {
    document.getElementById("marcadas").innerHTML = `<span class="cont">${sel.size} de ${o.n_provas} marcadas</span>${sel.size ? `<button type="button" class="limpar" id="limpar-sel">Limpar seleção</button>` : ""}${[...sel].map((id) => `<button type="button" class="pill" data-tira="${esc(id)}" aria-label="Desmarcar ${esc(id)}">${esc(id)} ✕</button>`).join("")}`;
    document.querySelectorAll("[data-tira]").forEach((b) => (b.onclick = () => { sel.delete(b.dataset.tira); memo(); desenhaMarcadas(); desenhaLista(); }));
    document.getElementById("limpar-sel")?.addEventListener("click", () => { sel.clear(); memo(); desenhaMarcadas(); desenhaLista(); });
  };
  const desenhaLista = () => {
    const q = S.busca.trim().toLowerCase();
    const lista = todasProvas().filter((p) => !q || `${p.id} ${p.titulo}`.toLowerCase().includes(q) || (/^\d+$/.test(q) && p.id.endsWith(q.padStart(2, "0"))));
    const grupos = CATS.map((c) => [c, lista.filter((p) => categoria(p) === c)]).filter(([, l]) => l.length);
    document.getElementById("lista-provas").innerHTML = grupos.length ? grupos.map(([c, l]) => `<div class="grupo"><h4>${c}</h4>${l.map((p) => `<div class="chip${p.origem !== "pdf" ? " bonus" : ""}${sel.has(p.id) ? " on" : ""}"><label><input type="checkbox" value="${esc(p.id)}"${sel.has(p.id) ? " checked" : ""}><b>${esc(p.id)}</b><span>${esc(p.titulo)}</span></label><button type="button" class="ver" data-ver="${esc(p.id)}" aria-label="Ver ${esc(p.id)}">ver</button></div>`).join("")}</div>`).join("") : `<p class="vazio">Nenhuma prova encontrada.</p>`;
    document.querySelectorAll("#lista-provas input").forEach((i) => (i.onchange = () => { i.checked ? sel.add(i.value) : sel.delete(i.value); i.closest(".chip").classList.toggle("on", i.checked); memo(); desenhaMarcadas(); }));
    document.querySelectorAll("[data-ver]").forEach((b) => (b.onclick = () => abrirDoc(todasProvas().find((p) => p.id === b.dataset.ver))));
  };
  document.getElementById("busca").oninput = (e) => { S.busca = e.target.value; desenhaLista(); };
  desenhaMarcadas(); desenhaLista();
  const valores = () => Object.fromEntries(o.campos.map((c) => [c.id, f.querySelector(`input[name="${c.id}"]:checked`)?.value]));
  const ligarDicas = () => { const b = document.getElementById("dica"); if (b) b.onclick = () => pedirDica(o); };
  ligarDicas();
  f.noValidate = true; f.onsubmit = (e) => { e.preventDefault(); S.sala ? votar(o, valores(), [...sel]) : conferir(o, valores(), [...sel]); };
  if (!S.sala) return;
  // ── sala: painel de votos e dicas compartilhadas, atualizados ao vivo ──
  const usarVoto = (v) => {
    for (const c of o.campos) { const r = f.querySelector(`input[name="${c.id}"][value="${v.campos[c.id]}"]`); if (r) r.checked = true; }
    (S.est.campos ||= {})[o.n] = { ...v.campos };
    sel.clear(); v.provas.forEach((id) => sel.add(id)); memo(); desenhaMarcadas(); desenhaLista();
    document.getElementById("conf-sala")?.scrollIntoView({ block: "center" }); aviso("Voto copiado. Confira e toque em “Conferir a resposta da sala”.");
  };
  const ligarPainel = () => {
    document.getElementById("revelar")?.addEventListener("click", () => enviar({ t: "revelar", n: o.n }));
    document.getElementById("nova-vot")?.addEventListener("click", () => { if (confirm("Começar uma nova votação? Os votos atuais serão apagados.")) enviar({ t: "nova-votacao", n: o.n }); });
    document.getElementById("conf-sala")?.addEventListener("click", () => conferir(o, valores(), [...sel]));
    document.querySelectorAll("[data-usar]").forEach((b) => (b.onclick = () => { const v = S.sala.est?.votos?.[o.n]?.[b.dataset.usar]; if (v && v !== true) usarVoto(v); }));
  };
  ligarPainel();
  let dicasVistas = usadas;
  S.sala.aoMudar = () => {
    if (S.conteudos[o.n]) return;
    document.getElementById("painel-votos").innerHTML = painelVotos(o); ligarPainel();
    document.getElementById("enviar").textContent = S.sala.est?.votos?.[o.n]?.[PID] ? "Mudar meu voto" : "Enviar meu voto";
    const d = S.est.dicas[o.n] || 0;
    if (d !== dicasVistas) { dicasVistas = d; document.getElementById("caixa-dicas").innerHTML = htmlDicas(o); ligarDicas(); document.querySelector(".dicas .dica:last-child")?.scrollIntoView({ block: "center" }); }
  };
}
function htmlDicas(o) {
  const usadas = S.est.dicas[o.n] || 0;
  return `<button type="button" class="btn btn-g" id="dica" ${usadas >= 3 ? "disabled" : ""}>${usadas >= 3 ? `${S.sala ? "A sala" : "Você"} já usou as 3 dicas` : `${S.sala ? "Pedir dica para a sala" : "Pedir dica"} (${usadas} de 3 usadas)`}</button>
    <div class="dicas">${o.dicas.slice(0, usadas).map((d, i) => `<div class="dica"><b>DICA ${i + 1}</b> ${esc(d)}</div>`).join("")}</div>`;
}
function pedirDica(o) {
  if (S.sala) { if (confirm("A dica vai aparecer para todo mundo da sala. Pedir a dica?")) enviar({ t: "dica", n: o.n, k: (S.est.dicas[o.n] || 0) + 1 }); return; }
  S.est.dicas[o.n] = Math.min(3, (S.est.dicas[o.n] || 0) + 1); guarda(); desenhaTela(S.tela); setTimeout(() => document.querySelector(".dicas .dica:last-child")?.scrollIntoView({ block: "center" }), 50); }

// conferência (igual nos dois modos)
async function conferir(o, valores, provas) {
  const $r = document.getElementById("resp");
  const falta = o.campos.find((c) => !valores[c.id]);
  if (falta) { $r.className = "resposta quase"; $r.textContent = `Escolha uma resposta em “${falta.label}”.`; return; }
  if (provas.length !== o.n_provas) { $r.className = "resposta quase"; $r.textContent = `Marque ${o.n_provas} provas. Você marcou ${provas.length}.`; return; }
  S.est.tentativas[o.n] = (S.est.tentativas[o.n] || 0) + 1; guarda();
  $r.className = "resposta"; $r.textContent = "Conferindo…";
  const canon = canonResposta(o.campos.map((c) => c.id), valores, provas);
  const salt = `${S.slug}|obj${o.n}`;
  if (S.sala && !S.codigo) { $r.className = "resposta quase"; $r.textContent = "Só o celular de quem criou a sala pode enviar a resposta."; return; }
  if (o.verificacao.includes(await sha(`${salt}|v|${canon}`)) && (await desbloquear(o, canon))) {
    S.est.resolvidos[o.n] = canon;
    if (S.sala) enviar({ t: "resolvido", n: o.n, chave: b64(await crypto.subtle.exportKey("raw", S.chaves[o.n])), fim: !atual() });
    if (!atual()) S.est.fim = Date.now();
    guarda(); carimbo();
    if (S.est.modo === "papel") return ir("papel");
    return mostraAcerto(o);
  }
  const qs = [...o.quase].sort((a, b) => b.chaves.length - a.chaves.length);
  for (const q of qs) if ((await sha(`${salt}|q|${canonCampos(q.chaves, valores)}`)) === q.h) { $r.className = "resposta quase"; $r.textContent = q.msg; if (S.sala) enviar({ t: "tentativa", n: o.n, resultado: "quase", msg: q.msg }); return; }
  $r.className = "resposta errada"; $r.textContent = "Ainda não é isso. Releia os documentos com calma ou toque em “Pedir dica”.";
  if (S.sala) enviar({ t: "tentativa", n: o.n, resultado: "errada", msg: "Ainda não é isso. Releiam os documentos com calma, conversem no chat ou peçam uma dica." });
}
function carimbo() { const el = document.createElement("div"); el.className = "selo-ok"; el.innerHTML = "<span>CONFIRMADO</span>"; document.body.appendChild(el); setTimeout(() => el.remove(), 2300); }
function mostraAcerto(o) {
  const ct = S.conteudos[o.n];
  if (!atual()) return ir("final");
  $app.innerHTML = `${cabecalhoCaso()}<section class="cartao acerto"><div class="selo-mini">CONFIRMADO</div><h2 class="h-grande">${S.sala ? "A sala acertou" : "Você acertou"} o objetivo ${o.n}!</h2><p>${esc(ct.msg)}</p>
    ${ct.bonus.length ? `<button type="button" class="btn btn-p btn-grande" id="ver-novas">Ver as provas novas (${ct.bonus.length})</button>` : ""}
    <button type="button" class="btn btn-g btn-grande" id="proximo">Ir para o objetivo ${atual().n}</button></section>${abasBaixo("objetivo")}`;
  ligarCabecalho(); window.scrollTo({ top: 0 });
  document.getElementById("ver-novas")?.addEventListener("click", () => { S.realce = ct.bonus.map((p) => p.id); ir("docs"); });
  document.getElementById("proximo").onclick = () => desenhaTela("objetivo");
}

function telaNotas() {
  $app.innerHTML = `${cabecalhoCaso()}<section><h2 class="h-sec">Anotações</h2><p class="intro">Ficam salvas só neste celular.</p>
    <textarea id="notas" class="notas-campo" placeholder="Escreva aqui o que você descobriu…">${esc(S.est.notas || "")}</textarea><p class="salvo" id="salvo"></p>
    <h2 class="h-sec" style="margin-top:22px">Linha do tempo</h2><div id="tempo"></div></section>${abasBaixo("notas")}`;
  ligarCabecalho();
  let t; document.getElementById("notas").oninput = (e) => { S.est.notas = e.target.value; clearTimeout(t); t = setTimeout(() => { guarda(); document.getElementById("salvo").textContent = "Salvo"; }, 400); };
  linhaDoTempo(document.getElementById("tempo"));
}

// linha do tempo: arraste cada fato para o horário (ou toque no fato e depois no horário)
const minutos = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
const hh = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
function linhaDoTempo($c) {
  const T = S.caso.tempo, cartas = [...T.cartas, ...Object.values(S.conteudos).flatMap((c) => c.cartas || [])];
  const slots = []; for (let m = minutos(T.de); m <= minutos(T.ate); m += 5) slots.push(m);
  const pos = S.est.tempo || (S.est.tempo = {});
  let escolhida = null;
  const carta = (c, posta, est = "") => `<div class="tl-carta ${est}${escolhida === c[0] ? " escolhida" : ""}" data-c="${c[0]}" tabindex="0"><span>${esc(c[1])}</span><small>${esc(c[3])}</small>${posta ? `<button type="button" class="tira" data-volta="${c[0]}" aria-label="Tirar da linha do tempo">✕</button>` : ""}</div>`;
  const desenha = (conferir) => {
    const livres = cartas.filter((c) => pos[c[0]] == null);
    let certas = 0;
    $c.innerHTML = `<p class="intro">Toque num fato e depois no horário em que ele aconteceu (ou arraste). O número mostra onde procurar.</p>
    <div class="tl-pool">${livres.length ? livres.map((c) => carta(c)).join("") : `<span class="vazio">Todos os fatos estão na linha do tempo.</span>`}</div>
    <div class="tl">${slots.map((m) => `<div class="slot" data-m="${m}"><span class="hora">${hh(m)}</span><div class="slot-cartas">${cartas.filter((c) => pos[c[0]] === m).map((c) => { const ok = Math.floor(minutos(c[2]) / 5) * 5 === m; if (ok) certas++; return carta(c, true, conferir ? (ok ? "certa" : "errada") : ""); }).join("")}</div></div>`).join("")}</div>
    <p class="resultado-tl" id="res">${conferir ? `${certas} de ${cartas.filter((c) => pos[c[0]] != null).length} fatos no horário certo.` : ""}</p>
    <button type="button" class="btn btn-s btn-grande" id="conf">Conferir linha do tempo</button><button type="button" class="btn btn-g" id="limpa">Recomeçar</button>`;
    ligar();
    if (conferir) document.getElementById("res").scrollIntoView({ block: "center" });
  };
  const coloca = (id, m) => { pos[id] = m; guarda(); escolhida = null; desenha(false); };
  function ligar() {
    $c.querySelector("#conf").onclick = () => desenha(true);
    $c.querySelector("#limpa").onclick = () => { for (const k of Object.keys(pos)) delete pos[k]; guarda(); desenha(false); };
    $c.querySelectorAll("[data-volta]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); delete pos[b.dataset.volta]; guarda(); desenha(false); }));
    $c.querySelectorAll(".slot").forEach((s) => (s.onclick = () => { if (escolhida) coloca(escolhida, +s.dataset.m); }));
    $c.querySelectorAll(".tl-carta").forEach((el) => {
      el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolhida = escolhida === el.dataset.c ? null : el.dataset.c; desenha(false); } };
      el.onpointerdown = (e) => {
        if (e.target.closest(".tira")) return;
        const id = el.dataset.c, x0 = e.clientX, y0 = e.clientY; let fant = null, rola = 0, alvo = null, raf;
        el.setPointerCapture(e.pointerId);
        const anda = () => { if (rola) window.scrollBy(0, rola); if (fant) raf = requestAnimationFrame(anda); };
        el.onpointermove = (ev) => {
          if (!fant && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 10) return;
          if (!fant) { fant = el.cloneNode(true); fant.classList.add("fantasma"); document.body.appendChild(fant); el.classList.add("arrastando"); raf = requestAnimationFrame(anda); }
          fant.style.left = `${ev.clientX - 60}px`; fant.style.top = `${ev.clientY - 20}px`;
          rola = ev.clientY < 110 ? -14 : ev.clientY > innerHeight - 140 ? 14 : 0;
          fant.style.display = "none"; const sob = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".slot"); fant.style.display = "";
          if (alvo !== sob) { alvo?.classList.remove("sobre"); sob?.classList.add("sobre"); alvo = sob; }
        };
        el.onpointerup = el.onpointercancel = (ev) => {
          el.onpointermove = el.onpointerup = el.onpointercancel = null;
          if (fant) { fant.remove(); fant = null; cancelAnimationFrame(raf); el.classList.remove("arrastando"); alvo?.classList.remove("sobre"); if (alvo && ev.type === "pointerup") coloca(id, +alvo.dataset.m); }
          else { escolhida = escolhida === id ? null : id; desenha(false); if (escolhida) $c.querySelector(".tl").classList.add("escolhendo"); }
        };
      };
    });
    if (escolhida) $c.querySelector(".tl").classList.add("escolhendo");
  }
  desenha(false);
}

// ── MODO PAPEL ──
async function baixar(nome, arquivo) {
  const url = await midia(nome);
  const a = document.createElement("a"); a.href = url; a.download = arquivo; document.body.appendChild(a);
  try { a.click(); } catch {} a.remove();
  if (EM_IFRAME) aviso("Se o download não começar, use “Enviar o PDF” ou abra o caso no navegador do celular.");
}
async function compartilhar(nome, arquivo) {
  const blob = await (await fetch(await midia(nome))).blob();
  const file = new File([blob], arquivo, { type: "application/pdf" });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: arquivo, text: "Documentos do Arquivo Álibi para imprimir" }); return; }
  } catch (e) { if (e?.name === "AbortError") return; }
  aviso("Este celular não consegue enviar o arquivo. Toque em “Baixar” e mande pelo WhatsApp depois.");
}
const podeCompartilhar = () => !!navigator.canShare && !EM_IFRAME;
const nomeArq = (sufixo) => `arquivo-alibi-caso-${S.caso.numero}-${sufixo}.pdf`;

function telaPapel() {
  const at = atual();
  // provas novas ainda não impressas?
  const pend = S.caso.objetivos.find((o) => S.est.resolvidos[o.n] && S.conteudos[o.n]?.impresso && !S.est.papel.continuou[o.n]);
  if (!S.est.papel.baixou) return papelBaixar();
  if (pend) return papelNovas(pend);
  if (!at) return ir("final");
  papelResponder(at);
}
function papelBaixar() {
  const imp = S.caso.impresso;
  $app.innerHTML = `${cabecalhoCaso()}<section class="cartao centro"><span class="ic-grande">${IC.papel}</span><h2 class="h-grande">Imprima os documentos</h2>
    <p class="lead">Você vai precisar de: <b>as folhas impressas, uma caneta e o celular</b> só para conferir as respostas.</p>
    <button type="button" class="btn btn-p btn-grande" id="baixar">Baixar o essencial para imprimir (${imp.paginas} páginas)</button>
    <p class="nota-imp">Regras, pessoas e todos os documentos do caso. É só isso que precisa estar na mesa.</p>
    ${S.caso.impressoOpcional ? `<button type="button" class="btn btn-g" id="baixar-opc">Opcional: capa da pasta e fichas recortáveis (${S.caso.impressoOpcional.paginas} ${S.caso.impressoOpcional.paginas === 1 ? "página" : "páginas"})</button>` : ""}
    ${podeCompartilhar() ? `<button type="button" class="btn btn-g btn-grande" id="enviar-pdf">Enviar o PDF para o meu e-mail ou WhatsApp</button>` : ""}
    <button type="button" class="link" id="ja-tenho">Já imprimi, quero responder</button></section>`;
  ligarCabecalho();
  document.getElementById("baixar").onclick = async () => { await baixar(imp.pdf, nomeArq("documentos")); S.est.papel.baixou = true; guarda(); desenhaTela("papel"); };
  document.getElementById("enviar-pdf")?.addEventListener("click", () => compartilhar(imp.pdf, nomeArq("documentos")));
  document.getElementById("baixar-opc")?.addEventListener("click", () => baixar(S.caso.impressoOpcional.pdf, nomeArq("opcional")));
  document.getElementById("ja-tenho").onclick = () => { S.est.papel.baixou = true; guarda(); desenhaTela("papel"); };
}
function papelNovas(o) {
  const ct = S.conteudos[o.n], imp = ct.impresso;
  $app.innerHTML = `${cabecalhoCaso()}<section class="cartao centro acerto"><div class="selo-mini">CONFIRMADO</div><h2 class="h-grande">Você acertou o objetivo ${o.n}!</h2><p>${esc(ct.msg)}</p>
    <button type="button" class="btn btn-p btn-grande" id="imp-novas">Imprimir as provas novas (${imp.paginas} ${imp.paginas === 1 ? "página" : "páginas"})</button>
    <button type="button" class="btn btn-g" id="ver-novas">Ver na tela</button>
    ${podeCompartilhar() ? `<button type="button" class="btn btn-g" id="enviar-novas">Enviar o PDF</button>` : ""}
    <button type="button" class="btn btn-s btn-grande" id="continuar">Já imprimi, continuar</button></section>`;
  ligarCabecalho();
  document.getElementById("imp-novas").onclick = () => baixar(imp.pdf, nomeArq(`provas-novas-${o.n}`));
  document.getElementById("ver-novas").onclick = () => abrirLista(`Provas novas do objetivo ${o.n}`, ct.bonus);
  document.getElementById("enviar-novas")?.addEventListener("click", () => compartilhar(imp.pdf, nomeArq(`provas-novas-${o.n}`)));
  document.getElementById("continuar").onclick = () => { S.est.papel.continuou[o.n] = true; guarda(); desenhaTela("papel"); };
}
// "5", "e5", "E-05", "b2" → E-05 / B-02
function lerNumero(txt, letra) {
  const m = String(txt).trim().toUpperCase().match(/^([EB])?\s*-?\s*0*(\d{1,2})$/);
  if (!m) return null;
  return `${m[1] || letra}-${m[2].padStart(2, "0")}`;
}
function papelResponder(o) {
  const usadas = S.est.dicas[o.n] || 0;
  const temBonus = bonusLiberadas().length > 0;
  const guard = S.est.sel[o.n] || [];
  $app.innerHTML = `${cabecalhoCaso()}<section class="obj-tela papel">
    <h2 class="h-sec">${esc(o.titulo)}</h2>
    <div class="pergunta">${esc(o.pergunta)}</div>
    <form id="f-obj">
    ${o.campos.map((c) => `<fieldset><legend>${esc(c.label)}</legend><div class="opcoes-grandes">${c.opcoes.map((op) => `<label class="opc-grande"><input type="radio" name="${esc(c.id)}" value="${esc(op.id)}"><span>${esc(op.texto)}</span></label>`).join("")}</div></fieldset>`).join("")}
    <fieldset><legend>Digite os números das ${o.n_provas} provas</legend>
      <p class="intro">Exemplo: para a prova E-05, digite <b>5</b>.${temBonus ? " Para as provas novas (B-01, B-02…), toque em <b>B</b> antes." : ""}</p>
      ${Array.from({ length: o.n_provas }, (_, i) => { const v = guard[i] || ""; const letra = v.startsWith("B") ? "B" : "E"; return `<div class="campo-prova" data-i="${i}">
        ${temBonus ? `<div class="letra" role="group" aria-label="Tipo da prova ${i + 1}"><button type="button" data-l="E" aria-pressed="${letra === "E"}">E</button><button type="button" data-l="B" aria-pressed="${letra === "B"}">B</button></div>` : `<span class="letra-fixa">E-</span>`}
        <input type="text" inputmode="numeric" maxlength="5" autocomplete="off" aria-label="Número da prova ${i + 1}" value="${esc(v ? String(+v.slice(2)) : "")}" data-letra="${letra}">
        <span class="nome-prova" aria-live="polite"></span></div>`; }).join("")}
    </fieldset>
    <div id="resp" aria-live="polite"></div>
    <button class="btn btn-p btn-grande" id="enviar">Conferir resposta</button>
    <button type="button" class="btn btn-g" id="dica" ${usadas >= 3 ? "disabled" : ""}>${usadas >= 3 ? "Você já usou as 3 dicas" : `Pedir dica (${usadas} de 3 usadas)`}</button>
    <button type="button" class="btn btn-g" id="audios">${IC.som} Áudios do caso</button>
    <div class="dicas">${o.dicas.slice(0, usadas).map((d, i) => `<div class="dica"><b>DICA ${i + 1}</b> ${esc(d)}</div>`).join("")}</div></form></section>`;
  ligarCabecalho();
  const provas = todasProvas();
  const lerCampos = () => [...document.querySelectorAll(".campo-prova")].map((box) => { const inp = box.querySelector("input"); return inp.value.trim() ? lerNumero(inp.value, inp.dataset.letra) || "?" : ""; });
  const atualiza = (box) => {
    const inp = box.querySelector("input"), nome = box.querySelector(".nome-prova");
    if (!inp.value.trim()) { nome.textContent = ""; nome.className = "nome-prova"; return; }
    const id = lerNumero(inp.value, inp.dataset.letra);
    if (/[eb]/i.test(inp.value) && box.querySelector(".letra")) { const l = inp.value.trim()[0].toUpperCase(); inp.dataset.letra = l; box.querySelectorAll("[data-l]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.l === l)); }
    const p = id && provas.find((x) => x.id === id);
    nome.textContent = p ? `${p.id} · ${p.titulo}` : id ? `${id} não existe ou ainda não foi liberada.` : "Digite só o número, por exemplo 5.";
    nome.className = `nome-prova ${p ? "ok" : "erro"}`;
    S.est.sel[o.n] = lerCampos(); guarda();
  };
  document.querySelectorAll(".campo-prova").forEach((box) => {
    const inp = box.querySelector("input");
    inp.oninput = () => atualiza(box);
    box.querySelectorAll("[data-l]").forEach((b) => (b.onclick = () => { inp.dataset.letra = b.dataset.l; box.querySelectorAll("[data-l]").forEach((x) => x.setAttribute("aria-pressed", x === b)); atualiza(box); inp.focus(); }));
    if (inp.value) atualiza(box);
  });
  document.getElementById("dica").onclick = () => pedirDica(o);
  document.getElementById("audios").onclick = () => abrirLista("Áudios do caso", provas.filter(temAudio), "Toque num documento e depois no ▶ para ouvir.");
  document.getElementById("f-obj").noValidate = true;
  document.getElementById("f-obj").onsubmit = (e) => {
    e.preventDefault();
    const ids = lerCampos().filter(Boolean);
    const $r = document.getElementById("resp");
    if (ids.includes("?")) { $r.className = "resposta quase"; $r.textContent = "Um dos números não está certo. Digite só o número da prova, por exemplo 5."; return; }
    const inval = ids.find((id) => !provas.some((p) => p.id === id));
    if (inval) { $r.className = "resposta quase"; $r.textContent = `A prova ${inval} não existe ou ainda não foi liberada. Confira o número na folha.`; return; }
    if (new Set(ids).size !== ids.length) { $r.className = "resposta quase"; $r.textContent = "Você digitou a mesma prova duas vezes. Use provas diferentes."; return; }
    const valores = Object.fromEntries(o.campos.map((c) => [c.id, document.querySelector(`input[name="${c.id}"]:checked`)?.value]));
    conferir(o, valores, ids);
  };
}

// ── FINAL (os dois modos) ──
function nivel(dicas) { return dicas === 0 ? "Detetive Sênior" : dicas <= 2 ? "Detetive" : dicas <= 5 ? "Investigador(a)" : "Agente em treinamento"; }
async function telaFinal() {
  if (atual()) return ir(entrada());
  const ult = S.conteudos[S.caso.objetivos.length], sol = ult.solucao;
  const mins = Math.max(1, Math.round(((S.est.fim || Date.now()) - S.est.inicio) / 60000));
  const dicas = Object.values(S.est.dicas).reduce((a, b) => a + b, 0);
  const tent = Object.values(S.est.tentativas).reduce((a, b) => a + b, 0);
  const v = await vitrine();
  const prox = v.casos.filter((c) => c.numero > S.caso.numero && c.slug !== S.slug)[0];
  const it = sol.interrogatorio;
  const termo = { id: "Final", rotulo: `Interrogatório · ${it.data.split(",")[0]}`, titulo: `Termo de interrogatório — ${it.declarante.split(",")[0]}`, tipo: "depoimento", origem: "final", conteudo: { documento: "TERMO DE INTERROGATÓRIO", declarante: it.declarante, data: it.data, qa: it.qa, audio: it.audio, foto: it.foto } };
  // 1º a confissão sozinha, no escuro (o suspense está no áudio: a confissão vem no fim). Sem transcrição quando há áudio.
  if (!S.est.viuConfissao) {
    document.body.classList.add("modo-confissao");
    $app.innerHTML = `<section class="confissao">
      <div class="carimbo-fim">CASO ENCERRADO</div>
      <small>SALA DE INTERROGATÓRIO · ${esc(it.data)}</small>
      <img class="conf-foto" data-midia="${esc(it.foto)}" alt="">
      <h2>${esc(it.declarante)}</h2>
      ${it.audio ? `<div class="audio-prova conf-audio" data-audio="${esc(it.audio)}"><button type="button" class="audio-play" aria-label="Ouvir a confissão">▶</button><div class="audio-info"><b>Ouvir a confissão</b><span class="audio-tempo">toque para ouvir · use fone ou aumente o volume</span></div></div>`
        : `<div class="final-doc">${renderProva(termo)}</div>`}
      <button type="button" class="btn btn-p btn-grande" id="ver-solucao">Ver como tudo aconteceu</button></section>`;
    hidratar($app);
    document.getElementById("ver-solucao").onclick = () => { S.est.viuConfissao = true; guarda(); document.body.classList.remove("modo-confissao"); if (tocando) tocando.pause(); telaFinal(); window.scrollTo({ top: 0 }); };
    return;
  }
  document.body.classList.remove("modo-confissao");
  $app.innerHTML = `${cabecalhoCaso()}<section>
  <div class="msg-ok fim"><b>CASO ENCERRADO.</b> ${S.sala ? "A sala resolveu" : "Você resolveu"} o Caso Nº ${esc(S.caso.numero)}.</div>
  <button type="button" class="btn btn-g" id="ouvir-de-novo">${it.audio ? "▶ Ouvir a confissão de novo" : "Ler o interrogatório de novo"}</button>
  <article class="solucao"><h2>O que aconteceu</h2>${sol.relato.map((p) => `<p>${esc(p)}</p>`).join("")}
  <h3>Como cada pista levava à verdade</h3><ul>${sol.pistas.map(([id, t]) => `<li><b>${esc(id)}</b> ${esc(t)}</li>`).join("")}</ul>
  <h3>Os inocentes</h3><ul>${sol.suspeitos.filter((s) => s.id !== sol.verdade.culpado).map((s) => `<li><b>${esc(s.nome)}</b><br>Segredo: ${esc(s.segredo)}<br>Por que é inocente: ${esc(s.inocenta)}</li>`).join("")}</ul>
  <h3>Linha do tempo real</h3><table class="doc-tab"><tbody>${sol.verdade.linha_do_tempo.map(([h, f]) => `<tr><td><b>${esc(h)}</b></td><td>${esc(f)}</td></tr>`).join("")}</tbody></table></article>
  <h2 class="h-sec">Relatório do detetive</h2>
  <div class="relatorio"><div><b>${mins} min</b>tempo</div><div><b>${dicas}</b>dicas</div><div><b>${tent}</b>tentativas</div></div>
  <div class="nivel">Nível: <b>${nivel(dicas)}</b></div>
  <button type="button" class="btn btn-p btn-grande" id="compart">Gerar imagem para Stories / TikTok</button>
  <button type="button" class="btn btn-g" id="desafio">Desafiar um amigo</button>
  ${ult.impressoSolucao ? `<button type="button" class="btn btn-g" id="imp-sol">Imprimir a solução</button>` : ""}
  <div id="share-area"></div>
  ${prox ? `<aside class="proximo" style="--acento:${esc(prox.acento)}"><small>PRÓXIMO ARQUIVO · CASO Nº ${esc(prox.numero)}</small><h3>${esc(prox.titulo)}</h3><p>${esc(prox.sinopse)}</p>
    ${prox.disponivel ? `<a class="btn btn-p btn-grande" href="${esc(prox.compra)}">Quero investigar este caso</a>` : `<span class="teaser">Em breve. Siga ${esc(v.perfil)} para saber quando abrir.</span>`}</aside>` : ""}</section>`;
  ligarCabecalho(); hidratar($app);
  document.getElementById("ouvir-de-novo").onclick = () => { S.est.viuConfissao = false; guarda(); telaFinal(); window.scrollTo({ top: 0 }); };
  const texto = `Resolvi o Caso Nº ${S.caso.numero} do Arquivo Álibi em ${mins} min com ${dicas} ${dicas === 1 ? "dica" : "dicas"}. Nível: ${nivel(dicas)}. Você resolveria? ${v.perfil}`;
  document.getElementById("compart").onclick = async () => mostraImagem(await imagemResultado(mins, dicas));
  document.getElementById("imp-sol")?.addEventListener("click", () => baixar(ult.impressoSolucao.pdf, nomeArq("solucao")));
  document.getElementById("desafio").onclick = async () => {
    const blob = await (await fetch(await imagemResultado(mins, dicas))).blob();
    const file = new File([blob], `resolvi-caso-${S.caso.numero}.png`, { type: "image/png" });
    try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: texto }); if (navigator.share) return await navigator.share({ text: texto }); } catch (e) { if (e?.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(texto); aviso("Mensagem copiada. Cole no WhatsApp do seu amigo."); }
    catch { document.getElementById("share-area").innerHTML = `<label class="intro" for="txt-des">Copie e mande para um amigo:</label><textarea id="txt-des" class="notas-campo" rows="3">${esc(texto)}</textarea>`; document.getElementById("txt-des").select(); }
  };
}
function aviso(t) { const a = document.createElement("div"); a.className = "aviso"; a.setAttribute("role", "status"); a.textContent = t; document.body.appendChild(a); setTimeout(() => a.remove(), 4500); }
function mostraImagem(url) {
  document.getElementById("share-area").innerHTML = `<figure class="share-fig"><img src="${url}" alt="Imagem do resultado para compartilhar"><figcaption>Toque e segure na imagem para salvar e postar nos Stories ou no TikTok.</figcaption></figure>`;
  const a = document.createElement("a"); a.download = `resolvi-caso-${S.caso.numero}-arquivo-alibi.png`; a.href = url; try { a.click(); } catch {}
  document.querySelector(".share-fig").scrollIntoView({ behavior: "smooth", block: "center" });
}
async function imagemResultado(mins, dicas) {
  await document.fonts.ready;
  const cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1920; const g = cv.getContext("2d");
  const grad = g.createRadialGradient(540, 620, 80, 540, 900, 1250); grad.addColorStop(0, "#2E2620"); grad.addColorStop(1, "#0A0A0B"); g.fillStyle = grad; g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = "rgba(201,162,39,.55)"; g.save(); g.translate(150, 210); g.rotate(-0.4); g.fillRect(-160, -26, 320, 52); g.restore();
  g.textAlign = "center";
  g.fillStyle = "#A3141C"; g.save(); g.translate(540, 330); g.rotate(-0.025); g.fillRect(-300, -20, 600, 62); g.restore();
  g.fillStyle = "#ECE7DC"; g.font = "900 120px Playfair"; g.fillText("ÁLIBI", 540, 360);
  g.font = "700 36px Courier"; g.fillStyle = "#C9A227"; g.fillText("ARQUIVO ÁLIBI", 540, 440);
  g.fillStyle = "#ECE7DC"; g.font = "800 92px Mont"; g.fillText("RESOLVI O", 540, 660); g.fillText(`CASO Nº ${S.caso.numero}`, 540, 770);
  g.font = "800 44px Mont"; g.fillStyle = "#CFC8BA"; wrap(g, `“${S.caso.titulo}”`, 540, 870, 900, 56);
  g.font = "800 64px Inter"; g.fillStyle = "#C9A227"; g.fillText(`em ${mins} min com ${dicas} ${dicas === 1 ? "dica" : "dicas"}`, 540, 1070);
  g.strokeStyle = "#ECE7DC"; g.lineWidth = 3; g.strokeRect(240, 1140, 600, 110); g.font = "700 30px Courier"; g.fillStyle = "#9C978E"; g.fillText("NÍVEL DO DETETIVE", 540, 1180); g.font = "800 46px Mont"; g.fillStyle = "#ECE7DC"; g.fillText(nivel(dicas).toUpperCase(), 540, 1232);
  g.strokeStyle = "#E0353F"; g.lineWidth = 10; g.save(); g.translate(540, 1440); g.rotate(-0.16); g.strokeRect(-280, -72, 560, 124); g.fillStyle = "#E0353F"; g.font = "400 78px Elite"; g.fillText("CONFIRMADO", 0, 14); g.restore();
  g.fillStyle = "#ECE7DC"; g.font = "800 70px Mont"; g.fillText("Você resolveria?", 540, 1690);
  g.fillStyle = "#C9A227"; g.font = "700 44px Inter"; g.fillText(VITRINE?.perfil || "@alibi.criminal", 540, 1780);
  return cv.toDataURL("image/png");
}
function wrap(g, txt, x, y, max, lh) { const ps = txt.split(" "); let l = ""; for (const p of ps) { const t = l ? l + " " + p : p; if (g.measureText(t).width > max && l) { g.fillText(l, x, y); y += lh; l = p; } else l = t; } g.fillText(l, x, y); }

// ══ SALAS EM GRUPO ══════════════════════════════════════════════════════════
// Quem comprou cria a sala; até 7 amigos entram de graça (QR Code, link ou código de 6 letras).
// A central (Cloudflare) guarda só o estado da sala: quem está, votos, chat, dicas e as chaves dos objetivos já resolvidos.
const PID = (() => { const novo = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => "abcdefghjkmnpqrstuvwxyz23456789"[x % 31]).join(""); try { let p = localStorage.getItem("arquivo-alibi:pid"); if (!p) { p = novo(); localStorage.setItem("arquivo-alibi:pid", p); } return p; } catch { return novo(); } })();
const salaAtiva = {
  ler: () => { try { return JSON.parse(localStorage.getItem("arquivo-alibi:sala") || "null"); } catch { return null; } },
  gravar: (v) => { try { v ? localStorage.setItem("arquivo-alibi:sala", JSON.stringify(v)) : localStorage.removeItem("arquivo-alibi:sala"); } catch {} },
};
const nomeSalvo = { ler: () => { try { return localStorage.getItem("arquivo-alibi:nome") || ""; } catch { return ""; } }, gravar: (v) => { try { localStorage.setItem("arquivo-alibi:nome", v); } catch {} } };
const servidor = async () => (await vitrine()).salas;
const linkSala = (id) => `${location.origin}${location.pathname}?sala=${id}`;
const iniciais = (nome) => String(nome || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0] || "").join("").toUpperCase();
const pessoasSala = () => Object.entries(S.sala?.est?.pessoas || {});
const nomeAnfitriao = () => pessoasSala().find(([, p]) => p.host)?.[1].nome || "quem criou a sala";
const rotuloSala = () => { const n = pessoasSala().length; return `Sala ${S.sala.id} · ${n} ${n === 1 ? "pessoa" : "pessoas"}`; };
const enviar = (m) => { try { if (S.sala?.ws?.readyState === 1) S.sala.ws.send(JSON.stringify(m)); } catch {} };
const iniDoc = (id) => { const ps = S.sala?.est?.pessoas || {}; return (S.sala?.est?.abertos?.[id] || []).filter((pid) => ps[pid]).map((pid) => iniciais(ps[pid].nome)).join(" "); };
function marcaAberto(id) { const a = S.sala?.est?.abertos; if (!a) return; const l = (a[id] ||= []); if (!l.includes(PID)) l.push(PID); atualizaIniciais(); }
const atualizaIniciais = () => document.querySelectorAll("[data-ini]").forEach((el) => (el.textContent = iniDoc(el.dataset.ini)));
const naoLidas = () => (S.sala?.est?.chat || []).filter((c) => c.h > (S.sala.lidoAte || 0) && c.pid !== PID).length;
const QR = (txt) => { const q = qrcode(0, "M"); q.addData(txt); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); };

function passosGrupo() {
  const passos = [
    ["Quem comprou cria a sala", "Toque em <b>Criar a sala</b> e escreva seu nome. Aparecem na tela um QR Code, um link e um código de 6 letras."],
    ["Os amigos entram", "Eles leem o QR Code com a câmera do celular, tocam no link que você mandou ou digitam o código no site. Só precisam escrever o nome. Até 8 pessoas, contando você."],
    ["Começar o jogo", "Quando todo mundo aparecer na lista, quem criou a sala toca em <b>Começar o jogo</b>. O caso abre para todos ao mesmo tempo."],
    ["Cada um investiga no seu celular", "Todos veem os mesmos documentos. Ao lado de cada um aparecem as iniciais de quem já leu. Dividam as provas e conversem no <b>Chat</b>."],
    ["Todos votam em segredo", "Cada um escolhe a resposta, marca as provas e toca em <b>Enviar meu voto</b>. Ninguém vê o voto dos outros antes da hora."],
    ["Quem criou a sala revela", "Os votos aparecem lado a lado. Vocês decidem juntos e quem criou a sala envia a resposta. Acertou? As provas novas abrem para todo mundo."],
  ];
  return `<ol class="passos-grupo">${passos.map(([t, d]) => `<li><b>${t}</b><p>${d}</p></li>`).join("")}</ol>`;
}
const COMBINADOS = `<div class="segredo"><b>Combinados que deixam o jogo melhor</b><ul class="combinados">
  <li>Só vale prova. “Ele tem cara de culpado” não conta.</li>
  <li>Ninguém vota antes de ler os registros (câmeras, celulares, recibos).</li>
  <li>Quem criou a sala só revela quando todos votarem, a não ser que o grupo combine encerrar o tempo.</li>
  <li>No final, leiam a solução juntos, em voz alta.</li></ul></div>
  <details class="dividir"><summary>Como dividir as provas</summary><table class="doc-tab"><tbody>
  <tr><td><b>2 pessoas</b></td><td>Uma nos depoimentos, outra nos registros. Troquem na metade.</td></tr>
  <tr><td><b>3 ou 4</b></td><td>Depoimentos · registros · laudos e fotos · documentos.</td></tr>
  <tr><td><b>5 a 8</b></td><td>Uma categoria para cada um. Uma pessoa monta a linha do tempo.</td></tr></tbody></table></details>`;

// tela do comprador: ensina e cria a sala
function telaGrupo() {
  if (!S.codigo || S.sala) return ir(S.sala ? "sala" : entrada());
  $app.innerHTML = `${cabecalhoCaso()}<section class="cartao grupo">
    <small class="eyebrow">JOGAR EM GRUPO</small><h2 class="h-grande">Como jogar em grupo</h2>
    <p class="lead">Uma sala junta até 8 detetives, cada um no seu celular. Só você precisa ter comprado: os amigos jogam de graça na sua sala.</p>
    ${passosGrupo()}${COMBINADOS}
    <form id="f-sala" class="form-sala"><label class="rotulo" for="nome-sala">Seu primeiro nome</label>
      <input id="nome-sala" class="campo-nome" maxlength="20" autocomplete="given-name" value="${esc(nomeSalvo.ler())}" placeholder="Como o grupo vai te chamar">
      <button class="btn btn-p btn-grande" id="criar-sala">Criar a sala</button><p class="erro" id="err-sala" role="alert"></p></form>
    <p class="intro">A sala fica aberta por 24 horas. Cada compra pode criar até 5 salas.</p>
    <button type="button" class="link" id="sozinho">Prefiro jogar sozinho</button></section>`;
  ligarCabecalho();
  document.getElementById("sozinho").onclick = () => ir(S.est.modo ? entrada() : "modo");
  document.getElementById("f-sala").onsubmit = async (e) => {
    e.preventDefault();
    const nome = document.getElementById("nome-sala").value.trim(), err = document.getElementById("err-sala"), bt = document.getElementById("criar-sala");
    if (!nome) { err.textContent = "Escreva o seu nome."; return; }
    nomeSalvo.gravar(nome); bt.disabled = true; err.textContent = "Criando a sala…";
    try { await criarSala(nome); ir("sala"); }
    catch (x) { err.textContent = x.message || "Não deu para criar a sala agora. Tente de novo em instantes."; bt.disabled = false; }
  };
}
async function criarSala(nome) {
  const srv = await servidor();
  const prova = await sha(`alibi-sala|${S.slug}|${S.codigo}`);
  const chave = b64(await crypto.subtle.exportKey("raw", S.chaveCaso));
  let r, d = {};
  try { r = await fetch(`${srv}/salas`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: S.slug, prova, nome, chave, disp: PID }) }); d = await r.json(); }
  catch { throw new Error("Sem conexão com a central das salas. Confira a internet e tente de novo."); }
  if (!r.ok) throw new Error(d.erro || "Não deu para criar a sala agora. Tente de novo em instantes.");
  const info = { id: d.sala, slug: S.slug, nome, token: d.token };
  salaAtiva.gravar(info);
  await entrarNaSala(info);
}

// conexão em tempo real (reconecta sozinha se a internet cair ou o celular bloquear a tela)
async function entrarNaSala(info) {
  if (S.sala) { S.sala.saindo = true; try { S.sala.ws?.close(); } catch {} }
  S.sala = { ...info, host: false, est: null, pronto: false, fila: Promise.resolve(), lidoAte: Date.now() - 1, aoMudar: null, tentativa: 0 };
  await conectar(S.sala);
}
function conectar(sala) {
  return new Promise(async (ok, falha) => {
    let feito = false;
    const fim = (e) => { if (feito) return; feito = true; e ? falha(e) : ok(); };
    const u = new URL(`${(await servidor()).replace(/^http/, "ws")}/salas/${sala.id}/ws`);
    u.searchParams.set("pid", PID); u.searchParams.set("nome", sala.nome); if (sala.token) u.searchParams.set("token", sala.token);
    let ws; try { ws = new WebSocket(u); } catch (e) { return fim(e); }
    sala.ws = ws;
    const t = setTimeout(() => { if (!feito) { try { ws.close(); } catch {} fim(new Error("A sala demorou para responder.")); } }, 15000);
    ws.onmessage = (ev) => {
      if (ev.data === "pong") return;
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      sala.fila = sala.fila.then(async () => {
        if (S.sala !== sala) return;
        if (m.t === "bem-vindo") { sala.host = !!m.host; if (!sala.pronto) await prepararSala(sala, m.chave); }
        else if (m.t === "estado") { await aplicarEstado(sala, m); if (sala.pronto) { clearTimeout(t); sala.tentativa = 0; document.body.classList.remove("sala-off"); fim(); } }
      }).catch((e) => { console.error(e); fim(e); });
    };
    ws.onclose = () => {
      clearTimeout(t);
      if (!feito) return fim(new Error("Não deu para entrar na sala."));
      if (S.sala !== sala || sala.ws !== ws || sala.saindo) return;
      document.body.classList.add("sala-off");
      setTimeout(() => religar(sala), 800);
    };
  });
}
async function religar(sala) {
  if (S.sala !== sala || sala.saindo || sala.religando) return;
  sala.religando = true;
  try { await conectar(sala); sala.religando = false; }
  catch {
    sala.religando = false;
    const r = await fetch(`${await servidor()}/salas/${sala.id}`).catch(() => null);
    if (r && r.status === 404) return sairDaSala("Essa sala foi encerrada.");
    setTimeout(() => religar(sala), Math.min(15000, 1000 * 2 ** sala.tentativa++));
  }
}
setInterval(() => { if (S.sala?.ws?.readyState === 1) try { S.sala.ws.send("ping"); } catch {} }, 25000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.sala && S.sala.ws?.readyState > 1) religar(S.sala); });

async function prepararSala(sala, chaveB64) {
  const pacote = await (await fetch(`data/${sala.slug}.json`)).json();
  const chave = await chaveBruta(unb64(chaveB64));
  const caso = await decifrar(chave, pacote.caso);
  const armazem = `sala-${sala.id}`;
  const est = { resolvidos: {}, dicas: {}, tentativas: {}, sel: {}, campos: {}, tempo: {}, notas: "", inicio: Date.now(), fim: null, briefing: false, papel: { baixou: false, continuou: {} }, ...(carregar(armazem) || {}), modo: "tela", semComo: true };
  est.resolvidos = {};
  const codigo = sala.host ? carregar(sala.slug)?.codigo || null : null;
  Object.assign(S, { slug: sala.slug, codigo, caso, chaveCaso: chave, pacote, est, armazem, conteudos: {}, chaves: {}, filtro: "todas", busca: "", realce: null });
  sala.pronto = true; sala.aplicado = false;
}
async function aplicarEstado(sala, m) {
  const ant = sala.est; sala.est = m;
  if (m.encerrada || m.aberta === false) return sairDaSala("Quem criou a sala encerrou o jogo.");
  if (!sala.pronto) return;
  const inicial = !sala.aplicado; sala.aplicado = true;
  let novo = null;
  for (const o of S.caso.objetivos) if (m.chaves?.[o.n] && !S.conteudos[o.n]) {
    const k = await chaveBruta(unb64(m.chaves[o.n]));
    S.conteudos[o.n] = await decifrar(k, S.pacote.blocos[o.n]); S.chaves[o.n] = k;
    if (!S.est.resolvidos[o.n]) { S.est.resolvidos[o.n] = true; novo = o; }
  }
  for (const o of S.caso.objetivos) if (m.resolvidos?.[o.n] && S.conteudos[o.n]) S.est.resolvidos[o.n] ||= true;
  S.est.dicas = { ...(m.dicas || {}) };
  if (!atual()) S.est.fim ||= Date.now();
  guarda();
  if (inicial) return;
  if (novo && m.iniciado) { carimbo(); if (!atual()) return ir("final"); if (!["sala", "briefing"].includes(S.tela)) return mostraAcerto(novo); }
  if (!ant?.iniciado && m.iniciado && S.tela === "sala") return ir(!S.est.briefing ? "briefing" : entrada());
  // atualizações leves, sem redesenhar a tela (não apaga o que a pessoa está digitando)
  const chip = document.querySelector("#ir-sala span"); if (chip) chip.textContent = rotuloSala();
  const nl = document.getElementById("nao-lidas"); if (nl) nl.textContent = naoLidas() || "";
  atualizaIniciais();
  S.sala.aoMudar?.();
}
function sairDaSala(msg) {
  const sala = S.sala; if (!sala) return;
  sala.saindo = true; try { sala.ws?.close(); } catch {}
  salaAtiva.gravar(null);
  Object.assign(S, { sala: null, armazem: null, slug: null, caso: null });
  document.body.classList.remove("sala-off", "com-abas");
  if (msg) aviso(msg);
  history.replaceState(null, "", `${location.pathname}#/`); rota();
}
async function retomarSala(at, tela) {
  try { await entrarNaSala(at); }
  catch {
    const r = await fetch(`${await servidor()}/salas/${at.id}`).catch(() => null);
    if (S.sala) S.sala.saindo = true;
    S.sala = null; S.armazem = null;
    if (r && r.status === 404) { salaAtiva.gravar(null); aviso("Essa sala foi encerrada."); }
    return false;
  }
  const destino = !S.sala.est?.iniciado ? "sala" : tela && tela !== "grupo" ? tela : !S.est.briefing ? "briefing" : entrada();
  const h = `#/caso/${S.slug}/${destino}`;
  if (location.hash === h) desenhaTela(destino); else location.hash = h;
  return true;
}

// sala de espera (e, durante o jogo, a tela para chamar mais gente ou sair)
function telaSala() {
  const sala = S.sala; if (!sala) return ir(entrada());
  const m = sala.est || {}, comecou = !!m.iniciado, link = linkSala(sala.id);
  const convite = `Bora investigar o Caso Nº ${S.caso.numero}, “${S.caso.titulo}”, comigo no Arquivo Álibi? Entre na sala: ${link} (código ${sala.id})`;
  $app.innerHTML = `${cabecalhoCaso()}<section class="cartao sala">
    <small class="eyebrow">SALA ${esc(sala.id)}</small>
    <h2 class="h-grande">${comecou ? "Sala do caso" : sala.host ? "Chame os amigos" : `Você está na sala de ${esc(nomeAnfitriao())}`}</h2>
    <div class="convite">
      <div class="qr" role="img" aria-label="QR Code da sala ${esc(sala.id)}">${QR(link)}</div>
      <p class="qr-leg">Aponte a câmera do celular para entrar</p>
      <div class="cod-sala"><small>CÓDIGO DA SALA</small><b>${esc(sala.id.slice(0, 3))} ${esc(sala.id.slice(3))}</b></div>
      <div class="convite-botoes">
        <a class="btn btn-zap" href="https://wa.me/?text=${encodeURIComponent(convite)}" target="_blank" rel="noopener">Enviar no WhatsApp</a>
        <button type="button" class="btn btn-g" id="copiar-link">Copiar link</button>
        ${navigator.share ? `<button type="button" class="btn btn-g" id="compart-sala">Compartilhar</button>` : ""}
      </div>
    </div>
    <h3 class="h-sec">Na sala (<span id="n-sala">${pessoasSala().length}</span> de 8)</h3>
    <ul class="lista-sala" id="lista-sala"></ul>
    ${comecou ? `<button type="button" class="btn btn-p btn-grande" id="voltar-jogo">Voltar para o jogo</button>`
      : sala.host ? `<button type="button" class="btn btn-p btn-grande" id="comecar-sala">Começar o jogo</button><p class="intro">Espere todo mundo aparecer na lista. Quem chegar depois também consegue entrar.</p>`
      : `<div class="espera"><span class="pontos" aria-hidden="true"><i></i><i></i><i></i></span>Esperando ${esc(nomeAnfitriao())} começar o jogo…</div><details class="dividir" open><summary>Enquanto isso: como funciona</summary>${passosGrupo()}</details>`}
    <button type="button" class="link sair" id="sair-sala">${sala.host ? "Encerrar a sala para todos" : "Sair da sala"}</button></section>`;
  ligarCabecalho();
  const lista = () => {
    const ps = pessoasSala();
    document.getElementById("n-sala").textContent = ps.length;
    document.getElementById("lista-sala").innerHTML = ps.map(([pid, p]) => `<li class="${p.on ? "on" : "off"}"><span class="ini">${esc(iniciais(p.nome))}</span><span class="nome">${esc(p.nome)}${pid === PID ? " (você)" : ""}</span>${p.host ? `<em>criou a sala</em>` : ""}${p.on ? "" : `<em class="fora">fora</em>`}</li>`).join("");
  };
  lista(); sala.aoMudar = lista;
  document.getElementById("copiar-link").onclick = async () => { try { await navigator.clipboard.writeText(link); aviso("Link copiado. Cole no grupo dos amigos."); } catch { prompt("Copie o link da sala:", link); } };
  document.getElementById("compart-sala")?.addEventListener("click", async () => { try { await navigator.share({ title: "Arquivo Álibi", text: convite, url: link }); } catch {} });
  document.getElementById("comecar-sala")?.addEventListener("click", (e) => { e.target.disabled = true; e.target.textContent = "Abrindo o caso…"; enviar({ t: "iniciar" }); });
  document.getElementById("voltar-jogo")?.addEventListener("click", () => ir(!S.est.briefing ? "briefing" : entrada()));
  document.getElementById("sair-sala").onclick = () => {
    if (sala.host) { if (!confirm("Encerrar a sala? Todo mundo sai do jogo e a sala não pode ser aberta de novo.")) return; enviar({ t: "encerrar" }); setTimeout(() => sairDaSala("Sala encerrada."), 400); }
    else if (confirm("Sair da sala? Você pode voltar depois pelo mesmo link.")) sairDaSala();
  };
}

// chat da sala (só texto)
function telaChat() {
  if (!S.sala) return ir(entrada());
  $app.innerHTML = `${cabecalhoCaso()}<section class="chat"><h2 class="h-sec">Chat da sala</h2>
    <div class="chat-lista" id="chat-lista" aria-live="polite"></div>
    <form id="f-chat" class="chat-form"><input id="chat-txt" maxlength="300" autocomplete="off" placeholder="Escreva para a sala" aria-label="Mensagem"><button class="btn btn-p">Enviar</button></form>
    <p class="intro">Só texto. Links não aparecem no chat.</p></section>${abasBaixo("chat")}`;
  ligarCabecalho();
  const box = document.getElementById("chat-lista");
  const desenha = () => {
    const l = S.sala.est?.chat || [];
    const perto = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    box.innerHTML = l.length ? l.map((c) => `<div class="msg${c.pid === PID ? " minha" : ""}"><b>${esc(c.de)}</b><p>${esc(c.txt)}</p><small>${new Date(c.h).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</small></div>`).join("") : `<p class="vazio">Ninguém escreveu ainda. Que tal combinar quem lê o quê?</p>`;
    if (perto || !desenha.feito) box.scrollTop = box.scrollHeight; desenha.feito = true;
    S.sala.lidoAte = Math.max(S.sala.lidoAte || 0, ...l.map((c) => c.h)); const nl = document.getElementById("nao-lidas"); if (nl) nl.textContent = "";
  };
  desenha(); S.sala.aoMudar = desenha;
  document.getElementById("f-chat").onsubmit = (e) => { e.preventDefault(); const i = document.getElementById("chat-txt"); const txt = i.value.trim(); if (!txt) return; enviar({ t: "chat", txt }); i.value = ""; i.focus(); };
}

// voto secreto (todos, inclusive quem criou a sala)
function votar(o, valores, provas) {
  const $r = document.getElementById("resp");
  const falta = o.campos.find((c) => !valores[c.id]);
  if (falta) { $r.className = "resposta quase"; $r.textContent = `Escolha uma resposta em “${falta.label}”.`; return; }
  if (provas.length !== o.n_provas) { $r.className = "resposta quase"; $r.textContent = `Marque ${o.n_provas} provas. Você marcou ${provas.length}.`; return; }
  if (S.sala.est?.revelado?.[o.n]) { $r.className = "resposta quase"; $r.textContent = "Os votos já foram revelados. Se quiser votar de novo, peça para quem criou a sala começar uma nova votação."; return; }
  enviar({ t: "voto", n: o.n, campos: valores, provas });
  $r.className = "resposta ok"; $r.textContent = "Voto enviado em segredo. Você pode mudar até os votos serem revelados.";
}
function painelVotos(o) {
  const m = S.sala.est || {}, ps = m.pessoas || {}, vs = m.votos?.[o.n] || {}, rev = !!m.revelado?.[o.n], tent = m.tentativa?.[o.n];
  const gente = Object.entries(ps), votaram = gente.filter(([pid]) => vs[pid]).length, quem = esc(nomeAnfitriao());
  const txtVoto = (v) => o.campos.map((c) => esc(c.opcoes.find((x) => x.id === v.campos?.[c.id])?.texto || "—")).join(" · ");
  let h = `<div class="votos-cab"><b>Votos da sala</b><span>${votaram} de ${gente.length} ${votaram === 1 ? "votou" : "votaram"}</span></div>`;
  if (!rev) h += `<ul class="votos-quem">${gente.map(([pid, p]) => `<li class="${vs[pid] ? "votou" : ""}"><span class="ini">${esc(iniciais(p.nome))}</span>${esc(p.nome)}${pid === PID ? " (você)" : ""}<em>${vs[pid] ? "votou" : "pensando…"}</em></li>`).join("")}</ul>`;
  else h += `<div class="votos-abertos">${gente.filter(([pid]) => vs[pid] && vs[pid] !== true).map(([pid, p]) => `<div class="voto"><b>${esc(p.nome)}</b><p>${txtVoto(vs[pid])}</p><div class="voto-provas">${vs[pid].provas.map((id) => `<span class="pill">${esc(id)}</span>`).join("")}</div>${S.sala.host ? `<button type="button" class="btn-mini" data-usar="${esc(pid)}">Usar este voto</button>` : ""}</div>`).join("") || `<p class="vazio">Ninguém votou.</p>`}</div>`;
  if (tent) h += `<div class="resposta ${tent.resultado === "quase" ? "quase" : "errada"}"><b>Resposta da sala:</b> ${esc(tent.msg)}</div>`;
  if (S.sala.host) h += rev
    ? `<button type="button" class="btn btn-p btn-grande" id="conf-sala">Conferir a resposta da sala</button><p class="intro">Usa a resposta e as provas marcadas lá em cima. Toque em “Usar este voto” para copiar o voto de alguém.</p><button type="button" class="btn btn-g" id="nova-vot">Nova votação</button>`
    : `<button type="button" class="btn btn-s btn-grande" id="revelar" ${votaram ? "" : "disabled"}>Revelar os votos (${votaram} de ${gente.length})</button><p class="intro">Espere todo mundo votar antes de revelar.</p>`;
  else h += `<p class="intro">${rev ? `${quem} vai enviar a resposta da sala.` : `Os votos aparecem quando ${quem} revelar.`}</p>`;
  return h;
}

// convidado: abre pelo QR Code, pelo link (?sala=CODIGO) ou digitando o código
async function telaEntrar(id) {
  S.tela = "entrar"; document.body.classList.remove("na-vitrine", "com-abas");
  const v = await vitrine();
  let info;
  try { const r = await fetch(`${v.salas}/salas/${id}`); info = await r.json(); if (!r.ok) throw new Error(info.erro); }
  catch (e) { return telaHome(e.message && !/fetch/i.test(e.message) ? e.message : "Não deu para abrir essa sala. Confira o código e a internet."); }
  const c = v.casos.find((x) => x.slug === info.slug) || {};
  const cheia = info.pessoas >= info.max;
  $app.innerHTML = `<section class="cartao centro entrar-sala">
    ${c.capa ? `<img class="capa-sala" src="${esc(c.capa)}" alt="">` : ""}
    <small class="eyebrow">CONVITE · SALA ${esc(id)}</small>
    <h2 class="h-grande">${esc(info.anfitriao)} chamou você para investigar</h2>
    <p class="lead">Caso Nº ${esc(c.numero || "")} · ${esc(c.titulo || "")}</p>
    <p class="intro">${info.pessoas} de ${info.max} pessoas na sala. Você não paga nada.</p>
    ${cheia ? `<p class="erro">Essa sala já está cheia (8 pessoas).</p>` : `<form id="f-entrar" class="form-sala"><label class="rotulo" for="nome-entrar">Seu primeiro nome</label>
      <input id="nome-entrar" class="campo-nome" maxlength="20" autocomplete="given-name" value="${esc(nomeSalvo.ler())}" placeholder="Como o grupo vai te chamar">
      <button class="btn btn-p btn-grande" id="bt-entrar">Entrar na sala</button><p class="erro" id="err-entrar" role="alert"></p></form>`}
    <a class="link" href="#/">Ir para o início</a></section>`;
  window.scrollTo({ top: 0 });
  document.getElementById("f-entrar")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nome = document.getElementById("nome-entrar").value.trim(), err = document.getElementById("err-entrar"), bt = document.getElementById("bt-entrar");
    if (!nome) { err.textContent = "Escreva o seu nome."; return; }
    nomeSalvo.gravar(nome); bt.disabled = true; err.textContent = "Entrando…";
    const at = { id, slug: info.slug, nome };
    try { await entrarNaSala(at); salaAtiva.gravar(at); }
    catch { if (S.sala) S.sala.saindo = true; S.sala = null; err.textContent = "Não deu para entrar. A sala pode estar cheia ou ter sido encerrada."; bt.disabled = false; return; }
    location.hash = `#/caso/${info.slug}/${S.sala.est?.iniciado ? (!S.est.briefing ? "briefing" : entrada()) : "sala"}`;
  });
}

// ── rotas: #/  ·  #/caso/<slug>/<tela>  ·  ?c=CODIGO (botão da Kiwify / QR) ──
async function rota() {
  await vitrine().catch(() => {});
  while (pilha.length) pilha.pop().fecharSemHistorico();
  const qs = new URLSearchParams(location.search), cod = qs.get("c"), convite = qs.get("sala");
  if (convite) {
    history.replaceState(null, "", location.pathname);
    const id = normCodigo(convite).slice(0, 6), at = salaAtiva.ler();
    if (at?.id === id && (await retomarSala(at))) return;
    return telaEntrar(id);
  }
  if (cod) {
    history.replaceState(null, "", location.pathname);
    const v = await vitrine(); const c = casoPorCodigo(v, cod);
    if (c && (await abrirCaso(c.slug, cod))) return;
    return telaHome(MSG_CODIGO);
  }
  const m = location.hash.match(/^#\/caso\/([\w-]+)(?:\/(\w+))?/);
  if (m) {
    if (S.slug === m[1] && S.caso) return desenhaTela(m[2] || entrada());
    const at = salaAtiva.ler();
    if (at?.slug === m[1] && (await retomarSala(at, m[2]))) return;
    const salvo = carregar(m[1]);
    if (salvo?.codigo && (await abrirCaso(m[1], salvo.codigo, m[2]))) return;
    history.replaceState(null, "", `${location.pathname}#/`);
  }
  if (S.sala) { S.sala.saindo = true; try { S.sala.ws?.close(); } catch {} S.sala = null; S.armazem = null; }
  S.slug = null; S.caso = null; document.body.classList.remove("com-abas"); telaHome();
}
// aba já ativa no endereço (ex.: tela de acerto em /objetivo): o toque precisa redesenhar a tela mesmo sem mudar o endereço
document.addEventListener("click", (e) => {
  const a = e.target.closest?.(".abas-baixo a"); if (!a || !S.caso) return;
  if (a.getAttribute("href") === location.hash) { e.preventDefault(); desenhaTela(a.getAttribute("href").split("/").pop()); }
});
window.addEventListener("hashchange", rota);
rota();
