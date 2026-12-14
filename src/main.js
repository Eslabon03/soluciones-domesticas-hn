import './style.css';
import {
  AGENCY_WHATSAPP,
  isSupabaseConfigured,
  detectBackend,
  fetchCandidates,
  saveCandidate,
  toggleCandidateVerification,
  fetchEmployers,
  saveEmployer,
  uploadFileToStorage
} from './db.js';

let candidates = [];
let employers = [];

// Candidate Wizard State
let currentCandStep = 1;
let candPhoneDigits = '';
let mediaRecorder = null;
let audioChunks = [];
let recordedAudioBlob = null;
let recordedAudioPreviewUrl = null;
let candPhotoFile = null;
let candDniFile = null;
let isRecording = false;
let studioPhotoImg = null;

const stepPrompts = {
  1: 'Paso uno. Toca todos los dibujos de lo que sabes hacer en una casa: cocinar, limpiar, lavar y planchar, cuidar niños, abuelitos o mascotas.',
  2: 'Paso dos. Toca la ciudad donde quieres trabajar: San Pedro Sula, Choloma, Tegucigalpa o todo Honduras.',
  3: 'Paso tres. Escoge si puedes dormir en la casa o ir y venir cada día. Abajo toca cuánto esperas ganar al mes.',
  4: 'Último paso. Toca el micrófono rojo para grabar tu voz diciendo tu nombre. Si tienes tu identidad a la mano, tómale una foto. Luego marca tu celular y presiona enviar.'
};

// ==================== HELPERS ====================
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3200);
}

function speakText(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'es-HN';
  utter.rate = 0.92;
  const btn = document.getElementById('main-speaker-btn');
  utter.onstart = () => btn?.classList.add('speaking');
  utter.onend = () => btn?.classList.remove('speaking');
  utter.onerror = () => btn?.classList.remove('speaking');
  window.speechSynthesis.speak(utter);
}

function switchMode(mode) {
  document.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-' + mode)?.classList.add('active');
  document.querySelectorAll('.view-section').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + mode)?.classList.add('active');
  if (mode === 'agency') renderAgency();
  if (mode === 'employer') renderEmployerMatches();
  if (mode === 'flyer') renderStudioFlyer();
}

function goCandStep(step) {
  currentCandStep = step;
  document.querySelectorAll('.cand-step').forEach(el => el.classList.remove('active'));
  document.getElementById('cand-step-' + step).classList.add('active');
  for (let i = 1; i <= 4; i++) {
    const dot = document.getElementById('dot-' + i);
    dot.classList.remove('active', 'done');
    if (i < step) dot.classList.add('done');
    if (i === step) dot.classList.add('active');
  }
}

function renderPhone() {
  const disp = document.getElementById('cand-phone-display');
  if (!candPhoneDigits) {
    disp.textContent = '____-____';
    return;
  }
  const p1 = candPhoneDigits.slice(0, 4).padEnd(4, '_');
  const p2 = candPhoneDigits.slice(4, 8).padEnd(4, '_');
  disp.textContent = `${p1}-${p2}`;
}

