# Auditoria e blindagem — Vizier Contabilidade

- Data: 2026-12-04
- Repositório: `VizierContabilidade`
- Revisão de origem: `ea23660` (branch `main`, alterações não commitadas)
- Escopo executado: site estático em Cloudflare Pages (13 páginas HTML, CSS, JS, imagens, fontes e headers)
- Skills usadas: `security-audit`, `ui-ux-pro-max`, `impeccable`

## 1. O que o projeto é

Site institucional estático publicado no Cloudflare Pages. Não existe backend, banco de
dados, login, sessão, área administrativa, API própria ou dependências de runtime. O
formulário envia direto do navegador para `https://api.web3forms.com/submit` com uma
access key pública por design.

Essa arquitetura define o que pôde ser auditado e o que não se aplica.

## 2. Pilares do pedido não aplicáveis (com evidência)

| Pilar pedido | Situação | Evidência |
|---|---|---|
| Área admin só com login | Não existe | Nenhuma rota, página, Worker ou função de autenticação no repositório |
| Hash de senha (Argon2/bcrypt) | Não existe senha | Nenhum cadastro, login ou campo de senha; nenhum armazenamento de credencial |
| IDOR / IDs previsíveis | Não existe recurso por ID | Nenhum endpoint, banco ou identificador de recurso |
| SQL/NoSQL/command injection | Não existe backend | Nenhum SQL, shell, `eval`, `exec` ou processo de servidor próprio |
| Storage de dados sensíveis | Só preferências | `localStorage` guarda `vizier.lang` e `vizier_cookie_consent` |
| Rate limit no formulário | Fora do domínio | O POST vai para Web3Forms; limite sob seu controle exigiria Worker proxy |

Implementar admin, login e hash de senha seria criar um produto novo, não corrigir este.

## 3. Achados e correções

### P1 — corrigido

1. **Header e footer renderizados por JS**
   - Antes: nenhuma ocorrência de `<header>` no HTML; o markup vivia em `public/js/main.js`.
   - Efeito: navegação ausente sem JS, conteúdo dependente de script e fragmento grande de HTML dentro do bundle.
   - Correção: header, footer, menu mobile e seletor de idioma passaram para as 13 páginas; `initComponents` removido. Teste garante header idêntico em todas as páginas.

2. **Logo de 70,9 KB servido a 32–40 px**
   - Antes: `Vizier.png` (444×443, 70,9 KB) no header e como OG image.
   - Correção: `logo-40.png` (2,1 KB) e `logo-80.png` (6,0 KB) no header com `srcset`; OG própria `og-vizier.png` (1200×630).

3. **Dicionário i18n de 78 KB em toda visita**
   - Antes: `i18n.js?v=6` síncrono em todas as páginas, inclusive pt-BR.
   - Correção: `lang-boot.js` lê o idioma salvo antes da pintura e só baixa `i18n.js` quando o idioma não é pt-BR. Seletor estático no header e no menu mobile; troca sob demanda validada.

4. **Falha do hCaptcha bloqueava envios até recarregar**
   - Antes: `hcaptchaFailed` nunca voltava a `false` e `hcaptchaLoading` ficava travado no erro.
   - Correção: estado resetado ao abrir o modal e ao falhar o carregamento; retry possível.

5. **Banner de cookies enganoso**
   - Antes: “utilizamos cookies para melhorar sua experiência” com botões Aceitar/Recusar, mas o site não usa cookies próprios nem analytics. O botão “Recusar” ficava ilegível sobre o fundo escuro.
   - Correção: aviso curto e verdadeiro sobre armazenamento essencial e hCaptcha, com um botão “Entendi”. Sem escolha falsa.

6. **Envio sem validação de CNPJ**
   - Antes: máscara apenas; qualquer 14 dígitos passava.
   - Correção: dígitos verificadores validados no submit; inválido bloqueia o envio antes do captcha.

7. **Telefone de autofill reprovava**
   - Antes: validação exigia formato `(11) 99999-9999`, mas autofill entrega `11999999999`.
   - Correção: normalização no submit; validado em navegador.

