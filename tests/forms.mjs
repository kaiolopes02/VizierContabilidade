// Testes estaticos do formulario Web3Forms (sem dependencias).
// Uso: node tests/forms.mjs
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const main = read("public/js/main.js");
const headers = read("public/_headers");
const i18n = read("public/js/i18n.js");
const privacidade = read("public/pages/politica-de-privacidade.html");
const termos = read("public/pages/termos-de-uso.html");
const KEY = "6a9190b9-2c91-4546-9abe-e394fc0554bb";

const htmls = ["public/index.html", "public/404.html"]
  .concat(readdirSync(join(root, "public/pages")).filter((f) => f.endsWith(".html")).map((f) => `public/pages/${f}`));

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
// Serializacao do DOM muda entidades e atributos vazios; compara o conteudo real.
const normAttr = (s) => s.replace(/&amp;/g, "&").replace(/(\b[a-z-]+)=""/g, "$1").replace(/\s+/g, " ").trim();

// --- Markup gerado em main.js ---
ok(main.includes('action="https://api.web3forms.com/submit"'), "action aponta para Web3Forms");
ok(/<form[^>]*method="POST"/.test(main), "form usa method=POST");
ok(main.includes('name="access_key"') && main.includes(KEY), "access_key presente com a chave");
ok(main.includes('<input type="checkbox" name="botcheck" class="hidden" tabindex="-1" autocomplete="off">'), "honeypot botcheck exato");

