// ARQUIVO ÁLIBI — vitrine (página inicial pública). Só usa o que é público: casos.json (título, chamada, números,
// capa sem spoiler). Nada aqui revela pistas: as notas do mural são inventadas e não pertencem a nenhum caso.
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const NOTAS_MURAL = [
  { c: "nota n1", t: "PORTÃO SOCIAL · 23:07<br>ABERTURA · SEM REGISTRO DE SAÍDA" },
  { c: "nota n2", t: "LIGAÇÃO RECEBIDA<br>00:12 · 4 min 51 s<br>NÚMERO NÃO IDENTIFICADO" },
  { c: "polaroid p1", t: "SUSPEITO 03 — ?" },
  { c: "polaroid p2", t: "QUADRO 7 — CORREDOR" },
];

export function htmlVitrine(v, salvos, msgErro) {
  const disponiveis = v.casos.filter((c) => c.disponivel);
  const n = disponiveis.length;
  const combo = v.combo && !/^LINK_/.test(v.combo) ? v.combo : "";
  const cards = v.casos.map((c) => cardCaso(c, combo)).join("");
  return `
<div class="vt">
  ${combo ? `<div class="vt-topbar vt-promo">PROMOÇÃO DE LANÇAMENTO · ${n} casos completos ${v.comboDe ? `<s>${esc(v.comboDe)}</s> ` : ""}por <b>${esc(v.comboPreco || "")}</b></div>`
    : `<div class="vt-topbar"><span class="vt-urgente">URGENTE</span> Atenção, detetive: ${n === 1 ? "um caso continua" : `${["", "um", "dois", "três", "quatro", "cinco", "seis"][n] || n} casos continuam`} sem solução. Precisamos da sua ajuda.</div>`}

  <section class="vt-hero">
    <div class="vt-hero-in">
      <article class="vt-folha">
        <span class="fita-cola"></span>
        <small class="vt-eyebrow">${combo ? "PARA QUEM É VICIADO EM TRUE CRIME" : "JOGO DE INVESTIGAÇÃO · CASOS FICTÍCIOS"}</small>
        <h1>${combo ? `Você assiste true crime.<br><span class="vt-h1-verm">Agora é você quem investiga.</span>` : "Abra o arquivo.<br>Encontre a mentira.<br>Feche o caso."}</h1>
        <p class="vt-lead">${combo ? "Receba a pasta do caso com provas tão realistas que parecem de verdade: depoimentos, laudos, áudios e câmeras. Cruze tudo e descubra quem está mentindo." : "Cada caso é uma pasta com depoimentos, laudos, mensagens, áudios e registros. Ninguém marca o que importa: você cruza tudo e prova quem foi."}</p>
        ${combo ? ofertaCombo(v, n, combo, disponiveis) : `<div class="vt-acoes">
          <a class="btn btn-p btn-grande" href="#/" data-rola="casos">Ver os casos</a>
          <a class="btn vt-btn-linha btn-grande" href="#/" data-rola="entrar">Já comprei: abrir meu caso</a>
        </div>`}
        ${combo ? `<a class="vt-ja" href="#/" data-rola="entrar">Já comprei: abrir meu caso</a>` : `<p class="vt-mini">No celular ou impresso em casa · seu progresso fica salvo no aparelho</p>`}
      </article>
      <div class="vt-mural" aria-hidden="true">
        <svg class="vt-fio" viewBox="0 0 400 360" preserveAspectRatio="none"><path d="M70 40 L300 70 L120 220 L320 250" fill="none" stroke="#A3141C" stroke-width="2.5"/></svg>
        ${NOTAS_MURAL.map((x) => `<div class="${x.c}"><i class="alfinete"></i>${x.c.startsWith("polaroid") ? `<div class="silhueta"></div>` : ""}<span>${x.t}</span></div>`).join("")}
        <div class="vt-carimbo">CASO ABERTO</div>
      </div>
    </div>
  </section>

  ${combo ? `<section class="vt-recado" id="recado">
    <div class="vt-in vt-estreito">
      <div class="vt-msg">
        <div class="vt-msg-topo"><span class="vt-msg-ponto"></span>NOVA MENSAGEM DE VOZ · AGORA</div>
        <div class="vt-msg-quem"><span class="vt-msg-foto">★</span><div><b>Delegada Marta Siqueira</b><small>Delegacia de Homicídios</small></div></div>
        <button class="vt-msg-audio" type="button" aria-label="Ouvir a mensagem da delegada">
          <span class="vt-msg-play">▶</span>
          <span class="vt-msg-onda">${Array.from({ length: 28 }, (_, i) => `<i style="height:${[30,55,80,45,95,60,35,70,100,50,40,85,65,30,75,90,45,60,35,80,55,95,40,70,50,30,60,40][i]}%"></i>`).join("")}</span>
          <span class="vt-msg-tempo">0:15</span>
        </button>
        <p class="vt-msg-dica">🔊 Toque para ouvir · ative o som</p>
      </div>
    </div>
  </section>` : ""}

  ${combo ? `<div class="vt-numeros"><div class="vt-in">${numeros(disponiveis).map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join("")}</div></div>

  <section class="vt-sec vt-dentro" id="dentro">
    <div class="vt-in">
      <h2 class="vt-h2">Por dentro da pasta</h2>
      <p class="vt-sub">É assim que o caso chega no seu celular. Você lê, ouve, compara horários e marca as provas.</p>
      <div class="vt-telas">
        <figure><img src="previa/tela-recado.webp" alt="Recado da delegada abrindo o caso" loading="lazy"><figcaption>O recado da delegada</figcaption></figure>
        <figure><img src="previa/tela-objetivo.webp" alt="Objetivo do caso com a lista de provas" loading="lazy"><figcaption>Objetivos e provas</figcaption></figure>
        <figure><img src="previa/tela-prova.webp" alt="Foto da perícia dentro do caso" loading="lazy"><figcaption>Fotos, laudos e áudios</figcaption></figure>
      </div>
    </div>
  </section>` : ""}

  ${salvos.length ? `<section class="vt-sec vt-continuar"><div class="vt-in">${salvos.map((c) => `<a class="btn btn-s btn-grande" href="#/caso/${esc(c.slug)}">${c.feitos >= 3 ? "Rever" : "Continuar"} o Caso Nº ${esc(c.numero)}</a>`).join("")}</div></section>` : ""}

  <section class="vt-sec" id="casos">
    <div class="vt-in">
      <h2 class="vt-h2">Escolha o seu caso</h2>
      <p class="vt-sub">Casos completos, todos fictícios, todos resolvidos só com o que está na pasta. Cada um foi conferido para que só uma resposta sobreviva a todas as provas.</p>
      <div class="vt-grade">${cards}</div>
      ${combo ? `<div class="vt-combo"><b>Promoção de lançamento: os ${n} casos${v.comboPreco ? ` por ${v.comboDe ? `<s>${esc(v.comboDe)}</s> ` : ""}${esc(v.comboPreco)}` : ""}</b><span>Acesso imediato por e-mail · Pix ou cartão · garantia de 7 dias.</span><a class="btn btn-p" href="${esc(combo)}" target="_blank" rel="noopener">Quero os ${n} casos</a></div>` : ""}
    </div>
  </section>

  <section class="vt-sec vt-escuro" id="como">
    <div class="vt-in">
      <h2 class="vt-h2 claro">Como funciona</h2>
      <p class="vt-sub claro">Você recebe o que a polícia tinha na primeira noite. Mais nada, nada destacado.</p>
      <div class="vt-passos">
        <div class="vt-passo"><span class="num">1</span><h3>Abra a pasta</h3><p>Depoimentos, laudos, fotos, mensagens, registros de alarme e de ligações, áudios. Documento importante tem a mesma cara de documento comum.</p></div>
        <div class="vt-passo"><span class="num">2</span><h3>Cruze os registros</h3><p>Depoimento é o que a pessoa diz. Registro é o que aconteceu. Anote cada horário e cada lugar e veja quem não bate.</p></div>
        <div class="vt-passo"><span class="num">3</span><h3>Prove e acuse</h3><p>Cada objetivo pede a resposta e 3 provas. Acertou, a pasta ganha provas novas. No fim, a solução completa mostra o documento que provava cada ponto.</p></div>
      </div>
      <div class="vt-regra"><i class="alfinete"></i><b>A regra das duas provas</b><p>Todo caso do Arquivo Álibi é escrito assim: o culpado é desmentido por pelo menos dois documentos independentes, e cada inocente é inocentado por um registro, não por falta de prova. Se a sua teoria depende de um documento só, ou de “ele tem cara de culpado”, confira de novo.</p></div>
    </div>
  </section>

  <section class="vt-sec" id="modos">
    <div class="vt-in">
      <h2 class="vt-h2">Do seu jeito</h2>
      <p class="vt-sub">A mesma investigação, três formas de jogar. Você escolhe ao abrir o caso e pode trocar depois.</p>
      <div class="vt-modos">
        <div class="vt-modo"><small>NA TELA</small><h3>Tudo no celular</h3><p>Pasta, áudios, anotações e linha do tempo no mesmo lugar. Pare quando quiser: o progresso fica salvo.</p></div>
        <div class="vt-modo"><small>NO PAPEL</small><h3>Imprima e espalhe na mesa</h3><p>Baixe o essencial para imprimir. O celular só serve para conferir as respostas e liberar as provas novas.</p></div>
        <div class="vt-modo"><small>EM GRUPO</small><h3>Sala de até 8, cada um no seu celular</h3><p>Quem comprou cria a sala e os amigos entram de graça pelo QR Code, pelo link ou pelo código. Todos leem a mesma pasta, conversam no chat e votam em segredo.</p></div>
      </div>
    </div>
  </section>

  <section class="vt-sec vt-papel" id="seguranca">
    <div class="vt-in">
      <h2 class="vt-h2">Sem spoiler, de verdade</h2>
      <ul class="vt-lista">
        <li><b>A solução não está escrita no site.</b> Ela fica cifrada e só abre quando você acerta a acusação.</li>
        <li><b>As provas novas também ficam trancadas.</b> Cada objetivo libera as próximas, na ordem certa da história.</li>
        <li><b>Seu caso abre com o seu código.</b> Ele chega na compra e libera a pasta inteira, inclusive fotos e áudios.</li>
        <li><b>Dicas só se você pedir.</b> São 3 por objetivo, da mais leve à mais direta. Quem não quer ajuda joga sem nenhuma.</li>
      </ul>
    </div>
  </section>

  <section class="vt-sec" id="perguntas">
    <div class="vt-in vt-estreito">
      <h2 class="vt-h2">Perguntas</h2>
      ${FAQ.map(([q, r]) => `<details class="vt-faq"><summary>${q}</summary><p>${r}</p></details>`).join("")}
    </div>
  </section>

  ${combo ? `<section class="vt-sec vt-final"><div class="vt-in vt-estreito">${ofertaCombo(v, n, combo, disponiveis, "Pronto para abrir o arquivo?")}</div></section>
  <div class="vt-fixo"><span><b>${n} casos</b>${v.comboPreco ? ` por ${esc(v.comboPreco)}` : ""}</span><a class="btn btn-p" href="${esc(combo)}" target="_blank" rel="noopener">Quero os ${n} casos</a></div>` : ""}

  <section class="vt-sec vt-entrar" id="entrar">
    <div class="vt-in vt-estreito">
      <div class="entrada">
        <small class="eyebrow">CENTRAL DE INVESTIGAÇÃO</small>
        <h2 class="vt-h2 claro">Já comprou? Abra o seu caso</h2>
        <p>O jeito mais fácil: toque no botão <b>“Começar a jogar”</b> na sua área de membros da Kiwify. Ou digite o código aqui:</p>
        <p>Foi convidado para uma sala? Digite o código de 6 letras da sala no mesmo campo.</p>
        <form id="f-cod" class="form-cod"><label class="rotulo" for="cod">Código do caso ou da sala</label>
          <input class="campo-codigo" id="cod" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CASO-XXXX-XXXX" maxlength="24">
          <button class="btn btn-p btn-grande">Abrir meu caso</button>
          <p class="erro" id="err" role="alert">${esc(msgErro || "")}</p></form>
      </div>
    </div>
  </section>
</div>`;
}

