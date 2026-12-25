// Web3Forms uses public form credentials and handles CAPTCHA verification.
// Enable hCaptcha for this form in the Web3Forms dashboard.
const FORM_ENDPOINT = 'https://api.web3forms.com/submit';
const WEB3FORMS_ACCESS_KEY = 'f0a9f107-0f1b-4c09-a097-e6df0eabeed2';
const HCAPTCHA_SITE_KEY = '50b2fe65-b00b-4b9e-ad62-3ba471098be2';

const menu = document.querySelector('.menu');
const header = menu.closest('header');
function setMenu(open) {
  header.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.textContent = open ? 'Close' : 'Menu';
}
menu.addEventListener('click', () => setMenu(!header.classList.contains('open')));
header.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('art-arrived');
      reveal.unobserve(entry.target);
    }
  }, { threshold: 0.28 });
  document.querySelectorAll('.site-art').forEach(art => reveal.observe(art));
}

const form = document.querySelector('#inquiry');
if (form) {
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('.status');
  const liveInquiry = location.protocol === 'https:';
  const captchaBlock = document.createElement('div');
  captchaBlock.className = 'inquiry-verification';
  captchaBlock.tabIndex = -1;
  captchaBlock.setAttribute('role', 'group');
  captchaBlock.setAttribute('aria-label', 'Spam verification');
  button.before(captchaBlock);

  let captchaWidget;
  if (liveInquiry) {
    captchaBlock.textContent = 'Loading spam verification…';
    const sdk = document.createElement('script');
    window.loadRuvantCaptcha = () => {
      captchaBlock.textContent = '';
      captchaWidget = window.hcaptcha.render(captchaBlock, {
        sitekey: HCAPTCHA_SITE_KEY,
        size: 'compact',
        callback: () => { status.textContent = ''; },
        'expired-callback': () => {
          status.textContent = 'Verification expired. Please complete it again.';
        },
        'error-callback': () => {
          status.textContent = 'Verification is unavailable. Refresh the page to try again.';
        }
      });
    };
    sdk.src = 'https://js.hcaptcha.com/1/api.js?onload=loadRuvantCaptcha&render=explicit';
    sdk.async = true;
    sdk.addEventListener('error', () => {
      captchaBlock.textContent = 'Spam verification could not load. Refresh the page to try again.';
    });
    document.head.append(sdk);
  } else {
    captchaBlock.textContent = 'Preview mode. Inquiries are not sent and spam verification is not connected.';
    button.textContent = 'Preview Inquiry';
  }
  const pkg = form.elements.package;
  const today = new Date();
  form.elements.launch.min = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');

  const mark = () => pkg.classList.toggle('on', !!pkg.value);
  const choose = name => { if ([...pkg.options].some(o => o.value === name)) { pkg.value = name; check(pkg); mark(); } };

  const message = el => {
    const v = el.value.trim();
    if (el.required && !v) return el.dataset.empty;
    if (el.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter an email address like name@business.com.';
    if (el.type === 'tel' && v && v.replace(/\D/g, '').length < 10) return 'Enter a phone number with at least 10 digits.';
    if (el.name === 'website' && v && !/^(https?:\/\/)?[^\s.]+\.[^\s]{2,}$/.test(v)) return 'Enter a web address like yourbusiness.com, or leave this blank.';
    if (el.type === 'date' && (el.validity.badInput || (v && v < el.min))) return 'Choose a date from today onward.';
    return '';
  };
  const check = el => {
    const m = message(el);
    document.getElementById(el.id + '-error').textContent = m;
    el.setAttribute('aria-invalid', !!m);
    return !m;
  };
  const fields = [...form.querySelectorAll('input:not([type="hidden"]),select,textarea')]
    .filter(el => document.getElementById(el.id + '-error'));
  fields.forEach(el => {
    el.addEventListener('blur', () => { if (el.value) check(el); });
    el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') check(el); });
  });
  pkg.addEventListener('change', mark);

  // Package buttons fill in the form, on this page or from another page.
  choose(new URLSearchParams(location.search).get('package'));
  document.querySelectorAll('[data-package]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    choose(a.dataset.package);
    form.scrollIntoView();
    form.elements.name.focus({ preventScroll: true });
  }));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const bad = fields.filter(el => !check(el));
    if (bad.length) { bad[0].focus(); return; }
    if (button.disabled) return;
    status.textContent = '';
    if (liveInquiry) {
      if (captchaWidget === undefined || !window.hcaptcha.getResponse(captchaWidget)) {
        status.textContent = captchaWidget === undefined
          ? 'Spam verification is unavailable. Refresh the page to try again.'
          : 'Complete the spam verification before sending your inquiry.';
        captchaBlock.focus();
        return;
      }
      const data = new FormData(form);
      data.set('h-captcha-response', window.hcaptcha.getResponse(captchaWidget));
      data.set('access_key', WEB3FORMS_ACCESS_KEY);
      data.set('subject', 'New Ruvant project inquiry');
      button.disabled = true;
      try {
        const r = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { Accept: 'application/json' }, body: data });
        const result = await r.json();
        if (!r.ok || result.success !== true) throw new Error('Submission rejected');
      } catch {
        status.textContent = 'Your inquiry was not sent. Check your connection and try again, or email us directly.';
        button.disabled = false;
        window.hcaptcha.reset(captchaWidget);
        return;
      }
      location.assign('thank-you.html');
      return;
    }
    const done = document.getElementById('confirmation');
    done.querySelector('.who').textContent = form.elements.name.value.trim().split(/\s+/)[0];
    done.querySelector('.preview').textContent = 'Preview complete. Your inquiry was not sent.';
    for (const paragraph of done.querySelectorAll('p:not(.preview)')) paragraph.hidden = true;
    form.hidden = true;
    done.hidden = false;
    done.focus();
  });
}
