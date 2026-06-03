(function () {
  'use strict';

  /* ============================================================
     FLUJOS DE CONVERSACIÓN
     ============================================================ */
  var FLOWS = {

    buscar: {
      area:  'Buscar inmueble',
      emoji: '🏠',
      intro: 'Claro. Voy a hacerte algunas preguntas.',
      steps: [
        { key: 'tipo',         label: 'Tipo de propiedad', question: '"¿Qué tipo de propiedad estás buscando?"' },
        { key: 'zona',         label: 'Ubicación',          question: '"¿En qué zona o barrio lo buscas?"' },
        { key: 'presupuesto',  label: 'Presupuesto',        question: '"¿Cuál es tu presupuesto aproximado?"' },
        { key: 'habitaciones', label: 'Habitaciones',       question: '"¿Cuántas habitaciones necesitas?"' }
      ],
      confirm: function (d) {
        return 'Perfecto. Registré tu búsqueda de ' + (d.tipo || 'inmueble') +
               ' en ' + (d.zona || 'la zona indicada') +
               ' con presupuesto de ' + (d.presupuesto || 'no especificado') +
               '. Un asesor te contactará pronto.';
      }
    },

    publicar: {
      area:  'Publicar inmueble',
      emoji: '📋',
      intro: 'Perfecto. Voy a registrar tu inmueble.',
      steps: [
        { key: 'nombre',     label: 'Nombre',           question: '"¿Cuál es tu nombre completo?"' },
        { key: 'direccion',  label: 'Dirección',         question: '"¿Cuál es la dirección del inmueble?"' },
        { key: 'tipo',       label: 'Tipo de inmueble',  question: '"¿Qué tipo de inmueble deseas publicar?"' },
        { key: 'referencia', label: 'Nos conociste por', question: '"¿Cómo conociste nuestra inmobiliaria?"' }
      ],
      confirm: function () {
        return 'Tu solicitud fue registrada. Un asesor revisará la información y se comunicará contigo pronto.';
      }
    },

    mantenimiento: {
      area:  'Mantenimiento',
      emoji: '🔧',
      intro: 'Entiendo. Voy a registrar el caso.',
      steps: [
        { key: 'nombre',      label: 'Nombre',               question: '"¿Cuál es tu nombre completo?"' },
        { key: 'cedula',      label: 'Número de cédula',     question: '"¿Cuál es tu número de cédula?"' },
        { key: 'direccion',   label: 'Dirección',            question: '"¿Cuál es la dirección del inmueble?"' },
        { key: 'descripcion', label: 'Descripción del daño', question: '"Describe brevemente el daño o problema."' }
      ],
      confirm: function () {
        return 'Registré tu solicitud de mantenimiento. El equipo técnico se comunicará contigo.';
      }
    },

    contable: {
      area:  'Asesoría contable',
      emoji: '📊',
      intro: 'Claro. Voy a registrar tu consulta.',
      steps: [
        { key: 'nombre',      label: 'Nombre',           question: '"¿Cuál es tu nombre completo?"' },
        { key: 'cedula',      label: 'Número de cédula', question: '"¿Cuál es tu número de cédula?"' },
        { key: 'descripcion', label: 'Consulta',         question: '"¿Puedes describir brevemente tu consulta contable?"' }
      ],
      confirm: function () {
        return 'Tu solicitud contable fue registrada. Un asesor se comunicará contigo.';
      }
    },

    juridica: {
      area:  'Asesoría jurídica',
      emoji: '⚖️',
      intro: 'Entiendo. Voy a registrar tu solicitud.',
      steps: [
        { key: 'nombre',      label: 'Nombre',            question: '"¿Cuál es tu nombre completo?"' },
        { key: 'cedula',      label: 'Número de cédula',  question: '"¿Cuál es tu número de cédula?"' },
        { key: 'descripcion', label: 'Consulta jurídica', question: '"¿Puedes describir brevemente tu consulta jurídica?"' }
      ],
      confirm: function () {
        return 'Tu solicitud jurídica fue registrada. Un asesor del área legal te contactará.';
      }
    }
  };

  /* ============================================================
     DETECCIÓN DE PALABRAS CLAVE
     ============================================================ */
  var KEYWORDS = {
    publicar:      ['vender', 'publicar', 'poner en venta', 'poner en arriendo mi',
                    'arrendar mi', 'mi inmueble', 'mi apartamento', 'mi casa', 'mi local'],
    buscar:        ['buscar', 'comprar', 'arriendo', 'arrendar', 'alquilar',
                    'quiero un apartamento', 'quiero una casa', 'busco', 'necesito un', 'necesito una'],
    mantenimiento: ['daño', 'arreglo', 'fuga', 'mantenimiento', 'gotea', 'roto',
                    'averia', 'avería', 'dañado', 'reparacion', 'reparación',
                    'filtra', 'filtracion', 'filtración', 'problema con el', 'tengo un problema'],
    contable:      ['factura', 'impuesto', 'declaracion', 'declaración', 'contable',
                    'contabilidad', 'tributaria', 'tributario', 'renta', 'iva'],
    juridica:      ['contrato', 'clausula', 'cláusula', 'abogado', 'legal',
                    'juridica', 'jurídica', 'juridico', 'jurídico', 'demanda', 'litigio']
  };

  function normalize(str) {
    return str.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function detectArea(text) {
    var t = normalize(text);
    var areas = ['publicar', 'buscar', 'mantenimiento', 'contable', 'juridica'];
    for (var i = 0; i < areas.length; i++) {
      var keys = KEYWORDS[areas[i]];
      for (var j = 0; j < keys.length; j++) {
        if (t.indexOf(normalize(keys[j])) !== -1) return areas[i];
      }
    }
    return null;
  }

  /* ============================================================
     ESTADO
     ============================================================ */
  var state = {
    flow:           null,
    step:           -1,
    data:           {},
    fallbackCount:  0,
    isListening:    false,
    isSpeaking:     false,
    lastTranscript: '',
    textMode:       false,
    autoSubmitTimer: null
  };

  /* ============================================================
     RECONOCIMIENTO DE VOZ — UNA SOLA INSTANCIA
     Crear aquí para que el navegador pida permiso una sola vez.
     ============================================================ */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null;
  var abortIntentional = false; // distingue abort voluntario de fin natural

  if (SR) {
    rec = new SR();
    rec.lang            = 'es-CO';
    rec.continuous      = false;  // se detiene solo cuando el usuario para de hablar
    rec.interimResults  = true;   // muestra palabras en tiempo real
    rec.maxAlternatives = 1;

    rec.onstart = function () {
      state.isListening    = true;
      state.lastTranscript = '';
      setListenStatus('Escuchando...');
      setInputValue('');
      setMicActive(true);
    };

    // Escribe en tiempo real lo que el usuario habla
    rec.onresult = function (event) {
      var interim  = '';
      var finalTxt = '';
      for (var i = event.resultIndex; i < event.results.length; i++) {
        var t = event.results[i][0].transcript;
        if (event.results[i].isFinal) { finalTxt += t; }
        else                          { interim  += t; }
      }
      var display = finalTxt || interim;
      setInputValue(display);
      if (finalTxt) state.lastTranscript = finalTxt;
    };

    rec.onend = function () {
      state.isListening = false;
      setMicActive(false);

      // Si el abort fue intencional (cambio de pantalla, etc.) no procesar nada
      if (abortIntentional) {
        abortIntentional = false;
        return;
      }

      var text = state.lastTranscript.trim();
      if (text) {
        // Dejar el texto visible 700 ms para que el usuario lo vea, luego enviar
        setListenStatus('Procesando...');
        cancelAutoSubmit();
        state.autoSubmitTimer = setTimeout(function () {
          processUserInput(text);
        }, 700);
      } else {
        setListenStatus('No escuché nada. Toca el micrófono o escribe abajo.');
      }
    };

    rec.onerror = function (event) {
      state.isListening = false;
      setMicActive(false);

      // 'aborted' lo maneja onend con el flag — no hacer nada aquí
      if (event.error === 'aborted') return;

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        state.textMode = true;
        setListenStatus('Permiso de micrófono denegado. Escribe tu respuesta abajo.');
        hideMicButton();
        return;
      }

      var msgs = {
        'no-speech':     'No escuché nada. Toca el micrófono o escribe abajo.',
        'network':       'Error de red. Escribe tu respuesta abajo.',
        'audio-capture': 'No se encontró micrófono. Escribe tu respuesta.'
      };
      setListenStatus(msgs[event.error] || 'Problema con el micrófono. Escribe tu respuesta.');
    };
  }

  /* ============================================================
     SÍNTESIS DE VOZ
     ============================================================ */
  var bestVoice = null;

  function loadVoices() {
    if (!window.speechSynthesis) return;
    var voices = window.speechSynthesis.getVoices();
    bestVoice = null;
    for (var i = 0; i < voices.length; i++) {
      if (voices[i].lang === 'es-CO') { bestVoice = voices[i]; break; }
    }
    if (!bestVoice) {
      for (var j = 0; j < voices.length; j++) {
        if (voices[j].lang.indexOf('es') === 0) { bestVoice = voices[j]; break; }
      }
    }
  }

  if (window.speechSynthesis) {
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  function speak(text) {
    return new Promise(function (resolve) {
      if (!window.speechSynthesis) { resolve(); return; }
      window.speechSynthesis.cancel();

      var utterance    = new SpeechSynthesisUtterance(text);
      utterance.lang   = 'es-CO';
      utterance.rate   = 0.92;
      utterance.pitch  = 1;
      utterance.volume = 1;
      if (bestVoice) utterance.voice = bestVoice;

      state.isSpeaking = true;
      setListenStatus('El asistente habla...');

      var timeout = setTimeout(resolve, 30000);
      var done = function () {
        clearTimeout(timeout);
        state.isSpeaking = false;
        resolve();
      };
      utterance.onend   = done;
      utterance.onerror = done;

      window.speechSynthesis.speak(utterance);
    });
  }

  /* ============================================================
     CONTROL DEL MICRÓFONO
     ============================================================ */
  function startListening() {
    if (state.textMode || !rec) {
      setListenStatus('Escribe tu respuesta en el campo de texto.');
      focusTextInput();
      return;
    }

    if (state.isListening) return; // ya escuchando

    cancelAutoSubmit();
    setInputValue('');
    showMicButton();
    setListenStatus('Preparando micrófono...');

    // Delay necesario: el navegador necesita tiempo entre sesiones de reconocimiento
    setTimeout(function () {
      try {
        abortIntentional = false; // reset antes de iniciar
        rec.start();
      } catch (e) {
        if (e.name !== 'InvalidStateError') {
          setListenStatus('No se pudo iniciar el micrófono. Escribe tu respuesta.');
        }
      }
    }, 250);
  }

  function stopListening(intentional) {
    if (!rec) return;
    abortIntentional = !!intentional;
    try {
      if (intentional) { rec.abort(); }
      else             { rec.stop();  }
    } catch (e) {}
  }

  function cancelAutoSubmit() {
    if (state.autoSubmitTimer) {
      clearTimeout(state.autoSubmitTimer);
      state.autoSubmitTimer = null;
    }
  }

  /* ============================================================
     HELPERS DE UI
     ============================================================ */
  function showScreen(name) {
    ['welcome', 'listening', 'confirm', 'fallback'].forEach(function (s) {
      var el = document.getElementById('screen-' + s);
      if (el) el.style.display = (s === name) ? 'flex' : 'none';
    });
  }

  function setListenStatus(text) {
    var el = document.getElementById('listen-status');
    if (el) el.textContent = text;
  }

  function setQuestion(text) {
    var el = document.getElementById('current-question');
    if (el) el.textContent = text;
  }

  function setInputValue(text) {
    var el = document.getElementById('text-input');
    if (!el) return;
    el.value = text;
    var sendBtn = document.getElementById('btn-send');
    if (sendBtn) sendBtn.style.display = text.trim() ? 'flex' : 'none';
  }

  function focusTextInput() {
    var el = document.getElementById('text-input');
    if (el) setTimeout(function () { el.focus(); }, 150);
  }

  function showMicButton() {
    var btn = document.getElementById('btn-mic-toggle');
    if (btn) btn.style.display = 'flex';
  }

  function hideMicButton() {
    var btn = document.getElementById('btn-mic-toggle');
    if (btn) btn.style.display = 'none';
  }

  function setMicActive(active) {
    var btn = document.getElementById('btn-mic-toggle');
    if (!btn) return;
    if (active) { btn.classList.add('listening'); }
    else        { btn.classList.remove('listening'); }
  }

  function showSummaryTable() {
    var flow  = FLOWS[state.flow];
    var table = document.getElementById('summary-table');
    if (!table || !flow) return;

    var html = '<div class="summary-row"><span class="summary-label">Servicio</span>' +
               '<span class="summary-value">' + flow.emoji + ' ' + flow.area + '</span></div>';

    flow.steps.forEach(function (s) {
      if (state.data[s.key]) {
        html += '<div class="summary-row"><span class="summary-label">' + s.label + '</span>' +
                '<span class="summary-value">' + escapeHtml(state.data[s.key]) + '</span></div>';
      }
    });

    table.innerHTML = html;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ============================================================
     LÓGICA PRINCIPAL
     ============================================================ */
  function startConversation() {
    if (state.isSpeaking) return;

    state.textMode      = !rec;
    state.flow          = null;
    state.step          = -1;
    state.data          = {};
    state.fallbackCount = 0;

    showScreen('listening');
    setInputValue('');
    setQuestion('"¿En qué puedo ayudarte hoy?"');
    if (!state.textMode) showMicButton();

    speak('Hola, soy Llave. ¿En qué puedo ayudarte hoy?').then(startListening);
  }

  function processUserInput(text) {
    cancelAutoSubmit();
    setInputValue('');

    if (state.step === -1) {
      var area = detectArea(text);
      if (area) { startFlow(area); }
      else      { state.fallbackCount++; showFallback(); }
    } else {
      if (!state.flow) return;
      var stepDef = FLOWS[state.flow].steps[state.step];
      state.data[stepDef.key] = text;

      var nextStep = state.step + 1;
      var flow     = FLOWS[state.flow];

      if (nextStep < flow.steps.length) {
        state.step = nextStep;
        var nextQ  = flow.steps[nextStep].question;
        setQuestion(nextQ);
        speak(nextQ.replace(/"/g, '')).then(startListening);
      } else {
        finishFlow();
      }
    }
  }

  function startFlow(areaKey) {
    state.flow  = areaKey;
    state.step  = 0;
    state.data  = {};

    var flow   = FLOWS[areaKey];
    var firstQ = flow.steps[0].question;

    showScreen('listening');
    setInputValue('');
    setQuestion(firstQ);
    if (!state.textMode) showMicButton();

    speak(flow.intro + ' ' + firstQ.replace(/"/g, '')).then(startListening);
  }

  function finishFlow() {
    var confirmText = FLOWS[state.flow].confirm(state.data);
    showSummaryTable();

    var descEl = document.getElementById('all-done-desc');
    if (descEl) descEl.textContent = confirmText;

    showScreen('confirm');
    speak(confirmText);
  }

  function showFallback() {
    var msgEl = document.getElementById('fallback-message');
    var msg;

    if (state.fallbackCount >= 2) {
      msg = 'Sigo sin poder entenderte, pero no te preocupes. Selecciona una categoría o conéctate con un agente.';
    } else {
      msg = 'No logré captar bien tu solicitud, pero no te preocupes, estoy aquí para ayudarte.';
    }

    if (msgEl) msgEl.textContent = msg;
    showScreen('fallback');
    speak(msg.replace('Sigo sin poder entenderte, pero no te preocupes. ', 'Sigo sin comprender. '));
  }

  /* ============================================================
     FUNCIONES PÚBLICAS
     ============================================================ */
  window.startConversation = startConversation;

  window.exploreWithoutVoice = function () {
    stopListening(true);
    state.textMode      = true;
    state.flow          = null;
    state.step          = -1;
    state.data          = {};
    state.fallbackCount = 0;

    showScreen('listening');
    setInputValue('');
    setQuestion('"¿En qué puedo ayudarte hoy?"');
    setListenStatus('Escribe tu consulta abajo');
    hideMicButton();
    focusTextInput();
  };

  window.closeListening = function () {
    cancelAutoSubmit();
    stopListening(true);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    state.isListening = false;
    state.isSpeaking  = false;
    showScreen('welcome');
  };

  window.selectArea = function (areaKey) {
    cancelAutoSubmit();
    stopListening(true);
    state.fallbackCount = 0;
    startFlow(areaKey);
  };

  window.contactAdvisor = function () {
    cancelAutoSubmit();
    stopListening(true);
    if (window.speechSynthesis) window.speechSynthesis.cancel();

    var msg = 'Voy a comunicarte con un asesor. En breve te contactaremos. ¡Gracias por usar Llave!';
    var descEl = document.getElementById('all-done-desc');
    if (descEl) descEl.textContent = msg;

    var table = document.getElementById('summary-table');
    if (table) {
      table.innerHTML = '<div class="summary-row"><span class="summary-label">Estado</span>' +
                        '<span class="summary-value">Conectando con agente...</span></div>';
    }

    showScreen('confirm');
    speak('Voy a comunicarte con un asesor. En breve te contactaremos. Gracias por usar Llave.');
  };

  window.confirmSearch = function () {
    cancelAutoSubmit();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    stopListening(true);
    state.flow          = null;
    state.step          = -1;
    state.data          = {};
    state.fallbackCount = 0;
    state.isListening   = false;
    state.isSpeaking    = false;
    showScreen('welcome');
  };

  window.editPreferences = function () {
    if (!state.flow) { showScreen('welcome'); return; }
    state.step = 0;
    state.data = {};
    var flow   = FLOWS[state.flow];
    var firstQ = flow.steps[0].question;

    showScreen('listening');
    setInputValue('');
    setQuestion(firstQ);
    if (!state.textMode) showMicButton();

    speak('Claro, volvamos a empezar. ' + firstQ.replace(/"/g, '')).then(startListening);
  };

  window.retryListening = function () {
    cancelAutoSubmit();
    stopListening(true);
    state.flow          = null;
    state.step          = -1;
    state.fallbackCount = 0;

    showScreen('listening');
    setInputValue('');
    setQuestion('"¿En qué puedo ayudarte?"');
    if (!state.textMode) showMicButton();

    speak('Cuéntame, ¿en qué puedo ayudarte?').then(startListening);
  };

  /* ── Botón micrófono manual (toque para hablar de nuevo) ── */
  window.toggleMic = function () {
    if (state.isSpeaking) return;
    if (state.isListening) {
      stopListening(false); // detener y procesar
    } else {
      cancelAutoSubmit();
      setInputValue('');
      startListening();
    }
  };

  /* ── Handlers del campo de texto ── */
  window.onTextInput = function () {
    var el = document.getElementById('text-input');
    var sendBtn = document.getElementById('btn-send');
    if (!el || !sendBtn) return;
    // Si el usuario empieza a escribir, cancelar auto-envío por voz
    if (el.value.trim()) {
      cancelAutoSubmit();
      sendBtn.style.display = 'flex';
    } else {
      sendBtn.style.display = 'none';
    }
  };

  window.handleTextKeydown = function (event) {
    if (event.key === 'Enter') { event.preventDefault(); window.submitTextInput(); }
  };

  window.submitTextInput = function () {
    var el = document.getElementById('text-input');
    if (!el) return;
    var text = el.value.trim();
    if (!text) return;
    cancelAutoSubmit();
    stopListening(true);
    processUserInput(text);
  };

})();