8. **No celular carregava só o HTML**
   - Causa: o CSP tinha `upgrade-insecure-requests`. Em `http://192.168.x.x:8788` o navegador reescrevia CSS, JS, fontes e imagens para `https://192.168.x.x:8788`, que não tem TLS → `ERR_SSL_PROTOCOL_ERROR`. No PC passava porque `127.0.0.1` é origem confiável e fica fora da regra.
   - Correção: diretiva removida do `_headers`. Produção usa Cloudflare **Always Use HTTPS** + HSTS.
   - Validação: página aberta por `http://192.168.0.24:8788` carregou CSS, Newsreader, logo e retrato, sem erros de SSL.

### P2 — corrigido

8. **Flash de idioma**
   - `lang-boot.js` define `<html lang>` e esconde `[data-i18n]` até o dicionário aplicar, com failsafe de 1,5 s. Sem JS, o português aparece normalmente.

9. **Hierarquia de headings**
   - Rodapé usava `<h4>` depois de `<h2>`; Lighthouse acusava salto. Trocado por `<h3>`.

10. **Skip link ausente em 12 páginas**
    - Adicionado em todas; `<main tabindex="-1">` para foco correto.

11. **Fragmentos de template**
    - Removidos: kickers `section-label`, contadores animados, grades de 3 cards com ícone na home e no FAQ, gradientes em ícones, borda lateral em citação, `backdrop-filter`, `transition: all`, atributos `data-event` sem consumidor, `--transition-slow` sem uso.

12. **CSP endurecida**
    - Adicionados `script-src-attr 'none'`, `worker-src 'none'`, `media-src`, `manifest-src` e `X-Permitted-Cross-Domain-Policies: none`.
    - `script-src` segue sem `'unsafe-inline'`.

13. **Cache e SEO**
    - `lastmod` no sitemap; cache explícito para `/pages/*` e `security.txt`.
    - Título de `planos.html` mantido: os planos são de BPO Financeiro, então o título original estava correto.

14. **Imagem do fundador com dupla transferência**
    - `srcset` fazia o navegador baixar 400w e 800w no mobile. Trocado por `<picture>` com uma única fonte por breakpoint e `fetchpriority="high"` no LCP.

### P3 — documentado, não corrigido

15. **`style-src 'unsafe-inline'` permanece.**
    - Motivo: o `<noscript><style>` de fallback das animações ainda exige a diretiva. Não há sink de injeção de HTML: todo `innerHTML` do projeto usa string estática e dados de usuário só entram via `textContent`.
    - Os atributos `style` das páginas foram movidos para classes (seção 11); a remoção da diretiva ficou fora do escopo por causa do `<noscript>`.

16. **Validação e rate limit do formulário são do provedor.**
    - O navegador valida, mas um cliente pode postar direto no Web3Forms. hCaptcha e filtro do provedor são a barreira real.
    - Correção futura: Worker proxy com Turnstile, validação server-side e limite por IP.

17. **`Access-Control-Allow-Origin: *` no HTML de produção.**
    - Não vem do repositório (`_headers` não define esse header); é adicionado pela zona Cloudflare. Não altera o risco de um site público estático, mas deve ser conferido no painel se não for intencional.

## 4. Design

Direção aplicada: editorial contábil, com papel quente, tinta navy, verde e âmbar, tipografia
serifada Newsreader auto-hospedada e regras finas no lugar de cartões flutuantes.

- Hero assimétrico com retrato do fundador e fatos em régua.
- Serviços em lista tipo livro-razão, com numeração e CTA por linha.
- Planos com comparação direta; plano Pro em bloco navy.
- Números estáticos em faixa de régua (sem contador animado).
- Componentes compartilhados reescritos: header, footer, botões, formulários, modal, FAQ, aviso LGPD e WhatsApp flutuante.
- Movimento restrito a `transform`/`opacity`, 180–520 ms, com `prefers-reduced-motion`.
- Fontes: `newsreader-sub.woff2` (40,9 KB) e `newsreader-italic-400.woff2` (24,6 KB), com preload.

Detector da skill `impeccable` após as correções: sem achados de contraste, gradiente
repetido, headline itálica ou pilha de ícones. Restaram apenas dois falsos positivos de
padding e um de texto funcional (o valor calculado real é 22,4 px, não 9,6 px).