function ofertaCombo(v, n, combo, casos, titulo) {
  const por = parseFloat(String(v.comboPreco || "").replace(/[^\d,]/g, "").replace(",", "."));
  const cada = por && n ? (por / n).toFixed(2).replace(".", ",") : "";
  return `<div class="vt-oferta">
    ${titulo ? `<h2 class="vt-h2">${titulo}</h2>` : ""}
    <div class="vt-oferta-capas">${casos.slice(0, 3).map((c) => `<img src="${esc(c.capa)}" alt="" loading="lazy">`).join("")}<span class="vt-oferta-selo">COMBO<br>${n} CASOS</span></div>
    <div class="vt-oferta-preco">${v.comboDe ? `<s>de ${esc(v.comboDe)}</s>` : ""}<strong>${esc(v.comboPreco || "")}</strong>${cada ? `<small>menos de R$ ${cada} por caso · Pix ou cartão</small>` : ""}</div>
    <a class="btn btn-p btn-grande vt-cta" href="${esc(combo)}" target="_blank" rel="noopener">Quero os ${n} casos</a>
    <ul class="vt-garantias"><li>Acesso imediato por e-mail</li><li>Garantia de 7 dias</li><li>Pagamento seguro</li></ul>
  </div>`;
}

function numeros(casos) {
  const soma = (k) => casos.reduce((t, c) => t + (parseInt(c[k]) || 0), 0);
  const min = casos.reduce((t, c) => t + (parseInt(String(c.duracao || "").split(/[–-]/)[0]) || 0), 0);
  return [[soma("provas"), "provas para analisar"], [soma("suspeitos"), "suspeitos"], [`+${Math.round(min / 60)}h`, "de investigação"], ["até 8", "jogadores por sala"]];
}