// ==================== CANDIDATE EVENTS ====================
function setupCandidateModule() {
  document.getElementById('main-speaker-btn').addEventListener('click', () => {
    speakText(stepPrompts[currentCandStep]);
  });

  document.querySelectorAll('.mini-speak[data-speak]').forEach(btn => {
    btn.addEventListener('click', () => speakText(btn.dataset.speak));
  });

  document.querySelectorAll('.step-dot').forEach(dot => {
    dot.addEventListener('click', () => goCandStep(Number(dot.dataset.step)));
  });

  document.querySelectorAll('[data-next]').forEach(btn => {
    btn.addEventListener('click', () => goCandStep(Number(btn.dataset.next)));
  });

  document.querySelectorAll('#cand-skills-grid .draw-option').forEach(opt => {
    opt.addEventListener('click', () => {
      opt.classList.toggle('selected');
      if (opt.classList.contains('selected')) speakText(opt.dataset.val);
    });
  });

  ['cand-city-grid', 'cand-mode-grid', 'cand-pay-grid'].forEach(gridId => {
    document.querySelectorAll(`#${gridId} .draw-option`).forEach(opt => {
      opt.addEventListener('click', () => {
        document.querySelectorAll(`#${gridId} .draw-option`).forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        speakText(opt.dataset.val);
      });
    });
  });

  // Photo & DNI inputs
  document.getElementById('cand-photo-file').addEventListener('change', e => {
    const f = e.target.files[0];
    if (f) {
      candPhotoFile = f;
      document.getElementById('lbl-cand-photo').classList.add('done');
      document.getElementById('txt-cand-photo').textContent = '✓ Foto lista';
    }
  });

  document.getElementById('cand-dni-file').addEventListener('change', e => {
    const f = e.target.files[0];
    if (f) {
      candDniFile = f;
      document.getElementById('lbl-cand-dni').classList.add('done');
      document.getElementById('txt-cand-dni').textContent = '✓ DNI listo';
    }
  });

  // Keypad
  document.querySelectorAll('#cand-keypad [data-digit]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (candPhoneDigits.length < 8) {
        candPhoneDigits += btn.dataset.digit;
        renderPhone();
      }
    });
  });
  document.getElementById('key-clear').addEventListener('click', () => {
    candPhoneDigits = '';
    renderPhone();
  });
  document.getElementById('key-back').addEventListener('click', () => {
    candPhoneDigits = candPhoneDigits.slice(0, -1);
    renderPhone();
  });

  // Voice recording
  document.getElementById('record-voice-btn').addEventListener('click', async () => {
    const btn = document.getElementById('record-voice-btn');
    const status = document.getElementById('rec-status');
    if (!isRecording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];
        mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
        mediaRecorder.onstop = () => {
          recordedAudioBlob = new Blob(audioChunks, { type: 'audio/webm' });
          recordedAudioPreviewUrl = URL.createObjectURL(recordedAudioBlob);
          const preview = document.getElementById('cand-audio-preview');
          preview.src = recordedAudioPreviewUrl;
          document.getElementById('rec-playback').style.display = 'block';
          stream.getTracks().forEach(t => t.stop());
        };
        mediaRecorder.start();
        isRecording = true;
        btn.classList.add('recording');
        status.textContent = '🔴 Grabando... Toca de nuevo cuando termines';
      } catch {
        status.textContent = '✅ Nota de voz simulada lista (micrófono bloqueado)';
        showToast('Nota de voz lista');
      }
    } else {
      if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
      isRecording = false;
      btn.classList.remove('recording');
      status.textContent = '✅ ¡Voz grabada! Puedes escucharla abajo';
    }
  });

  // Submit Candidate
  document.getElementById('btn-submit-cand').addEventListener('click', async () => {
    const skills = Array.from(document.querySelectorAll('#cand-skills-grid .draw-option.selected')).map(el => el.dataset.val);
    if (skills.length === 0) {
      speakText('Por favor toca al menos un dibujo de lo que sabes hacer.');
      goCandStep(1);
      return showToast('Selecciona al menos un dibujo en el Paso 1');
    }
    if (candPhoneDigits.length < 8) {
      speakText('Por favor marca los ocho números de tu teléfono.');
      return showToast('Ingresa los 8 dígitos de tu celular');
    }

    const submitBtn = document.getElementById('btn-submit-cand');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Guardando...';

    const [photoUrl, dniUrl, audioUrl] = await Promise.all([
      uploadFileToStorage(candPhotoFile, 'fotos'),
      uploadFileToStorage(candDniFile, 'dni'),
      uploadFileToStorage(recordedAudioBlob, 'audios')
    ]);

    const newCand = {
      name: document.getElementById('cand-name-opt').value.trim() || 'Candidata por Voz #' + (candidates.length + 1),
      city: document.querySelector('#cand-city-grid .draw-option.selected')?.dataset.val || 'San Pedro Sula',
      skills,
      mode: document.querySelector('#cand-mode-grid .draw-option.selected')?.dataset.val || 'Dormida adentro',
      pay: document.querySelector('#cand-pay-grid .draw-option.selected')?.dataset.val || 'L. 8,000 - 9,500',
      phone: candPhoneDigits.slice(0, 4) + '-' + candPhoneDigits.slice(4, 8),
      voice_note_text: 'Registro completado con audio y dibujos.',
      audio_url: audioUrl,
      photo_url: photoUrl,
      dni_photo_url: dniUrl,
      reference_contact: document.getElementById('cand-ref-opt').value.trim() || null,
      has_antecedentes: false,
      is_verified: Boolean(dniUrl)
    };

    const saved = await saveCandidate(newCand);
    candidates = [saved, ...candidates];
    updateCounts();

    speakText('¡Muy bien! Tus datos ya fueron enviados. Pronto te llamaremos por WhatsApp.');
    showToast('✅ ¡Registro enviado con éxito!');

    // Reset
    candPhoneDigits = '';
    candPhotoFile = null;
    candDniFile = null;
    recordedAudioBlob = null;
    renderPhone();
    document.getElementById('cand-name-opt').value = '';
    document.getElementById('cand-ref-opt').value = '';
    document.getElementById('lbl-cand-photo').classList.remove('done');
    document.getElementById('txt-cand-photo').textContent = 'Foto de tu Rostro (Opcional)';
    document.getElementById('lbl-cand-dni').classList.remove('done');
    document.getElementById('txt-cand-dni').textContent = 'Foto de Identidad DNI (Opcional)';
    submitBtn.disabled = false;
    submitBtn.textContent = '✅ Enviar mis datos';
    goCandStep(1);
  });
}

