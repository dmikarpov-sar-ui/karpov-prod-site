(function () {
  const QUIZ_INTAKE_URL = 'https://script.google.com/macros/s/AKfycbyQJ8IwEZovfZQjeA4BCibVESKQpTgjDiZAU8yXAS_WV8MQ-GYxDrtE4y9c4xGSOZ9E/exec';
  const quizState = {
    step: 1, selectedFormat: '', link: '', geo: '', roleKey: '', roleLabel: '',
    revenueKey: '', revenueLabel: '', name: '', contact: ''
  };

  function sendQuizPayload(payload) {
    const bodyText = JSON.stringify(payload);
    const attempt = function () {
      return fetch(QUIZ_INTAKE_URL, {
        method: 'POST',
        mode: 'cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: bodyText,
        keepalive: true
      }).then(function (resp) {
        return resp.json().catch(function () { return { ok: resp.ok }; });
      });
    };
    return attempt().catch(function () {
      return new Promise(function (resolve) {
        setTimeout(function () {
          attempt().then(resolve).catch(function () {
            try {
              if (navigator.sendBeacon) {
                const blob = new Blob([bodyText], { type: 'text/plain;charset=utf-8' });
                navigator.sendBeacon(QUIZ_INTAKE_URL, blob);
              }
            } catch (e) {}
            resolve({ ok: false, fallback: 'beacon' });
          });
        }, 900);
      });
    });
  }

  function showError(msg) {
    const el = document.getElementById('quiz-error');
    if (!el) return;
    el.textContent = msg || '';
    el.classList.toggle('show', Boolean(msg));
  }

  function goStep(stepNum) {
    showError('');
    quizState.step = stepNum;
    ['q-step-1', 'q-step-2', 'q-step-3', 'q-step-4', 'q-step-5', 'q-result'].forEach(function (id) {
      const node = document.getElementById(id);
      if (node) node.classList.remove('active');
    });
    const nextEl = document.getElementById('q-step-' + stepNum);
    if (nextEl) nextEl.classList.add('active');
    const isShort = (quizState.roleKey === 'self' || quizState.roleKey === 'partner') && stepNum === 5;
    const total = isShort ? 4 : 5;
    const disp = isShort ? 4 : stepNum;
    const pct = isShort ? 90 : Math.min(stepNum * 20, 95);
    document.getElementById('quiz-step-label').textContent = 'Шаг ' + disp + ' из ' + total;
    document.getElementById('quiz-step-percent').textContent = pct + '%';
    document.getElementById('quiz-progress').style.width = pct + '%';
  }

  window.scrollToArticleQuiz = function () {
    const el = document.getElementById('article-quiz');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(function () {
      const inp = document.getElementById('q-link');
      if (inp && quizState.step === 1) inp.focus({ preventScroll: true });
    }, 450);
  };

  window.nextFromStep1 = function () {
    const val = (document.getElementById('q-link').value || '').trim();
    if (!val) {
      showError('Укажите ссылку на профиль, сайт или просто напишите нишу и город.');
      return;
    }
    quizState.link = val;
    if (window.kpGoal) window.kpGoal('quiz_start');
    goStep(2);
  };

  window.pickGeo = function (label) {
    quizState.geo = label;
    if (window.kpGoal) window.kpGoal('quiz_step_2', {geo: label});
    goStep(3);
  };

  window.pickRole = function (key, label) {
    quizState.roleKey = key;
    quizState.roleLabel = label;
    if (window.kpGoal) window.kpGoal('quiz_step_3', {role: key});
    if (key === 'self' || key === 'partner') {
      quizState.revenueKey = 'skipped';
      quizState.revenueLabel = 'Пропущен';
      goStep(5);
    } else {
      goStep(4);
    }
  };

  window.pickRevenue = function (key, label) {
    quizState.revenueKey = key;
    quizState.revenueLabel = label;
    if (window.kpGoal) window.kpGoal('quiz_step_4', {revenue: key});
    goStep(5);
  };

  window.backFromStep5 = function () {
    goStep((quizState.roleKey === 'self' || quizState.roleKey === 'partner') ? 3 : 4);
  };

  window.goStep = goStep;

  window.submitQuiz = function () {
    const name = (document.getElementById('q-name').value || '').trim();
    const contact = (document.getElementById('q-contact').value || '').trim();
    const consent = document.getElementById('q-consent').checked;
    if (!name || !contact) { showError('Заполните имя и контакт для отправки 3 слайдов.'); return; }
    if (!consent) { showError('Поставьте галочку согласия на обработку данных.'); return; }
    showError('');
    quizState.name = name;
    quizState.contact = contact;

    let route = 'ab';
    if (quizState.roleKey === 'partner') route = 'partner';
    else if (quizState.roleKey === 'self' || quizState.revenueKey === 'under300') route = 'c';

    const grade = route === 'partner' ? 'PARTNER' : (route === 'c' ? 'C' : (quizState.revenueKey === 'over1m' ? 'A' : 'B'));
    const leadId = 'sq_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    const payload = {
      lead_id: leadId,
      route: route,
      grade: grade,
      role_key: quizState.roleKey,
      revenue_key: quizState.revenueKey,
      source_page: window.location.pathname,
      utm: window.location.search,
      referrer: document.referrer || '',
      selected_format: quizState.selectedFormat,
      link: quizState.link,
      geo: quizState.geo,
      role: quizState.roleLabel,
      revenue: quizState.revenueLabel,
      name: quizState.name,
      contact: quizState.contact,
      consent_152fz: true,
      is_test: name.indexOf('[ТЕСТ САЙТА]') !== -1
    };

    window.__lastQuizPayload = payload;
    window.__lastQuizRedirectTarget = '';
    window.__lastQuizPromise = sendQuizPayload(payload);
    if (window.kpGoal) {
      window.kpGoal(
        route === 'ab' ? 'quiz_submit_ab' : (route === 'c' ? 'quiz_route_c' : 'quiz_route_partner'),
        {grade: grade}
      );
    }

    ['q-step-1', 'q-step-2', 'q-step-3', 'q-step-4', 'q-step-5'].forEach(function (id) {
      const node = document.getElementById(id);
      if (node) node.classList.remove('active');
    });
    document.getElementById('q-result').classList.add('active');
    document.getElementById('quiz-step-label').textContent = 'Готово';
    document.getElementById('quiz-step-percent').textContent = '100%';
    document.getElementById('quiz-progress').style.width = '100%';

    const badge = document.getElementById('q-result-badge');
    const title = document.getElementById('q-result-title');
    const text = document.getElementById('q-result-text');
    const btn = document.getElementById('q-result-btn');

    if (route === 'ab') {
      badge.textContent = 'Принято в работу';
      title.textContent = 'Ссылку получили!';
      text.textContent = 'В течение рабочего дня пришлём 3 слайда разбора в Telegram и предложим время на 10-15 мин онлайн Тест-драйв. Пока ждёте, заберите бесплатную PDF-памятку в боте.';
      btn.textContent = 'Забрать PDF-памятку в @karpov_razbor_bot';
      btn.href = 'https://t.me/karpov_razbor_bot?start=site_ab';
    } else if (route === 'c') {
      const botUrl = 'https://t.me/karpov_razbor_bot?start=site_c';
      badge.textContent = 'Быстрый старт';
      title.textContent = 'Открываем Telegram-бот';
      text.textContent = 'Сейчас автоматически откроем нашего бота в Telegram: там сразу скачаете бесплатную PDF-памятку и увидите спецпредложение на 10 готовых сценариев Reels под вашу нишу. Если бот не открылся сам, нажмите кнопку ниже.';
      btn.textContent = 'Открыть @karpov_razbor_bot';
      btn.href = botUrl;
      window.__lastQuizRedirectTarget = botUrl;
      setTimeout(function () {
        if (!window.__disableAutoRedirectForTest) {
          window.location.assign(botUrl);
        }
      }, 1100);
    } else {
      badge.textContent = 'Партнёрка 15%';
      title.textContent = 'Условия партнёрки ждут в Telegram';
      text.textContent = 'В боте сразу откроются условия выплаты 15% с первого оплаченного месяца клиента и прямой контакт Дмитрия.';
      btn.textContent = 'Открыть условия 15% в боте';
      btn.href = 'https://t.me/karpov_razbor_bot?start=site_partner';
    }
  };
})();