## 5. Performance — antes e depois

Medição Lighthouse (mobile simulado, mesma máquina, servidor local `wrangler pages dev`):

| Métrica | Antes | Depois |
|---|---|---|
| Performance | 95 | **100** |
| Acessibilidade | 95 | **100** |
| Boas práticas | 100 | **100** |
| SEO | 100 | **100** |
| Peso total | 169 KiB | **128 KiB** |
| FCP | 778 ms | 994 ms |
| LCP | 778 ms | 1394 ms |
| CLS | 0 | 0 |
| TBT | 255,5 ms | **0 ms** |

Leitura honesta: o peso caiu 24% e o TBT zerou, mas o LCP absoluto subiu. O motivo é
a fonte própria e o retrato no hero, que agora é o elemento LCP. Ainda está dentro da
faixa “boa” (< 2,5 s) e a pontuação final subiu para 100.

Acessibilidade 100 também em `/pages/faq`, `/pages/planos`,
`/pages/contabilidade-mensal` e `/pages/politica-de-privacidade`.

## 6. Teste de carga

Ferramenta: `tests/load.mjs`, Node puro, keep-alive, sem dependências.
Alvo local: `wrangler pages dev` em `127.0.0.1:8788`.

| Cenário | Requisições | RPS | p50 | p95 | p99 | Erros |
|---|---|---|---|---|---|---|
| 100 usuários, 15 s | 4.396 | 289,6 | 302,8 ms | 376,8 ms | 417,6 ms | 0 |
| 1.000 usuários, 15 s | 5.445 | 329,7 | 1.678,1 ms | 2.794,9 ms | 3.427,8 ms | 0 |

O `wrangler` local satura perto de 330 req/s; com 1.000 conexões a fila aparece na
latência, mas não há erro. Esse número mede o runtime local, não a borda Cloudflare.

Produção (somente leitura, 2 URLs, 30 usuários, 15 s):

| Requisições | RPS | p50 | p95 | p99 | Erros |
|---|---|---|---|---|---|
| 7.434 | 493,4 | 55,2 ms | 81,1 ms | 107,4 ms | 0 |

## 7. Verificações automatizadas

```text
node tests/forms.mjs   -> 589 verificações OK
tests/smoke.ps1        -> 28 OK, 0 FAIL
```

Cobertura nova: header/footer estáticos, header idêntico entre páginas, skip link,
um `<h1>` por página, sem contadores/kickers/`data-event`, imagens com dimensões,
links internos resolvem para arquivo existente, home sem estilo inline, CSP sem script
inline, boot de idioma, fontes e OG image.

## 8. Teste no PC e no celular

`serve.ps1` sobe o site em `0.0.0.0` e imprime os dois endereços:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1
```

Verificado nesta máquina:

- PC: `http://127.0.0.1:8788` → 200
- Celular (mesma Wi-Fi): `http://192.168.0.24:8788` → 200

Se o celular não abrir, o firewall precisa liberar a porta 8788. O comando está no
`README.md` e no próprio `serve.ps1`.

## 9. Pendências e riscos

1. **Deploy não executado e nada foi enviado ao Git.** As alterações estão no working tree.
2. **Gate manual de hCaptcha** continua necessário antes de publicar: abrir o modal, enviar sem captcha, resolver e enviar, e bloquear `js.hcaptcha.com`. O widget foi confirmado renderizando no navegador local, mas não houve envio real para não gerar contato de teste.
3. **Números do site unificados.** O hero dizia “+100 clientes” e a seção de números dizia “+500 clientes em 1 ano”. Usei `+100` nas duas. Confirmar o número real com o cliente.
4. **Texto do aviso LGPD** mudou para descrever armazenamento essencial e hCaptcha. Revisão jurídica recomendada antes do deploy.
5. **LCP absoluto maior** que o baseline, ainda dentro da faixa boa; se a prioridade for bater o número antigo, a fonte própria e o retrato no hero são o trade-off a rever.
6. **Teste em aparelho físico** não foi feito; a validação móvel foi em emulação (390×844) e a reachability de rede foi confirmada pelo IP da LAN.
7. **Cloudflare Pages pode definir `Access-Control-Allow-Origin: *`**; conferir no painel caso não seja intencional.
8. **HTTPS de produção depende do painel.** A CSP não força mais upgrade. Confirme **SSL/TLS → Always Use HTTPS** ligado no Cloudflare antes do deploy.

