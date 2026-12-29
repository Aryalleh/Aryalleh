(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const started = Date.now();
  // Page language is fixed at build time: / = Persian, /en/ = English.
  const lang = document.documentElement.lang === 'en' ? 'en' : 'fa';
  let step = 1;

  const T = {
    fa: {
      next: 'ادامه', submit: 'ارسال سفارش', sending: 'در حال ارسال…',
      title: 'عنوان باید حداقل ۳ حرف باشد.', desc: 'توضیح پروژه باید حداقل ۲۰ حرف باشد.',
      name: 'نام را وارد کنید.', email: 'ایمیل معتبر وارد کنید.',
      consent: 'برای ارسال، موافقت با پردازش اطلاعات لازم است.', tooFast: 'لطفاً چند ثانیه صبر کنید و دوباره ارسال کنید.',
      rate: 'تعداد درخواست‌ها زیاد است. چند دقیقه دیگر دوباره تلاش کنید.', generic: 'ارسال ناموفق بود. لطفاً دوباره تلاش کنید یا با ما تماس بگیرید.',
      budgets: [['', 'مشخص نیست'], ['0-20000000', 'کمتر از ۲۰ میلیون تومان'], ['20000000-100000000', '۲۰ تا ۱۰۰ میلیون تومان'], ['100000000-300000000', '۱۰۰ تا ۳۰۰ میلیون تومان'], ['300000000-', 'بیش از ۳۰۰ میلیون تومان']],
      budgetsEur: [['', 'مشخص نیست'], ['0-500', 'کمتر از ۵۰۰ €'], ['500-2000', '۵۰۰ تا ۲٬۰۰۰ €'], ['2000-5000', '۲٬۰۰۰ تا ۵٬۰۰۰ €'], ['5000-', 'بیش از ۵٬۰۰۰ €']],
    },
    en: {
      next: 'Continue', submit: 'Submit order', sending: 'Sending…',
      title: 'Title needs at least 3 characters.', desc: 'Description needs at least 20 characters.',
      name: 'Please enter your name.', email: 'Please enter a valid email.',
      consent: 'Please agree to data processing to send the request.', tooFast: 'Please wait a few seconds and submit again.',
      rate: 'Too many requests. Please try again in a few minutes.', generic: 'Sending failed. Please try again or contact us directly.',
      budgets: [['', 'Not sure'], ['0-20000000', 'Under 20M Toman'], ['20000000-100000000', '20M – 100M Toman'], ['100000000-300000000', '100M – 300M Toman'], ['300000000-', '300M+ Toman']],
      budgetsEur: [['', 'Not sure'], ['0-500', 'Under €500'], ['500-2000', '€500 – 2,000'], ['2000-5000', '€2,000 – 5,000'], ['5000-', '€5,000+']],
    },
  };
  const t = (k) => T[lang][k];

  const form = $('#orderForm');
  if (!form) return;

  // Budget options follow the chosen currency.
  function fillBudgets() {
    const sel = $('#f_budget');
    const prev = sel.value;
    sel.innerHTML = '';
    (form.currency.value === 'EUR' ? t('budgetsEur') : t('budgets')).forEach(([v, label]) => sel.add(new Option(label, v)));
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  }
  $$('input[name="currency"]').forEach((r) => r.addEventListener('change', fillBudgets));

  function show() {
    $$('.step').forEach((s) => s.classList.toggle('hidden', Number(s.dataset.step) !== step));
    $$('#stepper .stp').forEach((s, i) => {
      if (i + 1 === step) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current');
      s.toggleAttribute('data-done', i + 1 < step);
    });
    $('#back').classList.toggle('invisible', step === 1);
    $('#nextTxt').textContent = step === 3 ? t('submit') : t('next');
  }
  function err(msg) {
    const e = $('#formError');
    e.textContent = msg || '';
    e.classList.toggle('hidden', !msg);
  }
  function validate(s) {
    const v = (n) => (form[n].value || '').trim();
    if (s === 2) {
      if (v('title').length < 3) return [t('title'), form.title];
      if (v('description').length < 20) return [t('desc'), form.description];
    }
    if (s === 3) {
      if (v('client_name').length < 2) return [t('name'), form.client_name];
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('client_email'))) return [t('email'), form.client_email];
      if (!form.consent.checked) return [t('consent'), form.consent];
    }
    return null;
  }

  $('#back').addEventListener('click', () => { if (step > 1) { step--; err(''); show(); } });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const bad = validate(step);
    if (bad) { err(bad[0]); bad[1].focus(); return; }
    err('');
    if (step < 3) {
      step++; show();
      const f = $(`.step[data-step="${step}"] input:not([type=radio]), .step[data-step="${step}"] textarea`);
      if (f) f.focus();
      return;
    }

    const [bmin, bmax] = (form.budget.value || '-').split('-');
    const body = {
      service_type: form.service_type.value,
      title: form.title.value.trim(),
      description: form.description.value.trim(),
      currency: form.currency.value,
      budget_min: bmin ? Number(bmin) : undefined,
      budget_max: bmax ? Number(bmax) : undefined,
      deadline: form.deadline.value || '',
      links: form.links.value.trim() || undefined,
      client_name: form.client_name.value.trim(),
      client_company: form.client_company.value.trim() || undefined,
      client_email: form.client_email.value.trim(),
      client_phone: form.client_phone.value.trim() || undefined,
      language: form.language.value,
      consent: true,
      website: form.website.value,
      elapsed_ms: Date.now() - started,
    };
    const btn = $('#next');
    btn.disabled = true; $('#nextTxt').textContent = t('sending');
    try {
      const res = await fetch('/api/public/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-UI-Lang': lang },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.ok) {
        form.classList.add('hidden');
        $('#orderNumber').textContent = data.data.order_number;
        $('#success').classList.remove('hidden');
        $('#order').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const msg = data && data.error && (data.error.message || '');
      if (res.status === 429) err(t('rate'));
      else if (/too fast/i.test(msg)) err(t('tooFast'));
      else err(msg || t('generic'));
    } catch (_) {
      err(t('generic'));
    } finally {
      btn.disabled = false; show();
    }
  });

  fillBudgets();
  show();
})();
