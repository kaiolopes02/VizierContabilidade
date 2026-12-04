/* ============================================
   VIZIER - MAIN.JS
   ============================================ */

(function() {
  'use strict';

  /* ---------- Config ---------- */
  const CONFIG = {
    whatsapp: '5511997965024',
    utm: '&utm_source=site&utm_medium=cta&utm_campaign=orcamento'
  };

  // Web3Forms: a access key é pública por design (o provedor filtra spam/abuso).
  const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
  const WEB3FORMS_ACCESS_KEY = '6a9190b9-2c91-4546-9abe-e394fc0554bb';
  const HCAPTCHA_SITEKEY = '50b2fe65-b00b-4b9e-ad62-3ba471098be2';
  // recaptchacompat=off: sem isso o widget tambem preenche
  // g-recaptcha-response e o Web3Forms devolve 400 (feature Pro de reCaptcha).
  const HCAPTCHA_SCRIPT = 'https://js.hcaptcha.com/1/api.js?render=explicit&onload=vizierHCaptchaReady&recaptchacompat=off';
  const CONSENT_VERSION = '2026-12-04'; // Atualize ao publicar nova versao da politica ou dos termos.

  let hcaptchaWidgetId = null;
  let hcaptchaLoading = false;
  let hcaptchaFailed = false;

  const ensureHCaptcha = (container) => {
    if (!container) return;
    const render = () => {
      if (hcaptchaWidgetId !== null || typeof window.hcaptcha === 'undefined') return;
      const widgetId = window.hcaptcha.render(container, { sitekey: HCAPTCHA_SITEKEY });
      if (widgetId) hcaptchaWidgetId = widgetId;
    };
    if (typeof window.hcaptcha !== 'undefined') { render(); return; }
    if (hcaptchaLoading) return;
    hcaptchaLoading = true;
    const s = document.createElement('script');
    s.src = HCAPTCHA_SCRIPT;
    s.async = true;
    s.defer = true;
    s.addEventListener('load', () => {
      setTimeout(() => {
        if (hcaptchaWidgetId === null) render();
      }, 50);
    }, { once: true });
    s.addEventListener('error', () => {
      hcaptchaFailed = true;
      hcaptchaLoading = false;
      s.remove();
    }, { once: true });
    window.vizierHCaptchaReady = render;
    document.head.appendChild(s);
  };

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  // i18n opcional: se /js/i18n.js falhar, tudo continua em pt-BR.
  const tr = (key, fallback) => (typeof window.t === 'function' ? window.t(key, fallback) : fallback);
  const currentLang = () => document.documentElement.lang || 'pt-BR';
  const throttle = (fn, ms) => {
    let last = 0;
    return (...a) => {
      const now = Date.now();
      if (now - last >= ms) { last = now; fn(...a); }
    };
  };

  const formatPhone = (v) => {
    const n = v.replace(/\D/g, '').slice(0, 11);
    if (n.length === 11) return `(${n.slice(0,2)}) ${n.slice(2,7)}-${n.slice(7)}`;
    if (n.length === 10) return `(${n.slice(0,2)}) ${n.slice(2,6)}-${n.slice(6)}`;
    if (n.length > 2) return `(${n.slice(0,2)}) ${n.slice(2)}`;
    if (n.length) return `(${n}`;
    return '';
  };

  const formatCnpj = (v) => {
    const n = v.replace(/\D/g, '').slice(0, 14);
    if (n.length > 12) return `${n.slice(0,2)}.${n.slice(2,5)}.${n.slice(5,8)}/${n.slice(8,12)}-${n.slice(12)}`;
    if (n.length > 8) return `${n.slice(0,2)}.${n.slice(2,5)}.${n.slice(5,8)}/${n.slice(8)}`;
    if (n.length > 5) return `${n.slice(0,2)}.${n.slice(2,5)}.${n.slice(5)}`;
    if (n.length > 2) return `${n.slice(0,2)}.${n.slice(2)}`;
    return n;
  };

  // Digitos verificadores: o Web3Forms nao valida o CNPJ, entao barramos aqui.
  const isValidCnpj = (v) => {
    const n = String(v || '').replace(/\D/g, '');
    if (n.length !== 14 || /^(\d)\1{13}$/.test(n)) return false;
    const digit = (len) => {
      let sum = 0;
      let weight = len - 7;
      for (let i = 0; i < len; i++) {
        sum += Number(n[i]) * weight--;
        if (weight < 2) weight = 9;
      }
      const rest = sum % 11;
      return rest < 2 ? 0 : 11 - rest;
    };
    return digit(12) === Number(n[12]) && digit(13) === Number(n[13]);
  };

  /* ---------- Navigation ---------- */
  const initNavigation = () => {
    const header = $('#header');
    const toggle = $('.mobile-toggle');
    const mobileNav = $('#nav-mobile');
    if (!header || !toggle || !mobileNav) return;

    const handleScroll = throttle(() => {
      window.scrollY > 50 ? header.classList.add('scrolled') : header.classList.remove('scrolled');
    }, 100);
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    toggle.addEventListener('click', () => {
      const isOpen = mobileNav.classList.toggle('active');
      toggle.classList.toggle('active');
      toggle.setAttribute('aria-expanded', isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    mobileNav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        mobileNav.classList.remove('active');
        toggle.classList.remove('active');
        toggle.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
      });
    });

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function(e) {
        const href = this.getAttribute('href');
        if (href.length > 1) {
          const target = document.querySelector(href);
          if (target) {
            e.preventDefault();
            const offset = header.offsetHeight || 72;
            const top = target.getBoundingClientRect().top + window.scrollY - offset;
            window.scrollTo({ top, behavior: 'smooth' });
          }
        }
      });
    });
  };

  /* ---------- Scroll Animations (mobile-friendly) ---------- */
  const initScrollAnimations = () => {
    const els = $$('.animate');
    if (!els.length) return;

    if (!('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('visible'));
      return;
    }

    let callbackRan = false;
    let remaining = els.length;
    let obs;
    const reveal = (el) => {
      if (el.classList.contains('visible')) return;
      el.classList.add('visible');
      if (obs) obs.unobserve(el);
      remaining--;
    };
    obs = new IntersectionObserver((entries) => {
      callbackRan = true;
      entries.forEach(entry => { if (entry.isIntersecting) reveal(entry.target); });
    }, { threshold: 0.05, rootMargin: '0px 0px 80px 0px' });

    els.forEach(el => obs.observe(el));

    // Revela tambem o que passou da dobra (salto por ancora ou scroll rapido).
    let queued = false;
    const check = () => {
      queued = false;
      if (!remaining) return;
      els.forEach(el => {
        if (!el.classList.contains('visible') && el.getBoundingClientRect().top < window.innerHeight) reveal(el);
      });
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(check);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    check();

    // Failsafe: se o observer nao responder, libera o conteudo.
    window.setTimeout(() => {
      if (!callbackRan) els.forEach(reveal);
    }, 2000);
  };

  /* ---------- Accordion ---------- */
  const initAccordion = () => {
    $$('.faq-item').forEach((item, index) => {
      const q = item.querySelector('.faq-question');
      const panel = item.querySelector('.faq-answer');
      if (!q || !panel) return;

      panel.id = panel.id || `faq-panel-${index + 1}`;
      q.setAttribute('aria-controls', panel.id);

      const setOpen = (open) => {
        item.classList.toggle('active', open);
        q.setAttribute('aria-expanded', String(open));
        // inert (nao hidden): tira da arvore de acessibilidade sem matar a transicao.
        panel.inert = !open;
      };

      q.addEventListener('click', () => {
        const willOpen = !item.classList.contains('active');
        $$('.faq-item').forEach(i => {
          const qq = i.querySelector('.faq-question');
          const pp = i.querySelector('.faq-answer');
          i.classList.remove('active');
          if (qq) qq.setAttribute('aria-expanded', 'false');
          if (pp) pp.inert = true;
        });
        if (willOpen) setOpen(true);
      });

      setOpen(false);
    });
  };

  /* ---------- Modal ---------- */
  const initModal = () => {
    let overlay = null;
    let lastFocus = null;
    let prevOverflow = '';

    const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

    const setBackgroundInert = (on) => {
      document.querySelectorAll('body > *:not(.modal-overlay)').forEach(el => { el.inert = on; });
    };

    // Mantem o Tab dentro do dialogo.
    const trapFocus = (e) => {
      if (e.key !== 'Tab' || !overlay) return;
      const items = [...overlay.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };

    const create = () => {
      const div = document.createElement('div');
      div.className = 'modal-overlay';
      div.setAttribute('role', 'dialog');
      div.setAttribute('aria-modal', 'true');
      div.setAttribute('aria-labelledby', 'modal-title');
      div.innerHTML = `
        <div class="modal">
          <button type="button" class="modal-close" aria-label="Fechar modal" data-i18n-aria-label="modal.fechar">&times;</button>
          <h3 class="modal-title" id="modal-title">Solicitação de Orçamento</h3>
          <p class="modal-subtitle" id="modal-subtitle" data-i18n="modal.subtitulo">Preencha os dados abaixo e nossa equipe entrará em contato em breve.</p>
          <form id="form-orcamento" action="https://api.web3forms.com/submit" method="POST">
            <input type="hidden" name="access_key" value="${WEB3FORMS_ACCESS_KEY}">
            <input type="checkbox" name="botcheck" class="hidden" tabindex="-1" autocomplete="off">
            <input type="hidden" name="subject" value="Novo contato pelo site Vizier">
            <input type="hidden" name="from_name" value="Vizier Contabilidade">
            <input type="hidden" name="policy_version" value="${CONSENT_VERSION}">
            <input type="hidden" name="consent_at" id="consent-at" value="">
            <div class="form-group">
              <label class="form-label" for="modal-nome" data-i18n="modal.nome">Nome completo *</label>
              <input type="text" id="modal-nome" name="name" class="form-input" required minlength="3" maxlength="100" autocomplete="name" placeholder="Seu nome completo" data-i18n-placeholder="modal.nomePh">
              <span class="form-error" data-i18n="modal.nomeErro">Por favor, insira seu nome completo.</span>
            </div>
            <div class="form-group">
              <label class="form-label" for="modal-email" data-i18n="modal.email">E-mail *</label>
              <input type="email" id="modal-email" name="email" class="form-input" required maxlength="254" autocomplete="email" placeholder="seu@email.com" data-i18n-placeholder="modal.emailPh">
              <span class="form-error" data-i18n="modal.emailErro">Por favor, insira um e-mail válido.</span>
            </div>
            <div class="form-group">
              <label class="form-label" for="modal-whatsapp" data-i18n="modal.whats">WhatsApp *</label>
              <input type="tel" id="modal-whatsapp" name="whatsapp" class="form-input" required placeholder="(11) 98765-4321" maxlength="15" autocomplete="tel">
              <span class="form-error" data-i18n="modal.whatsErro">Por favor, insira um WhatsApp válido.</span>
            </div>
            <div class="form-group">
              <label class="form-label" for="modal-tipo" data-i18n="modal.tipo">Tipo de empresa *</label>
              <select id="modal-tipo" name="tipo_empresa" class="form-select" required>
                <option value="" data-i18n="modal.selecione">Selecione...</option>
                <option value="MEI">MEI</option>
                <option value="Simples Nacional">Simples Nacional</option>
                <option value="Lucro Presumido">Lucro Presumido</option>
                <option value="Lucro Real">Lucro Real</option>
                <option value="Outro" data-i18n="modal.outro">Outro</option>
              </select>
              <span class="form-error" data-i18n="modal.tipoErro">Selecione o tipo de empresa.</span>
            </div>
            <div class="form-group">
              <label class="form-label" for="modal-servico" data-i18n="modal.servico">Serviço de interesse *</label>
              <select id="modal-servico" name="servico" class="form-select" required>
                <option value="" data-i18n="modal.selecione">Selecione...</option>
                <option value="Abertura de Empresa" data-i18n="svc.abertura.title">Abertura de Empresa</option>
                <option value="Contabilidade Mensal" data-i18n="svc.contabilidade.title">Contabilidade Mensal</option>
                <option value="Folha de Pagamento" data-i18n="svc.folha.title">Folha de Pagamento</option>
                <option value="Declarações Fiscais" data-i18n="svc.declaracoes.title">Declarações Fiscais</option>
                <option value="Planejamento Tributário" data-i18n="svc.tributario.title">Planejamento Tributário</option>
                <option value="Consultoria Contábil" data-i18n="svc.consultoria.title">Consultoria Contábil</option>
                <option value="Troca de Contador" data-i18n="modal.servico.troca">Troca de Contador</option>
              </select>
              <span class="form-error" data-i18n="modal.servicoErro">Selecione um serviço.</span>
            </div>
            <div class="form-group">
              <label class="form-label" for="modal-mensagem" data-i18n="modal.mensagem">Mensagem (opcional)</label>
              <textarea id="modal-mensagem" name="message" class="form-textarea" maxlength="2000" placeholder="Conte-nos mais sobre sua necessidade..." data-i18n-placeholder="modal.mensagemPh"></textarea>
            </div>
            <div class="form-group">
              <div class="form-check">
                <input type="checkbox" class="form-check-input" id="lgpd-consent" name="lgpd_consent" value="sim" required>
                <label class="form-check-label" for="lgpd-consent">
                  <span data-i18n="modal.lgpdPre">Consinto com o tratamento dos meus dados pessoais para responder a esta solicitação, conforme a</span> <a href="/pages/politica-de-privacidade" target="_blank" rel="noopener" data-i18n="modal.lgpdPolitica">Política de Privacidade</a> <span data-i18n="modal.lgpdE">e os</span> <a href="/pages/termos-de-uso" target="_blank" rel="noopener" data-i18n="modal.lgpdTermos">Termos de Uso</a> <span data-i18n="modal.lgpdPos">da Vizier Contabilidade. Posso revogar o consentimento pelo canal de privacidade.</span>
                </label>
                <span class="form-error" data-i18n="modal.lgpdErro">Você precisa aceitar a Política de Privacidade e os Termos de Uso.</span>
              </div>
            </div>
            <div class="form-group">
              <div id="hcaptcha-widget" class="h-captcha"></div>
              <span class="form-error" data-i18n="modal.captchaErro">Confirme que você não é um robô.</span>
            </div>
            <button type="submit" class="btn btn-primary btn-lg btn-block">Enviar Solicitação</button>
            <p class="modal-note">
              <span data-i18n="modal.notaPre">Ao enviar, você concorda com nossa</span> <a href="/pages/politica-de-privacidade" data-i18n="modal.notaLink">Política de Privacidade</a>.
            </p>
          </form>
          <div class="form-success" id="form-success">
            <div class="form-success-icon">✓</div>
            <h4 class="form-success-title" data-i18n="modal.sucessoTitle">Mensagem enviada com sucesso!</h4>
            <p class="form-success-text" data-i18n="modal.sucessoText">Aguarde o retorno da nossa equipe.</p>
          </div>
        </div>
      `;
      document.body.appendChild(div);
      div.addEventListener('keydown', trapFocus);
      return div;
    };

    const open = (title = tr('modal.titulo', 'Solicitação de Orçamento'), isTroca = false) => {
      if (!overlay) overlay = create();
      // Uma falha de rede no script do captcha nao pode bloquear o site ate o reload.
      hcaptchaFailed = false;
      lastFocus = document.activeElement;
      // Set the title
      const titleEl = overlay.querySelector('#modal-title');
      if (titleEl) titleEl.textContent = title;
      overlay.dataset.variant = isTroca ? 'troca' : 'orcamento';
      const submitBtn = overlay.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.textContent = tr('modal.enviar', 'Enviar Solicitação');
      
      // Inject extra fields for "Troca de Contador" (Bug #5)
      const form = overlay.querySelector('form');
      const servicoGroup = form.querySelector('[name="servico"]').closest('.form-group');
      const existingTrocaFields = form.querySelector('.troca-extra-fields');
      
      if (isTroca && !existingTrocaFields) {
        const extraFields = document.createElement('div');
        extraFields.className = 'troca-extra-fields';
        extraFields.innerHTML = `
          <div class="form-group">
            <label class="form-label" for="modal-cnpj" data-i18n="modal.cnpj">CNPJ da empresa *</label>
            <input type="text" id="modal-cnpj" name="cnpj" class="form-input" required placeholder="00.000.000/0000-00" maxlength="18" autocomplete="off">
            <span class="form-error" data-i18n="modal.cnpjErro">Por favor, insira o CNPJ válido.</span>
          </div>
          <div class="form-group">
            <label class="form-label" for="modal-contador-atual" data-i18n="modal.contador">Contador atual *</label>
            <input type="text" id="modal-contador-atual" name="contador_atual" class="form-input" required maxlength="100" autocomplete="off" placeholder="Nome do escritório ou contador" data-i18n-placeholder="modal.contadorPh">
            <span class="form-error" data-i18n="modal.contadorErro">Por favor, informe o contador atual.</span>
          </div>
        `;
        servicoGroup.insertAdjacentElement('afterend', extraFields);
      } else if (!isTroca && existingTrocaFields) {
        existingTrocaFields.remove();
      }
      
      overlay.classList.add('active');
      ensureHCaptcha(overlay.querySelector('#hcaptcha-widget'));
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      setBackgroundInert(true);
      setTimeout(() => {
        const inp = overlay.querySelector('#modal-nome');
        if (inp) inp.focus();
      }, 50);
    };

    const close = () => {
      if (!overlay) return;
       
      const form = overlay.querySelector('form');
      // Remove extra fields for "Troca de Contador" on close
      const extraFields = form.querySelector('.troca-extra-fields');
      if (extraFields) extraFields.remove();
      
      if (form) {
        form.reset();
        form.style.display = 'block';
      }
      if (typeof window.hcaptcha !== 'undefined' && hcaptchaWidgetId !== null) window.hcaptcha.reset(hcaptchaWidgetId);
      const formSuccess = overlay.querySelector('#form-success');
      if (formSuccess) formSuccess.style.display = 'none';


      const modalTitle = overlay.querySelector('#modal-title');
      const modalSubtitle = overlay.querySelector('#modal-subtitle');
      if (modalTitle) modalTitle.style.display = '';
      if (modalSubtitle) modalSubtitle.style.display = '';

      // Erro de envio nao pode reaparecer no proximo uso do modal.
      const errEl = overlay.querySelector('#form-submit-error');
      if (errEl) { errEl.textContent = ''; errEl.style.display = 'none'; }
      const submitBtn = overlay.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('loading');
      }

      overlay.classList.remove('active');
      setBackgroundInert(false);
      document.body.style.overflow = prevOverflow;
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    };

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-modal="orcamento"]');
      if (trigger) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        // Determine custom title and type. data-modal-tipo mantém a detecção
        // estável após a tradução; o texto continua como fallback.
        const isTroca = trigger.dataset.modalTipo === 'troca' || /transfer|troca/i.test(trigger.textContent);
        const modalTitle = isTroca ? tr('modal.tituloTroca', 'Solicitação de Transferência') : tr('modal.titulo', 'Solicitação de Orçamento');
        open(modalTitle, isTroca);
        return false;
      }
      if (e.target.closest('.modal-close')) {
        e.preventDefault();
        close();
        return;
      }
      if (e.target === overlay) {
        close();
        return;
      }
    }, true);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay?.classList.contains('active')) close();
    });

    document.addEventListener('vizier:lang', () => {
      if (!overlay || !overlay.classList.contains('active')) return;
      const isTroca = overlay.dataset.variant === 'troca';
      const titleEl = overlay.querySelector('#modal-title');
      if (titleEl) titleEl.textContent = isTroca ? tr('modal.tituloTroca', 'Solicitação de Transferência') : tr('modal.titulo', 'Solicitação de Orçamento');
      const submitBtn = overlay.querySelector('button[type="submit"]');
      if (submitBtn && !submitBtn.classList.contains('loading')) submitBtn.textContent = tr('modal.enviar', 'Enviar Solicitação');
    });
  };

  /* ---------- Form Handler (Web3Forms) ---------- */
  const initFormHandler = () => {
    // Reescrever o valor joga o cursor para o fim; reposiciona pela diferenca de tamanho.
    const mask = (el, maxDigits, formatter) => {
      const pos = el.selectionStart;
      const before = el.value.length;
      el.value = formatter(el.value.replace(/\D/g, '').slice(0, maxDigits));
      if (el.selectionStart !== null) {
        const target = Math.max(0, pos + el.value.length - before);
        el.setSelectionRange(target, target);
      }
    };

    document.addEventListener('input', (e) => {
      if (e.target.matches('input[type="tel"]')) mask(e.target, 11, formatPhone);
      if (e.target.matches('[name="cnpj"]')) mask(e.target, 14, formatCnpj);
    });

    document.addEventListener('submit', (e) => {
      const form = e.target;
      if (!form.matches('#form-orcamento')) return;

      // FIX MOBILE: preventDefault() sincrono e imediato. Em mobile (CPUs lentas +
      // script com defer), o submit nativo pode competir com o fetch assincrono e
      // disparar um POST bloqueado pelo CSP (falha silenciosa sem erro visivel).
      // Bloquear aqui garante que apenas o caminho AJAX (fetch) rode em qualquer
      // dispositivo. As chamadas preventDefault() mais abaixo tornam-se redundantes
      // (mantidas intencionalmente para nao reescrever a logica de validacao).
      e.preventDefault();

      // Remove previous errors
      form.querySelectorAll('.form-group').forEach(g => g.classList.remove('error'));

      const honeypot = form.querySelector('[name="botcheck"]');
      if (honeypot?.checked) {
        e.stopPropagation();
        return;
      }

      const getVal = (name) => {
        const el = form.querySelector(`[name="${name}"]`);
        return el ? el.value.trim() : '';
      };

      // Normaliza antes de validar: autofill pode preencher sem passar pela mascara.
      ['name', 'email', 'message'].forEach((name) => {
        const el = form.querySelector(`[name="${name}"]`);
        if (el) el.value = el.value.trim();
      });
      const whatsappField = form.querySelector('[name="whatsapp"]');
      if (whatsappField) {
        const digits = whatsappField.value.replace(/\D/g, '');
        if (digits.length === 10 || digits.length === 11) whatsappField.value = formatPhone(digits);
      }
      const cnpjField = form.querySelector('[name="cnpj"]');
      if (cnpjField) cnpjField.value = formatCnpj(cnpjField.value);

      const nome = getVal('name');
      const email = getVal('email');
      const whatsapp = getVal('whatsapp');
      const tipoEmpresa = getVal('tipo_empresa');
      const servico = getVal('servico');
      const cnpj = getVal('cnpj');

      let valid = true;

      if (!nome || nome.length < 3) {
        form.querySelector('[name="name"]')?.closest('.form-group')?.classList.add('error');
        valid = false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        form.querySelector('[name="email"]')?.closest('.form-group')?.classList.add('error');
        valid = false;
      }
      // WhatsApp validation: accept 10 digits (landline) or 11 digits (mobile)
      const phoneDigits = whatsapp.replace(/\D/g, '');
      if ((phoneDigits.length !== 10 && phoneDigits.length !== 11) || !/^\(\d{2}\) \d{4,5}-\d{4}$/.test(whatsapp)) {
        form.querySelector('[name="whatsapp"]')?.closest('.form-group')?.classList.add('error');
        valid = false;
      }
      if (form.querySelector('[name="tipo_empresa"]') && !tipoEmpresa) {
        form.querySelector('[name="tipo_empresa"]')?.closest('.form-group')?.classList.add('error');
        valid = false;
      }
      if (form.querySelector('[name="servico"]') && !servico) {
        form.querySelector('[name="servico"]')?.closest('.form-group')?.classList.add('error');
        valid = false;
      }
      if (cnpjField && !isValidCnpj(cnpj)) {
        cnpjField.closest('.form-group')?.classList.add('error');
        valid = false;
      }
      // LGPD consent validation (required checkbox)
      const lgpdConsent = form.querySelector('[name="lgpd_consent"]')?.checked || false;
      if (!lgpdConsent) {
        form.querySelector('[name="lgpd_consent"]')?.closest('.form-group')?.classList.add('error');
        valid = false;
      }

      if (!valid) {
        e.preventDefault();
        return;
      }

      const submitButton = form.querySelector('button[type="submit"]');

      const clearSubmitError = () => {
        const errEl = form.querySelector('#form-submit-error');
        if (errEl) errEl.style.display = 'none';
      };
      const showSubmitError = (message) => {
        let errEl = form.querySelector('#form-submit-error');
        if (!errEl) {
          errEl = document.createElement('div');
          errEl.id = 'form-submit-error';
          errEl.className = 'form-submit-error';
          errEl.setAttribute('role', 'alert');
          submitButton.parentNode.insertBefore(errEl, submitButton.nextSibling);
        }
        errEl.textContent = message;
        errEl.style.display = 'block';
      };
      const showFormSuccess = () => {
        const modalContent = form.closest('.modal');
        if (!modalContent?.closest('.modal-overlay')?.classList.contains('active')) return;
        const formSuccess = modalContent ? modalContent.querySelector('#form-success') : null;
        if (!formSuccess) {
          console.error('[Vizier] Elemento #form-success nao encontrado no DOM do modal.');
          showSubmitError(tr('modal.erroInterno', 'Erro interno ao exibir confirmacao. Tente novamente.'));
          return;
        }
        formSuccess.style.display = 'block';
        form.style.display = 'none';
        const modalTitle = modalContent.querySelector('#modal-title');
        const modalSubtitle = modalContent.querySelector('#modal-subtitle');
        if (modalTitle) modalTitle.style.display = 'none';
        if (modalSubtitle) modalSubtitle.style.display = 'none';
      };

      clearSubmitError();

      if (hcaptchaFailed) {
        showSubmitError(tr('modal.erroEnvio', 'Não foi possível enviar agora. Verifique sua conexão e tente novamente.'));
        return;
      }

      const captchaToken = form.querySelector('textarea[name="h-captcha-response"]')?.value?.trim();
      if (!captchaToken) {
        form.querySelector('#hcaptcha-widget')?.closest('.form-group')?.classList.add('error');
        showSubmitError(tr('modal.captchaErro', 'Confirme que você não é um robô.'));
        return;
      }

      const consentAt = form.querySelector('#consent-at');
      if (consentAt) consentAt.value = new Date().toISOString();
      const formData = new FormData(form);

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = tr('modal.enviando', 'Enviando...');
        submitButton.classList.add('loading');
      }

      const timeoutSignal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(20000) : undefined;
      fetch(WEB3FORMS_ENDPOINT, {
        method: 'POST',
        headers: { 'Accept': 'application/json' },
        body: formData,
        signal: timeoutSignal
      })
        .then(async (response) => {
          const data = await response.json().catch(() => ({}));
          if (!response.ok || !data.success) {
            throw new Error(data.message || `HTTP ${response.status}`);
          }
          showFormSuccess();
        })
        .catch((error) => {
          if (typeof window.hcaptcha !== 'undefined' && hcaptchaWidgetId !== null) window.hcaptcha.reset(hcaptchaWidgetId);
          console.error('[Vizier] Falha no envio:', error);
          showSubmitError(tr('modal.erroEnvio', 'Nao foi possivel enviar agora. Verifique sua conexao e tente novamente.'));
        })
        .finally(() => {
          if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = tr('modal.enviar', 'Enviar Solicitação');
            submitButton.classList.remove('loading');
          }
        });
    });
  };

  /* ---------- LGPD ---------- */
  const initLGPD = () => {
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem('vizier_cookie_consent') || 'null'); } catch (e) { /* modo privado */ }
    if (stored && stored.version === CONSENT_VERSION) return;

    const banner = document.createElement('div');
    banner.className = 'cookie-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Aviso de privacidade');
    banner.setAttribute('aria-live', 'polite');
    banner.setAttribute('aria-atomic', 'true');
    banner.innerHTML = `
      <div class="cookie-content container">
        <p><span data-i18n="cookie.texto">Usamos armazenamento local essencial para lembrar seu idioma e registrar este aviso, além de cookies de segurança da Cloudflare e do hCaptcha. Não usamos cookies de análise, publicidade ou rastreamento.</span> <a href="/pages/politica-de-privacidade#cookies" data-i18n="cookie.politica">Política de Privacidade</a></p>
        <div class="cookie-buttons">
          <button type="button" class="btn btn-sm btn-primary" id="cookie-accept" data-i18n="cookie.entendi">Entendi</button>
        </div>
      </div>
    `;
    document.body.appendChild(banner);

    setTimeout(() => banner.classList.add('active'), 1000);

    banner.querySelector('#cookie-accept')?.addEventListener('click', () => {
      try {
        localStorage.setItem('vizier_cookie_consent', JSON.stringify({
          version: CONSENT_VERSION,
          acceptedAt: new Date().toISOString()
        }));
      } catch (e) { /* modo privado */ }
      banner.classList.remove('active');
      setTimeout(() => banner.remove(), 400);
    });
  };

  /* ---------- Ano do rodape ---------- */
  const initYear = () => {
    const year = String(new Date().getFullYear());
    $$('[data-year]').forEach((el) => { el.textContent = year; });
  };

  /* ---------- Floating WhatsApp ---------- */
  const initFloatingWhatsApp = () => {
    if ($('.whatsapp-float')) return;
    const btn = document.createElement('a');
    btn.href = `https://api.whatsapp.com/send?phone=${CONFIG.whatsapp}&text=Olá! Vim pelo site e gostaria de um orçamento.${CONFIG.utm}`;
    btn.target = '_blank';
    btn.rel = 'noopener noreferrer';
    btn.className = 'whatsapp-float';
    btn.setAttribute('aria-label', 'Falar no WhatsApp');
    btn.setAttribute('data-i18n-aria-label', 'common.falarWhatsapp');
    btn.dataset.waMsg = 'wa.orcamento';
    btn.innerHTML = `
      <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
      </svg>
    `;
    document.body.appendChild(btn);
  };

  /* ---------- Init ---------- */
  const initAll = () => {
    initNavigation();
    initScrollAnimations();
    initAccordion();
    initModal();
    initFormHandler();
    initYear();
    initLGPD();
    initFloatingWhatsApp();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