// ==================== EMPLOYER MODULE ====================
function getSelectedChips(containerId) {
  return Array.from(document.querySelectorAll(`#${containerId} .chip-toggle.selected`)).map(b => b.textContent.trim());
}

function calcMatch(cand, empCity, empTasks, empMode, reqVerified) {
  let score = 35;
  if (cand.city === empCity || cand.city === 'Todo Honduras' || empCity === 'Todo Honduras') score += 25;
  if (cand.mode === empMode) score += 15;
  const matched = empTasks.filter(t => (cand.skills || []).includes(t));
  if (empTasks.length > 0) score += Math.round((matched.length / empTasks.length) * 15);
  if (reqVerified && cand.is_verified) score += 9;
  return Math.min(99, score);
}

function renderEmployerMatches(customEmp = null) {
  const empCity = customEmp ? customEmp.city : document.getElementById('emp-city').value;
  const empTasks = customEmp ? customEmp.tasks : getSelectedChips('emp-tasks-chips');
  const empMode = customEmp ? customEmp.mode : document.getElementById('emp-mode').value;
  const reqVerified = customEmp ? customEmp.require_verified : document.getElementById('emp-req-verified').checked;

  const sorted = [...candidates]
    .map(c => ({ ...c, match: calcMatch(c, empCity, empTasks, empMode, reqVerified) }))
    .sort((a, b) => b.match - a.match);

  const container = document.getElementById('employer-matches-list');
  container.innerHTML = sorted.map(c => {
    const firstName = (c.name || 'Candidata').split(' ')[0];
    const reqMsg = encodeURIComponent(`Hola Soluciones Domésticas y más, me interesa solicitar entrevista con ${firstName} (${c.city}, ${c.mode}, Match ${c.match}%).`);
    return `
    <div style="border:1px solid var(--border); border-radius:14px; padding:14px; background:var(--bg);">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <strong style="font-family:'Nunito',sans-serif; font-size:1.05rem;">
          ${firstName} ${c.is_verified ? '🛡️ Verificada' : ''}
        </strong>
        <span class="badge-match">${c.match}% Match</span>
      </div>
      <div style="font-size:0.82rem; color:var(--text-muted); margin-bottom:8px;">
        📍 ${c.city} · ${c.mode} · <strong>${c.pay}</strong>
      </div>
      <div class="skill-pills" style="margin-bottom:10px;">
        ${(c.skills || []).map(s => `<span class="skill-pill">${s}</span>`).join('')}
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="mini-speak emp-speak-btn" data-txt="${(c.voice_note_text || '').replace(/"/g, '')}">🔊 Escuchar Voz</button>
        <a class="wa-btn" href="https://wa.me/${AGENCY_WHATSAPP}?text=${reqMsg}" target="_blank" rel="noopener">💬 Pedir Entrevista</a>
      </div>
    </div>
  `;
  }).join('');

  container.querySelectorAll('.emp-speak-btn').forEach(btn => {
    btn.addEventListener('click', () => speakText(btn.dataset.txt));
  });
}