for (const field of ["name", "email", "message", "whatsapp", "tipo_empresa", "servico", "lgpd_consent", "policy_version", "consent_at"]) {
  ok(main.includes(`name="${field}"`), `campo ${field} presente`);
}
ok(main.includes('name="cnpj"') && main.includes('name="contador_atual"'), "campos extras da troca de contador");
ok(/id="modal-email"[^>]*type="email"|type="email"[^>]*id="modal-email"/.test(main), "e-mail com type=email");
ok(/id="modal-nome"[^>]*required/.test(main) && /id="modal-email"[^>]*required/.test(main), "campos obrigatorios");
ok(/id="modal-nome"[^>]*maxlength="100"/.test(main), "nome com maxlength");
ok(/id="modal-email"[^>]*maxlength="254"/.test(main), "email com maxlength");
ok(/id="modal-mensagem"[^>]*maxlength="2000"/.test(main), "mensagem com maxlength");
ok(/id="modal-nome"[^>]*autocomplete="name"/.test(main), "nome com autocomplete");
ok(/id="modal-email"[^>]*autocomplete="email"/.test(main), "email com autocomplete");
ok(/id="modal-whatsapp"[^>]*autocomplete="tel"/.test(main), "whatsapp com autocomplete");
ok((main.match(/<label class="form-label" for="modal-/g) || []).length >= 6, "labels associados aos campos");

// --- Handler ---
ok(main.includes("const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit'"), "endpoint constante");
ok(main.includes("headers: { 'Accept': 'application/json' }"), "header Accept JSON");
ok(main.includes("!response.ok || !data.success"), "checa status HTTP e success");
ok(main.includes("errEl.textContent = message"), "erro exibido via textContent");
ok(main.includes("submitButton.disabled = true"), "botao desabilitado no envio");
ok(/finally\(\(\) => \{[\s\S]*disabled = false/.test(main), "botao reabilitado no finally");
ok(main.includes("AbortSignal.timeout(20000)"), "envio com timeout de 20s");
ok(!main.includes("innerHTML = message") && !main.includes("innerHTML = error"), "nenhum innerHTML com dado de usuario");

// --- CSP ---
ok(/connect-src[^;]*https:\/\/api\.web3forms\.com/.test(headers), "CSP connect-src libera Web3Forms");
ok(/form-action[^;]*https:\/\/api\.web3forms\.com/.test(headers), "CSP form-action libera Web3Forms");

// --- CSP do hCaptcha ---
ok(/script-src[^;]*https:\/\/hcaptcha\.com[^;]*https:\/\/\*\.hcaptcha\.com/.test(headers), "CSP script-src permite hCaptcha");
ok(/frame-src[^;]*https:\/\/hcaptcha\.com[^;]*https:\/\/\*\.hcaptcha\.com/.test(headers), "CSP frame-src permite hCaptcha");
ok(/connect-src[^;]*https:\/\/hcaptcha\.com[^;]*https:\/\/\*\.hcaptcha\.com/.test(headers), "CSP connect-src permite hCaptcha");
ok(headers.includes("frame-ancestors 'none'"), "frame-ancestors continua none");

// --- Versoes de cache e boot de idioma ---
for (const f of htmls) {
  const html = read(f);
  ok(html.includes("/js/main.js?v=19"), `${f} usa main.js?v=16`);
  ok(html.includes("/css/main.css?v=19"), `${f} usa main.css?v=17`);
  ok(html.includes("/js/lang-boot.js?v=1"), `${f} carrega o boot de idioma`);
  ok(!html.includes("/js/i18n.js?v="), `${f} nao baixa i18n.js em pt-BR`);
  ok(!html.includes('style="'), `${f} sem style inline`);
}

// --- Transparencia LGPD ---
ok(privacidade.includes("CNPJ 60.979.676/0001-09") && termos.includes("CNPJ 60.979.676/0001-09"), "politica e termos identificam o controlador pelo CNPJ");
ok(privacidade.includes("Resolução CD/ANPD nº 2/2022") && privacidade.includes("não indicou encarregado"), "politica informa a dispensa de encarregado para microempresa");
ok(privacidade.includes("Privacidade/LGPD") && termos.includes("Privacidade/LGPD"), "canal de privacidade publicado na politica e nos termos");
ok(privacidade.includes("Art. 7º, I") && privacidade.includes("Art. 7º, V") && privacidade.includes("Art. 7º, IX"), "politica declara as bases legais por finalidade");
ok(privacidade.includes("12 meses") && privacidade.includes("prazos legais aplicáveis") && privacidade.includes("6 meses"), "politica define prazos de retencao");
ok(privacidade.includes("Art. 18") && privacidade.includes("15 dias") && privacidade.includes("ANPD"), "politica cobre direitos, prazo e ANPD");
ok(privacidade.includes("__cf_bm") && privacidade.includes("hmt_id") && privacidade.includes("hc_accessibility"), "politica lista os cookies essenciais com nome");
ok(privacidade.includes("Transferência internacional") && privacidade.includes("Art. 33"), "politica descreve transferencia internacional");
ok(privacidade.includes("Intuition Machines, Inc.") && privacidade.includes("hCaptcha"), "politica descreve o hCaptcha");
ok(privacidade.includes("endereço IP") && privacidade.includes("navegador e dispositivo") && privacidade.includes("interações com o desafio de segurança"), "politica descreve os dados tecnicos do hCaptcha");
ok(privacidade.includes("https://web3forms.com/privacy") && privacidade.includes("https://www.cloudflare.com/privacypolicy/") && privacidade.includes("https://www.hcaptcha.com/privacy"), "politica linka as politicas dos operadores");
ok(privacidade.includes('data-i18n="lgpd.priv.updated"') && privacidade.includes("4 de dezembro de 2026"), "politica tem data propria de atualizacao");
ok(termos.includes('data-i18n="lgpd.term.updated"') && termos.includes("4 de dezembro de 2026"), "termos tem data de atualizacao");
ok(termos.includes("Privacidade e LGPD") && termos.includes("/pages/politica-de-privacidade"), "termos linkam a politica e a secao de LGPD");
ok(termos.includes("CDC") && termos.includes("Art. 101"), "termos ressalvam direitos do consumidor e foro");
const legalUpdated = [...i18n.matchAll(/'lgpd\.term\.updated': "([^"]+)"/g)].map((m) => m[1]);
const privUpdated = [...i18n.matchAll(/'lgpd\.priv\.updated': "([^"]+)"/g)].map((m) => m[1]);
ok(legalUpdated.length === 2 && legalUpdated.every((text) => text.includes("December 4, 2026") || text.includes("4 de diciembre de 2026")), "data dos termos traduzida");
ok(privUpdated.length === 2 && privUpdated.every((text) => text.includes("December 4, 2026") || text.includes("4 de diciembre de 2026")), "data da politica traduzida");
const legalBases = [...i18n.matchAll(/'lgpd\.priv\.purpose1': "([^"]+)"/g)].map((m) => m[1]);
ok(legalBases.length === 2 && legalBases.some((text) => text.includes("consent (Art. 7, I)")) && legalBases.some((text) => text.includes("consentimiento (Art. 7, I)")), "bases legais traduzidas em en-US e es");
ok(i18n.includes("hCaptcha anti-bot verification") && i18n.includes("Verificación anti-bot de hCaptcha"), "finalidade dos cookies traduzida em en-US e es");

// --- Residuos do provedor antigo ---
const residuos = [
  ["public/js/main.js", main],
  ["public/_headers", headers],
  ["public/pages/politica-de-privacidade.html", privacidade],
  ["public/js/i18n.js", i18n]
];
for (const [f, text] of residuos) {
  ok(!/staticforms/i.test(text), `${f} sem StaticForms`);
  ok(!text.includes("/api/submit"), `${f} sem /api/submit`);
  ok(!/STATICFORMS|accessKey/.test(text), `${f} sem accessKey antigo`);
  ok(!text.includes('name="website"'), `${f} sem honeypot antigo`);
}
ok(privacidade.includes("Web3Forms") && i18n.includes("Web3Forms"), "politica e i18n citam Web3Forms");
ok(!existsSync(join(root, "functions/api/submit.js")), "Worker do formulario removido");
ok(!existsSync(join(root, "tests/fuzz.mjs")), "fuzz antigo removido");

// --- hCaptcha: barreira server-side do F2 ---
ok(main.includes("const HCAPTCHA_SITEKEY = '50b2fe65-b00b-4b9e-ad62-3ba471098be2'"), "sitekey do hCaptcha (plano gratis do Web3Forms)");
const hcaptchaScriptUrl = main.match(/const HCAPTCHA_SCRIPT = '([^']+)'/)?.[1] ?? '';
ok(hcaptchaScriptUrl === 'https://js.hcaptcha.com/1/api.js?render=explicit&onload=vizierHCaptchaReady&recaptchacompat=off', "script do hCaptcha usa render=explicit, onload e recaptchacompat=off");
ok(main.includes('id="hcaptcha-widget"') && main.includes('class="h-captcha"'), "widget do hCaptcha no modal");
const formStart = main.indexOf('<form id="form-orcamento"');
const formEnd = main.indexOf('</form>', formStart);
const formMarkup = formStart !== -1 && formEnd !== -1 ? main.slice(formStart, formEnd) : '';
ok(formMarkup.includes('id="hcaptcha-widget"'), "container do hCaptcha dentro do form-orcamento");
ok(main.includes("h-captcha-response"), "le o token h-captcha-response");
ok(main.includes("typeof window.hcaptcha !== 'undefined'"), "verifica a API hcaptcha em minusculas");
ok(main.includes("window.hcaptcha.render("), "renderiza o widget pela API hcaptcha em minusculas");
ok(!/window\.hCaptcha/.test(main), "API hCaptcha com casing incorreto ausente");
ok((i18n.match(/'modal\.captchaErro'/g) || []).length === 3, "mensagem de erro do captcha nos 3 idiomas");
const ensureHCaptchaSource = main.match(/const ensureHCaptcha = \(container\) => \{([\s\S]*?)\n  \};/)?.[1] ?? '';
const hcaptchaCallbackPos = main.indexOf('window.vizierHCaptchaReady = render;');
const hcaptchaAppendPos = main.indexOf('document.head.appendChild(s)');
ok(hcaptchaCallbackPos !== -1 && hcaptchaAppendPos !== -1 && hcaptchaCallbackPos < hcaptchaAppendPos, "callback onload do hCaptcha definido antes de anexar o script");
ok(ensureHCaptchaSource.includes('window.vizierHCaptchaReady = render;'), "callback onload usa a função de render");
ok(/if \(hcaptchaWidgetId !== null \|\| typeof window\.hcaptcha === 'undefined'\) return;/.test(ensureHCaptchaSource), "guard do widget evita render duplicado");
ok(/s\.addEventListener\('load', \(\) => \{\s*setTimeout\(\(\) => \{\s*if \(hcaptchaWidgetId === null\) render\(\);\s*\}, 50\);\s*\}, \{ once: true \}\);/.test(ensureHCaptchaSource), "fallback tardio renderiza somente quando o widget ainda nao foi renderizado");
ok(!/s\.addEventListener\('load',\s*render\b/.test(ensureHCaptchaSource), "listener load nao chama render incondicionalmente");
ok(/const widgetId = window\.hcaptcha\.render\([^;]+\);\s*if \(widgetId\) hcaptchaWidgetId = widgetId;/.test(ensureHCaptchaSource), "ID do widget so e atribuido quando render devolve valor verdadeiro");
const hcaptchaErrorListener = main.match(/s\.addEventListener\('error', \(\) => \{([\s\S]*?)\n    \}, \{ once: true \}\);/)?.[1] ?? '';
ok(hcaptchaErrorListener.includes('hcaptchaFailed = true'), "listener de erro do hCaptcha define hcaptchaFailed = true");

const gateRequestInfo = (match) => {
  const body = match?.[1] ?? '';
  const returnOffset = body.search(/\breturn;/);
  const bodyStart = match ? match.index + match[0].indexOf(body) : -1;
  return {
    body,
    returnPos: returnOffset === -1 ? -1 : bodyStart + returnOffset,
    beforeReturn: returnOffset === -1 ? '' : body.slice(0, returnOffset)
  };
};
const hcaptchaGateMatch = main.match(/if \(hcaptchaFailed\) \{([\s\S]*?)\n      \}/);
const hcaptchaGatePos = hcaptchaGateMatch?.index ?? -1;
const hcaptchaGateInfo = gateRequestInfo(hcaptchaGateMatch);
const emptyTokenGateMatch = main.match(/if \(!captchaToken\) \{([\s\S]*?)\n      \}/);
const emptyTokenGateInfo = gateRequestInfo(emptyTokenGateMatch);
const captchaTokenPos = main.indexOf('const captchaToken =');
const formDataPos = main.indexOf('const formData = new FormData(form)');
const fetchPos = main.indexOf('fetch(WEB3FORMS_ENDPOINT');
const requestPattern = /\bfetch\s*\(|\bnew\s+FormData\s*\(/;
ok(/showSubmitError\(tr\('modal\.erroEnvio'/.test(hcaptchaGateInfo.body), "gate do hCaptcha usa modal.erroEnvio");
ok(hcaptchaGateInfo.returnPos !== -1 && !requestPattern.test(hcaptchaGateInfo.beforeReturn), "gate do hCaptcha nao cria FormData nem envia request antes do return");
ok(hcaptchaGatePos !== -1 && hcaptchaGatePos < captchaTokenPos, "gate do hCaptcha acontece antes da leitura do token");
ok(hcaptchaGateInfo.returnPos !== -1 && hcaptchaGateInfo.returnPos < formDataPos, "return do gate do hCaptcha acontece antes de montar o FormData");
ok(hcaptchaGateInfo.returnPos !== -1 && hcaptchaGateInfo.returnPos < fetchPos, "return do gate do hCaptcha acontece antes do fetch");
ok(emptyTokenGateInfo.returnPos !== -1 && !requestPattern.test(emptyTokenGateInfo.beforeReturn), "gate de token vazio nao cria FormData nem envia request antes do return");
ok(emptyTokenGateInfo.returnPos !== -1 && emptyTokenGateInfo.returnPos < formDataPos, "return do gate de token vazio acontece antes de montar o FormData");
ok(emptyTokenGateInfo.returnPos !== -1 && emptyTokenGateInfo.returnPos < fetchPos, "return do gate de token vazio acontece antes do fetch");

const failedSendMatch = main.match(/\.catch\(\(error\) => \{([\s\S]*?)\n        \}\)/);
const failedSend = failedSendMatch?.[1] ?? '';
const modalCloseMatch = main.match(/const close = \(\) => \{([\s\S]*?)\n    \};/);
const modalClose = modalCloseMatch?.[1] ?? '';
ok(failedSendMatch !== null && failedSend.includes("window.hcaptcha.reset(hcaptchaWidgetId)"), "falha de envio reseta o widget hcaptcha");
ok(modalCloseMatch !== null && modalClose.includes("window.hcaptcha.reset(hcaptchaWidgetId)"), "fechamento do modal reseta o widget hcaptcha");

// --- Estrutura compartilhada e paginas ---
const headerBlocks = new Set();
for (const f of htmls) {
  const html = read(f);
  ok(html.includes('<header class="header" id="header"'), `${f} tem header estatico`);
  ok(html.includes('<footer class="footer"'), `${f} tem footer estatico`);
  ok(html.includes('class="skip-link"'), `${f} tem skip link`);
  ok(!html.includes('data-event='), `${f} sem atributo morto data-event`);
  ok(!html.includes('class="section-label"'), `${f} sem kicker section-label`);
  ok(!/data-counter=/.test(html), `${f} sem contador animado`);
  ok((html.match(/<h1[\s>]/g) || []).length === 1, `${f} tem exatamente um h1`);
  ok(!html.includes('style="min-height:70vh'), `${f} sem altura fixa no hero`);
  const header = html.match(/<header class="header"[\s\S]*?<\/header>/);
  if (header) headerBlocks.add(normAttr(header[0]));
}
ok(headerBlocks.size === 1, "header identico em todas as paginas");

// Toda imagem reserva espaco (evita CLS)
for (const f of htmls) {
  const html = read(f);
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    ok(/\bwidth="/.test(m[0]) && /\bheight="/.test(m[0]), `${f} imagem com width e height`);
  }
}

// Links internos resolvem para um arquivo real
for (const f of htmls) {
  const html = read(f);
  for (const m of html.matchAll(/href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
    const href = m[1];
    if (href.startsWith("/assets/") || href.startsWith("/js/") || href.startsWith("/css/")) continue;
    if (href === "/") { ok(existsSync(join(root, "public/index.html")), "home existe"); continue; }
    const clean = href.replace(/^\//, "");
    const candidates = [
      join(root, "public", clean),
      join(root, "public", `${clean}.html`),
      join(root, "public", clean, "index.html")
    ];
    ok(candidates.some(existsSync), `${f} link interno resolve: ${href}`);
  }
}

// Home: performance e SEO
const home = read("public/index.html");
ok(home.includes('<source media="(min-width: 1024px)" srcset="/assets/images/Vitor-800.jpeg">'), "foto com fonte responsiva");
ok(home.includes('src="/assets/images/Vitor-400.jpeg"'), "foto leve no mobile");
ok(home.includes("assets/images/og-vizier.png"), "OG image 1200x630");
ok(!home.includes('data-i18n="home.diff.label"'), "home sem rotulo redundante");

// i18n sem injecao de seletor e sem script estatico
ok(!/injectSelector/.test(i18n), "i18n nao injeta seletor duplicado");
ok(i18n.includes("querySelectorAll('[data-lang-select]')"), "i18n sincroniza todos os seletores");
ok(read("public/js/lang-boot.js").includes("I18N_SRC"), "boot carrega o dicionario sob demanda");

// LGPD: banner versionado e registro do consentimento
ok(main.includes("const CONSENT_VERSION = '2026-12-04'"), "banner tem versao de consentimento");
ok(main.includes("JSON.parse(localStorage.getItem('vizier_cookie_consent')"), "banner le consentimento versionado");
ok(main.includes("JSON.stringify({") && main.includes("acceptedAt: new Date().toISOString()"), "banner grava versao e data");
ok(main.includes("setAttribute('aria-live', 'polite')"), "banner anuncia para leitor de tela");
ok(main.includes("politica-de-privacidade#cookies"), "banner aponta para a secao de cookies");
ok(main.includes('value="sim"'), "checkbox envia consentimento explicito");
ok(privacidade.includes('id="cookies"'), "politica tem ancora de cookies");
const consentAtPos = main.indexOf("consentAt.value = new Date().toISOString()");
const consentFormDataPos = main.indexOf("const formData = new FormData(form)");
ok(consentAtPos !== -1 && consentFormDataPos !== -1 && consentAtPos < consentFormDataPos, "timestamp do consentimento entra antes do FormData");
ok(i18n.includes("analytics, advertising, or tracking cookies") && i18n.includes("análisis, publicidad ni seguimiento"), "banner traduzido sem cookies opcionais");

console.log(`forms: ${n} verificacoes OK`);