function cardCaso(c, combo) {
  const proprio = c.compra && !/^LINK_/.test(c.compra);
  const link = proprio ? c.compra : combo;
  const stats = [c.provas && `${c.provas} PROVAS`, c.suspeitos && `${c.suspeitos} SUSPEITOS`, c.dificuldade && c.dificuldade.toUpperCase(), c.duracao && c.duracao.toUpperCase()].filter(Boolean);
  return `<article class="vt-card${c.disponivel ? "" : " embreve"}" style="--acento:${esc(c.acento || "#C9A227")}">
    <div class="vt-aba">CASO ${esc(c.numero)}${c.tipo ? ` · ${esc(c.tipo)}` : ""}${c.ano ? ` · ${esc(c.ano)}` : ""}</div>
    <span class="fita-cola"></span>
    <div class="vt-capa">${c.capa ? `<img src="${esc(c.capa)}" alt="" loading="lazy">` : ""}<span class="vt-local">${esc(c.cidade || "")}</span></div>
    <div class="vt-selo">${c.disponivel ? (c.novo ? "NOVO" : "DISPONÍVEL") : "EM BREVE"}</div>
    <h3>${esc(c.titulo)}</h3>
    <p class="vt-chamada">${esc(c.chamada || c.sinopse)}</p>
    <div class="vt-stats">${stats.map((s) => `<span>${esc(s)}</span>`).join("")}</div>
    ${c.disponivel ? `<div class="vt-card-acoes">
      ${link ? `<a class="btn btn-p" href="${esc(link)}" target="_blank" rel="noopener">${proprio ? "Quero este caso" : "Quero os 3 casos"}</a>` : `<span class="vt-breve">Venda abre em breve</span>`}
      <a class="btn btn-g" href="#/" data-rola="entrar">Já comprei</a></div>` : `<div class="vt-card-acoes"><span class="vt-breve">Em produção</span></div>`}
  </article>`;
}