## 10. Correção pós-relatório — teste no celular

Primeiro teste no celular mostrou apenas o HTML sem estilo. A causa era a diretiva
`upgrade-insecure-requests` da CSP, removida. O servidor foi reiniciado em
`0.0.0.0:8788` e a página foi revalidada pelo IP da LAN:

- `http://192.168.0.24:8788` → CSS aplicado, fonte Newsreader, logo e foto carregados.
- Único aviso restante: `Cross-Origin-Opener-Policy` ignorado em HTTP, esperado e inofensivo.

## 11. Refinamento de espaçamento e animações (pós-entrega)

Pedido do cliente: animações sutis e correção de textos desalinhados ou colados em botões.

Medições antes → depois (390 px):

| Trecho | Antes | Depois |
|---|---|---|
| Subtítulo do hero → botões | 0 px | 32 px |
| Título do hero → lead | 10 px | 16 px |
| Título de seção → subtítulo | 12 px | 16 px |

- Atributos `style` removidos das 13 páginas, do `404.html` e do template do modal; o espaçamento agora vem de classes no `main.css`.
- `.grid-2` e `.grid-3` passaram a ter uma coluna no mobile; antes forçavam 2 ou 3 colunas em 390 px.
- Tabela comparativa de planos ganhou classes próprias e rolagem horizontal explícita.
- Animações: revelação de 24 px/650 ms com stagger de 90 ms, entrada do hero em 16 px/650 ms e elevação de 1 px no hover. Tudo em `opacity`/`transform`.
- Títulos de seção, blocos de CTA e listas entram animados; a animação ocorre uma vez por elemento.
- `prefers-reduced-motion` desliga hero e revelações; failsafe de 2 s libera o conteúdo se o `IntersectionObserver` falhar.

Validação: 601 verificações estáticas, 28 smoke checks, Lighthouse 100/100/100/100
(mobile e desktop), CLS 0 e nenhum erro de console.

## 12. Adequação LGPD

Auditoria técnica e documental em 2026-12-04. Não é parecer jurídico.

Correções aplicadas:

- Política reescrita com controlador identificado: VIZIER CONTABILIDADE EMPRESARIAL LTDA, CNPJ 60.979.676/0001-09, ME, endereço e canal de privacidade.
- Encarregado: dispensa declarada para microempresa com fundamento na Resolução CD/ANPD nº 2/2022, mantendo canal com titulares e ANPD. Confirmar o enquadramento antes do deploy.
- Bases legais por finalidade, retenção, direitos do Art. 18, prazo de 15 dias, reclamação à ANPD, incidentes, menores, decisões automatizadas e transferência internacional.
- Tabela de cookies e armazenamento: vizier.lang, vizier_cookie_consent, __cf_bm, hmt_id, hc_accessibility e cf_clearance.
- Termos com identificação da empresa, seção de privacidade/LGPD, ressalva do CDC e foro do consumidor.
- Banner versionado (2026-12-04), aria-live, registro em JSON com data e link para a seção de cookies.
- Formulário envia policy_version e consent_at; checkbox com consentimento específico e valor "sim".
- Links para as políticas de Web3Forms, Cloudflare, hCaptcha e ANPD.

Validação: 617 verificações estáticas; 28 smoke checks; banner testado em primeiro uso, aceite,
reload, valor legado e versão antiga; hCaptcha só carrega ao abrir o modal; Lighthouse
100/100/100/100 na home e na política, CLS 0.

Pendências que dependem de validação jurídica e contratual:

1. Confirmar CNPJ e porte ME na Receita Federal.
2. Confirmar se a Vizier realmente não possui encarregado; se possuir, publicar nome e contato.
3. Confirmar DPAs/SCCs com Web3Forms, Cloudflare e hCaptcha.
4. Validar os prazos de retenção com o jurídico e a contabilidade.
5. Revisar os textos finais com advogado antes do deploy.