function setupEmployerModule() {
  document.querySelectorAll('#emp-household-chips .chip-toggle, #emp-tasks-chips .chip-toggle').forEach(btn => {
    btn.addEventListener('click', () => btn.classList.toggle('selected'));
  });

  document.getElementById('emp-salary').addEventListener('input', e => {
    document.getElementById('emp-salary-label').textContent = 'L. ' + Number(e.target.value).toLocaleString('en-US');
  });

  document.getElementById('employer-form').addEventListener('submit', async e => {
    e.preventDefault();
    const tasks = getSelectedChips('emp-tasks-chips');
    if (tasks.length === 0) return showToast('Selecciona al menos una tarea requerida');

    const newEmp = {
      name: document.getElementById('emp-name').value.trim(),
      phone: document.getElementById('emp-phone').value.trim(),
      city: document.getElementById('emp-city').value,
      colonia: document.getElementById('emp-colonia').value.trim(),
      house_type: document.getElementById('emp-house-type').value,
      rooms: document.getElementById('emp-rooms').value,
      people: Number(document.getElementById('emp-people').value),
      household: getSelectedChips('emp-household-chips'),
      tasks,
      mode: document.getElementById('emp-mode').value,
      salary: Number(document.getElementById('emp-salary').value),
      require_verified: document.getElementById('emp-req-verified').checked,
      notes: document.getElementById('emp-notes').value.trim()
    };

    const saved = await saveEmployer(newEmp);
    employers = [saved, ...employers];
    renderEmployerMatches(saved);
    showToast('✅ Solicitud guardada. Revisa las candidatas compatibles.');
  });
}

