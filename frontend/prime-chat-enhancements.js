(()=> {
  'use strict';

  const normalize = value => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const stopWords = new Set([
    'a','al','algo','algun','alguna','algunas','algunos','ante','con','como',
    'cual','cuando','cuanto','de','del','desde','donde','el','ella','ellas',
    'ellos','en','es','esa','ese','eso','esta','este','esto','la','las','le',
    'les','lo','los','me','mi','mis','muy','o','para','por','puedo','pueden',
    'que','se','si','sobre','su','sus','te','tu','tus','un','una','unas',
    'unos','y','yo','quiero','quisiera','necesito','saber','estan','esta'
  ]);

  const aliases = new Map([
    ['precio','cotizar'],['precios','cotizar'],['cuesta','cotizar'],['cuestan','cotizar'],
    ['costo','cotizar'],['costos','cotizar'],['valor','cotizar'],['valores','cotizar'],
    ['presupuesto','cotizar'],['cotizacion','cotizar'],['cotizaciones','cotizar'],
    ['cotiza','cotizar'],['cotizar','cotizar'],
    ['donde','ubicacion'],['queda','ubicacion'],['quedan','ubicacion'],
    ['ubicado','ubicacion'],['ubicados','ubicacion'],['ubicada','ubicacion'],
    ['ubicadas','ubicacion'],['direccion','ubicacion'],['direcciones','ubicacion'],
    ['localizacion','ubicacion'],['llegar','ubicacion'],['mapa','ubicacion'],
    ['horario','horario'],['horarios','horario'],['abren','horario'],
    ['abierto','horario'],['abiertos','horario'],['atienden','horario'],
    ['stock','disponibilidad'],['existencia','disponibilidad'],
    ['disponible','disponibilidad'],['disponibilidad','disponibilidad'],
    ['envio','envio'],['envios','envio'],['entrega','envio'],['entregas','envio'],
    ['despacho','envio'],['transporte','envio']
  ]);

  const tokens = value => [...new Set(normalize(value)
    .split(' ')
    .filter(word => word.length > 1 && !stopWords.has(word))
    .map(word => aliases.get(word) || word))];

  function oneEditApart(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else { i++; j++; }
    }
    if (i < a.length || j < b.length) edits++;
    return edits <= 1;
  }

  window.MP_matchFaq = (faq, query) => {
    const q = normalize(query);
    if (!q) return null;
    const list = Array.isArray(faq) ? faq.filter(item => item && item.question && item.answer) : [];
    const exact = list.find(item => normalize(item.question) === q);
    if (exact) return exact;

    const queryTokens = tokens(q);
    if (!queryTokens.length) return null;

    let best = null;
    let bestScore = 0;
    for (const item of list) {
      const question = normalize(item.question);
      const faqTokens = tokens([item.question, ...(Array.isArray(item.keywords) ? item.keywords : [])].join(' '));
      if (!faqTokens.length) continue;
      const matched = queryTokens.filter(token => faqTokens.some(candidate => oneEditApart(token, candidate))).length;
      const coverage = matched / queryTokens.length;
      const precision = matched / Math.min(queryTokens.length, faqTokens.length);
      const phrase = q.length >= 5 && (question.includes(q) || q.includes(question)) ? 1 : 0;
      const score = Math.max(coverage * .72 + precision * .28, phrase * .94);
      if (score > bestScore) { bestScore = score; best = item; }
    }
    return bestScore >= .5 ? best : null;
  };

  function addLog(role, text) {
    const value = String(text || '').trim();
    if (!value) return;
    if (!Array.isArray(window.MP_CHAT_LOG)) window.MP_CHAT_LOG = [];
    window.MP_CHAT_LOG.push({ role, text: value.slice(0, 2000), at: new Date().toISOString() });
    window.MP_CHAT_LOG = window.MP_CHAT_LOG.slice(-40);
  }

  function bindPrimeChat() {
    const box = document.getElementById('mp-chat');
    if (!box || box.dataset.mpPrimeEnhanced === 'true') return;
    const config = window.MPI_CMS_ACTIVE || window.MPI_CMS_DEFAULTS || {};
    const chatbot = config.chatbot || {};
    const faq = Array.isArray(chatbot.faq) ? chatbot.faq : [];
    const response = box.querySelector('#mp-chat-answer');
    const ask = box.querySelector('input[aria-label="Tu pregunta"]');
    const search = [...box.querySelectorAll(':scope > button')]
      .find(button => button.textContent.trim() === 'Consultar');
    const form = box.querySelector('form');
    const teamQuestion = form?.querySelector('textarea[name="question"]');

    box.dataset.mpPrimeEnhanced = 'true';
    if (response) {
      response.setAttribute('role', 'status');
      response.setAttribute('aria-live', 'polite');
      response.setAttribute('aria-atomic', 'true');
    }

    const fallbackText = String(chatbot.fallback || 'No encontré una respuesta en las preguntas frecuentes. Puedes enviar tu consulta al equipo.').trim();
    const fallbackNode = [...box.querySelectorAll(':scope > p')]
      .find(node => node.textContent.trim() === fallbackText);
    fallbackNode?.remove();

    if (ask) {
      ask.type = 'search';
      ask.maxLength = 240;
      ask.autocomplete = 'off';
      ask.setAttribute('enterkeyhint', 'search');
      ask.setAttribute('aria-describedby', 'mp-chat-answer');
    }

    const quickButtons = [...box.querySelectorAll(':scope > button')]
      .filter(button => button !== search && !button.classList.contains('mp-chat-close'));
    quickButtons.forEach(button => {
      button.addEventListener('click', () => {
        const question = button.textContent.trim();
        const item = faq.find(entry => normalize(entry.question) === normalize(question));
        if (item) {
          addLog('user', question);
          addLog('assistant', item.answer);
        }
      });
    });

    const searchNow = () => {
      const question = ask?.value.trim() || '';
      if (!question) {
        if (response) response.textContent = 'Escribe una pregunta para buscar en las preguntas frecuentes.';
        ask?.focus();
        return;
      }
      addLog('user', question);
      const match = window.MP_matchFaq(faq, question);
      if (match) {
        const answer = String(match.answer || '').trim();
        if (response) response.textContent = answer;
        addLog('assistant', answer);
        return;
      }
      if (response) response.textContent = fallbackText;
      if (teamQuestion) {
        if (!teamQuestion.value.trim()) teamQuestion.value = question;
        teamQuestion.focus({ preventScroll: true });
        teamQuestion.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      addLog('assistant', fallbackText);
    };

    if (search) {
      search.type = 'button';
      search.setAttribute('aria-label', 'Consultar preguntas frecuentes');
      search.onclick = searchNow;
    }
    if (ask) {
      ask.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          searchNow();
        }
      });
    }

    if (form && typeof form.onsubmit === 'function') {
      const originalSubmit = form.onsubmit;
      form.onsubmit = function(event) {
        if (teamQuestion?.value.trim()) addLog('user', teamQuestion.value);
        return originalSubmit.call(this, event);
      };
    }
  }

  window.addEventListener('mp:assistant-mounted', bindPrimeChat);
  window.addEventListener('DOMContentLoaded', bindPrimeChat, { once: true });
  window.addEventListener('mpi:cms-updated', () => {
    document.getElementById('mp-chat')?.removeAttribute('data-mp-prime-enhanced');
    requestAnimationFrame(bindPrimeChat);
  });
})();