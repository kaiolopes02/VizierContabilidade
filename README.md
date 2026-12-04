# Vizier Contabilidade

Site institucional da Vizier Contabilidade Empresarial — contabilidade digital para
MEI, pequenas e médias empresas.

## Funcionalidades

- **Páginas de serviços:** abertura de empresa, contabilidade mensal, folha de
  pagamento, declarações fiscais, planejamento tributário, consultoria contábil e
  troca de contador.
- **Planos:** comparativo de recursos entre as modalidades oferecidas.
- **FAQ:** perguntas frequentes em acordeão, navegável por teclado.
- **Formulário de contato/orçamento:** validação no navegador, consentimento LGPD,
  honeypot, hCaptcha e envio direto para o Web3Forms.
- **Conteúdo legal:** política de privacidade e termos de uso.
- **Três idiomas:** português (padrão), inglês e espanhol. O dicionário só é baixado
  quando o idioma salvo não é pt-BR.
- **Acessibilidade e responsividade:** navegação por teclado, contraste, textos
  alternativos, movimento reduzido e layout adaptado a telas pequenas.

## Estrutura

```
public/             site publicado (HTML, CSS, JS, fontes, imagens, headers)
tests/forms.mjs     verificações estáticas de markup, segurança e estrutura
tests/smoke.ps1     teste de fumaça com o servidor no ar
tests/load.mjs      teste de carga sem dependências
serve.ps1           servidor local acessível pelo PC e pelo celular
wrangler.jsonc      configuração do projeto no Cloudflare Pages
```

## Desenvolvimento local (PC e celular)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1
```

O script imprime dois endereços:

- PC: `http://127.0.0.1:8788`
- Celular: `http://<ip-da-maquina>:8788` (mesma rede Wi-Fi)

Se o celular não abrir, libere a porta no firewall do Windows em um PowerShell
como administrador:

```powershell
New-NetFirewallRule -DisplayName "Vizier local" -Direction Inbound -Protocol TCP -LocalPort 8788 -Action Allow
```

Também é possível subir direto:

```powershell
npx --yes wrangler@4 pages dev --port 8788 --ip 0.0.0.0
```

O formulário envia direto para `https://api.web3forms.com/submit` pelo navegador;
não há função de servidor nem secret no projeto. A access key do Web3Forms é
pública por design. O formulário depende do modo **hCaptcha** ativo em
`app.web3forms.com` (Settings → Block Spam → hCaptcha).

## Testes

Verificações estáticas (markup, handler, CSP, estrutura, links e resíduos), sem servidor:

```powershell
node tests/forms.mjs
```

Com o servidor acima rodando, em outro terminal:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tests/smoke.ps1
```

Carga local (100 e 1.000 conexões):

```powershell
node tests/load.mjs --url http://127.0.0.1:8788 --users 100 --duration 20 --ramp 5
node tests/load.mjs --url http://127.0.0.1:8788 --users 1000 --duration 20 --ramp 10
```

O teste de carga mede o `wrangler` local, não a borda da Cloudflare. Produção é
CDN e não deve ser usada como alvo de estresse.

## Gate manual antes do deploy

Execute estes checks no navegador antes de publicar:

1. Abra o modal e confirme que o widget hCaptcha é renderizado.
2. Envie sem resolver o captcha e confirme, no Network, que nenhum request para `api.web3forms.com` sai.
3. Resolva o captcha, envie e confirme que o request contém `h-captcha-response` com valor não vazio.
4. Bloqueie `js.hcaptcha.com` no navegador, envie e confirme que nenhum request para `api.web3forms.com` sai.
5. Alterne o idioma, recarregue e confirme que o texto não pisca em português.

## Segurança

- CSP, HSTS, `nosniff`, `frame-ancestors 'none'`, `Permissions-Policy` e
  `Cross-Origin-*` definidos em `public/_headers`.
- A CSP não usa `upgrade-insecure-requests` para o site funcionar em HTTP na LAN
  durante testes no celular. Em produção, mantenha **SSL/TLS → Always Use HTTPS**
  ativo no Cloudflare; o HSTS já está configurado.
- Sem backend, banco, login ou área administrativa: não há senha, sessão, ID de
  recurso nem consulta SQL para proteger.
- O site não usa analytics nem cookies de marketing. O banner informa o armazenamento
  local essencial (idioma e consentimento), o cookie de segurança da Cloudflare e o
  hCaptcha do formulário. O consentimento é versionado e reaparece quando a versão muda.
- Política e termos cobrem controlador/CNPJ, bases legais, retenção, direitos, cookies
  e transferência internacional. Validação jurídica e confirmação dos DPAs dos provedores
  continuam pendentes antes do deploy.
- O limite conhecido é o formulário: a validação é do navegador e o POST vai para
  um provedor externo. Rate limit e validação server-side exigiriam um Worker proxy.

## Deploy

Publicado no Cloudflare Pages a partir da branch `main`. O diretório de saída é
`public/`, definido no `wrangler.jsonc`.