// ==================== AGENCY PANEL ====================
function renderAgency() {
  const filterCity = document.getElementById('agency-city-filter').value;
  const filteredCands = filterCity === 'ALL'
    ? candidates
    : candidates.filter(c => c.city === filterCity || c.city === 'Todo Honduras');

  const verifiedCount = candidates.filter(c => c.is_verified).length;
  document.getElementById('agency-stats-bar').innerHTML = `
    <span class="badge-city" style="padding:8px 14px; font-size:0.88rem;">👩‍🍳 Total Candidatas: <strong>${candidates.length}</strong></span>
    <span class="badge-match" style="padding:8px 14px; font-size:0.88rem;">🛡️ Verificadas: <strong>${verifiedCount}</strong></span>
    <span class="badge-city" style="padding:8px 14px; font-size:0.88rem; background:var(--accent-light); color:var(--accent);">🏠 Familias Activas: <strong>${employers.length}</strong></span>
  `;

  const candGrid = document.getElementById('agency-candidates-grid');
  candGrid.innerHTML = filteredCands.map(c => {
    const waMsg = encodeURIComponent(`Hola ${c.name}, te escribimos de Soluciones Domésticas y más (${c.city}) por una oportunidad de trabajo.`);
    const hasRealDni = c.dni_photo_url && c.dni_photo_url !== 'demo-dni';
    return `
    <div class="profile-card">
      <div class="profile-top">
        <div style="display:flex; align-items:center; gap:12px;">
          <div class="avatar-circle">
            ${c.photo_url ? `<img src="${c.photo_url}" alt="${c.name}" />` : c.name.charAt(0)}
          </div>
          <div>
            <h4 style="font-family:'Nunito',sans-serif; font-weight:900; font-size:1.05rem;">${c.name}</h4>
            <span style="font-size:0.8rem; color:var(--text-muted);">📱 ${c.phone}</span>
          </div>
        </div>
        <span class="badge-city">${c.city}</span>
      </div>

      <div class="verify-row">
        ${hasRealDni
          ? `<button type="button" class="verify-badge ok view-dni-btn" data-name="${c.name}" data-src="${c.dni_photo_url}">🪪 Ver DNI</button>`
          : `<span class="verify-badge ${c.dni_photo_url ? 'ok' : ''}">${c.dni_photo_url ? '✓ DNI Adjunto' : '○ Sin DNI'}</span>`
        }
        <button type="button" class="verify-badge toggle-ant ${c.has_antecedentes ? 'ok' : ''}" data-id="${c.id}" data-val="${!c.has_antecedentes}">
          ${c.has_antecedentes ? '✓ Antecedentes OK' : '+ Marcar Antecedentes'}
        </button>
        <button type="button" class="verify-badge toggle-ver ${c.is_verified ? 'ok' : ''}" data-id="${c.id}" data-val="${!c.is_verified}">
          ${c.is_verified ? '🛡️ Verificada' : '○ Verificar'}
        </button>
      </div>

      <div style="font-size:0.88rem; font-weight:700; color:var(--primary);">
        ${c.mode} · Pretensión: ${c.pay}
      </div>
      ${c.reference_contact ? `<div style="font-size:0.8rem; color:var(--text-muted);">📞 Ref: ${c.reference_contact}</div>` : ''}

      <div class="skill-pills">
        ${(c.skills || []).map(s => `<span class="skill-pill">✓ ${s}</span>`).join('')}
      </div>

      ${c.audio_url
        ? `<audio controls src="${c.audio_url}" style="width:100%; height:36px;"></audio>`
        : `<button class="mini-speak ag-speak" style="justify-content:center;" data-txt="${(c.voice_note_text || '').replace(/"/g, '')}">🔊 Escuchar Presentación</button>`
      }

      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <a class="wa-btn" style="flex:1;" href="https://wa.me/504${(c.phone || '').replace(/\D/g, '')}?text=${waMsg}" target="_blank" rel="noopener">
          💬 WhatsApp
        </a>
        <button type="button" class="mini-speak ag-flyer" data-id="${c.id}" style="flex:1; justify-content:center; border-color:var(--primary); color:var(--primary); background:var(--primary-light);">
          🖼️ Ficha WhatsApp
        </button>
      </div>
    </div>
  `;
  }).join('');

  candGrid.querySelectorAll('.ag-speak').forEach(b => b.addEventListener('click', () => speakText(b.dataset.txt)));
  candGrid.querySelectorAll('.ag-flyer').forEach(b => b.addEventListener('click', () => openFlyerFromCandidate(b.dataset.id)));
  candGrid.querySelectorAll('.view-dni-btn').forEach(b => b.addEventListener('click', () => {
    document.getElementById('dni-modal-title').textContent = 'DNI de ' + b.dataset.name;
    document.getElementById('dni-modal-img').src = b.dataset.src;
    document.getElementById('dni-modal').style.display = 'flex';
  }));
  candGrid.querySelectorAll('.toggle-ant').forEach(b => b.addEventListener('click', async () => {
    candidates = await toggleCandidateVerification(b.dataset.id, 'has_antecedentes', b.dataset.val === 'true');
    renderAgency();
  }));
  candGrid.querySelectorAll('.toggle-ver').forEach(b => b.addEventListener('click', async () => {
    candidates = await toggleCandidateVerification(b.dataset.id, 'is_verified', b.dataset.val === 'true');
    renderAgency();
  }));

  document.getElementById('agency-employers-grid').innerHTML = employers.map(e => {
    const empMsg = encodeURIComponent(`Hola ${e.name}, le saludamos de Soluciones Domésticas y más. Tenemos candidatas verificadas disponibles para su hogar en ${e.colonia}, ${e.city}.`);
    return `
    <div class="profile-card">
      <div class="profile-top">
        <div>
          <h4 style="font-family:'Nunito',sans-serif; font-weight:900; font-size:1.05rem;">${e.name}</h4>
          <span style="font-size:0.82rem; color:var(--text-muted);">📍 ${e.city} (${e.colonia})</span>
        </div>
        <span class="badge-match">L. ${Number(e.salary).toLocaleString('en-US')}/mes</span>
      </div>
      <div style="font-size:0.85rem;">
        <strong>Vivienda:</strong> ${e.house_type}, ${e.rooms}, ${e.people} personas
        ${(e.household || []).length ? ' · ' + e.household.join(', ') : ''}
      </div>
      <div style="font-size:0.85rem; font-weight:700; color:var(--primary);">Modalidad: ${e.mode}</div>
      <div class="skill-pills">
        ${(e.tasks || []).map(t => `<span class="skill-pill">${t}</span>`).join('')}
      </div>
      ${e.notes ? `<p style="font-size:0.82rem; color:var(--text-muted); font-style:italic;">"${e.notes}"</p>` : ''}
      <a class="wa-btn" href="https://wa.me/504${(e.phone || '').replace(/\D/g, '')}?text=${empMsg}" target="_blank" rel="noopener">
        💬 Contactar Familia (${e.phone})
      </a>
    </div>
  `;
  }).join('');
}

// ==================== FLYER STUDIO ====================
function openFlyerFromCandidate(candId) {
  const c = candidates.find(x => x.id === candId);
  if (!c) return;
  document.getElementById('fl-name').value = c.name;
  document.getElementById('fl-mode').value = c.mode;
  document.getElementById('fl-city').value = c.city;
  document.getElementById('fl-exp').value = (c.skills || []).join('\n');
  document.getElementById('fl-avail').value = 'DISPONIBILIDAD INMEDIATA · ' + c.pay;
  document.getElementById('fl-phone').value = '+' + AGENCY_WHATSAPP.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1 $2-$3');
  if (c.photo_url) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { studioPhotoImg = img; renderStudioFlyer(); };
    img.src = c.photo_url;
  }
  switchMode('flyer');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let currY = y;
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    if (ctx.measureText(testLine).width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, currY);
      line = words[n] + ' ';
      currY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line.trim()) ctx.fillText(line.trim(), x, currY);
  return currY + lineHeight;
}

function renderStudioFlyer() {
  const canvas = document.getElementById('studio-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 540, H = 920;
  canvas.width = W;
  canvas.height = H;

  const name = document.getElementById('fl-name').value || 'Nombre Candidata';
  const badge = document.getElementById('fl-badge').value || 'Perfil recomendado';
  const mode = document.getElementById('fl-mode').value || 'Dormida Adentro';
  const city = document.getElementById('fl-city').value || 'San Pedro Sula';
  const expLines = (document.getElementById('fl-exp').value || '').split('\n').map(s => s.trim()).filter(Boolean);
  const avail = document.getElementById('fl-avail').value || 'DISPONIBILIDAD INMEDIATA';
  const phone = document.getElementById('fl-phone').value || '+504 9963-2082';

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0D3B86';
  ctx.fillRect(0, 0, W, 132);
  ctx.fillStyle = '#D81B60';
  ctx.fillRect(0, 132, W, 8);

  const logoImg = document.getElementById('app-logo-img');
  if (logoImg && logoImg.complete) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(68, 66, 44, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logoImg, 24, 22, 88, 88);
    ctx.restore();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 24px Nunito, sans-serif';
  ctx.fillText('Soluciones Domésticas y más', 126, 62);
  ctx.fillStyle = '#FCD34D';
  ctx.font = 'bold 16px Nunito, sans-serif';
  ctx.fillText('🛡️ Garantía 30 días • Personal Verificado', 126, 92);

  ctx.fillStyle = '#D81B60';
  roundRect(ctx, 28, 162, 230, 34, 17);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 15px Nunito, sans-serif';
  ctx.fillText('★  ' + badge, 46, 184);

  ctx.fillStyle = '#0D3B86';
  ctx.font = '900 36px Nunito, sans-serif';
  let nextY = wrapCanvasText(ctx, name, 28, 238, 245, 40);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 16px Plus Jakarta Sans, sans-serif';
  ctx.fillText('Disponible para:', 28, nextY + 12);
  ctx.fillStyle = '#0D3B86';
  ctx.font = '900 21px Nunito, sans-serif';
  ctx.fillText('🏠 ' + mode, 28, nextY + 38);

  ctx.fillStyle = '#0D3B86';
  roundRect(ctx, 28, nextY + 56, 235, 58, 12);
  ctx.fillStyle = '#FCD34D';
  ctx.font = 'bold 13px Nunito, sans-serif';
  ctx.fillText('📍 Disponible en:', 44, nextY + 78);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 19px Nunito, sans-serif';
  ctx.fillText(city, 44, nextY + 102);

  const px = 280, py = 205, pw = 232, ph = 290;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(px + 18, py);
  ctx.arcTo(px + pw, py, px + pw, py + ph, 18);
  ctx.arcTo(px + pw, py + ph, px, py + ph, 18);
  ctx.arcTo(px, py + ph, px, py, 18);
  ctx.arcTo(px, py, px + pw, py, 18);
  ctx.closePath();
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  ctx.clip();

  if (studioPhotoImg) {
    const imgRatio = studioPhotoImg.width / studioPhotoImg.height;
    const boxRatio = pw / ph;
    let dw, dh, dx, dy;
    if (imgRatio > boxRatio) {
      dh = ph; dw = ph * imgRatio; dx = px - (dw - pw) / 2; dy = py;
    } else {
      dw = pw; dh = pw / imgRatio; dx = px; dy = py - (dh - ph) / 2;
    }
    ctx.drawImage(studioPhotoImg, dx, dy, dw, dh);
  } else {
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 18px Nunito, sans-serif';
    ctx.fillText('📷 Sube una foto', px + 42, py + 145);
  }
  ctx.restore();

  ctx.strokeStyle = '#D81B60';
  ctx.lineWidth = 4;
  ctx.strokeRect(px, py, pw, ph);

  const expY = Math.max(nextY + 134, py + ph + 24);
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, 28, expY, 484, 210, 16);
  ctx.strokeStyle = '#E2DBD0';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, expY, 484, 210);

  ctx.fillStyle = '#1E293B';
  ctx.font = '900 22px Nunito, sans-serif';
  ctx.fillText('Experiencia en:', 48, expY + 36);

  ctx.fillStyle = '#0D3B86';
  ctx.font = 'bold 18px Plus Jakarta Sans, sans-serif';
  let ey = expY + 70;
  expLines.slice(0, 4).forEach(line => {
    ey = wrapCanvasText(ctx, '• ' + line, 48, ey, 444, 24) + 6;
  });

  const avY = expY + 226;
  ctx.fillStyle = '#FEF3C7';
  roundRect(ctx, 28, avY, 484, 44, 12);
  ctx.fillStyle = '#92400E';
  ctx.font = '900 17px Nunito, sans-serif';
  ctx.fillText('⚡ ' + avail, 48, avY + 28);

  const waY = avY + 58;
  ctx.fillStyle = '#16A34A';
  roundRect(ctx, 28, waY, 484, 56, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 24px Nunito, sans-serif';
  ctx.fillText('💬  ' + phone, 155, waY + 36);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 16px Nunito, sans-serif';
  ctx.fillText('🛡️ Confiable     ·     👤 Responsable     ·     🏠 Comprometida', 52, waY + 86);
}

function setupFlyerStudio() {
  document.getElementById('flyer-photo-input').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    document.getElementById('flyer-photo-name').textContent = file.name;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => { studioPhotoImg = img; renderStudioFlyer(); };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  ['fl-name', 'fl-badge', 'fl-mode', 'fl-city', 'fl-exp', 'fl-avail', 'fl-phone'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderStudioFlyer);
  });

  document.getElementById('btn-download-studio').addEventListener('click', () => {
    const canvas = document.getElementById('studio-canvas');
    const link = document.createElement('a');
    const safeName = (document.getElementById('fl-name').value || 'ficha').replace(/\s+/g, '_').toLowerCase();
    link.download = `ficha_${safeName}_whatsapp.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('✅ ¡Ficha PNG descargada! Lista para WhatsApp');
  });
}