const FAQ = [
  ["Preciso baixar algum aplicativo?", "Não. Tudo abre no navegador do celular, do tablet ou do computador. Se preferir, você imprime as folhas e usa o celular só para conferir as respostas."],
  ["Quanto tempo dura um caso?", "De uma a duas horas para quem lê com calma. Dá para parar e voltar depois: o progresso fica salvo no aparelho."],
  ["Quantas pessoas podem jogar?", "Sozinho ou em grupo. No modo em grupo, quem comprou cria uma sala de até 8 pessoas, cada uma no seu celular, na mesma mesa ou à distância."],
  ["Como funciona a sala em grupo?", "Abra o seu caso e escolha “Em grupo”. Aparecem um QR Code, um link e um código de 6 letras: os amigos entram por qualquer um deles e só escrevem o nome. Quando todos estiverem na lista, você toca em “Começar o jogo”. Cada um vota em segredo, você revela os votos e envia a resposta da sala."],
  ["Meus amigos precisam comprar?", "Não. Só quem cria a sala precisa ter o caso. Cada compra pode criar até 5 salas, e cada sala fica aberta por 24 horas."],
  ["E se eu errar?", "Você pode tentar de novo. O jogo diz quando você está perto, sem entregar a resposta. Se travar, peça uma dica."],
  ["Tem dicas?", "Tem, mas só se você pedir: 3 por objetivo, da mais leve à mais direta. O resultado final mostra quantas você usou."],
  ["Os casos são reais?", "Não. Pessoas, empresas, cidades e documentos são inventados. O formato imita uma investigação de verdade para os papéis parecerem reais."],
  ["Como recebo o meu caso?", "Depois da compra na Kiwify, entre na sua área de membros e toque em “Começar a jogar”. O caso abre direto, sem digitar nada. O código também vem junto, caso você precise abrir em outro aparelho."],
  ["Posso pedir reembolso?", "Compras pela Kiwify têm garantia de 7 dias. Se algo não abrir, fale com a gente antes: resolvemos."],
  ["Posso passar o meu código para outra pessoa?", "O caso é para uso pessoal e de quem joga com você. Compartilhar o código ou as folhas na internet estraga o jogo para todo mundo."],
  ["Qual é a classificação?", "14 anos. Os casos falam de crimes, mas não têm imagens violentas."],
];