function updateCounts() {
  document.getElementById('count-badge').textContent = candidates.length;
}

function exportAgencyCSV() {
  const headers = ['Nombre', 'Ciudad', 'Modalidad', 'Pretension', 'Telefono', 'Habilidades', 'Verificada', 'Antecedentes', 'Referencia'];
  const rows = candidates.map(c => [
    `"${(c.name || '').replace(/"/g, '""')}"`,
    `"${c.city || ''}"`,
    `"${c.mode || ''}"`,
    `"${c.pay || ''}"`,
    `"${c.phone || ''}"`,
    `"${(c.skills || []).join(', ')}"`,
    c.is_verified ? 'Si' : 'No',
    c.has_antecedentes ? 'Si' : 'No',
    `"${(c.reference_contact || '').replace(/"/g, '""')}"`
  ].join(','));
  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'candidatas_soluciones_domesticas_hn.csv';
  link.click();
  showToast('📊 Lista exportada en CSV para Excel');
}

const AGENCY_PIN = '2026';

function setAgencyUnlocked(unlocked) {
  const tabAg = document.getElementById('tab-agency');
  const tabFl = document.getElementById('tab-flyer');
  if (unlocked) {
    sessionStorage.setItem('sdm_agency_ok', '1');
    tabAg.style.display = 'flex';
    tabFl.style.display = 'flex';
  } else {
    sessionStorage.removeItem('sdm_agency_ok');
    tabAg.style.display = 'none';
    tabFl.style.display = 'none';
    switchMode('candidate');
  }
}

function copyShareLink(modeParam, label) {
  const base = window.location.origin + window.location.pathname;
  const url = `${base}?modo=${modeParam}`;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(() => showToast(`✅ Link para ${label} copiado: ${url}`));
  } else {
    showToast(url);
  }
}

// ==================== INIT ====================
async function init() {
  const { backend, initialCandidates } = await detectBackend();
  const dbBadge = document.getElementById('db-status-badge');
  if (backend === 'hostinger') {
    dbBadge.textContent = '🗄️ Hostinger MySQL';
    dbBadge.classList.add('cloud');
  } else if (isSupabaseConfigured) {
    dbBadge.textContent = '☁️ Conectado a Supabase';
    dbBadge.classList.add('cloud');
  }

  document.querySelectorAll('.mode-tab[data-mode]').forEach(tab => {
    tab.addEventListener('click', () => switchMode(tab.dataset.mode));
  });

  document.getElementById('agency-city-filter').addEventListener('change', renderAgency);
  document.getElementById('btn-export-csv').addEventListener('click', exportAgencyCSV);
  document.getElementById('btn-close-dni').addEventListener('click', () => {
    document.getElementById('dni-modal').style.display = 'none';
  });

  // PIN & Share links
  document.getElementById('btn-open-pin').addEventListener('click', () => {
    if (sessionStorage.getItem('sdm_agency_ok') === '1') {
      setAgencyUnlocked(true);
      switchMode('agency');
    } else {
      document.getElementById('agency-pin-input').value = '';
      document.getElementById('pin-modal').style.display = 'flex';
      document.getElementById('agency-pin-input').focus();
    }
  });
  document.getElementById('btn-cancel-pin').addEventListener('click', () => {
    document.getElementById('pin-modal').style.display = 'none';
  });
  document.getElementById('btn-submit-pin').addEventListener('click', () => {
    const val = document.getElementById('agency-pin-input').value.trim();
    if (val === AGENCY_PIN) {
      document.getElementById('pin-modal').style.display = 'none';
      setAgencyUnlocked(true);
      switchMode('agency');
      showToast('🔓 Panel de Agencia desbloqueado');
    } else {
      showToast('❌ PIN incorrecto');
    }
  });
  document.getElementById('btn-lock-agency').addEventListener('click', () => {
    setAgencyUnlocked(false);
    showToast('🔒 Panel de Agencia oculto');
  });
  document.getElementById('btn-copy-worker-link').addEventListener('click', () => copyShareLink('trabajadora', 'Empleadas'));
  document.getElementById('btn-copy-emp-link').addEventListener('click', () => copyShareLink('contratar', 'Contratantes'));

  candidates = initialCandidates !== null ? initialCandidates : await fetchCandidates();
  employers = await fetchEmployers();

  setupCandidateModule();
  setupEmployerModule();
  setupFlyerStudio();
  updateCounts();
  renderEmployerMatches();

  // Check URL ?modo=trabajadora | ?modo=contratar
  const params = new URLSearchParams(window.location.search);
  const modo = params.get('modo') || params.get('soy');
  if (modo === 'contratar' || modo === 'contratante') {
    switchMode('employer');
  } else if (modo === 'trabajadora' || modo === 'empleada') {
    switchMode('candidate');
  }

  if (sessionStorage.getItem('sdm_agency_ok') === '1') {
    setAgencyUnlocked(true);
  }
}

init();
