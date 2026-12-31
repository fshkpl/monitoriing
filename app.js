/* ФСХК · Мониторинг платформа. Без сборки и внешних библиотек. */
(() => {
  'use strict';
  const conf = window.FSHK_CONFIG || {};
  const demo = !conf.supabaseUrl || !conf.publishableKey;
  const base = String(conf.supabaseUrl || '').replace(/\/$/, '');
  const key = String(conf.publishableKey || '');
  const roles = { director: 'Директор', administration: 'Администрация', staff: 'Рабочий персонал', teacher: 'Преподаватель', master: 'Мастер' };
  const statuses = { assigned: ['К выполнению', 'blue'], submitted: ['На проверке', 'orange'], revision: ['На доработке', 'red'], approved: ['Принято', 'green'] };
  const states = { active: 'Активно', paused: 'Приостановлено', cancelled: 'Отменено', deleted: 'Удалено' };
  const el = document.getElementById('app');
  const glyphs = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    tasks: '<path d="M8 3h9l4 4v14H3V3h5z"/><path d="M17 3v5h4M7 13l2 2 4-4M14 14h4M7 19h11"/>',
    review: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM8 11h8M8 15h5"/>',
    chart: '<path d="M3 20h18M6 17V9m6 8V4m6 13v-6"/>',
    chat: '<path d="M20 14a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4z"/><path d="M8 10h8M8 13h6"/>',
    people: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 5v1"/>',
    groups: '<path d="M12 2 2 8l10 6 10-6zM5 11v6l7 4 7-4v-6"/>',
    reports: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    design: '<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-4 2 2 0 0 1 1-4h2a4 4 0 0 0 4-4c0-3-4-6-10-6z"/><circle cx="7.5" cy="11" r="1"/><circle cx="11" cy="7" r="1"/><circle cx="16" cy="8" r="1"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9zM10 21h4"/>',
    plus: '<path d="M12 4v16M4 12h16"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/>',
    folder: '<path d="M3 6h6l2 2h10v12H3z"/>',
    download: '<path d="M12 3v13m-5-5 5 5 5-5M4 20h16"/>',
    mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>',
    play: '<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="7" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
    send: '<path d="m2 3 20 9-20 9 4-9zM6 12h16"/>',
    paperclip: '<path d="m8 12 7-7a4 4 0 0 1 6 6L10 22a6 6 0 0 1-9-9l10-10"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 10h18"/>',
    attendance: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 10h18m-13 5 2 2 4-4"/>',
    'attendance-analytics': '<path d="M3 20h18M6 17l4-5 4 3 5-9M17 6h2v3"/>',
    filter: '<path d="M3 4h18l-7 8v7l-4 2v-9z"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>',
    logout: '<path d="M9 3H4v18h5M14 7l5 5-5 5m5-5H8"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>'
  };
  const ico = (n, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[n] || glyphs.info}</svg>`;
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const linkify = value => String(value ?? '').split(/(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)/gi).map(part => {
    if (!/^(https?:\/\/|www\.)/i.test(part)) return esc(part).replaceAll('\n', '<br>');
    const match = part.match(/^(.*?)([.,!?;:]+)?$/), address = match?.[1] || part, tail = match?.[2] || '';
    const href = /^www\./i.test(address) ? `https://${address}` : address;
    try { const url = new URL(href); if (!['http:', 'https:'].includes(url.protocol)) return esc(part); }
    catch (_) { return esc(part); }
    return `<a class="text-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(address)}</a>${esc(tail)}`;
  }).join('');
  const initials = s => String(s || '?').split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase();
  const shortName = name => { const parts=String(name||'').trim().split(/\s+/).filter(Boolean); return parts.length<2 ? (parts[0]||'') : `${parts[0]} ${parts.slice(1,3).map(part=>`${part[0].toLocaleUpperCase('ru-RU')}.`).join('')}`; };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
  const isoDay = n => new Date(Date.now() + n * 86400000).toISOString();
  const fmt = (date, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => date ? new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Qyzylorda', ...opts }).format(new Date(date)) : '—';
  const fmtTime = date => fmt(date, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const localInput = date => { const d = new Date(date || Date.now() + 7 * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const clock = seconds => { const n = Math.max(0, Math.floor(Number(seconds) || 0)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
  const storageSize = value => {
    const bytes = Math.max(0, Number(value) || 0);
    if (bytes < 1000) return `${Math.round(bytes)} Б`;
    const unit = bytes >= 1e9 ? 'ГБ' : bytes >= 1e6 ? 'МБ' : 'КБ';
    const amount = bytes / ({ 'ГБ': 1e9, 'МБ': 1e6, 'КБ': 1e3 }[unit]);
    return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: amount < 10 ? 2 : 1 }).format(amount)} ${unit}`;
  };
  const monthKey = value => {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Qyzylorda', year: 'numeric', month: '2-digit' }).formatToParts(new Date(value));
    return `${parts.find(p => p.type === 'year').value}-${parts.find(p => p.type === 'month').value}`;
  };
  const monthName = key => { const name = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(new Date(`${key}-15T12:00:00`)); return name[0].toUpperCase() + name.slice(1); };
  const localDay = () => { const p = new Intl.DateTimeFormat('en-US', {timeZone:'Asia/Qyzylorda',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()); const part=k=>p.find(x=>x.type===k).value; return `${part('year')}-${part('month')}-${part('day')}`; };
  const schoolYear = day => { const y=Number(day.slice(0,4))-(Number(day.slice(5,7))<9?1:0); return `${y}/${y+1}`; };
  const yearBounds = year => { const start=Number(year.slice(0,4)); return [`${start}-09`,`${start+1}-08`]; };
  const inYear = (day,year) => { const [a,b]=yearBounds(year); return day.slice(0,7)>=a&&day.slice(0,7)<=b; };
  const shiftMonth=(key,offset)=>{const [y,m]=key.split('-').map(Number);return new Date(Date.UTC(y,m-1+offset,15)).toISOString().slice(0,7);};
  const daysInMonth=key=>new Date(Date.UTC(Number(key.slice(0,4)),Number(key.slice(5,7)),0)).getUTCDate();
  const isWeekend=day=>[0,6].includes(new Date(`${day}T12:00:00Z`).getUTCDay());
  const holidayForRows=(rows,groupId,day)=>{const entry=rows.find(h=>h.group_id===groupId&&h.day===day);return entry?entry.is_off!==false:isWeekend(day);};
  const groupNamePattern=/^[1-3][A-Za-zА-Яа-яЁё]+-\d+[A-Za-zА-Яа-яЁё]*$/;
  const normalizeGroupName=value=>String(value||'').trim().replace(/\s+/g,'').toLocaleUpperCase('ru-RU');
  const groupCollator=new Intl.Collator('ru-RU',{numeric:true,sensitivity:'base'});
  const groupCourse=group=>Number(group.name?.[0])||Number(group.course)||9;
  const sortStudyGroups=groups=>groups.slice().sort((a,b)=>groupCourse(a)-groupCourse(b)||groupCollator.compare(a.name,b.name));
  const attendanceGroupOptions=(groups,selected)=>[1,2,3].map(course=>{const group=groups.filter(g=>groupCourse(g)===course);return group.length?`<optgroup label="${course} курс">${group.map(g=>`<option value="${esc(g.id)}" ${g.id===selected?'selected':''}>${esc(g.name)} (${attendanceStore().students.filter(s=>s.group_id===g.id&&!s.removed_at).length})${g.active?'':' · архив'}</option>`).join('')}</optgroup>`:'';}).join('');
  function savedFoldedMonths() { try { const value = JSON.parse(localStorage.getItem('fshk-folded-months') || '[]'); return Array.isArray(value) ? value.filter(x => typeof x === 'string') : []; } catch (_) { return []; } }
  const blobDownload = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); };
  const csvDownload = (name, rows) => blobDownload(name, new Blob(['\uFEFF', rows.map(row => row.map(v => { const value=String(v ?? ''); return `"${(/^[\s]*[=+@\-]/.test(value)?"'":'')+value.replaceAll('"','""')}"`; }).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const excelDownload = (name, sheets) => {
    if (!window.FSHKXLSX?.workbook) throw new Error('Модуль Excel не загрузился. Обновите страницу и попробуйте снова.');
    blobDownload(name.endsWith('.xlsx')?name:`${name}.xlsx`,window.FSHKXLSX.workbook(sheets));
  };
  const $ = id => document.getElementById(id);

  let session = null, refreshPromise = null, toastTimer;
  let data = {};
  const state = { view: 'dashboard', period: 'year', largeText: localStorage.getItem('fshk-large-text') === '1', modal: null, selectedChat: null, chatMini: false, chatExpanded: false, chatSearch: '', chatFilter: 'all', notifyOpen: false, taskFilter: 'all', taskSort: localStorage.getItem('fshk-task-sort') || 'due_asc', groupByMonth: localStorage.getItem('fshk-task-groups') !== '0', monthBasis: localStorage.getItem('fshk-month-basis') || 'due_at', monthFilter: '', collapsedMonths: savedFoldedMonths(), search: '', chartLines: { done: true, onTime: true, overdue: true }, taskChartLines: { approved: true, late: true, review: false }, chartPage: 0, chatPicker: false, chatPickerSearch: '', reactionPicker: '', pendingFiles: [], chatFiles: [], chatDraft: '', recorder: null, recordingTarget: null, recordingStarted: 0, recordingSeconds: 0, recordTimer: null, recordingGeneration: 0, recordCompletion: null, importRows: null, importReport: null, busy: false, playback: null, loadingVoiceId: null, voiceDurations: {}, voiceGeneration: 0 };
  Object.assign(state, { designScope: 'all', designPage: 'dashboard', designDraft: null, designDrag: null });
  Object.assign(state, { storagePlan: localStorage.getItem('fshk-storage-plan') === 'pro' ? 'pro' : 'free', storageUsage: null, storageLoading: false, storageError: '' });
  state.officeDraft = null;
  const attendanceLineDefaults={visited:true,practice:false,absent:false,sick:false,left_early:false};
  Object.assign(state,{attYear:schoolYear(localDay()),attCurrentYear:schoolYear(localDay()),attMonth:localDay().slice(0,7),attDay:localDay(),attGroup:null,attData:null,attImportRows:null,attHolidayDays:[],attAnalyticsGroup:'all',attQuery:'',attStatusFilter:'all',attRiskTab:'active',attLines:{...attendanceLineDefaults},attLinesUser:null});
  let officeEditor = null, officeScriptPromise = null;
  const me = () => data.me || null;
  const attendanceLinesKey=()=>`fshk-attendance-lines:${me()?.id||'demo'}`;
  function ensureAttendanceLines() {
    const user=me()?.id||'demo';
    if(state.attLinesUser===user)return;
    let saved={};
    try {saved=JSON.parse(localStorage.getItem(attendanceLinesKey())||'{}')||{};} catch (_) {saved={};}
    state.attLines=Object.fromEntries(Object.entries(attendanceLineDefaults).map(([key,value])=>[key,typeof saved[key]==='boolean'?saved[key]:value]));
    state.attLinesUser=user;
  }
  const profile = id => (data.profiles || []).find(p => p.id === id) || { full_name: 'Сотрудник', role: '' };
  const canManage = () => ['director', 'administration', 'staff'].includes(me()?.role);
  const isDirector = () => me()?.role === 'director';
  const canAnalyze = () => canManage() || (data.settings?.analytics_roles || []).includes(me()?.role) || (me()?.is_curator && (data.settings?.analytics_roles || []).includes('curator'));
  const canAttendAnalyze=()=>['director','administration','staff'].includes(me()?.role);
  const myCuratorGroups=()=>new Set((data.groupCurators||[]).filter(c=>c.user_id===me()?.id).map(c=>c.group_id));
  const canAttend=()=>canAttendAnalyze()||myCuratorGroups().size>0;
  const canEditAttendance=id=>['director','administration'].includes(me()?.role)||myCuratorGroups().has(id);
  const canAdminStudents=()=>['director','administration'].includes(me()?.role);
  const canExportReports=()=>['director','administration'].includes(me()?.role);
  const attendanceRiskDefaults={absentStreak:3,sickStreak:7,anyStreak:14,missedPercent:20,minMarked:5,leftEarly:3};
  const attendanceRiskRules=()=>Object.fromEntries(Object.entries(attendanceRiskDefaults).map(([key,value])=>[key,clamp(data.settings?.attendance_risk_rules?.[key],1,key==='missedPercent'?100:90,value)]));
  const designScopes = { all: 'Все сотрудники', director: 'Директор', administration: 'Администрация', staff: 'Рабочий персонал', teacher: 'Преподаватели', master: 'Мастера', curator: 'Кураторы' };
  const designDefaults = { accent: '#176277', background: '#eef2f3', surface: '#fcfdfd', ink: '#172d3c', fontSize: 16, density: 1, radius: 8, sidebarWidth: 260 };
  const designBlocks = {
    'dashboard-management': [['overview', 'Ключевые показатели'], ['activity', 'Динамика и последние действия'], ['assignments', 'График назначений'], ['people', 'Рейтинг и внимание']],
    'dashboard-employee': [['overview', 'Мои поручения'], ['deadlines', 'Ближайшие сроки']],
    analytics: [['overview', 'Показатели'], ['assignments', 'График назначений'], ['trend', 'Динамика'], ['zones', 'Цветные зоны'], ['people', 'Сотрудники по зонам']],
    attendance: [['calendar', 'Календарь'], ['roster', 'Ведомость студентов']],
    'attendance-analytics-charts': [['months', 'Динамика по месяцам'], ['days', 'Дни месяца']],
    'attendance-analytics-lists': [['groups', 'Рейтинг групп'], ['students', 'Студенты по фамилии и дню']],
    reports: [['downloads', 'Скачать данные'], ['presentation', 'Презентация']],
    chat: [['conversations', 'Список диалогов'], ['messages', 'Сообщения']]
  };
  const designPages = [['dashboard', 'Контроль работы'], ['tasks', 'Поручения'], ['review', 'На проверке'], ['analytics', 'Аналитика поручений'], ['attendance', 'Посещаемость'], ['attendance-analytics', 'Анализ посещаемости'], ['chat', 'Чат'], ['people', 'Сотрудники'], ['groups', 'Учебные группы'], ['reports', 'Отчёты'], ['profile', 'Профиль']];
  const themeFields = Object.keys(designDefaults);
  const clamp = (value, min, max, fallback) => Number.isFinite(Number(value)) ? Math.max(min, Math.min(max, Math.round(Number(value)))) : fallback;
  const hex = (value, fallback) => /^#[0-9a-fA-F]{6}$/.test(value || '') ? value.toLowerCase() : fallback;
  const rgb = value => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
  const hexRgb = channels => '#' + channels.map(n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('');
  const luminance = color => rgb(color).map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4).reduce((n, c, i) => n + c * [.2126, .7152, .0722][i], 0);
  function safeThemeField(name, value) {
    if (['accent', 'background', 'surface', 'ink'].includes(name)) {
      let color = hex(value, designDefaults[name]);
      if (name === 'background' || name === 'surface') color = hexRgb(rgb(color).map(n => Math.max(210, n)));
      if (name === 'accent') { let channels = rgb(color); while (luminance(hexRgb(channels)) > .18) channels = channels.map(n => Math.max(0, n - 9)); color = hexRgb(channels); }
      if (name === 'ink') { let channels = rgb(color); while (luminance(hexRgb(channels)) > .085) channels = channels.map(n => Math.max(0, n - 9)); color = hexRgb(channels); }
      return color;
    }
    const limits = { fontSize: [14, 20], density: [0, 2], radius: [8, 26], sidebarWidth: [218, 318] };
    return clamp(value, ...limits[name], designDefaults[name]);
  }
  function cleanDesign(value) {
    const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {}, clean = { themes: {}, layouts: {} };
    for (const scope of Object.keys(designScopes)) {
      const theme = source.themes?.[scope];
      if (theme && typeof theme === 'object' && !Array.isArray(theme)) {
        const fields = Object.fromEntries(themeFields.filter(field => Object.hasOwn(theme, field)).map(field => [field, safeThemeField(field, theme[field])]));
        if (Object.keys(fields).length) clean.themes[scope] = fields;
      }
      const layouts = source.layouts?.[scope];
      if (layouts && typeof layouts === 'object' && !Array.isArray(layouts)) for (const [zone, blocks] of Object.entries(designBlocks)) {
        const order = layouts[zone], ids = blocks.map(([id]) => id);
        if (Array.isArray(order) && order.length === ids.length && new Set(order).size === ids.length && order.every(id => ids.includes(id))) (clean.layouts[scope] ||= {})[zone] = order;
      }
    }
    return clean;
  }
  const designRole = person => person?.is_curator && ['teacher', 'master'].includes(person.role) && (data.settings?.ui_design?.themes?.curator || data.settings?.ui_design?.layouts?.curator) ? 'curator' : person?.role || 'all';
  const themeFor = (scope, doc) => ({ ...designDefaults, ...doc.themes?.all, ...(scope === 'all' ? {} : doc.themes?.[scope]) });
  function designZone(page, scope) {
    if (page === 'dashboard') return ['teacher', 'master', 'curator'].includes(scope) && !(data.settings?.analytics_roles || []).includes(scope) ? 'dashboard-employee' : 'dashboard-management';
    return page === 'attendance-analytics' ? 'attendance-analytics-charts' : designBlocks[page] ? page : null;
  }
  function layoutOrder(zone, scope, doc, baseRole = null) {
    const ids = designBlocks[zone]?.map(([id]) => id) || [];
    return doc.layouts?.[scope]?.[zone] || (baseRole && doc.layouts?.[baseRole]?.[zone]) || doc.layouts?.all?.[zone] || ids;
  }
  function applyTheme() {
    const doc = cleanDesign(data.settings?.ui_design), scope = designRole(me());
    const theme = scope === 'curator' ? { ...themeFor(me().role, doc), ...doc.themes?.curator } : themeFor(scope, doc);
    const root = document.documentElement?.style;
    if (!root?.setProperty) return;
    for (const [name, value] of Object.entries(theme)) root.setProperty(`--ui-${name.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}`, `${value}${['fontSize', 'radius', 'sidebarWidth'].includes(name) ? 'px' : ''}`);
    root.setProperty('--ui-card-pad', `${[10, 13, 18][theme.density]}px`);
    root.setProperty('--ui-gap', `${[7, 10, 16][theme.density]}px`);
  }
  function applyLayouts() {
    const doc = cleanDesign(data.settings?.ui_design), scope = designRole(me());
    for (const zone of document.querySelectorAll?.('[data-ui-zone]') || []) {
      const key = zone.dataset.uiZone, ids = designBlocks[key]?.map(([id]) => id) || [], elements = [...zone.children];
      if (key === 'chat' && window.matchMedia?.('(max-width: 600px)')?.matches) continue;
      if (!ids.length || elements.length !== ids.length || elements.some(node => !ids.includes(node.dataset.uiBlock))) continue;
      const byId = new Map(elements.map(node => [node.dataset.uiBlock, node]));
      const order = layoutOrder(key, scope, doc, scope === 'curator' ? me()?.role : null);
      for (const id of order) zone.appendChild(byId.get(id));
      zone.dataset.uiReversed = order[0] !== ids[0] ? 'true' : 'false';
    }
  }
  function openDesign() { if (!isDirector()) throw new Error('Режим дизайна доступен директору'); if (state.view !== 'design' || !state.designDraft) state.designDraft = cleanDesign(data.settings?.ui_design); state.view = 'design'; render(); }
  function designPreviewStyle(theme) { return `--preview-accent:${theme.accent};--preview-background:${theme.background};--preview-surface:${theme.surface};--preview-ink:${theme.ink};--preview-radius:${theme.radius}px;--preview-font:${theme.fontSize}px`; }
  const unread = () => (data.notifications || []).filter(n => !n.read_at).length;
  const chatUnread = () => (data.notifications || []).filter(n => n.user_id === me()?.id && n.kind === 'chat_message' && !n.read_at).length;
  const avatarUrls = new Map();
  const avatarLoads = new Map();
  const isOnline = p => !!p?.active && !!p?.last_seen_at && Date.now() - new Date(p.last_seen_at).getTime() < 90000;
  function avatar(personId, size = '') {
    const p = profile(personId), path = p.avatar_path || '', source = p.avatar_data || avatarUrls.get(path) || '';
    return `<span class="person-avatar ${esc(size)}" ${path ? `data-avatar-path="${esc(path)}"` : ''} title="${esc(p.full_name)}${isOnline(p) ? ' · в сети' : ''}"><span class="avatar-initials" ${source ? 'hidden' : ''}>${esc(initials(p.full_name))}</span><img alt="" ${source ? `src="${esc(source)}"` : 'hidden'}><i class="online-dot ${isOnline(p) ? 'online' : ''}" aria-label="${isOnline(p) ? 'В сети' : 'Не в сети'}"></i></span>`;
  }
  async function hydrateAvatars() {
    if (demo || !session) return;
    const paths = [...new Set([...document.querySelectorAll('[data-avatar-path]')].map(node => node.dataset.avatarPath))].filter(path => path && !avatarUrls.has(path));
    await Promise.all(paths.map(path => {
      if (avatarLoads.has(path)) return avatarLoads.get(path);
      const user = session?.user?.id;
      const loading = (async () => {
      try {
        if (session?.expires_at && session.expires_at * 1000 - Date.now() < 65000) await refreshToken();
        const url = `${base}/storage/v1/object/authenticated/college-avatars/${path.split('/').map(encodeURIComponent).join('/')}`;
        const response = await fetch(url, { headers: { apikey: key, Authorization: `Bearer ${session.access_token}` } });
        if (!response.ok || session?.user?.id !== user) return;
        avatarUrls.set(path, URL.createObjectURL(await response.blob()));
        for (const node of document.querySelectorAll('[data-avatar-path]')) if (node.dataset.avatarPath === path) {
          node.querySelector('.avatar-initials').hidden = true;
          const img = node.querySelector('img'); img.src = avatarUrls.get(path); img.hidden = false;
        }
      } catch (_) { /* На миграции старый аватар может отсутствовать. */ }
      finally { avatarLoads.delete(path); }
      })();
      avatarLoads.set(path, loading);
      return loading;
    }));
  }
  const task = id => (data.tasks || []).find(t => t.id === id);
  const assignment = id => (data.assignments || []).find(a => a.id === id);
  const taskAssignments = id => (data.assignments || []).filter(a => a.task_id === id);
  const myAssignment = id => taskAssignments(id).find(a => a.user_id === me()?.id);
  const taskEvents = id => (data.events || []).filter(e => e.task_id === id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const activeTasks = () => (data.tasks || []).filter(t => t.state !== 'deleted');
  const statusBadge = a => { if (!a) return ''; const [label, tone] = statuses[a.status] || ['—', 'blue']; return `<span class="pill ${tone}">${label}</span>`; };
  const stateBadge = t => t.state === 'active' ? '' : `<span class="pill ${t.state === 'paused' ? 'orange' : 'red'}">${states[t.state]}</span>`;
  const dueBadge = t => `<span class="pill ${new Date(t.due_at) < Date.now() && t.state === 'active' ? 'red' : 'blue'}">${ico('calendar', 13)} ${fmt(t.due_at)}</span>`;
  function flash(message, error = false) { let box = $('toast'); if (box) box.remove(); box = document.createElement('div'); box.id = 'toast'; box.className = `toast${error ? ' error' : ''}`; box.textContent = message; document.body.append(box); clearTimeout(toastTimer); toastTimer = setTimeout(() => box.remove(), 4600); }
  function resetSession() { stopRecording(true); stopVoice(); try { officeEditor?.destroyEditor?.(); } catch (_) { /* сеанс завершён */ } for (const url of avatarUrls.values()) URL.revokeObjectURL(url); avatarUrls.clear(); avatarLoads.clear(); officeEditor=null; state.officeDraft=null; state.designDraft=null; state.modal=null; state.attData=null; state.attYearChecked=false; session = null; localStorage.removeItem('fshk-session'); data = {}; }

  async function refreshToken() {
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      if (!session?.refresh_token) throw new Error('Войдите снова');
      const r = await fetch(`${base}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: session.refresh_token }) });
      if (!r.ok) { resetSession(); render(); throw new Error('Сеанс истёк. Войдите снова.'); }
      session = await r.json(); session.expires_at = Math.floor(Date.now() / 1000) + session.expires_in;
      localStorage.setItem('fshk-session', JSON.stringify(session)); return session.access_token;
    })().finally(() => { refreshPromise = null; });
    return refreshPromise;
  }
  async function request(path, options = {}, retry = true) {
    if (!demo && session?.expires_at && session.expires_at * 1000 - Date.now() < 65000) await refreshToken();
    const headers = { apikey: key, ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}), ...(options.body !== undefined && typeof options.body !== 'string' && !(options.body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}), ...options.headers };
    const body = options.body === undefined ? undefined : (typeof options.body === 'string' || options.body instanceof Blob ? options.body : JSON.stringify(options.body));
    const response = await fetch(base + path, { ...options, headers, body });
    if (response.status === 401 && retry && session?.refresh_token) { await refreshToken(); return request(path, options, false); }
    if (!response.ok) { const j = await response.json().catch(() => ({})); throw new Error(j.message || j.msg || j.error_description || j.error || `Ошибка ${response.status}`); }
    if (response.status === 204) return null;
    const text = await response.text(); return text ? JSON.parse(text) : null;
  }
  const list = (name, query = 'select=*') => request(`/rest/v1/${name}?${query}`);
  const rpc = (name, params) => request(`/rest/v1/rpc/${name}`, { method: 'POST', body: params });
  async function listPages(name, query) {
    const rows = []; let offset = 0;
    while (offset < 50000) {
      const page = await list(name, `${query}&limit=1000&offset=${offset}`);
      rows.push(...page); if (page.length < 1000) break; offset += 1000;
    }
    return rows;
  }
  async function analyticsPages() {
    const rows = []; let offset = 0;
    while (offset < 50000) {
      const page = await request(`/rest/v1/rpc/analytics_snapshot?order=task_id.asc,user_id.asc&limit=1000&offset=${offset}`, { method: 'POST', body: {} });
      rows.push(...page); if (page.length < 1000) break; offset += 1000;
    }
    return rows;
  }
  const rest = (name, method, body, query = '') => request(`/rest/v1/${name}${query ? `?${query}` : ''}`, { method, body, headers: { Prefer: 'return=representation' } });
  const admin = payload => request('/functions/v1/manage-user', { method: 'POST', body: payload });
  async function setPresence(online) {
    if (demo) { if (me()) me().last_seen_at = online ? new Date().toISOString() : null; return; }
    if (session) await rpc('set_my_presence', { p_online: online }).catch(() => undefined);
  }
  async function login(email, password) {
    const r = await fetch(`${base}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const result = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(result.error_description || result.msg || 'Неверный логин или пароль');
    session = result; session.expires_at = Math.floor(Date.now() / 1000) + session.expires_in;
    localStorage.setItem('fshk-session', JSON.stringify(session));
    try { await setPresence(true); await loadData(); await ensureSchoolYear(); } catch (e) { resetSession(); throw e; }
  }
  async function loadData() {
    if (demo) { if (!data.me) initDemo(); return; }
    const id = session?.user?.id;
    if (!id) throw new Error('Сеанс не найден');
    const mine = await list('profiles', `select=*&id=eq.${encodeURIComponent(id)}`);
    if (!mine[0]?.active) throw new Error('Профиль не создан или доступ отключён. Обратитесь к директору.');
    const results = await Promise.all([
      list('profiles', 'select=*&order=full_name.asc&limit=1000'), list('app_settings'),
      listPages('tasks', 'select=*&order=created_at.desc,id.asc'), listPages('task_assignments', 'select=*&order=id.asc'),
      listPages('task_events', 'select=*&order=created_at.desc,id.asc'), listPages('attachments', 'select=*&order=id.asc'),
      list('conversations', 'select=*&limit=1000'), list('conversation_members', 'select=*&limit=2000'),
      list('messages', 'select=*&order=created_at.desc&limit=1000'), list('notifications', 'select=*&order=created_at.desc&limit=250'),
      list('study_groups', 'select=*&limit=500'), list('group_curators', 'select=*&limit=1000'),
      list('profile_private', `select=*&user_id=eq.${encodeURIComponent(id)}`),
      listPages('conversation_reads', 'select=*&order=conversation_id.asc,user_id.asc'),
      listPages('office_revisions', 'select=*&order=attachment_id.asc,version.desc').catch(() => []),
      listPages('reactions', 'select=*&order=created_at.asc').catch(() => [])
    ]);
    const [profiles, settings, tasks, assignments, events, attachments, conversations, members, messages, notifications, groups, groupCurators, privateProfile, reads, officeRevisions, reactions] = results;
    data = { profiles, me: profiles.find(p => p.id === id), settings: settings[0] || {}, tasks, assignments, events, attachments, conversations, members, messages, notifications, groups, groupCurators, privateProfile: privateProfile[0] || {}, reads, officeRevisions, reactions };
    if (canAnalyze()) data.analyticsRows = await analyticsPages();
    if (!state.selectedChat || !conversations.some(c => c.id === state.selectedChat)) state.selectedChat = conversations.find(c => c.kind === 'channel' && !c.target_role)?.id || conversations[0]?.id;
  }
  async function reload() { if (demo) saveDemo(); else await loadData(); render(); }
  async function refreshStorageUsage() {
    if (!isDirector()) return;
    state.storageLoading = true;
    state.storageError = '';
    render();
    try {
      if (demo) { state.storageUsage = null; return; }
      const snapshot = await rpc('storage_usage_snapshot', {});
      if (!snapshot || !Number.isFinite(Number(snapshot.bytes)) || Number(snapshot.bytes) < 0)
        throw new Error('Supabase не вернул сведения о хранилище');
      state.storageUsage = snapshot;
    } catch (error) {
      state.storageUsage = null;
      state.storageError = /PGRST202|could not find|404/i.test(error.message || '')
        ? 'Нужно выполнить supabase/13_storage_usage.sql в SQL Editor проекта Supabase.'
        : error.message || 'Не удалось проверить хранилище';
    } finally {
      state.storageLoading = false;
      render();
    }
  }

  function initDemo() {
    try { const cached = JSON.parse(localStorage.getItem('fshk-demo') || 'null'); if (cached?.profiles?.length) { data = cached; data.reads ||= []; data.reactions ||= []; data.officeRevisions ||= []; data.students ||= []; data.attendanceMarks ||= []; data.attendanceHolidays ||= []; data.studentPractice ||= []; data.studentNotes ||= []; data.me = data.profiles.find(p => p.id === cached.me?.id) || data.profiles[0]; data.me.last_seen_at = new Date().toISOString(); data.privateProfile = data.privateProfiles?.[data.me.id] || {}; state.selectedChat = data.conversations?.[0]?.id; seedAttendanceDemo(); rolloverDemoYear(); return; } } catch (_) { /* ignore damaged demo */ }
    const profiles = [
      ['d1', 'Директор колледжа', 'director', 'Директор', false],
      ['d2', 'Заместитель директора', 'administration', 'Заместитель директора', false],
      ['d3', 'Методист', 'staff', 'Методист', false],
      ['d4', 'Анна Петрова', 'teacher', 'Преподаватель', true],
      ['d5', 'Руслан Сергеев', 'master', 'Мастер производственного обучения', true],
      ['d6', 'Елена Миронова', 'teacher', 'Преподаватель', false],
      ['d7', 'Ирина Волкова', 'staff', 'Бухгалтер', false]
    ].map(([id, full_name, role, position, is_curator]) => ({ id, full_name, role, position, is_curator, login: id + '@demo.fshk.kz', active: true }));
    const sample = [
      ['t1', 'Подготовить материалы к методсовету', 'Представить итоговые материалы и краткий отчёт о работе за семестр.', -9, -2, 'd1'],
      ['t2', 'Обновить рабочие программы', 'Проверьте актуальность программ и приложите обновлённые файлы.', -5, 5, 'd2'],
      ['t3', 'Сверить инвентаризационную ведомость', 'Загрузить заполненную ведомость по кабинету.', -3, 3, 'd3'],
      ['t4', 'Составить план открытого занятия', 'Подготовить план и отправить на проверку.', -1, 9, 'd1'],
      ['t5', 'Отчёт о работе мастерской', 'Приложить фото и краткий отчёт.', -2, -1, 'd2']
    ];
    const tasks = sample.map(([id, title, description, created, due, creator_id]) => ({ id, title, description, creator_id, created_at: isoDay(created), updated_at: isoDay(created), due_at: isoDay(due), state: 'active', revision: 1 }));
    const assignments = [
      ['a1', 't1', 'd4', 'approved'], ['a2', 't1', 'd5', 'approved'], ['a3', 't1', 'd6', 'submitted'],
      ['a4', 't2', 'd4', 'revision'], ['a5', 't2', 'd6', 'assigned'], ['a6', 't2', 'd5', 'approved'],
      ['a7', 't3', 'd7', 'approved'], ['a8', 't3', 'd5', 'assigned'], ['a9', 't4', 'd4', 'assigned'],
      ['a10', 't4', 'd6', 'assigned'], ['a11', 't5', 'd5', 'assigned']
    ].map(([id, task_id, user_id, status], i) => ({ id, task_id, user_id, status, submission_note: status === 'submitted' ? 'Материалы подготовлены, прошу проверить.' : '', feedback_note: status === 'revision' ? 'Пожалуйста, дополните второй раздел.' : '', submitted_at: ['submitted', 'approved', 'revision'].includes(status) ? isoDay(-i % 4) : null, approved_at: status === 'approved' ? isoDay(-i % 3) : null, updated_at: isoDay(-i % 3) }));
    const conversations = [ ['c1', 'Общий чат', null], ['c2', 'Администрация', 'administration'], ['c3', 'Рабочий персонал', 'staff'], ['c4', 'Преподаватели', 'teacher'], ['c5', 'Мастера', 'master'], ['c6', 'Кураторы', 'curator'] ].map(([id, title, target_role]) => ({ id, title, target_role, kind: 'channel' }));
    profiles[0].last_seen_at = new Date().toISOString();
    data = { profiles, me: profiles[0], privateProfile: {}, privateProfiles: {}, settings: { allow_director_assignments: false, analytics_roles: [] }, tasks, assignments, events: [{ id: 'e1', task_id: 't1', assignment_id: 'a3', actor_id: 'd6', kind: 'submitted', body: 'Материалы подготовлены', created_at: isoDay(-1) }], attachments: [], officeRevisions: [], conversations, members: [], messages: [{ id: 'm1', conversation_id: 'c1', sender_id: 'd2', body: 'Добро пожаловать в общий чат колледжа!', created_at: isoDay(-1) }], reactions: [], reads: [], notifications: [{ id: 'n1', user_id: 'd1', kind: 'task_submitted', body: 'Новый результат ожидает проверки', task_id: 't1', created_at: isoDay(-1), read_at: null }], groups: [], groupCurators: [] };
    seedAttendanceDemo(); rolloverDemoYear(); state.selectedChat = 'c1'; saveDemo();
  }
  function seedAttendanceDemo() {
    data.students ||= []; data.attendanceMarks ||= []; data.attendanceHolidays ||= []; data.studentPractice ||= []; data.studentNotes ||= [];
    if (data.groups.length) return;
    const year=schoolYear(localDay());
    data.groups.push({id:'demo-g1',name:'1П-21',course:1,academic_year:year,active:true},
      {id:'demo-g2',name:'2ЭГС-9',course:2,academic_year:year,active:true});
    data.groupCurators.push({group_id:'demo-g1',user_id:'d4'},{group_id:'demo-g2',user_id:'d5'});
    const names=[['demo-g1','Арина Смирнова','Виктор Орлов','Мария Иванова','Данияр Садыков','Екатерина Ким'],
      ['demo-g2','Никита Сергеев','Алия Ахметова','Илья Попов','Кристина Морозова']];
    for (const [group_id,...list] of names) list.forEach((full_name,i)=>data.students.push({id:`demo-s${data.students.length+1}`,group_id,full_name,excluded:false,removed_at:null,enrolled_on:`${year.slice(0,4)}-09-01`,created_at:new Date().toISOString()}));
    const today=localDay();
    for(let back=0;back<18;back++) {
      const d=new Date(`${today}T12:00:00Z`);d.setUTCDate(d.getUTCDate()-back);
      const day=d.toISOString().slice(0,10);
      if(!inYear(day,year)||d.getUTCDay()===0) continue;
      for(const [i,s] of data.students.entries()) {
        const status=(i+back)%17===0?'left_early':(i*3+back)%13===0?'sick':(i+back*2)%9===0?'absent':'present';
        data.attendanceMarks.push({id:uid(),group_id:s.group_id,student_id:s.id,day,status,updated_by:'d4'});
      }
    }
    data.studentNotes.push({id:'demo-note',student_id:'demo-s1',author_id:'d4',body:'Участвует в работе группы.',created_at:new Date().toISOString()});
    saveDemo();
  }
  function rolloverDemoYear() {
    const target=Number(schoolYear(localDay()).slice(0,4));data.attendanceYearRuns ||= [];
    const starting=Math.min(target,...data.groups.filter(g=>g.academic_year).map(g=>Number(g.academic_year.slice(0,4))));
    for(let year=starting+1;year<=target;year++){
      if(data.attendanceYearRuns.includes(year))continue;
      const oldYear=`${year-1}/${year}`,nextYear=`${year}/${year+1}`;
      for(const g of data.groups.filter(x=>x.active&&x.academic_year===oldYear)){
        const course=Number(g.name[0]);if(course<1||course>3)continue;
        if(course<3){const name=`${course+1}${g.name.slice(1)}`;
          let next=data.groups.find(x=>x.name===name&&x.academic_year===nextYear);
          if(!next){next={id:uid(),name,course:course+1,academic_year:nextYear,active:true,previous_group_id:g.id};data.groups.push(next);}
          for(const s of data.students.filter(x=>x.group_id===g.id&&(!x.removed_at||x.removed_at.slice(0,10)>=`${year}-09-01`))){
            if(data.students.some(x=>x.origin_student_id===s.id))continue;
            const copy={id:uid(),group_id:next.id,full_name:s.full_name,excluded:s.excluded,excluded_since:s.excluded?`${year}-09-01`:null,enrolled_on:`${year}-09-01`,removed_at:s.removed_at,origin_student_id:s.id,created_at:new Date().toISOString()};data.students.push(copy);
            for(const note of data.studentNotes.filter(x=>x.student_id===s.id))data.studentNotes.push({...note,id:uid(),student_id:copy.id,origin_note_id:note.id});
          }
          for(const c of data.groupCurators.filter(x=>x.group_id===g.id))if(!data.groupCurators.some(x=>x.group_id===next.id&&x.user_id===c.user_id))data.groupCurators.push({group_id:next.id,user_id:c.user_id});
        }
        g.active=false;
      }
      data.attendanceYearRuns.push(year);
    }
    saveDemo();
  }
  function saveDemo() { if (demo && data.profiles) localStorage.setItem('fshk-demo', JSON.stringify({ ...data, analyticsRows: undefined })); }
  const attendanceStore=()=>demo?{students:data.students||[],marks:data.attendanceMarks||[],holidays:data.attendanceHolidays||[],practice:data.studentPractice||[],notes:data.studentNotes||[],get summary(){return attendanceDemoSummary();},get practiceSummary(){return attendanceDemoPracticeSummary();},events:data.studentEvents||[],cases:data.attendanceCases||[],get snapshot(){return attendanceDemoSnapshot();}}:state.attData||{students:[],marks:[],holidays:[],practice:[],practiceSummary:[],notes:[],summary:[],events:[],cases:[],snapshot:[]};
  const visibleAttendanceGroups=()=>sortStudyGroups((data.groups||[]).filter(g=>g.academic_year===state.attYear && (canAttendAnalyze()||myCuratorGroups().has(g.id))));
  function selectAttendanceGroup() {
    const groups=visibleAttendanceGroups();
    if(!groups.some(g=>g.id===state.attGroup))state.attGroup=groups.find(g=>g.active)?.id||groups[0]?.id||null;
    if(!inYear(state.attMonth+'-01',state.attYear))state.attMonth=yearBounds(state.attYear)[0];
    if(!state.attDay.startsWith(state.attMonth))state.attDay=state.attMonth+'-01';
  }
  function refreshAcademicClock() {
    const current=schoolYear(localDay());
    if(current===state.attCurrentYear)return;
    const previous=state.attCurrentYear;state.attCurrentYear=current;state.attYearChecked=false;
    if(state.attYear===previous){state.attYear=current;state.attMonth=localDay().slice(0,7);state.attDay=localDay();state.attGroup=null;state.attAnalyticsGroup='all';}
  }
  function attendanceDemoSummary() {
    const rows=[];const first=yearBounds(state.attYear)[0];
    for(const g of (data.groups||[]).filter(x=>x.academic_year===state.attYear))for(let i=0;i<12;i++){
      const month=shiftMonth(first,i),marks=effectiveMarksForMonth(g.id,month),c=attCounts(marks);
      if(c.total)rows.push({group_id:g.id,month,present:c.present+c.practice_present,absent:c.absent,sick:c.sick,left_early:c.left_early});
    }
    return rows;
  }
  function attendanceDemoPracticeSummary() {
    const rows=[];const first=yearBounds(state.attYear)[0];
    for(const g of (data.groups||[]).filter(x=>x.academic_year===state.attYear))for(let i=0;i<12;i++){
      const month=shiftMonth(first,i),groups=new Map();
      for(const m of effectiveMarksForMonth(g.id,month).filter(x=>x.practice)){
        if(!groups.has(m.student_id))groups.set(m.student_id,{group_id:g.id,student_id:m.student_id,month,attended:0,absent:0,sick:0});
        groups.get(m.student_id)[m.status==='practice_present'?'attended':m.status]++;
      }
      rows.push(...groups.values());
    }
    return rows;
  }
  function attendanceDemoSnapshot() {
    const start=`${state.attYear.slice(0,4)}-09-01`,end=`${Number(state.attYear.slice(0,4))+1}-08-31`,until=localDay()<end?localDay():end;
    const months=Array.from({length:12},(_,i)=>shiftMonth(start.slice(0,7),i));
    return (data.students||[]).filter(s=>!s.excluded&&data.groups.some(g=>g.id===s.group_id&&g.academic_year===state.attYear)).map(s=>{
      const entries=months.flatMap(month=>effectiveMarksForMonth(s.group_id,month).filter(m=>m.student_id===s.id&&m.day<=until)).sort((a,b)=>a.day.localeCompare(b.day));
      const c=attCounts(entries),lastAttended=entries.filter(m=>['present','practice_present','left_early'].includes(m.status)).at(-1)?.day||null,lastMarked=entries.at(-1)?.day||null;
      let any=0,absent=0,sick=0;let day=new Date(`${until}T12:00:00Z`),first=s.enrolled_on||(s.id.startsWith('demo-s')?start:s.created_at?.slice(0,10)||start);
      while(day.toISOString().slice(0,10)>=first&&day.toISOString().slice(0,10)>=start){const key=day.toISOString().slice(0,10);if(!holidayForRows(data.attendanceHolidays||[],s.group_id,key)){const status=entries.find(m=>m.day===key)?.status;if(status==='absent'||status==='sick'){if(any>=0)any++;if(status==='absent'&&absent>=0)absent++;else absent=-1;if(status==='sick'&&sick>=0)sick++;else sick=-1;}else break;}day.setUTCDate(day.getUTCDate()-1);}
      return {student_id:s.id,group_id:s.group_id,present:c.present+c.practice_present,absent:c.absent,sick:c.sick,left_early:c.left_early,last_attended:lastAttended,last_marked:lastMarked,consecutive_any:any,consecutive_absent:Math.max(0,absent),consecutive_sick:Math.max(0,sick),missed_last_30:entries.filter(m=>m.day>new Date(Date.now()-30*86400000).toISOString().slice(0,10)&&['absent','sick'].includes(m.status)).length,marked_last_30:entries.filter(m=>m.day>new Date(Date.now()-30*86400000).toISOString().slice(0,10)).length};
    });
  }
  async function ensureSchoolYear() {
    if(demo||state.attYearChecked||!['director','administration'].includes(me()?.role))return;
    const result=await rpc('ensure_academic_year',{}).catch(()=>null);
    if(!result)return;
    state.attYearChecked=true;
    if(result&&(result.promoted||result.graduated))await loadData();
  }
  async function loadAttendanceData() {
    if(!canAttend())return;
    selectAttendanceGroup();
    if(demo)return;
    const groups=visibleAttendanceGroups(),ids=groups.map(g=>g.id);
    if(!ids.length){state.attData={students:[],marks:[],holidays:[],practice:[],practiceSummary:[],notes:[],summary:[],events:[],cases:[],snapshot:[]};return;}
    const groupFilter=`in.(${ids.join(',')})`,month=state.attMonth;
    const [students,marks,holidays,summary,events,snapshot,practice,practiceSummary]=await Promise.all([
      listPages('students',`select=*&group_id=${groupFilter}&order=full_name.asc,id.asc`),
      listPages('attendance_marks',`select=*&group_id=${groupFilter}&day=gte.${month}-01&day=lt.${shiftMonth(month,1)}-01&order=day.asc,id.asc`),
      listPages('attendance_holidays',`select=*&group_id=${groupFilter}&day=gte.${month}-01&day=lt.${shiftMonth(month,1)}-01&order=day.asc,group_id.asc`),
      rpc('attendance_year_summary',{p_year:state.attYear}),
      listPages('student_events',`select=*&group_id=${groupFilter}&effective_on=gte.${state.attYear.slice(0,4)}-09-01&effective_on=lt.${Number(state.attYear.slice(0,4))+1}-09-01&order=effective_on.desc,created_at.desc`).catch(()=>[]),
      rpc('attendance_student_snapshot',{p_year:state.attYear}).catch(()=>[]),
      listPages('student_practice_periods',`select=*&group_id=${groupFilter}&deleted_at=is.null&order=start_on.asc,id.asc`).catch(()=>[]),
      rpc('attendance_practice_summary',{p_year:state.attYear}).catch(()=>[])
    ]);
    const studentIds=students.map(s=>s.id),notes=[],cases=[];
    for(let i=0;i<studentIds.length;i+=70){const idFilter=`in.(${studentIds.slice(i,i+70).join(',')})`;const [newNotes,newCases]=await Promise.all([listPages('student_notes',`select=*&student_id=${idFilter}&order=created_at.desc,id.asc`),listPages('attendance_cases',`select=*&student_id=${idFilter}`).catch(()=>[])]);notes.push(...newNotes);cases.push(...newCases);}
    state.attData={students,marks,holidays,practice,practiceSummary,notes,summary,events,cases,snapshot};
  }
  function metricRows() { return demo ? (data.assignments || []).map(a => { const t = task(a.task_id); return t && { task_id: t.id, creator_id: t.creator_id, user_id: a.user_id, status: a.status, due_at: t.due_at, created_at: t.created_at, approved_at: a.approved_at, state: t.state }; }).filter(Boolean) : data.analyticsRows || []; }

  function calculations() {
    const start = state.period === 'month' ? new Date(Date.now() - 30 * 86400000) : state.period === 'year' ? new Date(new Date().getFullYear(), 0, 1) : new Date(0);
    const rows = metricRows().filter(r => r.state !== 'cancelled' && r.state !== 'deleted' && new Date(r.created_at) >= start);
    const approved = rows.filter(r => r.status === 'approved').length;
    const submitted = rows.filter(r => r.status === 'submitted').length;
    const overdue = rows.filter(r => ['assigned','revision'].includes(r.status) && r.state === 'active' && new Date(r.due_at) < Date.now()).length;
    const pct = rows.length ? Math.round(100 * approved / rows.length) : 0;
    const people = (data.profiles || []).filter(p => p.active && p.role !== 'director').map(p => {
      const own = rows.filter(r => r.user_id === p.id);
      const done = own.filter(r => r.status === 'approved').length;
      const late = own.filter(r => ['assigned','revision'].includes(r.status) && r.state === 'active' && new Date(r.due_at) < Date.now()).length;
      const score = own.length ? Math.round(100 * done / own.length) : 0;
      const zone = !own.length ? 'none' : late >= 2 || score < 50 ? 'red' : late || score < 80 ? 'orange' : 'green';
      return { ...p, total: own.length, done, late, score, zone };
    });
    return { rows, approved, submitted, overdue, pct, people, green: people.filter(p => p.zone === 'green').length, orange: people.filter(p => p.zone === 'orange').length, red: people.filter(p => p.zone === 'red').length };
  }
  function lineGraph(series, points, x, y) {
    return series.filter(s => s.visible).map(s => {
      const valid = points.map((p, i) => ({ value: p[s.key], index: i })).filter(p => p.value !== null);
      if (!valid.length) return '';
      return `<path d="M ${valid.map(p => `${x(p.index)} ${y(p.value)}`).join(' L ')}" fill="none" stroke="${s.color}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>${valid.map(p => `<circle cx="${x(p.index)}" cy="${y(p.value)}" r="4.5" fill="#edf1f4" stroke="${s.color}" stroke-width="2.6"><title>${esc(s.label)}: ${p.value}% · ${esc(points[p.index].label)}</title></circle>`).join('')}`;
    }).join('');
  }
  function chartControls(series, group, interactive) {
    return `<div class="chart-controls">${series.map(s => interactive ? `<label class="chart-toggle" style="--series:${s.color}"><input type="checkbox" data-chart-group="${group}" data-chart-key="${s.key}" ${s.visible ? 'checked' : ''}><span></span>${s.label}</label>` : s.visible ? `<span class="chart-toggle" style="--series:${s.color}"><span></span>${s.label}</span>` : '').join('')}</div>`;
  }
  function trendChart(rows, interactive = true) {
    if (!rows.length) return `<div class="empty">График появится после первого поручения.</div>`;
    const today = new Date();
    const months = Array.from({ length: 8 }, (_, i) => new Date(today.getFullYear(), today.getMonth() - 7 + i, 1));
    const points = months.map(m => {
      const end = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      const available = rows.filter(r => new Date(r.created_at) < end);
      if (!available.length) return { label: m.toLocaleString('ru-RU', { month: 'short' }), done: null, onTime: null, overdue: null };
      const accepted = available.filter(r => r.approved_at && new Date(r.approved_at) < end);
      const onTime = accepted.filter(r => new Date(r.approved_at) <= new Date(r.due_at));
      const overdue = available.filter(r => new Date(r.due_at) < end && (!r.approved_at || new Date(r.approved_at) >= end));
      const pct = count => Math.round(count * 100 / available.length);
      return { label: m.toLocaleString('ru-RU', { month: 'short' }), done: pct(accepted.length), onTime: pct(onTime.length), overdue: pct(overdue.length) };
    });
    const series = [['done','Принято','#28517f'],['onTime','Принято в срок','#176b61'],['overdue','Просрочено','#a8434a']].map(([key,label,color]) => ({ key,label,color,visible:state.chartLines[key] }));
    const x = i => 57 + i * (715 / 7), y = p => 202 - p * 1.55;
    return `<div class="chart-wrap"><svg viewBox="0 0 830 255" role="img" aria-label="Линейный график исполнения поручений по месяцам">
      ${[0,25,50,75,100].map(p => `<line x1="57" y1="${y(p)}" x2="772" y2="${y(p)}" stroke="#bac7d1"/><text x="45" y="${y(p)+5}" fill="#40556b" font-size="13" text-anchor="end">${p}%</text>`).join('')}
      ${points.map((p,i) => `<text x="${x(i)}" y="230" fill="#40556b" font-size="13" text-anchor="middle">${esc(p.label)}</text>`).join('')}
      ${lineGraph(series, points, x, y)}</svg></div>${chartControls(series,'trend',interactive)}<p class="chart-help">Доля от назначений, созданных к концу каждого месяца. Нажмите на названия линий, чтобы сравнить показатели.</p>`;
  }
  function assignmentChart(rows) {
    const all = [...new Map(rows.map(r => [r.task_id, task(r.task_id)]).filter(([,t]) => t).map(([id,t]) => [id,t])).values()]
      .sort((a,b) => new Date(a.due_at)-new Date(b.due_at));
    if (!all.length) return `<div class="empty">График появится после первого назначения.</div>`;
    const pageSize = 12, pages = Math.ceil(all.length/pageSize);
    state.chartPage = Math.max(0,Math.min(state.chartPage,pages-1));
    const current = all.slice(state.chartPage*pageSize,(state.chartPage+1)*pageSize);
    const points = current.map(t => {
      const assigned = rows.filter(r => r.task_id === t.id), total = assigned.length || 1;
      return { id:t.id, label:t.title,
        approved:Math.round(100*assigned.filter(r=>r.status==='approved').length/total),
        late:Math.round(100*assigned.filter(r=>['assigned','revision'].includes(r.status)&&new Date(r.due_at)<Date.now()).length/total),
        review:Math.round(100*assigned.filter(r=>r.status==='submitted').length/total), total };
    });
    const series = [['approved','Принято','#176b61'],['late','Просрочено','#a8434a'],['review','На проверке','#28517f']].map(([key,label,color]) => ({key,label,color,visible:state.taskChartLines[key]}));
    const focus=series.find(s=>s.visible)||{key:'approved',color:'#607080'};
    const x=i=>65+i*(points.length===1?0:705/(points.length-1)), y=p=>198-p*1.5;
    return `${chartControls(series,'assignment',true)}<div class="chart-wrap assignment-chart"><svg viewBox="0 0 830 270" role="img" aria-label="Исполнение каждого поручения; нажмите на точку, чтобы увидеть автора и исполнителей">
      ${[0,25,50,75,100].map(p=>`<line x1="65" y1="${y(p)}" x2="770" y2="${y(p)}" stroke="#bac7d1"/><text x="52" y="${y(p)+5}" fill="#40556b" font-size="13" text-anchor="end">${p}%</text>`).join('')}
      ${lineGraph(series,points,x,y)}
      ${points.map((p,i)=>`<g class="chart-point" data-action="chart-task" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(p.label)}: принято ${p.approved}%, просрочено ${p.late}%; открыть подробности"><rect x="${x(i)-21}" y="31" width="42" height="181" fill="transparent"/><circle cx="${x(i)}" cy="${y(p[focus.key])}" r="7" fill="#edf1f4" stroke="${focus.color}" stroke-width="3"><title>${esc(p.label)} · принято ${p.approved}% · автор ${esc(profile(task(p.id).creator_id).full_name)}</title></circle><text x="${x(i)}" y="231" text-anchor="middle" fill="#334b63" font-size="13">${state.chartPage*pageSize+i+1}</text></g>`).join('')}</svg></div>
      <div class="chart-task-list">${points.map((p,i)=>`<button type="button" class="chart-task-link" data-action="chart-task" data-id="${esc(p.id)}"><span class="chart-task-index">${state.chartPage*pageSize+i+1}</span><span>${esc(p.label)}</span><b>${p.approved}% принято · ${p.late}% просрочено</b></button>`).join('')}</div>
      <div class="chart-pagination"><span>${state.chartPage*pageSize+1}–${Math.min(all.length,(state.chartPage+1)*pageSize)} из ${all.length} поручений</span><div><button class="button small" data-action="chart-page" data-step="-1" ${state.chartPage===0?'disabled':''}>← Раньше</button><button class="button small" data-action="chart-page" data-step="1" ${state.chartPage>=pages-1?'disabled':''}>Дальше →</button></div></div><p class="chart-help">Номер на графике соответствует поручению в списке. Нажмите на точку или название, чтобы увидеть автора и исполнителей.</p>`;
  }
  function recentActions() {
    const events = (data.events || []).slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);
    if (!events.length) return `<div class="empty">Действий пока нет.</div>`;
    return events.map(e => `<div class="timeline-row"><div class="timeline-icon">${ico(e.kind === 'approved' ? 'check' : e.kind === 'revision' ? 'alert' : 'tasks', 17)}</div><div class="timeline-body"><b>${esc(profile(e.actor_id).full_name)}</b><small>${esc({ created: 'создал(а) поручение', submitted: 'отправил(а) результат', approved: 'принял(а) результат', revision: 'вернул(а) на доработку', edited: 'изменил(а) поручение', document_saved:'сохранил(а) общий документ', state: 'изменил(а) статус' }[e.kind] || e.kind)} · ${esc(task(e.task_id)?.title || 'Поручение')}</small></div><span class="time">${fmtTime(e.created_at)}</span></div>`).join('');
  }
  function rankRows(calc, limit = 5) {
    const sorted = calc.people.filter(p => p.total).sort((a, b) => b.score - a.score || b.done - a.done).slice(0, limit);
    return sorted.length ? sorted.map((p, i) => `<div class="rank-item"><span class="place">${i + 1}</span><span class="name" title="${esc(p.full_name)}">${esc(p.full_name)}</span><div class="rank-track"><span style="width:${p.score}%"></span></div><strong>${p.score}%</strong></div>`).join('') : `<div class="empty">Рейтинг появится после поручений.</div>`;
  }
  function attentionRows(calc) {
    const rows = calc.rows.filter(r => r.status !== 'approved' && r.state === 'active')
      .sort((a, b) => new Date(a.due_at) - new Date(b.due_at)).slice(0, 5);
    return rows.length ? rows.map(r => `<div class="attention-row"><b>${esc(task(r.task_id)?.title || 'Поручение')}</b><span class="pill ${new Date(r.due_at) < Date.now() ? 'red' : 'orange'}">${fmt(r.due_at)}</span><span class="owner">${esc(profile(r.user_id).full_name)}</span></div>`).join('') : `<div class="empty">Срочных поручений нет.</div>`;
  }
  function statCard(label, number, note, iconName, tone) { return `<div class="card stat ${tone}"><div class="iconbox">${ico(iconName, 23)}</div><div><span class="number">${number}</span><span class="label">${label}</span></div><div class="foot">${esc(note)}</div></div>`; }

  function dashboard() {
    if (!canAnalyze()) {
      const mine = (data.assignments || []).filter(a => a.user_id === me().id && task(a.task_id)?.state === 'active');
      return `<div class="ui-section-stack" data-ui-zone="dashboard-employee"><section data-ui-block="overview"><div class="page-title"><div><h2>Мои поручения</h2><p>Что нужно выполнить и что уже отправлено</p></div><button class="button primary" data-nav="tasks">Открыть поручения ${ico('tasks', 15)}</button></div>
      <div class="stats-grid">${statCard('К выполнению', mine.filter(a => a.status === 'assigned').length, 'Ожидают вашего результата', 'tasks', 'blue')}${statCard('На проверке', mine.filter(a => a.status === 'submitted').length, 'Результат отправлен', 'clock', 'cyan')}${statCard('На доработке', mine.filter(a => a.status === 'revision').length, 'Есть замечания', 'alert', 'red')}${statCard('Принято', mine.filter(a => a.status === 'approved').length, 'Завершённые поручения', 'check', 'teal')}</div></section>
      <section data-ui-block="deadlines"><div class="page-title"><h2>Ближайшие сроки</h2></div><div class="card card-pad">${taskTable(mine.map(a => task(a.task_id)).filter(Boolean).sort((a, b) => new Date(a.due_at) - new Date(b.due_at)).slice(0, 8))}</div></section></div>`;
    }
    const c = calculations();
    const reviewCount = (data.assignments || []).filter(a => a.status === 'submitted' && (isDirector() || task(a.task_id)?.creator_id === me().id) && task(a.task_id)?.state === 'active').length;
    return `<div class="ui-section-stack" data-ui-zone="dashboard-management"><section data-ui-block="overview"><div class="stats-grid">${statCard('Принято результатов', c.approved, 'По всем поручениям', 'check', 'teal')}${statCard('Ждут моей проверки', reviewCount, 'Откройте вкладку «На проверке»', 'review', 'blue')}${statCard('Просрочено', c.overdue, 'Нуждаются во внимании', 'alert', 'red')}${statCard('Исполнение', c.pct + '%', 'Принято от числа назначений', 'chart', 'cyan')}</div></section>
      <section data-ui-block="activity"><div class="two-col"><div class="card card-pad"><div class="card-head"><h3>Динамика исполнения поручений</h3><span class="sub">Последние 8 месяцев</span></div>${trendChart(c.rows)}</div>
      <div class="card card-pad"><div class="card-head"><h3>Последние действия</h3><button class="button ghost small" data-nav="tasks">Все поручения →</button></div><div class="timeline">${recentActions()}</div></div></div></section>
      <section data-ui-block="assignments"><div class="card card-pad" style="margin-bottom:15px"><div class="card-head"><h3>График от всех назначений</h3><button class="button ghost small" data-nav="review">На проверку →</button></div>${assignmentChart(c.rows)}</div></section>
      <section data-ui-block="people"><div class="lower-grid"><div class="card card-pad"><div class="card-head"><h3>Рейтинг сотрудников</h3><button class="button ghost small" data-nav="analytics">Все сотрудники →</button></div>${rankRows(c)}</div>
      <div class="card card-pad"><div class="card-head"><h3>${ico('alert', 19)} Требуют внимания</h3><button class="button ghost small" data-nav="tasks">Открыть →</button></div>${attentionRows(c)}</div></div></section></div>`;
  }
  function taskTable(items) {
    if (!items.length) return `<div class="empty"><div class="iconbox">${ico('tasks', 24)}</div>Поручений пока нет.</div>`;
    const mobile = items.map(t => {
      const own = myAssignment(t.id), all = taskAssignments(t.id);
      const label = own ? statusBadge(own) : `<span class="pill blue">${all.filter(a => a.status === 'approved').length}/${all.length} принято</span>`;
      return `<article class="task-mobile-card"><div class="task-mobile-top"><button class="task-mobile-open" data-action="task-detail" data-id="${esc(t.id)}">${esc(t.title)}</button>${dueBadge(t)}</div><p>${esc(t.description.slice(0, 110) || 'Без дополнительного описания')}${t.description.length > 110 ? '…' : ''}</p><div class="task-mobile-status">${label} ${stateBadge(t)}</div><div class="task-mobile-owner">${avatar(t.creator_id, 'avatar-small')}<span>${esc(shortName(profile(t.creator_id).full_name))} · ${all.length} исполнителей</span><small>${fmt(t.created_at)}</small></div></article>`;
    }).join('');
    return `<div class="table-wrap task-table-wrap"><table class="table"><thead><tr><th>Поручение</th><th>Срок</th><th>Статус</th><th>Автор</th><th>Исполнителей</th></tr></thead><tbody>${items.map(t => {
      const own = myAssignment(t.id); const all = taskAssignments(t.id);
      const label = own ? statusBadge(own) : `<span class="pill blue">${all.filter(a => a.status === 'approved').length}/${all.length} принято</span>`;
      return `<tr><td class="clickable" data-action="task-detail" data-id="${esc(t.id)}"><strong>${esc(t.title)}</strong><small>${fmt(t.created_at)} · ${esc(t.description.slice(0, 65))}</small></td><td>${dueBadge(t)}</td><td>${label} ${stateBadge(t)}</td><td><span class="table-person">${avatar(t.creator_id, 'avatar-small')}${esc(profile(t.creator_id).full_name)}</span></td><td>${all.length}</td></tr>`;
    }).join('')}</tbody></table></div><div class="task-mobile-list">${mobile}</div>`;
  }
  function tasksView() {
    const filters = [['all', 'Все'], ['mine', 'Мне'], ['created', 'Созданные'], ['review', 'На проверке']];
    let items = activeTasks();
    if (state.taskFilter === 'mine') items = items.filter(t => !!myAssignment(t.id));
    if (state.taskFilter === 'created') items = items.filter(t => t.creator_id === me().id);
    if (state.taskFilter === 'review') items = items.filter(t => (t.creator_id === me().id || isDirector()) && taskAssignments(t.id).some(a => a.status === 'submitted'));
    const q = state.search.trim().toLowerCase(); if (q) items = items.filter(t => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
    const basis = state.monthBasis === 'created_at' ? 'created_at' : 'due_at';
    const months = [...new Set(items.map(t => monthKey(t[basis])))].sort().reverse();
    if (state.monthFilter) items = items.filter(t => monthKey(t[basis]) === state.monthFilter);
    items = items.slice().sort((a, b) => {
      if (state.taskSort === 'created_desc') return new Date(b.created_at) - new Date(a.created_at);
      if (state.taskSort === 'created_asc') return new Date(a.created_at) - new Date(b.created_at);
      if (state.taskSort === 'due_desc') return new Date(b.due_at) - new Date(a.due_at);
      if (state.taskSort === 'title') return a.title.localeCompare(b.title, 'ru');
      return new Date(a.due_at) - new Date(b.due_at);
    });
    const grouped = new Map();
    for (const t of items) { const key = monthKey(t[basis]); if (!grouped.has(key)) grouped.set(key, []); grouped.get(key).push(t); }
    const monthOrder = [...grouped.keys()].sort((a, b) => state.taskSort === 'due_asc' && basis === 'due_at' ? a.localeCompare(b) : b.localeCompare(a));
    const contents = state.groupByMonth && items.length ? monthOrder.map(key => {
      const foldKey = `${basis}:${key}`; const folded = state.collapsedMonths.includes(foldKey);
      return `<section class="card month-section"><button class="month-heading" type="button" data-action="month-toggle" data-month="${foldKey}" aria-expanded="${!folded}"><span class="month-heading-main">${ico('calendar', 18)} ${esc(monthName(key))} <span class="month-count">${grouped.get(key).length}</span></span><span class="month-chevron" aria-hidden="true">${folded ? '▸' : '▾'}</span></button>${folded ? '' : `<div class="month-body">${taskTable(grouped.get(key))}</div>`}</section>`;
    }).join('') : `<div class="card card-pad">${taskTable(items)}</div>`;
    return `<div class="page-title"><div><h2>Поручения</h2><p>Задачи, сроки, результаты и проверка</p></div><div class="title-actions"><button class="button" data-action="export-visible-tasks">Excel</button>${canManage() ? `<button class="button primary" data-action="create-task">${ico('plus', 16)} Новое поручение</button>` : ''}</div></div>
      <div class="toolbar"><input id="task-search" class="search" placeholder="Поиск по названию или описанию" value="${esc(state.search)}" aria-label="Поиск поручений">
      ${filters.filter(([key]) => canManage() || ['all', 'mine'].includes(key)).map(([key, label]) => `<button class="glass-tab ${state.taskFilter === key ? 'selected' : ''}" data-filter="${key}">${label}</button>`).join('')}</div>
      <div class="task-order-bar"><label>Сортировка <select class="filter" id="task-sort"><option value="due_asc" ${state.taskSort === 'due_asc' ? 'selected' : ''}>Ближайший срок</option><option value="due_desc" ${state.taskSort === 'due_desc' ? 'selected' : ''}>Поздний срок</option><option value="created_desc" ${state.taskSort === 'created_desc' ? 'selected' : ''}>Сначала новые</option><option value="created_asc" ${state.taskSort === 'created_asc' ? 'selected' : ''}>Сначала старые</option><option value="title" ${state.taskSort === 'title' ? 'selected' : ''}>По названию</option></select></label>
      <label>Группировать <select class="filter" id="month-basis"><option value="due_at" ${basis === 'due_at' ? 'selected' : ''}>По месяцу срока</option><option value="created_at" ${basis === 'created_at' ? 'selected' : ''}>По месяцу создания</option></select></label>
      <label>Месяц <select class="filter" id="task-month-filter"><option value="">Все месяцы</option>${months.map(key => `<option value="${key}" ${state.monthFilter === key ? 'selected' : ''}>${esc(monthName(key))}</option>`).join('')}</select></label>
      <button type="button" class="button small" data-action="toggle-month-groups" aria-pressed="${state.groupByMonth}">${state.groupByMonth ? 'Показать одним списком' : 'Разложить по месяцам'}</button></div>
      ${contents}`;
  }
  function reviewQueue() {
    const pending = (data.assignments || []).filter(a => a.status === 'submitted' && (isDirector() || task(a.task_id)?.creator_id === me().id) && task(a.task_id)?.state === 'active')
      .sort((a,b) => new Date(b.submitted_at || b.updated_at)-new Date(a.submitted_at || a.updated_at));
    return `<div class="page-title"><div><h2>На проверке</h2><p>Результаты сотрудников, ожидающие вашего решения</p></div><div class="title-actions"><button class="button" data-action="export-review">Excel</button><span class="pill orange">Ожидают: ${pending.length}</span></div></div>
      ${pending.length ? `<div class="review-grid">${pending.map(a => { const t=task(a.task_id), p=profile(a.user_id), files=(data.attachments||[]).filter(f=>f.context==='submission'&&f.assignment_id===a.id); return `<article class="card review-card"><div class="review-card-head">${avatar(p.id)}<div><b>${esc(p.full_name)}</b><small>${esc(p.position||roles[p.role]||'Сотрудник')}</small></div><span class="pill orange">На проверке</span></div><h3>${esc(t.title)}</h3><p>${linkify(a.submission_note|| (files.length?'Результат приложен файлами или голосовым.':'Без комментария'))}</p><div class="review-meta">Автор: ${esc(profile(t.creator_id).full_name)} · Срок: ${fmt(t.due_at)} · Отправлено: ${fmtTime(a.submitted_at||a.updated_at)}</div><div class="review-files">${files.length?`Материалов: ${files.length}`:'Текстовый результат'}</div><div class="review-actions"><button class="button small" data-action="task-detail" data-id="${esc(t.id)}">Поручение</button><button class="button primary" data-action="review-open" data-id="${esc(a.id)}">Проверить →</button></div></article>`; }).join('')}</div>` : `<div class="card card-pad empty">Сейчас нет результатов, ожидающих проверки.</div>`}`;
  }
  function chartInspect(t) {
    const rows = taskAssignments(t.id);
    return modalFrame('Поручение на графике', `Срок: ${fmt(t.due_at)} · назначений: ${rows.length}`,
      `<div class="detail-block"><h4>${esc(t.title)}</h4><p class="table-person">${avatar(t.creator_id, 'avatar-small')} Поручил(а): ${esc(profile(t.creator_id).full_name)}</p><p>${linkify(t.description || '')}</p></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>Исполнитель</th><th>Статус</th><th>Проверено</th></tr></thead><tbody>${rows.map(a=>`<tr><td>${esc(profile(a.user_id).full_name)}</td><td>${statusBadge(a)}</td><td>${a.approved_at ? fmtTime(a.approved_at) : '—'}</td></tr>`).join('')}</tbody></table></div>
      <div class="modal-actions"><button class="button primary" data-action="task-detail" data-id="${esc(t.id)}">Открыть поручение →</button></div>`, true);
  }
  function analyticsView() {
    const c = calculations();
    const zoneBlock = (zone, title, members) => `<div class="card card-pad"><div class="card-head"><h3><span class="pill ${zone}">${title}</span></h3><b>${members.length}</b></div>${members.length ? members.sort((a, b) => b.late - a.late || a.score - b.score).map(p => `<div class="person-line" style="display:flex;justify-content:space-between;border-bottom:1px solid #edf1fa;padding:9px 0;font-size:11px"><b>${esc(p.full_name)}</b><span>${p.done}/${p.total} · ${p.score}% ${p.late ? `· просрочено ${p.late}` : ''}</span></div>`).join('') : `<p class="muted" style="font-size:12px">Нет сотрудников в этой зоне.</p>`}</div>`;
    return `<div class="page-title"><div><h2>Аналитика исполнения</h2><p>Показатели считаются по реальным назначениям, без демонстрационных значений</p></div>${canExportReports() ? `<button class="button" data-nav="reports">${ico('download', 15)} Отчёты</button>` : ''}</div>
      <div class="ui-section-stack" data-ui-zone="analytics"><section data-ui-block="overview"><div class="stats-grid">${statCard('Назначений', c.rows.length, 'На всех сотрудников', 'tasks', 'blue')}${statCard('Принято', c.approved, 'Подтверждено проверяющим', 'check', 'teal')}${statCard('Просрочено', c.overdue, 'По текущему сроку', 'alert', 'red')}${statCard('Исполнение', c.pct + '%', 'От всех назначений', 'chart', 'cyan')}</div></section>
      <section data-ui-block="assignments"><div class="card card-pad" style="margin-bottom:15px"><div class="card-head"><h3>График от всех назначений</h3></div>${assignmentChart(c.rows)}</div></section>
      <section data-ui-block="trend"><div class="card card-pad" style="margin-top:13px"><div class="card-head"><h3>Динамика по месяцам</h3><span class="sub">Синяя линия — доля принятых результатов</span></div>${trendChart(c.rows)}</div></section>
      <section data-ui-block="zones"><div class="zones"><div class="zone-card"><strong>${c.green}</strong><span>Зелёная зона</span></div><div class="zone-card orange"><strong>${c.orange}</strong><span>Оранжевая зона</span></div><div class="zone-card red"><strong>${c.red}</strong><span>Красная зона</span></div></div></section>
      <section data-ui-block="people"><div class="grid-2" style="margin-top:12px">${zoneBlock('green', 'Зелёная зона', c.people.filter(p => p.zone === 'green'))}${zoneBlock('orange', 'Оранжевая зона', c.people.filter(p => p.zone === 'orange'))}${zoneBlock('red', 'Красная зона', c.people.filter(p => p.zone === 'red'))}<div class="card card-pad"><div class="card-head"><h3>Топ сотрудников</h3></div>${rankRows(c, 10)}</div></div></section></div>
      <p class="quiet">Правило зон: зелёная — исполнено ≥80% и нет просрочек; оранжевая — 50–79% или одна просрочка; красная — &lt;50% или от двух просрочек. Без назначений сотрудник не оценивается.</p>`;
  }
  function peopleView() {
    const people = (data.profiles || []).filter(p => p.active || isDirector());
    return `<div class="page-title"><div><h2>Сотрудники</h2><p>${people.filter(p => p.active).length} активных аккаунтов · роли и кураторство</p></div><div class="title-actions">${canExportReports()?`<button class="button" data-action="export-people">Excel</button>`:''}${isDirector() ? `<button class="button" data-action="bulk-reset-open">Сменить пароли сотрудников</button><button class="button" data-action="import-open">${ico('folder', 15)} Импорт списка</button><button class="button primary" data-action="new-user">${ico('plus', 15)} Создать аккаунт</button>` : ''}</div></div>
      <div class="card card-pad"><div class="table-wrap"><table class="table"><thead><tr><th>ФИО</th><th>Должность</th><th>Роль</th><th>Куратор</th><th>Группы</th><th>Действия</th></tr></thead><tbody>${people.map(p => {
      const groupNames = (data.groupCurators || []).filter(c => c.user_id === p.id).map(c => data.groups.find(g => g.id === c.group_id)?.name).filter(Boolean);
      return `<tr><td><span class="table-person">${avatar(p.id)}<span><strong>${esc(p.full_name)}</strong><small>${isDirector() ? esc(p.login) : ''}${!p.active ? ' · отключён' : ''}</small></span></span></td><td>${esc(p.position || '—')}</td><td><span class="pill ${p.role === 'director' ? 'violet' : 'blue'}">${esc(roles[p.role])}</span></td><td>${p.is_curator ? `<span class="pill green">Да</span>` : '—'}</td><td>${esc(groupNames.join(', ') || '—')}</td><td><div class="title-actions"><button class="button small" data-action="direct-chat" data-id="${esc(p.id)}" ${p.id === me().id ? 'disabled' : ''}>${ico('chat', 14)} Написать</button>${isDirector() ? `<button class="button small" data-action="edit-user" data-id="${esc(p.id)}">Изменить</button>` : ''}</div></td></tr>`;
    }).join('')}</tbody></table></div></div>`;
  }
  function groupsView() {
    const groups = data.groups || [];
    return `<div class="page-title"><div><h2>Учебные группы</h2><p>Кураторы, учебный год и переход на следующий курс</p></div><div class="title-actions">${canExportReports()?`<button class="button" data-action="export-groups">Excel</button>`:''}${isDirector() ? `<button class="button primary" data-action="new-group">${ico('plus', 15)} Добавить группу</button>` : ''}</div></div>
      <div class="card card-pad"><div class="table-wrap"><table class="table"><thead><tr><th>Группа</th><th>Учебный год</th><th>Курс</th><th>Кураторы</th><th></th></tr></thead><tbody>${groups.slice().sort((a,b)=>b.academic_year.localeCompare(a.academic_year)||a.name.localeCompare(b.name,'ru')).map(g => `<tr><td><strong>${esc(g.name)}</strong>${!g.active?'<small>Архив</small>':''}</td><td>${esc(g.academic_year || '—')}</td><td>${esc(g.course || '—')}</td><td>${esc((data.groupCurators || []).filter(c => c.group_id === g.id).map(c => profile(c.user_id).full_name).join(', ') || 'Не назначены')}</td><td><div class="title-actions">${canAttend() ? `<button class="button small" data-action="att-open-group" data-id="${esc(g.id)}">Ведомость</button>`:''}${['director','administration'].includes(me()?.role)&&g.active?`<button class="button small" data-action="assign-curator-open" data-id="${esc(g.id)}">Кураторы</button>`:''}${isDirector()&&g.active?`<button class="button small" data-action="edit-group" data-id="${esc(g.id)}">Изменить</button>`:''}</div></td></tr>`).join('')}</tbody></table>${!groups.length ? `<div class="empty">Групп пока нет. Загрузите закрытый CSV в разделе «Посещаемость».</div>` : ''}</div></div>
      <p class="quiet" style="margin-top:12px">1 сентября группы 1-го и 2-го курсов получают новое название и копию списка студентов с кураторами; 3-й курс уходит в архив. Предыдущие ведомости остаются доступны по учебному году.</p>`;
  }
  const attLabels={present:'Есть',practice_present:'На практике',absent:'Нет',sick:'Больничный',left_early:'Ушёл с занятий'};
  const attCodes={present:'П',practice_present:'ПР',absent:'Н',sick:'Б',left_early:'У',holiday:'В'};
  const attCounts=rows=>{const c={present:0,practice_present:0,absent:0,sick:0,left_early:0};rows.forEach(r=>{if(c[r.status]!==undefined)c[r.status]++;});const total=Object.values(c).reduce((a,b)=>a+b,0);return {...c,total,visited:c.present+c.practice_present+c.left_early,pct:total?Math.round((c.present+c.practice_present+c.left_early)*100/total):null};};
  const attFromSummary=rows=>{const c={present:0,absent:0,sick:0,left_early:0};rows.forEach(r=>Object.keys(c).forEach(k=>{c[k]+=Number(r[k])||0;}));const total=Object.values(c).reduce((a,b)=>a+b,0);return {...c,total,visited:c.present+c.left_early,pct:total?Math.round((c.present+c.left_early)*100/total):null};};
  const studentInRoster=(s,day)=>!!s&&!s.excluded&&(!s.enrolled_on||s.enrolled_on<=day)&&(!s.removed_at||day<s.removed_at.slice(0,10));
  const studentInHistory=(s,day)=>!!s&&!s.excluded&&(!s.enrolled_on||s.enrolled_on<=day)&&(!s.removed_at||day<=s.removed_at.slice(0,10));
  const eligibleStudents=(groupId,day=state.attDay)=>attendanceStore().students.filter(s=>s.group_id===groupId&&!s.excluded&&!s.removed_at&&studentInRoster(s,day)).sort((a,b)=>a.full_name.localeCompare(b.full_name,'ru'));
  const attendanceHoliday=(groupId,day)=>holidayForRows(attendanceStore().holidays,groupId,day);
  const practiceFor=(studentId,day)=>attendanceStore().practice.find(p=>p.student_id===studentId&&!p.deleted_at&&p.start_on<=day&&p.end_on>=day);
  function attendanceMark(studentId,day) {
    const store=attendanceStore(),student=store.students.find(s=>s.id===studentId);
    if(!studentInHistory(student,day)||attendanceHoliday(student.group_id,day))return null;
    const actual=store.marks.find(m=>m.student_id===studentId&&m.day===day),period=practiceFor(studentId,day);
    if(period&&day<=localDay())return {...actual,group_id:student.group_id,student_id:studentId,day,
      status:actual&&['absent','sick'].includes(actual.status)?actual.status:'practice_present',practice:true,period_id:period.id};
    return actual||null;
  }
  function effectiveMarksForMonth(groupId,month) {
    const store=attendanceStore(),byStudent=new Map(store.students.map(s=>[s.id,s])),first=`${month}-01`,last=`${month}-${daysInMonth(month)}`;
    const lookup=new Map(store.marks.filter(m=>m.group_id===groupId&&m.day>=first&&m.day<=last
      &&studentInHistory(byStudent.get(m.student_id),m.day)&&!holidayForRows(store.holidays,groupId,m.day)).map(m=>[`${m.student_id}:${m.day}`,m]));
    for(const period of store.practice.filter(p=>p.group_id===groupId&&!p.deleted_at&&p.start_on<=last&&p.end_on>=first)){
      const student=byStudent.get(period.student_id),end=[period.end_on,last,localDay()].sort()[0];
      if(!student||student.excluded)continue;
      for(let day=[period.start_on,first].sort().at(-1);day<=end;day=new Date(Date.parse(day+'T12:00:00Z')+86400000).toISOString().slice(0,10)){
        if(!studentInHistory(student,day)||holidayForRows(store.holidays,groupId,day))continue;
        const actual=lookup.get(`${student.id}:${day}`);
        lookup.set(`${student.id}:${day}`,{...actual,group_id:groupId,student_id:student.id,day,
          status:actual&&['absent','sick'].includes(actual.status)?actual.status:'practice_present',practice:true,period_id:period.id});
      }
    }
    return [...lookup.values()];
  }
  function attendanceMonthMarks(groupId=null) {
    return (groupId?[groupId]:visibleAttendanceGroups().map(g=>g.id)).flatMap(id=>effectiveMarksForMonth(id,state.attMonth));
  }
  function attendanceCalendar(groupId) {
    const days=daysInMonth(state.attMonth),prefix=(new Date(`${state.attMonth}-01T12:00:00Z`).getUTCDay()+6)%7,monthMarks=attendanceMonthMarks(groupId);
    return `<div class="att-calendar"><div class="att-weekdays">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>`<span>${x}</span>`).join('')}</div><div class="att-days">${'<span></span>'.repeat(prefix)}${Array.from({length:days},(_,i)=>{const day=`${state.attMonth}-${String(i+1).padStart(2,'0')}`,holiday=attendanceHoliday(groupId,day),marks=monthMarks.filter(m=>m.day===day),metrics=attCounts(marks),allowed=inYear(day,state.attYear);return `<button type="button" class="att-date ${holiday?'holiday':''} ${state.attDay===day?'chosen':''} ${day===localDay()?'today':''}" data-action="att-day" data-day="${day}" ${allowed?'':'disabled'} aria-label="${fmt(day+'T12:00:00Z')}${holiday?' — выходной':metrics.total?` — посещение ${metrics.pct}%`:' — отметок нет'}"><strong>${i+1}</strong><small>${holiday?'Вых.':metrics.total?`${metrics.pct}%`:'—'}</small></button>`;}).join('')}</div></div>`;
  }
  function attendanceView() {
    selectAttendanceGroup(); const groups=visibleAttendanceGroups(),g=groups.find(x=>x.id===state.attGroup),store=attendanceStore();
    const editable=!!g?.active&&canEditAttendance(g.id),holiday=g&&attendanceHoliday(g.id,state.attDay),today=localDay();
    const students=g?eligibleStudents(g.id):[],marks=students.map(s=>attendanceMark(s.id,state.attDay)).filter(Boolean),count=attCounts(marks);
    const adults=g?store.students.filter(s=>s.group_id===g.id&&s.excluded&&!s.removed_at):[];
    const departed=g?store.students.filter(s=>s.group_id===g.id&&s.removed_at):[];
    const monthMarks=g?attendanceMonthMarks(g.id):[];
    const years=[...new Set([schoolYear(today),...(data.groups||[]).map(x=>x.academic_year).filter(Boolean)])].sort().reverse();
    return `<div class="page-title"><div><h2>Посещаемость</h2><p>Ежедневная ведомость · занятия и производственная практика · архив по месяцам</p></div><div class="title-actions">${g?`<button class="button" data-action="att-export" data-kind="roster">Ведомость Excel</button>`:''}${canAdminStudents()?`<button class="button" data-action="att-import-open">Загрузить список</button>`:''}${g&&g.active&&canAdminStudents()?`<button class="button" data-action="att-practice-open">Периоды практики</button><button class="button primary" data-action="att-student-open">+ Студент</button>`:''}</div></div>
      <div class="att-selectors card card-pad"><label>Учебный год<select id="att-year" class="filter">${years.map(y=>`<option value="${esc(y)}" ${state.attYear===y?'selected':''}>${esc(y)}</option>`).join('')}</select></label><label class="att-group-picker">1. Выберите группу<select id="att-group" class="filter" aria-label="Учебная группа, сгруппировано по курсам">${attendanceGroupOptions(groups,g?.id)}</select></label><label>Месяц<input id="att-month" class="filter" type="month" min="${yearBounds(state.attYear)[0]}" max="${yearBounds(state.attYear)[1]}" value="${state.attMonth}"></label><div class="att-month-buttons"><button class="button small" data-action="att-month-step" data-step="-1" ${state.attMonth<=yearBounds(state.attYear)[0]?'disabled':''}>←</button><button class="button small" data-action="att-month-step" data-step="1" ${state.attMonth>=yearBounds(state.attYear)[1]?'disabled':''}>→</button></div></div>
      ${!g?`<div class="card card-pad empty">В этом учебном году нет доступных групп. Директор или администрация могут импортировать список «Группа;ФИО».</div>`:`<div class="att-main" data-ui-zone="attendance"><div class="card card-pad att-calendar-card" data-ui-block="calendar"><div class="card-head"><h3>2. Выберите день</h3>${editable?`<button class="button small" data-action="att-holidays-open">Серые дни · выходные</button>`:''}</div><p class="att-calendar-caption">Группа: <strong>${esc(g.name)}</strong> · суббота и воскресенье серые по умолчанию</p>${attendanceCalendar(g.id)}<div class="att-month-summary"><span>Отметок: ${monthMarks.length}</span><span>Посещение: <b>${attCounts(monthMarks).pct??'—'}%</b></span><span>Практика: ${monthMarks.filter(m=>m.practice).length}</span><span>Ушли с занятий: ${monthMarks.filter(m=>m.status==='left_early').length}</span></div></div>
      <div class="card card-pad" data-ui-block="roster"><div class="card-head"><h3>${fmt(state.attDay+'T12:00:00Z')} · ${esc(g.name)}</h3><span class="pill ${holiday?'blue':count.total===students.length&&students.length?'green':'orange'}">${holiday?'Выходной':`${count.total}/${students.length} отмечено`}</span></div><p class="quiet">В составе: ${store.students.filter(s=>s.group_id===g.id&&!s.removed_at).length} · в ежедневной ведомости: ${students.length} · взрослых освобождённых: ${adults.length}</p>
      <div class="att-legend"><span class="att-tag present">● Есть</span><span class="att-tag practice_present">● Практика</span><span class="att-tag absent">● Нет</span><span class="att-tag sick">● Больничный</span><span class="att-tag left_early">↗ Пришёл, ушёл</span><span class="att-tag holiday">■ Выходной</span></div>
      ${holiday?`<div class="att-holiday-message">Этот день отмечен серым как выходной. Отметки этого дня не учитываются в аналитике.</div>`:''}
      ${editable&&!holiday&&state.attDay<=today?`<button class="button small att-bulk" data-action="att-bulk-present" data-id="${esc(g.id)}">Неотмеченных → «Есть»</button>`:''}
      <div class="att-roster" id="att-roster">${students.map((s,i)=>{const mark=attendanceMark(s.id,state.attDay),period=practiceFor(s.id,state.attDay),note=store.notes.find(n=>n.student_id===s.id);return `<div class="att-student ${mark?.status||''}">
        <div class="att-student-head"><span class="att-number">${i+1}</span><div><b>${esc(s.full_name)}</b>${period?`<small>Практика ${esc(period.start_on)} — ${esc(period.end_on)}${state.attDay>today?' · дата ещё не наступила':''}</small>`:''}${note?`<small>Примечание: ${esc(note.body.slice(0,95))}${note.body.length>95?'…':''}</small>`:''}</div></div>
        <div class="att-status-buttons">${period?`<button class="att-status practice_present ${mark?.status==='practice_present'?'active':''}" data-action="att-mark" data-id="${esc(s.id)}" data-status="" ${editable&&canAdminStudents()&&!holiday&&state.attDay<=today?'':'disabled'} aria-pressed="${mark?.status==='practice_present'}">На практике</button>${[['absent','Нет на практике'],['sick','Больничный']].map(([status,label])=>`<button class="att-status ${status} ${mark?.status===status?'active':''}" data-action="att-mark" data-id="${esc(s.id)}" data-status="${status}" ${editable&&canAdminStudents()&&!holiday&&state.attDay<=today?'':'disabled'} aria-pressed="${mark?.status===status}">${label}</button>`).join('')}`:Object.entries(attLabels).filter(([status])=>status!=='practice_present').map(([status,label])=>`<button class="att-status ${status} ${mark?.status===status?'active':''}" data-action="att-mark" data-id="${esc(s.id)}" data-status="${status}" ${editable&&!holiday&&state.attDay<=today?'':'disabled'} aria-pressed="${mark?.status===status}">${label}</button>`).join('')}${mark&&!period&&editable&&!holiday&&state.attDay<=today?`<button class="att-clear" data-action="att-mark" data-id="${esc(s.id)}" data-status="" title="Снять отметку">×</button>`:''}</div>
        <div class="att-row-actions"><button class="att-icon" type="button" data-action="att-notes-open" data-id="${esc(s.id)}" aria-label="Примечания: ${esc(s.full_name)}" title="Примечания">✎</button>${canAdminStudents()&&g.active?`<button class="att-icon" type="button" data-action="att-student-open" data-id="${esc(s.id)}" aria-label="Изменить студента: ${esc(s.full_name)}" title="Изменить студента">⋯</button>`:''}</div></div>`;}).join('')||'<div class="empty">Добавьте студентов или выберите другую группу.</div>'}</div>
      ${adults.length?`<details class="att-hidden att-adults"><summary>Взрослые освобождённые: ${adults.length} · входят в состав группы</summary><p class="quiet">Без ежедневных отметок и без аналитики. В Excel-ведомости они остаются в общем списке.</p>${adults.map(s=>`<div><span>${esc(s.full_name)} · взрослый освобождённый</span>${canAdminStudents()&&g.active?`<button class="button small" data-action="att-student-open" data-id="${esc(s.id)}">Изменить статус</button>`:''}</div>`).join('')}</details>`:''}
      ${departed.length?`<details class="att-hidden"><summary>Выбывшие: ${departed.length}</summary>${departed.map(s=>`<div><span>${esc(s.full_name)} · выбыл ${fmt(s.removed_at)}</span>${canAdminStudents()&&g.active?`<button class="button small" data-action="att-student-open" data-id="${esc(s.id)}">Восстановить</button>`:''}</div>`).join('')}</details>`:''}</div></div>`}`;
  }
  function attendanceLineChart(points,labels) {
    ensureAttendanceLines();
    const series=[['visited','Посещение','#176b61'],['practice','Практика: посещение','#0b7289'],['absent','Не пришли','#a8434a'],['sick','Больничный','#966321'],['left_early','Ушли с занятий','#4c578d']];
    const x=i=>54+i*(points.length>1?716/(points.length-1):0),y=n=>190-n*1.5;
    return `<div class="att-chart-wrap"><svg viewBox="0 0 830 235" role="img" aria-label="Линейный график посещаемости">${[0,25,50,75,100].map(v=>`<line x1="54" y1="${y(v)}" x2="770" y2="${y(v)}" stroke="#b7c5ce"/><text x="44" y="${y(v)+4}" text-anchor="end" fill="#344b62" font-size="12">${v}%</text>`).join('')}${points.map((p,i)=>i%Math.max(1,Math.ceil(points.length/8))===0||i===points.length-1?`<text x="${x(i)}" y="215" text-anchor="middle" fill="#344b62" font-size="12">${esc(labels[i])}</text>`:'').join('')}${series.filter(([key])=>state.attLines[key]).map(([key,label,color])=>{const valid=points.map((p,i)=>({v:p[key],i})).filter(o=>o.v!==null);return valid.length?`<path d="${valid.map((o,j)=>`${j?'L':'M'}${x(o.i)} ${y(o.v)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>${valid.map(o=>`<circle cx="${x(o.i)}" cy="${y(o.v)}" r="4" fill="#edf1f4" stroke="${color}" stroke-width="2"><title>${label}: ${o.v}% · ${esc(labels[o.i])}</title></circle>`).join('')}`:'';}).join('')}</svg></div><div class="att-line-controls">${series.map(([key,label,color])=>`<label style="--att-color:${color}"><input type="checkbox" data-att-line="${key}" ${state.attLines[key]?'checked':''}><span></span>${label}</label>`).join('')}</div>`;
  }
  const studentEventLabels={arrived:'Прибыл',imported:'Импортирован',departed:'Выбыл',restored:'Восстановлен',renamed:'Изменено ФИО',excluded:'Взрослый освобождённый',included:'Вернулся в ведомость'};
  const studyDays=n=>`${n} ${n%10===1&&n%100!==11?'учебный день':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'учебных дня':'учебных дней'}`;
  function attendanceRiskRows(groupId=null) {
    const store=attendanceStore(),byId=new Map(store.students.map(s=>[s.id,s])),rules=attendanceRiskRules();
    return (store.snapshot||[]).filter(row=>!groupId||row.group_id===groupId).map(row=>{
      const s=byId.get(row.student_id),g=data.groups.find(x=>x.id===row.group_id),current=g?.academic_year===schoolYear(localDay());
      if(!s||s.excluded||!g||(current&&(!g.active||!studentInRoster(s,localDay()))))return null;
      const a=Number(row.absent)||0,ill=Number(row.sick)||0,missed=Number(row.missed_last_30)||0,marked=Number(row.marked_last_30)||0;
      let severity='',reason='';
      if(Number(row.consecutive_absent)>=rules.absentStreak){severity='red';reason=`Прогулы: ${studyDays(Number(row.consecutive_absent))} подряд`;}
      else if(Number(row.consecutive_sick)>=rules.sickStreak){severity='orange';reason=`Больничный: ${studyDays(Number(row.consecutive_sick))} подряд`;}
      else if(Number(row.consecutive_any)>=rules.anyStreak){severity='red';reason=`Нет на занятиях: ${studyDays(Number(row.consecutive_any))} подряд`;}
      else if(marked>=rules.minMarked&&missed/marked>=rules.missedPercent/100){severity='orange';reason=`Пропущено ${missed} из ${marked} отмеченных дней за 30 дней`;}
      else if(Number(row.left_early)>=rules.leftEarly){severity='orange';reason=`Уходил с занятий: ${row.left_early} раз за год`;}
      const saved=store.cases.find(c=>c.student_id===s.id);
      if(saved?.status==='closed'&&(!row.last_marked||row.last_marked<=saved.closed_at?.slice(0,10)))return {...row,s,g,severity:'closed',reason:reason||'Случай закрыт',saved};
      if(!severity&&saved?.status!=='active'&&saved?.status!=='watching')return null;
      return {...row,s,g,severity:severity||'orange',reason:reason||'На наблюдении у куратора',saved};
    }).filter(Boolean).sort((a,b)=>(a.severity==='red'?-1:a.severity==='orange'?0:1)-(b.severity==='red'?-1:b.severity==='orange'?0:1)||Number(b.consecutive_any)-Number(a.consecutive_any)||a.s.full_name.localeCompare(b.s.full_name,'ru'));
  }
  function attendanceRiskPanel(groupId) {
    const rows=attendanceRiskRows(groupId),active=rows.filter(r=>r.severity!=='closed'),closed=rows.filter(r=>r.severity==='closed'),shown=state.attRiskTab==='closed'?closed:active;
    return `<section class="card card-pad att-risk-panel"><div class="card-head"><div><h3>Длительные отклонения</h3><p class="quiet">По одному случаю на студента за учебный год · пустая отметка не считается пропуском</p></div><button class="button small" data-action="att-export" data-kind="year">Весь учебный год Excel</button></div>
      <div class="att-case-tabs"><button class="glass-tab ${state.attRiskTab==='active'?'selected':''}" data-action="att-risk-tab" data-tab="active">Требуют внимания: ${active.length}</button><button class="glass-tab ${state.attRiskTab==='closed'?'selected':''}" data-action="att-risk-tab" data-tab="closed">Закрытые: ${closed.length}</button></div>
      <div class="att-case-list">${shown.map(r=>`<div class="att-case-row"><span class="att-case-dot ${r.severity}"></span><div><b>${esc(r.s.full_name)}</b><small>${esc(r.g.name)} · ${esc(r.reason)}${r.saved?.status==='watching'?' · под наблюдением':''}</small></div><span class="att-case-numbers">Нет ${r.absent} · больничный ${r.sick} · ушёл ${r.left_early}</span><button class="button small" data-action="att-risk-open" data-id="${esc(r.s.id)}">Открыть</button></div>`).join('')||`<div class="empty">${state.attRiskTab==='closed'?'Закрытых случаев пока нет.':'Студентов с длительными отклонениями сейчас нет.'}</div>`}</div></section>`;
  }
  function studentEventsPanel(groupId) {
    const store=attendanceStore(),events=store.events.filter(e=>(!groupId||e.group_id===groupId)&&['arrived','imported','departed','restored','renamed'].includes(e.event_type));
    const kinds=[['arrived','Прибыли'],['departed','Выбыли'],['renamed','Изменено ФИО']];
    return `<section class="card card-pad att-events-panel"><div class="card-head"><div><h3>Движение студентов · ${esc(state.attYear)}</h3><p class="quiet">Журнал начинает заполняться после обновления базы; прошлые изменения ФИО восстановить нельзя.</p></div><button class="button small" data-action="att-export" data-kind="events">Список Excel</button></div><div class="att-event-counts">${kinds.map(([key,label])=>`<span class="pill ${key==='departed'?'orange':'blue'}">${label}: ${events.filter(e=>e.event_type===key).length}</span>`).join('')}</div><div class="att-event-list">${events.slice(0,70).map(e=>`<div><span class="att-tag ${e.event_type==='departed'?'absent':'present'}">${esc(studentEventLabels[e.event_type]||e.event_type)}</span><b>${esc(e.event_type==='renamed'?`${e.previous_name||'—'} → ${e.new_name||'—'}`:e.new_name||e.previous_name||store.students.find(s=>s.id===e.student_id)?.full_name||'Студент')}</b><span>${esc(data.groups.find(g=>g.id===e.group_id)?.name||'')} · ${esc(e.effective_on)}</span></div>`).join('')||'<div class="empty">За выбранный учебный год записей пока нет.</div>'}</div>${events.length>70?`<p class="quiet">На экране первые 70 записей; в Excel — весь список.</p>`:''}</section>`;
  }
  function attendanceCaseForm(studentId) {
    const row=attendanceRiskRows().find(r=>r.student_id===studentId),s=attendanceStore().students.find(x=>x.id===studentId),saved=attendanceStore().cases.find(c=>c.student_id===studentId);
    if(!s)throw new Error('Студент не найден');
    return modalFrame('Случай посещаемости',`${s.full_name} · ${data.groups.find(g=>g.id===s.group_id)?.name||''}`,`<div class="att-case-detail"><p>${esc(row?.reason||'История посещаемости студента')}</p><p>За учебный год: <b>нет ${row?.absent||0}</b> · больничный ${row?.sick||0} · уходил ${row?.left_early||0}</p><p>Последнее посещение: ${row?.last_attended||'—'} · последняя отметка: ${row?.last_marked||'—'}</p></div>${canEditAttendance(s.group_id)?`<form id="att-case-form" data-id="${esc(s.id)}"><div class="field"><label>Действие куратора / примечание</label><textarea name="note" maxlength="1500" placeholder="Например: связались со студентом, ждём подтверждение">${esc(saved?.note||'')}</textarea></div><div class="field"><label>Состояние случая</label><select name="status" class="filter"><option value="active" ${!saved||saved.status==='active'?'selected':''}>В работе</option><option value="watching" ${saved?.status==='watching'?'selected':''}>Под наблюдением</option><option value="closed" ${saved?.status==='closed'?'selected':''}>Закрыть и перенести в историю</option></select></div><div class="modal-actions"><button class="button primary">Сохранить</button></div></form>`:'<p class="quiet">Статус меняет куратор своей группы или администрация.</p>'}`);
  }
  const practiceTotals=rows=>{const c={attended:0,absent:0,sick:0};rows.forEach(r=>Object.keys(c).forEach(k=>{c[k]+=Number(r[k])||0;}));return {...c,total:c.attended+c.absent+c.sick,pct:c.attended+c.absent+c.sick?Math.round(100*c.attended/(c.attended+c.absent+c.sick)):null};};
  function attendancePracticePanel(groupId) {
    const store=attendanceStore(),rows=(store.practiceSummary||[]).filter(r=>r.month===state.attMonth&&(!groupId||r.group_id===groupId)
      &&!store.students.find(s=>s.id===r.student_id)?.excluded),totals=practiceTotals(rows),byId=new Map(store.students.map(s=>[s.id,s]));
    const exceptions=attendanceMonthMarks(groupId).filter(m=>m.practice&&['absent','sick'].includes(m.status)).sort((a,b)=>b.day.localeCompare(a.day));
    return `<section class="card card-pad att-practice-panel"><div class="card-head"><div><h3>Производственная практика · ${esc(monthName(state.attMonth))}</h3><p class="quiet">Периоды назначаются отдельно каждому студенту. Учитываются только прошедшие учебные дни; болезни и отсутствия уменьшают показатель практики.</p></div><button class="button small" data-action="att-export" data-kind="practice">Практика Excel</button></div>
      <div class="practice-metrics"><span><b>${totals.attended}</b> на практике</span><span><b>${totals.absent}</b> отсутствовали</span><span><b>${totals.sick}</b> больничных</span><span><b>${totals.pct??'—'}${totals.pct===null?'':'%'}</b> посещение практики</span></div>
      <div class="practice-group-list">${[...new Set(rows.map(r=>r.group_id))].map(id=>{const c=practiceTotals(rows.filter(r=>r.group_id===id)),g=data.groups.find(x=>x.id===id);return `<span><b>${esc(g?.name||'Группа')}</b> · ${c.pct??'—'}${c.pct===null?'':'%'} · ${c.attended}/${c.total} дней</span>`;}).join('')||'<span class="quiet">В выбранном месяце практика пока не назначена.</span>'}</div>
      <details class="practice-details"><summary>Поимённо: ${rows.length} студентов · отклонений: ${exceptions.length}</summary><div class="table-wrap"><table class="table"><thead><tr><th>Группа</th><th>Студент</th><th>На практике</th><th>Нет</th><th>Больничный</th><th>Посещение</th></tr></thead><tbody>${rows.map(r=>{const c=practiceTotals([r]);return `<tr><td>${esc(data.groups.find(g=>g.id===r.group_id)?.name||'')}</td><td>${esc(byId.get(r.student_id)?.full_name||'Студент')}</td><td>${c.attended}</td><td>${c.absent}</td><td>${c.sick}</td><td>${c.pct??'—'}${c.pct===null?'':'%'}</td></tr>`;}).join('')}</tbody></table></div>${exceptions.length?`<h4>Больничные и отсутствия на практике</h4><div class="att-exceptions">${exceptions.slice(0,60).map(m=>`<div><span class="att-tag ${m.status}">${m.status==='sick'?'Больничный':'Нет на практике'}</span><b>${esc(byId.get(m.student_id)?.full_name||'Студент')}</b><span>${esc(m.day)} · ${esc(data.groups.find(g=>g.id===m.group_id)?.name||'')}</span></div>`).join('')}</div>`:''}</details></section>`;
  }
  function attendanceAnalyticsView() {
    const groups=visibleAttendanceGroups(),store=attendanceStore();
    const focus=state.attAnalyticsGroup,groupId=focus==='all'?null:focus;
    const marks=attendanceMonthMarks(groupId),all=attCounts(marks),dayMarks=marks.filter(m=>m.day===state.attDay);
    const scopedGroups=groups.filter(g=>!groupId||g.id===groupId),scopeName=groupId?scopedGroups[0]?.name||'Группа':'Все группы';
    const inGroup=store.students.filter(s=>scopedGroups.some(g=>g.id===s.group_id)&&!s.removed_at);
    const adultsCount=inGroup.filter(s=>s.excluded).length;
    const expected=scopedGroups.filter(g=>!attendanceHoliday(g.id,state.attDay)).reduce((n,g)=>n+store.students.filter(s=>s.group_id===g.id&&studentInHistory(s,state.attDay)).length,0);
    const studentsById=new Map(store.students.map(s=>[s.id,s]));
    const ranking=groups.map(g=>({g,...attCounts(attendanceMonthMarks(g.id))})).sort((a,b)=>(b.pct??-1)-(a.pct??-1)||a.g.name.localeCompare(b.g.name,'ru'));
    const [first,last]=yearBounds(state.attYear),months=Array.from({length:12},(_,i)=>shiftMonth(first,i));
    const trend=months.map(month=>{const c=attFromSummary(store.summary.filter(r=>r.month===month&&(groupId===null||r.group_id===groupId))),p=practiceTotals((store.practiceSummary||[]).filter(r=>r.month===month&&(!groupId||r.group_id===groupId)));return {visited:c.pct,practice:p.pct,absent:c.total?Math.round(100*c.absent/c.total):null,sick:c.total?Math.round(100*c.sick/c.total):null,left_early:c.total?Math.round(100*c.left_early/c.total):null};});
    const daily=Array.from({length:daysInMonth(state.attMonth)},(_,i)=>{const day=`${state.attMonth}-${String(i+1).padStart(2,'0')}`,c=attCounts(marks.filter(m=>m.day===day)),p=attCounts(marks.filter(m=>m.day===day&&m.practice));return {visited:c.pct,practice:p.pct,absent:c.total?Math.round(100*c.absent/c.total):null,sick:c.total?Math.round(100*c.sick/c.total):null,left_early:c.total?Math.round(100*c.left_early/c.total):null};});
    const exceptions=marks.filter(m=>['absent','sick','left_early'].includes(m.status))
      .filter(m=>state.attStatusFilter==='all'||m.status===state.attStatusFilter)
      .filter(m=>(studentsById.get(m.student_id)?.full_name||'').toLowerCase().includes(state.attQuery.toLowerCase()))
      .sort((a,b)=>b.day.localeCompare(a.day)||(studentsById.get(a.student_id)?.full_name||'').localeCompare(studentsById.get(b.student_id)?.full_name||'','ru'));
    return `<div class="page-title"><div><h2>Аналитика посещаемости</h2><p>По группам, студентам и дням · отдельно видны ушедшие с занятий</p></div><div class="title-actions"><button class="button" data-action="att-export" data-kind="analytics">Аналитика Excel</button><button class="button" data-action="att-presentation-open">Создать презентацию</button></div></div>
      <div class="att-selectors card card-pad"><label>Учебный год<select class="filter" id="att-year">${[...new Set([schoolYear(localDay()),...(data.groups||[]).map(g=>g.academic_year).filter(Boolean)])].sort().reverse().map(y=>`<option value="${esc(y)}" ${y===state.attYear?'selected':''}>${esc(y)}</option>`).join('')}</select></label><label>Месяц<input id="att-month" class="filter" type="month" min="${first}" max="${last}" value="${state.attMonth}"></label><label>День для проверки заполнения<input id="att-day-select" class="filter" type="date" min="${state.attMonth}-01" max="${state.attMonth}-${daysInMonth(state.attMonth)}" value="${state.attDay}"></label><label>Группа<select id="att-analytics-group" class="filter"><option value="all">Все группы</option>${attendanceGroupOptions(groups,focus)}</select></label></div>
      <p class="att-metric-scope"><strong>${esc(scopeName)} · ${esc(monthName(state.attMonth))}</strong><span>Первые шесть карточек — отметки за месяц. Каждый день студента считается отдельно; пустые дни не снижают процент.</span></p>
      <div class="att-metrics"><div class="att-metric"><strong>${all.pct??'—'}${all.pct===null?'':'%'}</strong><span>Посещение за месяц</span><small>${all.visited} из ${all.total} внесённых отметок, включая практику</small></div><div class="att-metric"><strong>${all.visited}</strong><span>Посещено учебных дней</span><small>Занятия и практика · за месяц</small></div><div class="att-metric practice"><strong>${all.practice_present}</strong><span>Дней на практике</span><small>За выбранный месяц</small></div><div class="att-metric danger"><strong>${all.absent}</strong><span>Дней без посещения</span><small>За выбранный месяц</small></div><div class="att-metric amber"><strong>${all.sick}</strong><span>Дней на больничном</span><small>За выбранный месяц</small></div><div class="att-metric violet"><strong>${all.left_early}</strong><span>Пришли и ушли · дней</span><small>За выбранный месяц</small></div><div class="att-metric"><strong>${dayMarks.length}/${expected}</strong><span>Отмечено за ${esc(state.attDay.slice(8))}.${esc(state.attDay.slice(5,7))}</span><small>Выбранный день · из студентов для ведомости</small></div><div class="att-metric membership"><strong>${inGroup.length}</strong><span>В составе ${groupId?'группы':'групп'}</span><small>Включая взрослых освобождённых: ${adultsCount}. Выбывшие не учтены.</small></div></div>
      <p class="quiet">На практике прошедший учебный день считается посещённым, если директор или администрация не указали болезнь либо отсутствие. Будущие дни не учитываются. Взрослые освобождённые остаются в составе группы, но исключены из отметок и процента посещения.</p>
      <div class="att-analytics-grid" data-ui-zone="attendance-analytics-charts"><section class="card card-pad" data-ui-block="months"><div class="card-head"><h3>Динамика по месяцам · ${esc(state.attYear)}</h3></div>${attendanceLineChart(trend,months.map(k=>monthName(k).split(' ')[0]))}</section><section class="card card-pad" data-ui-block="days"><div class="card-head"><h3>Дни месяца · ${esc(monthName(state.attMonth))}</h3></div>${attendanceLineChart(daily,daily.map((_,i)=>String(i+1)))}</section></div>
      ${attendancePracticePanel(groupId)}
      <div class="att-analytics-grid" data-ui-zone="attendance-analytics-lists"><section class="card card-pad" data-ui-block="groups"><div class="card-head"><h3>Группы по посещаемости</h3><button class="button small" data-action="att-export" data-kind="roster">Ведомость Excel</button></div><div class="att-ranking">${ranking.map((r,i)=>{const people=store.students.filter(s=>s.group_id===r.g.id&&!s.removed_at);return `<button data-action="att-open-group" data-id="${esc(r.g.id)}" class="att-rank"><span>${i+1}. <b>${esc(r.g.name)}</b></span><span class="att-track"><i style="width:${r.pct??0}%"></i></span><strong>${r.pct??'—'}${r.pct===null?'':'%'}</strong><small>В составе: ${people.length} · взрослых освобождённых: ${people.filter(s=>s.excluded).length} · ${r.visited}/${r.total} отметок${r.left_early?` · ушли: ${r.left_early}`:''}</small></button>`;}).join('')||'<div class="empty">Нет групп за выбранный год.</div>'}</div></section>
      <section class="card card-pad" data-ui-block="students"><div class="card-head"><h3>По фамилии и дню</h3><button class="button small" data-action="att-export" data-kind="exceptions">Скачать Excel</button></div><div class="att-exception-filters"><input id="att-query" class="search" placeholder="Найти студента" value="${esc(state.attQuery)}"><select class="filter" id="att-status-filter"><option value="all">Все отклонения</option>${['absent','sick','left_early'].map(x=>`<option value="${x}" ${state.attStatusFilter===x?'selected':''}>${attLabels[x]}</option>`).join('')}</select></div><div class="att-exceptions">${exceptions.slice(0,150).map(m=>`<div><span class="att-tag ${m.status}">${m.practice?(m.status==='absent'?'Нет на практике':'Больничный на практике'):attLabels[m.status]}</span><b>${esc(studentsById.get(m.student_id)?.full_name||'Студент')}</b><span>${esc(data.groups.find(g=>g.id===m.group_id)?.name||'')} · ${fmt(m.day+'T12:00:00Z')}</span></div>`).join('')||'<div class="empty">Записей по фильтру нет.</div>'}</div>${exceptions.length>150?`<p class="quiet">Показаны первые 150 записей из ${exceptions.length}; все доступны в Excel.</p>`:''}</section></div>
      <div class="att-annual-stack">${attendanceRiskPanel(groupId)}${studentEventsPanel(groupId)}</div>`;
  }
  function reportsView() {
    const c = calculations();
    return `<div class="page-title"><div><h2>Отчёты и презентации</h2><p>Скачать показатели и представить результаты на методическом собрании</p></div></div>
    <div class="report-preview"><div class="report-tile"><strong>${c.rows.length}</strong><span>Назначений в отчёте</span></div><div class="report-tile"><strong>${c.approved}</strong><span>Принято результатов</span></div><div class="report-tile"><strong>${c.pct}%</strong><span>Доля исполнения</span></div></div>
    <div class="grid-2" style="margin-top:13px" data-ui-zone="reports"><div class="card card-pad" data-ui-block="downloads"><div class="card-head"><h3>Скачать данные</h3></div><p class="muted" style="font-size:12px">Таблицы с поручениями, исполнителями и рейтингом в формате Excel.</p><div class="title-actions" style="justify-content:flex-start"><button class="button" data-action="export-assignments">${ico('download', 15)} Поручения Excel</button><button class="button" data-action="export-rating">${ico('download', 15)} Рейтинг Excel</button><button class="button" data-action="export-metrics">${ico('download', 15)} Показатели Excel</button><button class="button" data-action="export-chart">${ico('chart', 15)} Диаграмма SVG</button></div></div>
    <div class="card card-pad" data-ui-block="presentation"><div class="card-head"><h3>Презентация для собрания</h3></div><p class="muted" style="font-size:12px">Выберите слайды. Откроется презентация с листанием клавишами, её можно сохранить в PDF через печать.</p>
    <div class="checkboxes">${[['summary', 'Общие показатели'], ['trend', 'Динамика'], ['zones', 'Зоны внимания'], ['rating', 'Рейтинг'], ['deadlines', 'Ближайшие сроки']].map(([id, label]) => `<label class="checkchip"><input form="presentation-form" type="checkbox" name="sections" value="${id}" checked> ${label}</label>`).join('')}</div>
    <form id="presentation-form"><button class="button primary" type="submit" style="margin-top:14px">${ico('reports', 15)} Создать презентацию</button></form></div></div>`;
  }
  function settingsView() {
    const roleSettings = data.settings?.analytics_roles || [];
    const riskRules = attendanceRiskRules();
    const quota = state.storagePlan === 'pro' ? 100e9 : 1e9;
    const usage = state.storageUsage, used = Math.max(0, Number(usage?.bytes) || 0);
    const percent = Math.min(100, Math.round(used / quota * 100));
    const storageBody = demo ? '<div class="storage-alert">Демонстрационный режим. Объём реального Supabase появится здесь при входе в рабочую платформу.</div>'
      : state.storageLoading ? '<div class="storage-alert">Проверяем занятое место в Supabase…</div>'
      : state.storageError ? `<div class="storage-alert">${esc(state.storageError)}</div>`
      : usage ? `<div class="storage-summary"><div class="storage-metric"><strong>${storageSize(used)}</strong><span>Занято в этом проекте</span></div><div class="storage-metric"><strong>${storageSize(Math.max(0, quota - used))}</strong><span>Ориентировочно осталось</span></div><div class="storage-metric"><strong>${Number(usage.objects || 0).toLocaleString('ru-RU')}</strong><span>Файлов в корзинах</span></div></div>
        <div class="storage-track" role="progressbar" aria-label="Заполнено хранилище" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><span style="width:${percent}%"></span></div>
        <div class="storage-line"><span>${percent}% от выбранного ориентира</span><span>${storageSize(quota)}</span></div>
        <div class="storage-details"><span>Документы и вложения: ${storageSize(usage.file_bytes)}</span><span>Аватары: ${storageSize(usage.avatar_bytes)}</span>${used > Number(usage.file_bytes || 0) + Number(usage.avatar_bytes || 0) ? `<span>Другие корзины: ${storageSize(used - Number(usage.file_bytes || 0) - Number(usage.avatar_bytes || 0))}</span>` : ''}</div>
        <p class="storage-note">Проверено: ${esc(fmtTime(usage.checked_at))}. Учтены все файлы и версии в корзинах этого проекта.</p>` : '<div class="storage-alert">Нажмите «Обновить», чтобы проверить хранилище.</div>';
    return `<div class="page-title"><div><h2>Настройки платформы</h2><p>Доступ, хранилище и оформление интерфейса</p></div></div>
    <div class="grid-2"><div class="card card-pad"><div class="card-head"><h3>Статистика для сотрудников</h3></div><p class="muted" style="font-size:12px">По умолчанию её видят директор, администрация и рабочий персонал.</p><form id="settings-analytics"><div class="checkboxes">${[['teacher', 'Преподаватели'], ['master', 'Мастера'], ['curator', 'Кураторы']].map(([v, label]) => `<label class="checkchip"><input type="checkbox" name="stats" value="${v}" ${roleSettings.includes(v) ? 'checked' : ''}> ${label}</label>`).join('')}</div><button class="button primary" style="margin-top:15px">Сохранить доступ</button></form></div>
    <div class="card card-pad"><div class="card-head"><h3>Задания для директора</h3></div><p class="muted" style="font-size:12px">При выключенной настройке сотрудники не смогут назначить директору поручение.</p><label class="checkchip"><input id="allow-director" type="checkbox" ${data.settings?.allow_director_assignments ? 'checked' : ''}> Получать поручения от сотрудников</label></div></div>
    <div class="card card-pad storage-panel ${usage && !state.storageLoading && !state.storageError ? used >= quota ? 'over-limit' : used >= quota * .8 ? 'near-limit' : '' : ''}"><div class="card-head"><h3>Хранилище Supabase</h3><button class="button small" type="button" data-action="storage-refresh" ${state.storageLoading ? 'disabled' : ''}>${ico('clock', 15)} Обновить</button></div>
      <p class="muted">Сколько места занимают документы, фото, голосовые, архивы и аватары в этом проекте.</p>
      <div class="storage-controls"><label>Тариф для расчёта остатка<select class="filter" id="storage-plan"><option value="free" ${state.storagePlan === 'free' ? 'selected' : ''}>Free · 1 ГБ</option><option value="pro" ${state.storagePlan === 'pro' ? 'selected' : ''}>Pro · 100 ГБ</option></select></label><span class="quiet">Выбор меняет только шкалу на этом устройстве, а не ваш тариф Supabase.</span></div>
      ${storageBody}<p class="storage-note">Лимит файлов общий для всей организации Supabase. Если у вас есть другие проекты, точный общий остаток смотрите в <a href="https://supabase.com/dashboard/org/_/usage" target="_blank" rel="noopener noreferrer">Supabase → Usage</a>. Трафик скачивания и база данных считаются отдельно.</p></div>
    <div class="card card-pad" style="margin-top:13px"><div class="card-head"><h3>Пороги отклонений посещаемости</h3></div><p class="muted">Карточки в разделе «Анализ посещаемости» появляются автоматически. Значения меняет директор.</p><form id="risk-rules-form" class="att-risk-settings">${[['absentStreak','Прогулов подряд (красный)'],['sickStreak','Дней больничного подряд'],['anyStreak','Всего дней отсутствия подряд'],['missedPercent','Пропущено за 30 дней, %'],['minMarked','Минимум отмеченных дней'],['leftEarly','Уходов с занятий за год']].map(([key,label])=>`<label>${label}<input type="number" name="${key}" min="1" max="${key==='missedPercent'?100:90}" required value="${riskRules[key]}"></label>`).join('')}<button class="button primary">Сохранить пороги</button></form></div>
    <div class="card card-pad" style="margin-top:13px"><div class="card-head"><h3>Управление сотрудниками</h3></div><p class="muted" style="font-size:12px">Создание аккаунтов, выбор роли, назначение куратором и учебных групп.</p><div class="title-actions" style="justify-content:flex-start"><button class="button" data-nav="people">Сотрудники →</button><button class="button" data-nav="groups">Учебные группы →</button></div></div>
    <div class="card card-pad" style="margin-top:13px"><div class="card-head"><h3>Оформление интерфейса</h3></div><p class="muted">Цвета, читаемость, размеры и порядок блоков для всех сотрудников или для каждой роли отдельно.</p><button class="button primary" data-nav="design">${ico('design', 17)} Открыть режим дизайна</button></div>`;
  }
  function designView() {
    if (!isDirector()) return '';
    const doc = state.designDraft ||= cleanDesign(data.settings?.ui_design), scope = state.designScope;
    const theme = themeFor(scope, doc);
    const zones = state.designPage === 'dashboard' ? ['dashboard-management', 'dashboard-employee'] : state.designPage === 'attendance-analytics' ? ['attendance-analytics-charts', 'attendance-analytics-lists'] : designBlocks[state.designPage] ? [state.designPage] : [];
    const zone = zones.includes(state.designZone) ? state.designZone : (zones.includes(designZone(state.designPage, scope)) ? designZone(state.designPage, scope) : zones[0]);
    state.designZone = zone;
    const names = { 'dashboard-management': 'Обзор руководства', 'dashboard-employee': 'Обзор исполнителя', 'attendance-analytics-charts': 'Графики посещаемости', 'attendance-analytics-lists': 'Рейтинги и списки' };
    const blocks = designBlocks[zone] || [], currentOrder = layoutOrder(zone, scope, doc);
    const labelFor = id => blocks.find(([key]) => key === id)?.[1] || id;
    const colorControl = (field, label) => `<label class="design-control"><span>${label}</span><div class="design-color-row"><input type="color" data-design-field="${field}" value="${theme[field]}" aria-label="${label}"><code>${theme[field]}</code></div></label>`;
    const rangeControl = (field, label, min, max, unit) => `<label class="design-control"><span>${label}: <output data-design-output="${field}">${theme[field]}${unit}</output></span><input type="range" data-design-field="${field}" min="${min}" max="${max}" step="1" value="${theme[field]}"></label>`;
    const list = blocks.length ? `<div class="design-reorder" role="list" aria-label="Порядок блоков">${currentOrder.map((id, i) => `<div class="design-row" role="listitem" draggable="true" data-design-block="${id}" data-design-zone="${zone}"><span class="design-grip" aria-hidden="true">⠿</span><span class="design-row-number">${i + 1}</span><strong>${esc(labelFor(id))}</strong><div class="design-move"><button type="button" data-action="design-move" data-block="${id}" data-step="-1" ${i === 0 ? 'disabled' : ''} aria-label="Переместить ${esc(labelFor(id))} выше">↑</button><button type="button" data-action="design-move" data-block="${id}" data-step="1" ${i === currentOrder.length - 1 ? 'disabled' : ''} aria-label="Переместить ${esc(labelFor(id))} ниже">↓</button></div></div>`).join('')}</div>` : `<p class="quiet">В этом разделе отдельные блоки закреплены по порядку, чтобы таблицы и формы оставались удобными. Цвета и размеры изменятся здесь тоже.</p>`;
    const pageOptions = designPages.filter(([id]) => scope === 'all' || scope === 'director' || !(['reports', 'groups'].includes(id) && scope !== 'administration') && !(id === 'attendance-analytics' && !['administration', 'staff'].includes(scope)) && !(id === 'review' && !['administration', 'staff'].includes(scope)) && !(id === 'attendance' && !['administration', 'staff', 'curator'].includes(scope)) && !(id === 'analytics' && ['teacher', 'master', 'curator'].includes(scope) && !(data.settings?.analytics_roles || []).includes(scope)));
    const previewMenu = pageOptions.filter(([id]) => !['profile', 'attendance-analytics'].includes(id)).slice(0, 5);
    return `<div class="page-title"><div><h2>Режим дизайна</h2><p>Настройки → Режим дизайна · оформление всех разделов и ролей</p></div><div class="title-actions"><button class="button" type="button" data-nav="settings">← К настройкам</button><span class="pill blue">Доступно только директору</span></div></div>
      <div class="card card-pad design-intro"><div><strong>Как это работает</strong><p>«Все сотрудники» задаёт общий вид. Настройки отдельной роли заменяют только выбранные параметры. Здесь можно просмотреть вариант до сохранения; после сохранения сотрудники увидят его при следующем обновлении страницы.</p></div><button class="button primary" type="button" data-action="design-save">Сохранить оформление</button></div>
      <div class="design-selectors card card-pad"><label>Кому показывать<select id="design-scope" class="filter">${Object.entries(designScopes).map(([id, label]) => `<option value="${id}" ${scope === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label>Раздел для просмотра<select id="design-page" class="filter">${pageOptions.map(([id, label]) => `<option value="${id}" ${state.designPage === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label>${zones.length > 1 ? `<label>Часть страницы<select id="design-zone" class="filter">${zones.map(id => `<option value="${id}" ${zone === id ? 'selected' : ''}>${names[id] || id}</option>`).join('')}</select></label>` : ''}</div>
      <div class="design-workspace"><div class="design-panel card card-pad"><div class="card-head"><h3>Цвета и размеры</h3></div><div class="design-fields">${colorControl('accent', 'Цвет кнопок и выделений')}${colorControl('background', 'Фон страницы')}${colorControl('surface', 'Фон карточек')}${colorControl('ink', 'Цвет текста')}${rangeControl('fontSize', 'Размер текста', 14, 20, ' px')}${rangeControl('radius', 'Скругление карточек', 8, 26, ' px')}${rangeControl('sidebarWidth', 'Ширина меню', 218, 318, ' px')}<label class="design-control"><span>Плотность интерфейса</span><select class="filter" data-design-field="density"><option value="0" ${theme.density === 0 ? 'selected' : ''}>Компактно</option><option value="1" ${theme.density === 1 ? 'selected' : ''}>Сбалансированно</option><option value="2" ${theme.density === 2 ? 'selected' : ''}>Просторно</option></select></label></div><p class="quiet">Слишком светлые кнопки и слишком тёмные карточки автоматически приводятся к читаемому контрасту. Кнопка «Крупный текст» у сотрудников остаётся доступной.</p></div>
      <div class="design-panel card card-pad"><div class="card-head"><h3>Расположение</h3></div><p class="quiet">Перетащите строку или используйте стрелки. Меняются только самостоятельные блоки выбранного раздела.</p>${list}<div class="design-actions"><button class="button primary" type="button" data-action="design-save">Сохранить для сотрудников</button><button class="button" type="button" data-action="design-cancel">Отменить правки</button><button class="button danger" type="button" data-action="design-reset">Сбросить настройки: ${esc(designScopes[scope])}</button></div></div></div>
      <div class="card card-pad design-preview-card"><div class="card-head"><h3>Предпросмотр · ${esc(designScopes[scope])} · ${esc(designPages.find(([id]) => id === state.designPage)?.[1] || '')}</h3><span class="pill blue">До сохранения</span></div><div class="design-preview" style="${designPreviewStyle(theme)}"><div class="design-preview-sidebar"><img src="assets/logo.webp" alt="" width="38" height="38"><b>ФСХК</b>${previewMenu.map(([id, label], i) => `<span class="${i === 0 ? 'selected' : ''}">${esc(label)}</span>`).join('')}</div><div class="design-preview-main"><div class="design-preview-title"><b>${esc(designPages.find(([id]) => id === state.designPage)?.[1] || '')}</b><button type="button" disabled>Пример кнопки</button></div><div class="design-preview-tiles">${(blocks.length ? currentOrder : ['overview', 'activity', 'people']).map((id, i) => `<div class="design-preview-tile"><small>Блок ${i + 1}</small><strong>${esc(labelFor(id))}</strong><span>Текст и показатели для проверки читаемости</span></div>`).join('')}</div></div></div><p class="quiet">Предпросмотр показывает оформление и порядок блоков без персональных данных. Откройте нужный раздел, чтобы увидеть его с настоящим содержимым.</p></div>`;
  }
  function profileView() {
    const p = data.privateProfile || {};
    return `<div class="page-title"><div><h2>Мой профиль</h2><p>Контакты и сведения для восстановления. Их видите вы и директор.</p></div></div>
      <div class="card card-pad" style="max-width:720px"><div class="profile-identity">${avatar(me().id, 'avatar-large')}<div><strong>${esc(me().full_name)}</strong><div class="quiet">${esc(me().login)} · ${esc(roles[me().role])}${me().is_curator ? ' · Куратор' : ''}</div><label class="button small avatar-upload">${ico('plus', 14)} Выбрать фото<input type="file" id="avatar-input" accept="image/png,image/jpeg,image/webp" hidden></label>${me().avatar_path || me().avatar_data ? `<button class="button small" type="button" data-action="avatar-remove">Удалить фото</button>` : ''}<p class="hint">Фото JPG, PNG или WebP до 5 МБ. Будет обрезано в круг и доступно сотрудникам колледжа.</p></div></div>
      <form id="profile-form"><div class="grid-2"><div class="field"><label>Должность</label><input name="position" value="${esc(me().position)}" maxlength="180"></div><div class="field"><label>Дата рождения</label><input name="birthday" type="date" value="${esc(p.birthday || '')}"></div>
      <div class="field"><label>Адрес проживания</label><input name="address" value="${esc(p.address || '')}" maxlength="400"></div><div class="field"><label>Телефон</label><input name="phone" value="${esc(p.phone || '')}" maxlength="90"></div></div>
      <div class="field"><label>Резервная электронная почта</label><input name="recovery_email" type="email" value="${esc(p.recovery_email || '')}" maxlength="180"><span class="hint">Для связи с директором при восстановлении доступа; автоматическую отправку писем добавим после подключения почтового сервиса.</span></div><button class="button primary">Сохранить профиль</button></form></div>`;
  }
  function availableConversations() {
    return (data.conversations || []).filter(c => {
      if (c.kind === 'direct') return (data.members || []).some(m => m.conversation_id === c.id && m.user_id === me().id);
      return !c.target_role || canManage() || c.target_role === me().role || (c.target_role === 'curator' && me().is_curator);
    });
  }
  function chatTitle(c) {
    if (!c) return 'Выберите чат';
    if (c.kind === 'channel') return c.title;
    const other = (data.members || []).find(m => m.conversation_id === c.id && m.user_id !== me().id);
    return other ? profile(other.user_id).full_name : 'Личный чат';
  }
  const chatPartnerId = c => c?.kind === 'direct' ? (data.members || []).find(m => m.conversation_id === c.id && m.user_id !== me().id)?.user_id : null;
  function chatAudience(c) {
    if (!c) return [];
    if (c.kind === 'direct') return (data.members || []).filter(m => m.conversation_id === c.id).map(m => profile(m.user_id)).filter(p => p.active);
    return (data.profiles || []).filter(p => p.active && (!c.target_role || ['director','administration','staff'].includes(p.role) || p.role === c.target_role || (c.target_role === 'curator' && p.is_curator)));
  }
  const seenAt = (c, userId) => (data.reads || []).find(r => r.conversation_id === c?.id && r.user_id === userId)?.last_seen;
  function chatReaders(c, date) {
    return chatAudience(c).filter(p => (!date || p.id !== date.sender_id) && seenAt(c, p.id) && (!date || new Date(seenAt(c, p.id)) >= new Date(date.created_at)));
  }
  async function markChatRead(id = state.selectedChat) {
    if (!id || !availableConversations().some(c => c.id === id)) return;
    if (demo) {
      data.reads ||= [];
      const existing = data.reads.find(r => r.conversation_id === id && r.user_id === me().id);
      if (existing) existing.last_seen = new Date().toISOString();
      else data.reads.push({ conversation_id: id, user_id: me().id, last_seen: new Date().toISOString() });
      data.notifications.filter(n => n.user_id === me().id && n.conversation_id === id).forEach(n => { n.read_at = new Date().toISOString(); });
      saveDemo();
    } else {
      await rpc('mark_conversation', { p_conversation: id });
      const existing = (data.reads || []).find(r => r.conversation_id === id && r.user_id === me().id);
      if (existing) existing.last_seen = new Date().toISOString();
      (data.notifications || []).filter(n => n.user_id === me().id && n.conversation_id === id).forEach(n => { n.read_at = new Date().toISOString(); });
    }
  }
  function chatInfo(c, message) {
    const people = chatAudience(c).filter(p => !message || p.id !== message.sender_id);
    return modalFrame(message ? 'Просмотры сообщения' : 'Просмотры чата', message ? `Отправлено: ${fmtTime(message.created_at)} · ${chatTitle(c)}` : chatTitle(c),
      `<div class="reader-list">${people.map(p => { const date = seenAt(c,p.id), seen = date && (!message || new Date(date) >= new Date(message.created_at)); return `<div class="reader-row">${avatar(p.id)}<b>${esc(p.full_name)}</b><span class="pill ${seen?'green':'orange'}">${seen?`Просмотрено ${fmtTime(date)}`:'Пока не просмотрено'}</span></div>`; }).join('') || '<div class="empty">Других участников нет.</div>'}</div>`, true);
  }
  const emojis = ['👍', '❤️', '😂', '😮', '😢', '🙏', '👏', '🎉', '🔥', '😊', '😍', '😡'];
  function reactionStrip(kind, targetId) {
    const rows = (data.reactions || []).filter(r => kind === 'message' ? r.message_id === targetId : r.attachment_id === targetId);
    const active = state.reactionPicker === `${kind}:${targetId}`;
    return `<div class="reaction-strip" aria-label="Реакции">${emojis.map(emoji => {
      const voters = rows.filter(r => r.emoji === emoji);
      return voters.length ? `<button type="button" class="reaction-chip ${voters.some(r => r.user_id === me().id) ? 'chosen' : ''}" data-action="reaction-set" data-kind="${kind}" data-id="${esc(targetId)}" data-emoji="${emoji}" title="${esc(voters.map(r => profile(r.user_id).full_name).join(', '))}" aria-label="${emoji}: ${voters.length}">${emoji} <span>${voters.length}</span></button>` : '';
    }).join('')}<button type="button" class="reaction-trigger" data-action="reaction-picker" data-kind="${kind}" data-id="${esc(targetId)}" title="Добавить реакцию" aria-label="Выбрать реакцию" aria-expanded="${active}">☺</button>${active ? `<div class="reaction-picker">${emojis.map(emoji => `<button type="button" data-action="reaction-set" data-kind="${kind}" data-id="${esc(targetId)}" data-emoji="${emoji}" title="Реакция ${emoji}">${emoji}</button>`).join('')}</div>` : ''}</div>`;
  }
  const isVoice = item => String(item?.mime_type || item?.type || '').startsWith('audio/') || /^Голосовое_/i.test(item?.file_name || item?.name || '');
  const isOffice = item => /\.(docx|xlsx)$/i.test(item?.file_name || item?.name || '') && item?.context === 'task';
  const voiceDuration = item => state.voiceDurations[item.id] ?? Number(String(item.file_name || '').match(/^Голосовое_(\d+)s_/i)?.[1] || 0);
  const attachmentCanRemove = a => a.owner_id === me().id && (a.context === 'chat' || (a.context === 'submission' ? assignment(a.assignment_id)?.status !== 'approved' : a.context === 'task' ? ['active', 'paused'].includes(task(a.task_id)?.state) : assignment(a.assignment_id)?.status === 'submitted'));
  function waveHeights(item) {
    const saved = String(item.file_name || '').match(/^Голосовое_\d+s_([0-9a-f]{32})_/i)?.[1];
    if (saved) return [...saved].map(ch => 5 + parseInt(ch, 16));
    const seed = [...String(item.id)].reduce((sum, ch) => (sum * 33 + ch.charCodeAt(0)) >>> 0, 7);
    return Array.from({ length: 32 }, (_, index) => 5 + ((seed + index * 17 + index * index * 7) % 16));
  }
  function voiceNote(item) {
    const p = profile(item.owner_id), current = state.playback?.id === item.id, audio = current ? state.playback.audio : null;
    const playing = current && !audio.paused && !audio.ended, duration = voiceDuration(item), position = current ? audio.currentTime : 0;
    const progress = duration ? Math.min(100, Math.round(position / duration * 100)) : 0;
    const bars = waveHeights(item).map(height => `<i style="height:${height}px"></i>`).join('');
    return `<div class="voice-note-wrap"><div class="voice-note" data-voice-player="${esc(item.id)}">${avatar(p.id, 'voice-avatar')}
      <button class="voice-play" type="button" data-action="voice-toggle" data-id="${esc(item.id)}" aria-label="${playing ? 'Пауза' : 'Воспроизвести голосовое'}">${ico(playing ? 'pause' : 'play', 19)}</button>
      <div class="voice-content"><span class="voice-author">${esc(p.full_name)}</span><button class="voice-wave" type="button" data-action="voice-seek" data-id="${esc(item.id)}" aria-label="Перемотать голосовое по звуковой дорожке" style="--played:${progress}%"><span class="voice-bars">${bars}</span><span class="voice-bars voice-bars-played">${bars}</span></button><span class="voice-time"><span data-voice-clock>${clock(position)}</span><span data-voice-duration>${duration ? clock(duration) : '—:—'}</span></span></div>
      ${attachmentCanRemove(item) ? `<button class="voice-remove" type="button" data-action="remove-file" data-id="${esc(item.id)}" aria-label="Удалить своё голосовое">×</button>` : ''}</div>${item.context === 'chat' ? '' : reactionStrip('attachment', item.id)}</div>`;
  }
  function fileLinks(context, id) {
    const files = (data.attachments || []).filter(a => (context === 'task' ? a.context === 'task' && a.task_id === id : context === 'chat' ? a.context === 'chat' && a.message_id === id : a.context === context && a.assignment_id === id));
    if (!files.length) return '';
    const voice = files.filter(isVoice).map(voiceNote).join('');
    const regular = files.filter(a => !isVoice(a)).map(a => `<div class="file-item ${isOffice(a)?'office-file':''}">${ico(isOffice(a)?'reports':'paperclip', 16)}<span class="file-name">${esc(a.file_name)}${isOffice(a)?`<small>Общий документ · версия ${a.office_version||1}${a.office_saved_at?` · изменено ${fmtTime(a.office_saved_at)}`:''}</small>`:''}</span>${isOffice(a)?`<button type="button" class="office-open" data-action="office-open" data-id="${esc(a.id)}">${task(a.task_id)?.state==='active'?'Открыть и редактировать':'Открыть для просмотра'}</button><button type="button" data-action="office-history" data-id="${esc(a.id)}">Версии</button>`:''}${/^(image\/|video\/|application\/pdf)/.test(a.mime_type || '') ? `<button type="button" data-action="preview-file" data-id="${esc(a.id)}">Просмотр</button>` : ''}<button type="button" data-action="open-file" data-id="${esc(a.id)}">Скачать</button>${attachmentCanRemove(a) ? `<button type="button" data-action="remove-file" data-id="${esc(a.id)}" aria-label="Удалить файл">×</button>` : ''}</div>`).join('');
    return voice + (regular ? `<div class="file-list">${regular}</div>` : '');
  }
  function recordingButton(target) {
    const active = state.recorder?.state === 'recording' && state.recordingTarget === target;
    return `<button class="button small voice-record ${target === 'chat' ? 'voice-record-compact' : ''} ${active ? 'recording' : ''}" type="button" data-action="record" data-target="${target}" aria-label="${active ? 'Остановить запись голосового' : 'Записать голосовое'}" aria-pressed="${active}" title="${active ? 'Остановить запись' : 'Записать голосовое'}"><span class="record-icon">${ico('mic', target === 'chat' ? 19 : 17)}</span><span class="record-signal" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="record-label">${target === 'chat' ? '' : active ? 'Остановить' : 'Записать голосовое'}</span><span class="record-clock">${active ? clock(state.recordingSeconds) : ''}</span></button>`;
  }
  const pendingDescription = files => files.map(f => isVoice(f) ? `Голосовое сообщение (${clock(Number(f.name.match(/^Голосовое_(\d+)s_/i)?.[1] || 0))})` : f.name).join(', ');
  function chatUI(mini = false) {
    const latest = new Map();
    for (const m of data.messages || []) if (!latest.has(m.conversation_id) || new Date(m.created_at) > new Date(latest.get(m.conversation_id).created_at)) latest.set(m.conversation_id, m);
    const convs = availableConversations().slice().sort((a, b) => new Date(latest.get(b.id)?.created_at || 0) - new Date(latest.get(a.id)?.created_at || 0) || chatTitle(a).localeCompare(chatTitle(b), 'ru'));
    const c = convs.find(x => x.id === state.selectedChat) || convs[0];
    const query = state.chatSearch.trim().toLocaleLowerCase('ru-RU');
    const unreadFor = id => (data.notifications || []).filter(n => n.user_id === me().id && n.conversation_id === id && !n.read_at).length;
    const filtered = convs.filter(v => (!query || chatTitle(v).toLocaleLowerCase('ru-RU').includes(query)) && (state.chatFilter !== 'unread' || unreadFor(v.id)));
    const known = new Set(convs.map(chatPartnerId).filter(Boolean));
    const people = query.length >= 2 && state.chatFilter !== 'unread' ? (data.profiles || []).filter(p => p.active && p.id !== me().id && !known.has(p.id) && p.full_name.toLocaleLowerCase('ru-RU').includes(query)).slice(0, 8) : [];
    const navigation = `<div class="chat-list" data-ui-block="conversations"><div class="chat-list-head"><strong>Чаты</strong><button class="chat-new-button" type="button" data-action="chat-new" aria-label="Новый личный диалог" title="Новый личный диалог">${ico('plus', 20)}</button></div>
      <label class="chat-search-wrap">${ico('search', 18)}<input id="chat-search" type="search" placeholder="Поиск чата или сотрудника" value="${esc(state.chatSearch)}" aria-label="Поиск чата или сотрудника"></label>
      <div class="chat-tabs"><button type="button" data-action="chat-filter" data-value="all" class="${state.chatFilter === 'all' ? 'selected' : ''}">Все</button><button type="button" data-action="chat-filter" data-value="unread" class="${state.chatFilter === 'unread' ? 'selected' : ''}">Непрочитанные${chatUnread() ? ` · ${chatUnread()}` : ''}</button></div>
      <div class="chat-list-items" id="${mini ? 'mini-list-items' : 'chat-list-items'}">${filtered.map(v => {
        const last = latest.get(v.id), count = unreadFor(v.id), attachments = last && (data.attachments || []).filter(a => a.context === 'chat' && a.message_id === last.id);
        const summary = !last ? 'Начните разговор' : last.deleted_at ? 'Сообщение удалено' : last.body?.trim() ? last.body.trim().replace(/\s+/g, ' ').slice(0, 95) : attachments?.some(isVoice) ? '🎙 Голосовое сообщение' : attachments?.length ? '📎 Вложение' : 'Вложение удалено';
        return `<button class="chat-entry ${c?.id === v.id ? 'selected' : ''}" data-action="chat-select" data-id="${esc(v.id)}">${chatPartnerId(v) ? avatar(chatPartnerId(v)) : `<span class="bubble">${ico('chat', 21)}</span>`}<span class="chat-entry-content"><strong>${esc(chatTitle(v))}</strong><small>${esc(summary)}</small></span><span class="chat-entry-side"><time>${last ? fmt(last.created_at, { hour: '2-digit', minute: '2-digit' }) : ''}</time>${count ? `<b class="unread">${count}</b>` : ''}</span></button>`;
      }).join('')}${people.length ? `<div class="chat-search-title">Сотрудники</div>${people.map(p => `<button class="chat-entry" data-action="direct-chat" data-id="${esc(p.id)}">${avatar(p.id)}<span class="chat-entry-content"><strong>${esc(p.full_name)}</strong><small>Начать личный диалог</small></span></button>`).join('')}` : ''}${!filtered.length && !people.length ? `<div class="chat-list-empty">${state.chatFilter === 'unread' ? 'Непрочитанных диалогов нет' : 'Ничего не найдено'}</div>` : ''}</div></div>`;
    const msgs = (data.messages || []).filter(m => m.conversation_id === c?.id).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    let previousDay = '';
    const messages = msgs.map(m => {
      const day = fmt(m.created_at, { day: 'numeric', month: 'long', year: 'numeric' });
      const separator = day !== previousDay ? `<div class="chat-day">${esc(day)}</div>` : '';
      previousDay = day;
      const mine = m.sender_id === me().id, chatFiles = (data.attachments || []).filter(a => a.context === 'chat' && a.message_id === m.id), voiceOnly = !m.deleted_at && !m.body.trim() && chatFiles.some(isVoice);
      const readers = chatReaders(c, m).length;
      return `${separator}<div class="message ${mine ? 'mine' : ''} ${voiceOnly ? 'voice-message' : ''} ${m.deleted_at ? 'deleted-message' : ''} ${state.reactionPicker === `message:${m.id}` ? 'reaction-open' : ''}">${m.deleted_at ? '<em>Сообщение удалено</em>' : `${!mine && c?.kind === 'channel' && !voiceOnly ? `<div class="message-author">${avatar(m.sender_id, 'avatar-small')}<span class="sender">${esc(profile(m.sender_id).full_name)}</span></div>` : ''}${m.body ? `<div class="message-text">${linkify(m.body)}</div>` : !chatFiles.length ? '<div class="message-text"><em>Вложение удалено</em></div>' : ''}${fileLinks('chat', m.id)}`}<div class="message-foot"><span class="when">${fmt(m.created_at, { hour: '2-digit', minute: '2-digit' })}${m.edited_at && !m.deleted_at ? ' · изменено' : ''}</span><button data-action="message-readers" data-id="${esc(m.id)}" title="Кто просмотрел сообщение" aria-label="Просмотры сообщения: ${readers}">${ico('eye', 14)} ${readers}</button>${m.deleted_at ? '' : reactionStrip('message', m.id)}${mine && !m.deleted_at ? `<details class="message-tools"><summary title="Действия с сообщением" aria-label="Действия с сообщением">⋯</summary><div class="message-tools-menu"><button data-action="message-edit" data-id="${esc(m.id)}">Изменить</button><button data-action="message-delete" data-id="${esc(m.id)}">Удалить</button></div></details>` : ''}</div></div>`;
    }).join('');
    return `<div class="chat-layout ${mini ? 'chat-compact' : ''}" ${mini ? '' : 'data-ui-zone="chat"'}>${navigation}<div class="chat-screen" ${mini ? '' : 'data-ui-block="messages"'}><div class="chat-header"><div class="chat-contact">${chatPartnerId(c) ? avatar(chatPartnerId(c)) : `<span class="bubble">${ico('chat', 20)}</span>`}<span><strong>${esc(chatTitle(c))}</strong><small>${c?.kind === 'channel' ? c.target_role ? 'Групповой чат' : 'Общий чат колледжа' : chatPartnerId(c) ? isOnline(profile(chatPartnerId(c))) ? 'В сети' : 'Не в сети' : 'Выберите диалог'}</small></span></div>${c ? `<button class="chat-header-action" data-action="chat-readers" data-id="${esc(c.id)}" title="Кто открывал чат">${ico('eye', 17)} <span>Просмотры</span></button>` : ''}</div>
      <div class="chat-messages" id="${mini ? 'mini-messages' : 'chat-messages'}" data-conversation="${esc(c?.id || '')}">${msgs.length ? messages : '<div class="chat-empty">Выберите диалог или напишите первое сообщение.</div>'}</div>
      ${c ? `<form class="chat-compose" data-chat-form="${esc(c.id)}"><label class="chat-compose-icon" title="Прикрепить файл" aria-label="Прикрепить файл">${ico('paperclip', 21)}<input type="file" data-chat-files multiple></label><textarea name="body" rows="1" placeholder="Введите сообщение" aria-label="Сообщение" title="Enter — отправить; Ctrl+Enter — новая строка">${esc(state.chatDraft)}</textarea>${recordingButton('chat')}<button class="chat-send" type="submit" title="Отправить сообщение" aria-label="Отправить сообщение">${ico('send', 21)}</button></form><div class="voice-draft" data-chat-draft ${state.chatFiles.length ? '' : 'hidden'}>${state.chatFiles.length ? `Готово к отправке: ${esc(pendingDescription(state.chatFiles))}` : ''}</div>` : ''}</div></div>`;
  }
  function chatView() { return `<div class="page-title"><div><h2>Чат колледжа ${chatUnread() ? `<span class="page-unread">${chatUnread()} новых</span>` : ''}</h2><p>Личные сообщения, групповые каналы, файлы и голосовые</p></div><button class="button" data-action="chat-new">${ico('plus', 15)} Личный диалог</button></div><div class="card chat-layout-wrap">${chatUI()}</div>`; }
  function notificationPopup() {
    const mine = (data.notifications || []).filter(n => n.user_id === me().id).slice(0, 20);
    return `<div class="notification-pop">${mine.length ? mine.map(n => `<div class="notification-item ${n.read_at ? '' : 'unread'}" data-action="notification" data-id="${esc(n.id)}"><b>${esc(n.body)}</b><small>${fmtTime(n.created_at)}</small></div>`).join('') : `<div class="empty">Уведомлений пока нет.</div>`}</div>`;
  }
  function renderLogin() {
    el.innerHTML = `<div class="login-layout"><div class="login-art"><img src="assets/logo.webp" width="105" height="105" alt="Герб Федоровского сельскохозяйственного колледжа"><h1>ФСХК<br>Мониторинг платформа</h1><p>Поручения, прозрачные результаты, аналитика и общение сотрудников в одном пространстве.</p><p><a href="about.html">Подробнее о платформе колледжа</a></p></div><div class="login-form-wrap"><div class="card login-card"><div class="title-actions" style="justify-content:flex-end;margin-bottom:15px"><button class="button" type="button" data-action="toggle-text" aria-pressed="${state.largeText}">${state.largeText ? 'Аа · Обычный текст' : 'Аа · Крупный текст'}</button></div><h2>Вход в платформу</h2><p>Используйте логин и пароль, выданные директором.</p><form id="login-form"><div class="field"><label>Логин (электронная почта)</label><input type="email" name="email" autocomplete="username" required placeholder="login@fshk.kz"></div><div class="field"><label>Пароль</label><input type="password" name="password" autocomplete="current-password" required placeholder="••••••••••"></div><button class="button primary block">Войти →</button></form><p class="quiet" style="margin-top:20px">Если доступ не работает, обратитесь к директору для смены пароля.</p></div></div></div>`;
  }
  function render() {
    document.documentElement?.classList?.toggle('large-text', state.largeText);
    applyTheme();
    if (me() && state.modal?.type === 'office' && $('office-container')) return; // Не пересоздаём открытый редактор с несохранёнными правками.
    if (!me()) { renderLogin(); return; }
    const chatPositions = ['chat-messages','mini-messages'].map(id => { const box = $(id); return [id, box ? { conversation: box.dataset?.conversation, top: box.scrollTop, nearBottom: box.scrollHeight - box.clientHeight - box.scrollTop < 45 } : null]; });
    if (!canAnalyze() && ['analytics', 'reports'].includes(state.view)) state.view = 'dashboard';
    if (!canAttend() && state.view === 'attendance') state.view = 'dashboard';
    if (!canAttendAnalyze() && state.view === 'attendance-analytics') state.view = 'dashboard';
    if (!canManage() && state.view === 'review') state.view = 'dashboard';
    if (!['director','administration'].includes(me().role) && state.view === 'groups') state.view = 'dashboard';
    if (!canExportReports() && state.view === 'reports') state.view = 'dashboard';
    if (!isDirector() && ['settings', 'design'].includes(state.view)) state.view = 'dashboard';
    const menu = [['dashboard', 'Контроль работы'], ['tasks', 'Поручения'], ['review', 'На проверке'], ['analytics', 'Аналитика'], ['attendance', 'Посещаемость'], ['attendance-analytics', 'Анализ посещаемости'], ['chat', 'Чат'], ['people', 'Сотрудники'], ['groups', 'Учебные группы'], ['reports', 'Отчёты'], ['settings', 'Настройки']]
      .filter(([id]) => !(['analytics', 'reports'].includes(id) && !canAnalyze()) && !(id === 'review' && !canManage()) && !(id === 'attendance' && !canAttend()) && !(id === 'attendance-analytics' && !canAttendAnalyze()) && !(id === 'groups' && !['director','administration'].includes(me().role)) && !(id==='reports'&&!canExportReports()) && !(isDirector() === false && ['settings', 'design'].includes(id)));
    const pending = (data.assignments || []).filter(a => a.user_id === me().id && ['assigned', 'revision'].includes(a.status) && task(a.task_id)?.state === 'active').length;
    const toReview = (data.assignments || []).filter(a => a.status === 'submitted' && (isDirector() || task(a.task_id)?.creator_id === me().id) && task(a.task_id)?.state === 'active').length;
    const date = fmt(new Date(), { day: 'numeric', month: 'long', year: 'numeric' });
    const pages = { dashboard, tasks: tasksView, review: reviewQueue, analytics: analyticsView, attendance: attendanceView, 'attendance-analytics': attendanceAnalyticsView, chat: chatView, people: peopleView, groups: groupsView, reports: reportsView, settings: settingsView, design: designView, profile: profileView };
    const menuSections = { dashboard:'РАБОЧАЯ ОБЛАСТЬ', attendance:'УЧЕБНЫЙ ПРОЦЕСС', chat:'ОБЩЕНИЕ И КОМАНДА', reports:'СИСТЕМА', settings:'СИСТЕМА' };
    const currentLabel = state.view === 'design' ? 'Режим дизайна' : state.view === 'profile' ? 'Профиль' : menu.find(([id]) => id === state.view)?.[1] || 'Рабочий стол';
    el.innerHTML = `<div class="shell"><aside class="sidebar"><div class="brand"><img src="assets/logo.webp" width="49" height="49" alt="Герб колледжа"><div><strong>ФСХК</strong><small>МОНИТОРИНГ ПЛАТФОРМА</small></div></div><nav class="nav" aria-label="Разделы платформы">${menu.map(([id, label], index) => `${menuSections[id] && (index === 0 || menuSections[menu[index - 1][0]] !== menuSections[id]) ? `<span class="nav-section">${menuSections[id]}</span>` : ''}<button data-nav="${id}" class="${state.view === id || (id === 'settings' && state.view === 'design') ? 'active' : ''}" title="${label}">${ico(id, 19)}<span>${label}</span>${(id === 'tasks' && pending) || (id === 'review' && toReview) || (id === 'chat' && chatUnread()) ? `<span class="nav-count">${id === 'review' ? toReview : id === 'tasks' ? pending : chatUnread()}</span>` : ''}</button>`).join('')}</nav><div class="sidebar-bottom"><span class="sidebar-account-label">ВАШ АККАУНТ</span><div class="sidebar-account">${avatar(me().id)}<span><b title="${esc(me().full_name)}">${esc(shortName(me().full_name))}</b><small>${esc(roles[me().role])}</small></span></div><button class="button small signout" data-action="signout">${ico('logout', 14)} Выйти</button></div></aside>
    <main class="main view-${esc(state.view)}"><div class="topbar"><div class="topbar-context"><span>ФСХК / РАБОЧЕЕ ПРОСТРАНСТВО</span><strong>${esc(currentLabel)}</strong></div><span class="date">${date}</span><button class="top-btn" data-action="toggle-text" aria-pressed="${state.largeText}" title="Изменить размер текста">${state.largeText ? 'Аа · Обычный текст' : 'Аа · Крупный текст'}</button>${canAnalyze() ? `<select class="filter" id="period-select" aria-label="Период аналитики"><option value="year" ${state.period === 'year' ? 'selected' : ''}>Этот год</option><option value="month" ${state.period === 'month' ? 'selected' : ''}>Последние 30 дней</option><option value="all" ${state.period === 'all' ? 'selected' : ''}>Всё время</option></select>` : ''}${demo ? `<select class="filter" id="demo-role" aria-label="Демонстрационная роль">${data.profiles.filter(p => p.active).map(p => `<option value="${p.id}" ${p.id === me().id ? 'selected' : ''}>${esc(roles[p.role])}: ${esc(p.full_name)}</option>`).join('')}</select>` : ''}
    <div class="bell-wrap"><button class="top-btn" data-action="notifications" aria-label="Уведомления">${ico('bell', 18)}</button>${unread() ? `<span class="dot">${unread()}</span>` : ''}${state.notifyOpen ? notificationPopup() : ''}</div>
    <button class="user-pill" data-nav="profile" title="${esc(me().full_name)}" aria-label="Профиль: ${esc(me().full_name)}">${avatar(me().id)}<span><b>${esc(shortName(me().full_name))}</b><small class="role">${esc(roles[me().role])}</small></span></button></div>
    ${state.view === 'dashboard' ? `<section class="hero hero-dashboard"><div class="hero-content"><span class="hero-kicker"><i></i> ЕДИНАЯ ПЛАТФОРМА КОЛЛЕДЖА</span><h1>Рабочий стол</h1><p>Поручения, посещаемость и результаты команды — в одном понятном пространстве.</p><div class="hero-actions"><button class="glass-tab selected" data-nav="dashboard">${ico('dashboard', 15)} Обзор</button><button class="glass-tab" data-nav="tasks">${ico('tasks', 15)} Поручения</button>${canAttend()?`<button class="glass-tab" data-nav="attendance">${ico('calendar',15)} Посещаемость</button>`:''}</div></div><div class="hero-focus"><span>В ФОКУСЕ</span><strong>${pending + toReview}</strong><small>${canManage() ? 'поручений и результатов требуют вашего внимания' : 'поручений ждут вашего результата'}</small></div></section>` : ''}
    ${demo ? `<div class="demo-banner">Демонстрация: вы видите вымышленные данные. Изменения сохраняются только в этом браузере. Для общей работы подключите Supabase по инструкции.</div>` : ''}
    ${(pages[state.view] || dashboard)()}</main></div>${state.view !== 'chat' ? `<div class="mini-chat">${state.chatMini ? `<div class="mini-panel ${state.chatExpanded ? 'expanded' : ''}" role="dialog" aria-label="Быстрый чат"><div class="mini-head"><span>${ico('chat', 19)} Чат ФСХК ${chatUnread() ? `<span class="mini-unread">${chatUnread()}</span>` : ''}</span><div class="mini-controls"><button type="button" data-action="mini-expand" aria-label="${state.chatExpanded ? 'Уменьшить окно чата' : 'Развернуть окно чата'}" title="${state.chatExpanded ? 'Уменьшить окно' : 'Развернуть окно'}">${state.chatExpanded ? '❐' : '⛶'}</button><button type="button" data-nav="chat" aria-label="Открыть вкладку чата" title="Открыть вкладку">${ico('chat', 18)}</button><button type="button" data-action="mini-chat" aria-label="Свернуть чат" title="Свернуть чат">−</button></div></div>${chatUI(true)}</div>` : ''}<button class="mini-launch ${state.chatMini ? 'opened' : ''}" data-action="mini-chat" aria-label="${state.chatMini ? 'Свернуть чат' : `Открыть чат${chatUnread() ? `, ${chatUnread()} новых сообщений` : ''}`}" aria-expanded="${state.chatMini}" title="${state.chatMini ? 'Свернуть чат' : 'Открыть чат'}">${ico('chat', 27)}${chatUnread() ? `<span class="mini-launch-count">${chatUnread()}</span>` : ''}</button></div>` : ''}
    ${state.modal ? renderModal() : ''}`;
    applyLayouts();
    for (const [id, position] of chatPositions) { const box = $(id); if (box) box.scrollTop = position?.conversation === box.dataset?.conversation && !position.nearBottom ? position.top : box.scrollHeight; }
    updateVoicePlayers();
    updateRecordIndicators();
    void hydrateAvatars();
  }
  function modalFrame(title, subtitle, body, wide = false) { return `<div class="modal-backdrop" data-action="close-backdrop"><section class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header class="modal-head"><div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div><button class="close" data-action="close-modal" aria-label="Закрыть">×</button></header>${body}</section></div>`; }
  function uploadField() { return `<div class="field"><label>Файлы, фото, видео, аудио или архивы (до 50 МБ каждый)</label><div class="file-pick"><input id="modal-files" type="file" multiple>${recordingButton('modal')}</div><span class="hint" id="pending-hint">${state.pendingFiles.length ? `Готово к отправке: ${esc(pendingDescription(state.pendingFiles))}` : 'Прикреплять файлы необязательно.'}</span></div>`; }
  function taskForm(t) {
    const edit = !!t;
    const audience = edit ? `<p class="quiet">Список получателей после отправки закреплён. Чтобы изменить его, создайте новое поручение.</p>` : `<div class="field"><label>Выберите категории</label><div class="checkboxes">${[['administration', 'Администрация'], ['staff', 'Рабочий персонал'], ['teacher', 'Преподаватели'], ['master', 'Мастера'], ['curator', 'Кураторы'], ['all', 'Всем']].map(([r, label]) => `<label class="checkchip"><input type="checkbox" name="target" value="${r}"> ${label}</label>`).join('')}</div></div>
      <div class="field"><label>Или отметьте отдельных сотрудников</label><div style="max-height:155px;overflow:auto;border:1px solid #e4eaf6;padding:8px;border-radius:12px"><div class="checkboxes">${data.profiles.filter(p => p.active && (p.role !== 'director' || (data.settings?.allow_director_assignments && p.id !== me().id))).map(p => `<label class="checkchip"><input type="checkbox" name="recipient" value="${esc(p.id)}"> ${esc(p.full_name)}</label>`).join('')}</div></div></div>`;
    return modalFrame(edit ? 'Редактировать поручение' : 'Новое поручение', edit ? 'Название, описание и срок будут обновлены у получателей' : 'Поручение получат выбранные сотрудники и категории',
      `<form id="task-form" data-task-id="${esc(t?.id || '')}"><div class="field"><label>Название поручения *</label><input name="title" maxlength="180" minlength="3" required value="${esc(t?.title || '')}" placeholder="Например: подготовить отчёт"></div>
      <div class="field"><label>Описание</label><textarea name="description" maxlength="12000" placeholder="Что нужно выполнить и в каком формате представить результат">${esc(t?.description || '')}</textarea></div>${audience}
      <div class="grid-2"><div class="field"><label>Срок: дата и время</label><input type="datetime-local" name="due_date" value="${localInput(t?.due_at)}"></div><div class="field"><label>Или сколько дней с сегодня</label><input name="days" type="number" min="1" max="1825" placeholder="Например: 7"><span class="hint">Если заполнены оба поля, используются дни.</span></div></div>${uploadField()}<p class="quiet">Приложенный Word/Excel откроется для совместной работы в карточке поручения. Там же можно создать новый общий документ.</p>
      <div class="modal-actions"><button type="button" class="button" data-action="close-modal">Отмена</button><button class="button primary">${edit ? 'Сохранить изменения' : 'Разослать поручение'}</button></div></form>`, true);
  }
  function taskDetail(t) {
    const assigns = taskAssignments(t.id);
    const mine = myAssignment(t.id);
    const owner = t.creator_id === me().id || isDirector();
    const actions = owner ? `<div class="title-actions" style="justify-content:flex-start;margin:13px 0">${['active','paused'].includes(t.state) ? `<button class="button small" data-action="edit-task" data-id="${esc(t.id)}">Редактировать</button>` : ''}${t.state === 'active' ? `<button class="button small" data-action="task-state" data-id="${esc(t.id)}" data-state="paused">Приостановить</button>` : ''}${t.state !== 'active' ? `<button class="button small" data-action="task-state" data-id="${esc(t.id)}" data-state="active">Возобновить</button>` : ''}<button class="button small danger" data-action="task-state" data-id="${esc(t.id)}" data-state="cancelled">Отменить</button><button class="button small danger" data-action="task-state" data-id="${esc(t.id)}" data-state="deleted">Удалить</button></div>` : '';
    return modalFrame(t.title, `Автор: ${profile(t.creator_id).full_name} · создано ${fmt(t.created_at)}`, `<div class="title-actions detail-creator" style="justify-content:flex-start">${avatar(t.creator_id)}<strong>${esc(profile(t.creator_id).full_name)}</strong>${dueBadge(t)} ${stateBadge(t)} <span class="pill blue">Версия ${t.revision}</span></div>
      <div class="detail-block"><h4>Описание</h4><p>${linkify(t.description || 'Без дополнительного описания')}</p>${fileLinks('task', t.id)}${owner && t.state === 'active' ? `<div class="office-create"><span>Создать общий документ:</span><button class="button small" data-action="office-create" data-id="${esc(t.id)}" data-kind="docx">+ Word</button><button class="button small" data-action="office-create" data-id="${esc(t.id)}" data-kind="xlsx">+ Excel</button></div>` : ''}</div>${actions}
      ${mine ? `<div class="detail-block"><h4>Мой результат · ${statuses[mine.status]?.[0]}</h4><p>${linkify(mine.submission_note || 'Описание не добавлено.')}</p>${fileLinks('submission', mine.id)}${mine.feedback_note || (data.attachments || []).some(a => a.context === 'feedback' && a.assignment_id === mine.id) ? `<div class="detail-block"><h4>Комментарий проверяющего</h4>${mine.feedback_note ? `<p>${linkify(mine.feedback_note)}</p>` : ''}${fileLinks('feedback', mine.id)}</div>` : ''}
        ${t.state === 'active' && mine.status !== 'approved' ? `<button class="button primary" data-action="submit-open" data-id="${esc(mine.id)}">${mine.status === 'submitted' ? 'Исправить отправленный результат' : 'Отправить результат'}</button>` : ''}</div>` : ''}
      ${owner ? `<div class="detail-block"><h4>Исполнители (${assigns.length})</h4><div class="mini-list">${assigns.map(a => `<div class="person-line">${avatar(a.user_id)}<b>${esc(profile(a.user_id).full_name)}</b><span style="display:flex;gap:6px;align-items:center">${statusBadge(a)}${a.status === 'submitted' ? `<button class="button small teal" data-action="review-open" data-id="${esc(a.id)}">Проверить</button>` : a.submission_note || (data.attachments || []).some(file => file.context === 'submission' && file.assignment_id === a.id) ? `<button class="button small" data-action="review-open" data-id="${esc(a.id)}">Посмотреть</button>` : ''}</span></div>`).join('')}</div></div>` : ''}
      <div class="detail-block"><h4>История поручения</h4>${taskEvents(t.id).slice(0, 8).map(e => `<p class="event-line">${avatar(e.actor_id, 'avatar-small')}${fmtTime(e.created_at)} · ${esc(profile(e.actor_id).full_name)} · ${esc({created:'создано',submitted:'отправлено',approved:'принято',revision:'на доработку',edited:'изменено',document_saved:'изменён общий документ',state:'смена статуса'}[e.kind] || e.kind)}</p>`).join('') || `<p>Записей пока нет.</p>`}</div>`, true);
  }
  function submitForm(a) {
    const t = task(a.task_id);
    const shared=(data.attachments||[]).some(item=>item.context==='task'&&item.task_id===t.id&&isOffice(item));
    return modalFrame('Отправить результат', `${t.title} · ${fmt(t.due_at)}`, `<form id="submission-form" data-id="${esc(a.id)}"><div class="field"><label>Комментарий к выполнению</label><textarea name="note" maxlength="5000" placeholder="Опишите выполненную работу">${esc(a.submission_note || '')}</textarea><span class="hint">Добавьте комментарий, файл или укажите, что обновили общий документ.</span></div>${shared?`<label class="checkchip"><input type="checkbox" name="shared_updated" value="yes"> Общий Word/Excel заполнен, отправить его на проверку</label>`:''}${uploadField()}${fileLinks('submission', a.id)}<div class="modal-actions"><button type="button" class="button" data-action="close-modal">Закрыть</button><button class="button primary">Отправить на проверку</button></div></form>`);
  }
  function reviewForm(a) {
    const p = profile(a.user_id);
    const shared=(data.attachments||[]).some(item=>item.context==='task'&&item.task_id===a.task_id&&isOffice(item));
    return modalFrame('Проверка результата', `${p.full_name} · ${task(a.task_id)?.title || ''}`, `<div class="detail-block"><h4>Выполнено сотрудником</h4><div class="detail-creator">${avatar(p.id)}<strong>${esc(p.full_name)}</strong></div><p>${linkify(a.submission_note || 'Описание не добавлено.')}</p>${fileLinks('submission', a.id)}</div>${shared?`<div class="detail-block"><h4>Общие документы поручения</h4><p class="quiet">Откройте и проверьте изменения перед принятием результата.</p>${fileLinks('task',a.task_id)}</div>`:''}
      ${a.feedback_note || (data.attachments || []).some(file => file.context === 'feedback' && file.assignment_id === a.id) ? `<div class="detail-block"><h4>Предыдущий комментарий</h4>${a.feedback_note ? `<p>${linkify(a.feedback_note)}</p>` : ''}${fileLinks('feedback', a.id)}</div>` : ''}
      ${a.status === 'submitted' ? `<form id="review-form" data-id="${esc(a.id)}"><div class="field"><label>Комментарий для исполнителя</label><textarea name="note" maxlength="5000" placeholder="Что исправить или дополнить"></textarea><span class="hint">Для доработки укажите текст или приложите голосовое либо файл.</span></div>${uploadField()}<div class="modal-actions"><button type="button" class="button danger" data-action="review-decide" data-decision="revision">Вернуть на доработку</button><button type="button" class="button teal" data-action="review-decide" data-decision="approved">Принять результат</button></div></form>` : `<div class="pill green">${statuses[a.status]?.[0] || 'Обработано'}</div>`}`);
  }
  function userForm(p) {
    return modalFrame(p ? 'Редактировать сотрудника' : 'Создать учётную запись', p ? 'Роль, должность, кураторство и прикреплённые группы' : 'Достаточно ФИО, логина и нового пароля; роль нужна для доступа',
      `<form id="user-form" data-id="${esc(p?.id || '')}"><div class="grid-2"><div class="field"><label>ФИО *</label><input name="full_name" minlength="3" maxlength="180" required value="${esc(p?.full_name || '')}"></div><div class="field"><label>Логин (почта) *</label><input name="login" type="email" required value="${esc(p?.login || '')}"></div></div>
      <div class="grid-2"><div class="field"><label>Роль *</label><select name="role" required>${p ? '' : '<option value="" selected disabled>Выберите роль</option>'}${Object.entries(roles).map(([key, label]) => `<option value="${key}" ${p?.role === key ? 'selected' : ''}>${label}</option>`).join('')}</select></div><div class="field"><label>Должность (можно заполнить позже)</label><input name="position" maxlength="180" value="${esc(p?.position || '')}"></div></div>
      ${p ? '' : `<div class="field"><label>Пароль (от 10 символов)</label><input name="password" type="text" autocomplete="off" minlength="10" placeholder="Оставьте пустым для генерации надёжного пароля"><span class="hint">После создания пароль показывается директору один раз.</span></div>`}
      <label class="checkchip"><input name="curator" type="checkbox" ${p?.is_curator ? 'checked' : ''}> Назначить куратором</label>
      ${p ? `<div class="field" style="margin-top:15px"><label>Закреплённые учебные группы</label><div class="checkboxes">${(data.groups || []).map(g => `<label class="checkchip"><input type="checkbox" name="user_groups" value="${esc(g.id)}" ${(data.groupCurators || []).some(c => c.user_id === p.id && c.group_id === g.id) ? 'checked' : ''}> ${esc(g.name)}</label>`).join('') || `<span class="quiet">Сначала добавьте группы в разделе «Учебные группы».</span>`}</div></div>
      <div class="modal-actions" style="justify-content:space-between"><button type="button" class="button ${p.active ? 'danger' : 'teal'}" data-action="user-active" data-id="${esc(p.id)}" data-active="${p.active ? 'false' : 'true'}">${p.active ? 'Отключить доступ' : 'Включить доступ'}</button><button type="button" class="button" data-action="reset-password" data-id="${esc(p.id)}">Новый пароль</button><button class="button primary">Сохранить</button></div>` : `<div class="modal-actions"><button type="button" class="button" data-action="close-modal">Отмена</button><button class="button primary">Создать аккаунт</button></div>`}</form>`);
  }
  function bulkResetForm() {
    return modalFrame('Смена паролей сотрудников', 'Доступно только директору · директора не затрагивает', `<form id="bulk-reset-form"><p>Новый пароль получат все созданные учётные записи сотрудников, включая отключённые. Все записи с ролью директора будут пропущены.</p><div class="grid-2"><div class="field"><label>Новый пароль</label><input name="password" type="password" autocomplete="new-password" minlength="10" maxlength="128" required></div><div class="field"><label>Повторите пароль</label><input name="confirmation" type="password" autocomplete="new-password" minlength="10" maxlength="128" required></div></div><p class="quiet">Общий пароль даёт возможность войти в чужие аккаунты. Передайте его сотрудникам лично и затем замените на индивидуальные пароли.</p><label class="checkchip"><input name="acknowledge" type="checkbox" value="yes" required> Подтверждаю смену паролей всех сотрудников, кроме директора</label><div class="modal-actions"><button type="button" class="button" data-action="close-modal">Отмена</button><button class="button primary">Сменить пароли</button></div></form>`);
  }
  function bulkResetStatus() {
    const result = state.modal;
    return modalFrame('Смена паролей сотрудников', result.done ? 'Обработка завершена' : 'Обработка учётных записей', `<p><strong>Обработано: ${result.processed}</strong> · пароль обновлён: ${result.updated} · директор пропущен: ${result.skipped}</p>${!result.done ? `<p>Подождите, идёт обработка следующей группы сотрудников…</p>` : ''}${result.error ? `<p class="pill red">${esc(result.error)}</p>` : ''}${result.failed.length ? `<div class="detail-block"><h4>Не удалось обновить (${result.failed.length})</h4><div class="reader-list">${result.failed.map(item => `<div class="reader-row"><strong>${esc(item.login)}</strong><span>${esc(item.error)}</span></div>`).join('')}</div><p class="quiet">Исправьте ошибки и повторите процедуру для оставшихся аккаунтов.</p></div>` : ''}${result.done ? `<div class="modal-actions"><button class="button primary" data-action="close-modal">Закрыть</button></div>` : ''}`, true);
  }
  function groupForm(g) {
    return modalFrame(g ? 'Редактировать группу' : 'Новая учебная группа', 'С 1 сентября 1П-21 перейдёт в 2П-21, затем в 3П-21', `<form id="group-form" data-id="${esc(g?.id || '')}"><div class="field"><label>Название группы *</label><input name="name" value="${esc(g?.name || '')}" required maxlength="80" placeholder="Например, 2ЭГС-9А"><span class="hint">После номера набора может быть буква: 1ЭГС-10, 1ЖМ-1, 2ЭГС-9А. Пробелы в названии убираются автоматически.</span></div><div class="grid-2"><div class="field"><label>Учебный год</label><input name="academic_year" value="${esc(g?.academic_year || schoolYear(localDay()))}" required pattern="[0-9]{4}/[0-9]{4}"></div><div class="field"><label>Курс</label><input name="course" type="number" min="1" max="3" value="${esc(g?.course || '')}" placeholder="Из первой цифры"></div></div><div class="modal-actions">${g ? `<button type="button" class="button danger" data-action="delete-group" data-id="${esc(g.id)}">Удалить / в архив</button>` : ''}<button class="button primary">Сохранить группу</button></div></form>`);
  }
  function attendanceStudentForm(s) {
    const g=data.groups.find(x=>x.id===(s?.group_id||state.attGroup));
    return modalFrame(s?'Карточка студента':'Добавить студента',`${g?.name||''} · ${state.attYear}`,`<form id="att-student-form" data-id="${esc(s?.id||'')}"><div class="field"><label>Фамилия, имя, отчество *</label><input name="full_name" required minlength="3" maxlength="180" value="${esc(s?.full_name||'')}" placeholder="Введите ФИО"></div><label class="checkchip"><input type="checkbox" name="excluded" ${s?.excluded?'checked':''}> Взрослый освобождённый — убрать из ежедневной ведомости и аналитики</label><p class="quiet">Освобождённый остаётся в численности группы и Excel-списке, отдельно от выбывших. Изменения ФИО и выбытие сохраняются в журнале.</p><div class="modal-actions">${s&&!s.removed_at?`<button type="button" class="button danger" data-action="att-student-remove" data-id="${esc(s.id)}">Вывести из списка</button>`:''}${s&&!s.removed_at&&!s.excluded?`<button type="button" class="button" data-action="att-practice-open" data-id="${esc(s.id)}">Производственная практика</button>`:''}<button class="button primary">${s?.removed_at?'Восстановить и сохранить':'Сохранить'}</button></div></form>`);
  }
  function attendancePracticeForm(m) {
    const store=attendanceStore(),period=store.practice.find(p=>p.id===m.periodId),group=data.groups.find(g=>g.id===(period?.group_id||state.attGroup));
    if(!group)return '';
    const students=store.students.filter(s=>s.group_id===group.id&&!s.removed_at&&!s.excluded).sort((a,b)=>a.full_name.localeCompare(b.full_name,'ru'));
    const periods=store.practice.filter(p=>p.group_id===group.id&&!p.deleted_at).sort((a,b)=>b.start_on.localeCompare(a.start_on));
    const [first,last]=yearBounds(group.academic_year),start=period?.start_on||state.attDay,end=period?.end_on||state.attDay;
    return modalFrame('Производственная практика',`${group.name} · ${group.academic_year} · директор и администрация`,
      `<p class="quiet">Для выбранных студентов практика запланирована с начальной по конечную дату включительно. По прошедшим учебным дням она учитывается как посещение; «Нет на практике» и «Больничный» меняют результат. Выходные не считаются, будущие дни ещё не входят в аналитику.</p>
      <form id="att-practice-form" data-period="${esc(period?.id||'')}"><div class="grid-2"><div class="field"><label>С даты</label><input name="start" type="date" min="${first}-01" max="${last}-31" value="${esc(start)}" required></div><div class="field"><label>По дату включительно</label><input name="end" type="date" min="${first}-01" max="${last}-31" value="${esc(end)}" required></div></div>
      ${period?`<p><strong>Студент:</strong> ${esc(store.students.find(s=>s.id===period.student_id)?.full_name||'—')}</p>`:`<div class="field"><label>Выберите студентов группы</label><div class="practice-student-list">${students.map(s=>`<label class="checkchip"><input type="checkbox" name="students" value="${esc(s.id)}" ${m.id===s.id?'checked':''}> ${esc(s.full_name)}</label>`).join('')||'<span class="quiet">Нет доступных студентов.</span>'}</div></div>`}
      <div class="modal-actions"><button type="button" class="button" data-action="close-modal">Закрыть</button><button class="button primary">${period?'Сохранить период':'Назначить практику'}</button></div></form>
      <div class="practice-periods"><h3>Назначенные периоды · ${periods.length}</h3>${periods.map(p=>`<div><span><b>${esc(store.students.find(s=>s.id===p.student_id)?.full_name||'Студент')}</b><small>${esc(p.start_on)} — ${esc(p.end_on)}</small></span><button class="button small" data-action="att-practice-edit" data-id="${esc(p.id)}">Изменить</button><button class="button small danger" data-action="att-practice-delete" data-id="${esc(p.id)}">Удалить</button></div>`).join('')||'<p class="quiet">Периодов пока нет.</p>'}</div>`,true);
  }
  function attendanceNotesForm(s) {
    const notes=attendanceStore().notes.filter(n=>n.student_id===s.id).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    return modalFrame('Примечания о студенте',`${s.full_name} · ${data.groups.find(g=>g.id===s.group_id)?.name||''}`,`<div class="att-notes-list">${notes.map(n=>`<div class="att-note"><b>${esc(profile(n.author_id).full_name)}</b><small>${fmtTime(n.created_at)}</small><p>${esc(n.body)}</p></div>`).join('')||'<div class="empty">Примечаний пока нет.</div>'}</div>${canEditAttendance(s.group_id)?`<form id="att-note-form" data-id="${esc(s.id)}"><div class="field"><label>Новое примечание</label><textarea name="body" maxlength="1500" required placeholder="Запишите важное наблюдение"></textarea></div><div class="modal-actions"><button class="button primary">Добавить примечание</button></div></form>`:''}`);
  }
  function attendanceHolidaysForm(g) {
    const set=new Set(state.attHolidayDays);
    const prefix=(new Date(`${state.attMonth}-01T12:00:00Z`).getUTCDay()+6)%7;
    return modalFrame('Выходные дни',`${g.name} · ${monthName(state.attMonth)} · выберите день недели и число`, `<form id="att-holidays-form"><p class="quiet">Суббота и воскресенье отмечены серым по умолчанию. Снимите галочку, если в этот день учатся; отметьте будний день, если он выходной. Выходные не входят в аналитику. Прежние отметки сохраняются.</p><div class="att-holiday-grid" role="group" aria-label="Календарь выходных на ${esc(monthName(state.attMonth))}">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(name=>`<span class="att-holiday-weekday">${name}</span>`).join('')}${'<span class="att-holiday-empty" aria-hidden="true"></span>'.repeat(prefix)}${Array.from({length:daysInMonth(state.attMonth)},(_,i)=>{const day=`${state.attMonth}-${String(i+1).padStart(2,'0')}`,caption=fmt(day+'T12:00:00Z',{weekday:'long',day:'numeric',month:'long'});return `<label class="att-holiday-check" title="${esc(caption)}"><input type="checkbox" name="holiday" value="${day}" aria-label="${esc(caption)} — выходной" ${set.has(day)?'checked':''}><span>${i+1}</span></label>`;}).join('')}</div><div class="modal-actions"><button class="button primary">Сохранить выходные</button></div></form>`);
  }
  function attendanceImportForm() {
    const rows=state.attImportRows||[],counts=new Map(); rows.forEach(r=>counts.set(r.group,(counts.get(r.group)||0)+1));
    return modalFrame('Загрузить список студентов','Только группы и ФИО · личные данные остаются в исходном Excel',`<div class="field"><label>Закрытый CSV с колонками «Группа» и «ФИО»</label><input id="att-import-file" type="file" accept=".csv,text/csv"><span class="hint">Не загружайте исходный Excel с датами рождения и адресами. Подготовленный файл содержит только разрешённые колонки.</span></div>${rows.length?`<div class="att-import-preview"><p><b>${rows.length} студентов · ${counts.size} групп</b> · учебный год ${esc(schoolYear(localDay()))}</p><div>${[...counts].map(([name,n])=>`<span class="pill blue">${esc(name)} · ${n}</span>`).join('')}</div><small>Пример: ${rows.slice(0,3).map(r=>`${esc(r.group)} — ${esc(r.name)}`).join('; ')}</small></div><div class="modal-actions"><button class="button primary" data-action="att-import-run">Импортировать ${rows.length}</button></div>`:''}`,true);
  }
  function attendanceCuratorsForm(g) {
    const assigned=(data.groupCurators||[]).filter(c=>c.group_id===g.id);
    return modalFrame('Кураторы группы',`${g.name} · ${g.academic_year}`,`<div class="att-assigned">${assigned.map(c=>`<div><span>${esc(profile(c.user_id).full_name)}</span><button class="button small danger" data-action="att-assign-remove" data-id="${esc(g.id)}" data-user="${esc(c.user_id)}">Открепить</button></div>`).join('')||'<p class="quiet">Кураторы пока не назначены.</p>'}</div><div class="field"><label>Выберите сотрудника</label><select id="att-curator-person">${(data.profiles||[]).filter(p=>p.active&&!assigned.some(c=>c.user_id===p.id)).map(p=>`<option value="${esc(p.id)}">${esc(p.full_name)} · ${esc(roles[p.role])}</option>`).join('')}</select></div><div class="modal-actions"><button class="button primary" data-action="att-assign-save" data-id="${esc(g.id)}" ${assigned.length===(data.profiles||[]).filter(p=>p.active).length?'disabled':''}>Назначить куратором</button></div>`);
  }
  function attendancePresentationForm() {
    return modalFrame('Презентация посещаемости',`${monthName(state.attMonth)} · ${state.attYear}`,`<p class="quiet">Выберите страницы. Самостоятельный HTML-файл откроется без подключения к платформе; для PDF используйте печать из браузера.</p><form id="att-presentation-form"><div class="checkboxes">${[['summary','Общие показатели'],['groups','Рейтинг групп'],['trend','Динамика за учебный год'],['practice','Производственная практика'],['risks','Длительные отклонения'],['movement','Движение студентов'],['left','Ушедшие с занятий по фамилии'],['exceptions','Отсутствующие по фамилии']].map(([key,label])=>`<label class="checkchip"><input type="checkbox" name="section" value="${key}" checked> ${label}</label>`).join('')}</div><div class="modal-actions"><button class="button primary">Скачать презентацию</button></div></form>`);
  }
  function importForm() {
    const rows = state.importRows;
    const ready = rows?.filter(r => r.role && r.role !== 'director' && !data.profiles.some(p => p.login === r.login)).length || 0;
    const blank = rows?.filter(r => !r.role).length || 0;
    return modalFrame('Импорт списка сотрудников', 'Загрузите закрытый CSV; строки без роли остаются без аккаунта до ручного выбора', `<div class="field"><label>CSV с колонками ФИО, Логин, Роль, Должность, Куратор</label><input type="file" id="import-csv" accept=".csv,text/csv"><span class="hint">Исходный Excel с датами рождения, адресами, телефонами и старыми паролями сюда не загружайте.</span></div>
      ${rows ? `<p class="quiet">Всего ${rows.length}; готовы к созданию ${ready}; без роли ${blank}. Аккаунты с уже существующими логинами пропускаются.</p><div class="import-scroll table-wrap"><table class="table"><thead><tr><th>ФИО / логин</th><th>Роль</th><th>Статус</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td><strong>${esc(r.name)}</strong><small>${esc(r.login)}</small></td><td><select class="filter" data-import-role="${i}"><option value="">Выберите роль</option>${Object.entries(roles).map(([key, label]) => `<option value="${key}" ${r.role === key ? 'selected' : ''}>${label}</option>`).join('')}</select></td><td>${data.profiles.some(p => p.login === r.login) ? `<span class="pill green">Уже есть</span>` : r.role ? `<span class="pill blue">Готово</span>` : `<span class="pill orange">Без роли</span>`}</td></tr>`).join('')}</tbody></table></div><div class="modal-actions"><button class="button primary" data-action="import-run" ${ready ? '' : 'disabled'}>Создать готовые аккаунты (${ready})</button></div>` : ''}`, true);
  }
  function chatNewForm() { return modalFrame('Новый личный диалог', 'Выберите сотрудника, которому хотите написать', `<div class="field"><label>Сотрудник</label><select id="chat-person">${data.profiles.filter(p => p.active && p.id !== me().id).map(p => `<option value="${esc(p.id)}">${esc(p.full_name)} · ${esc(roles[p.role])}</option>`).join('')}</select></div><div class="modal-actions"><button class="button primary" data-action="chat-new-start">Открыть диалог</button></div>`); }
  function messageEditForm(m) {
    return modalFrame('Редактировать сообщение', 'Вложения сохранятся; исправится только текст',
      `<form id="message-edit-form" data-id="${esc(m.id)}"><div class="field"><label>Сообщение</label><textarea name="body" maxlength="8000" rows="5" placeholder="Текст сообщения">${esc(m.body)}</textarea></div><div class="modal-actions"><button class="button" type="button" data-action="close-modal">Отмена</button><button class="button primary">Сохранить изменения</button></div></form>`);
  }
  function officeDemoForm(item) {
    const draft = state.officeDraft, t=task(item.task_id), editable=t?.state==='active';
    if (!draft) return '';
    const word = draft.kind === 'word';
    const sheet = word ? null : draft.sheets[draft.sheet || 0];
    const content = word ? `<div class="office-word">${draft.paragraphs.map((text,i)=>`<label><span>Абзац ${i+1}</span><textarea data-office-paragraph="${i}" ${editable?'':'readonly'}>${esc(text)}</textarea></label>`).join('')}${editable?`<button class="button small" data-action="office-add-paragraph">${ico('plus',15)} Добавить абзац</button>`:''}</div>`
      : `<div class="office-sheet-controls"><label>Лист <select id="office-sheet-select">${draft.sheets.map((s,i)=>`<option value="${i}" ${i===(draft.sheet||0)?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>${editable?`<button class="button small" data-action="office-add-row">+ Строка</button><button class="button small" data-action="office-add-column">+ Столбец</button>`:''}</div><div class="office-grid-wrap"><table class="office-grid"><thead><tr><th></th>${Array.from({length:sheet.cols},(_,c)=>`<th>${window.FSHKOfficeLite.column(c+1)}</th>`).join('')}</tr></thead><tbody>${Array.from({length:sheet.rows},(_,r)=>`<tr><th>${r+1}</th>${Array.from({length:sheet.cols},(_,c)=>{const ref=window.FSHKOfficeLite.column(c+1)+(r+1);return `<td><input data-office-cell="${ref}" value="${esc(sheet.cells[ref]||'')}" ${editable?'':'readonly'} aria-label="Ячейка ${ref}"></td>`;}).join('')}</tr>`).join('')}</tbody></table></div>`;
    return `<div class="modal-backdrop office-backdrop"><section class="office-modal" role="dialog" aria-modal="true" aria-label="Редактор ${esc(item.file_name)}"><header class="office-top"><div><h2>${esc(item.file_name)}</h2><p>Демо-редактор ${word?'Word':'Excel'} · версия ${item.office_version||1} · ${editable?'Можно сохранять изменения':'Только просмотр'}</p></div><button class="button" data-action="office-close">Закрыть</button></header><div class="office-notice">Демо редактирует текст абзацев и значения ячеек внутри настоящего файла.${draft.hidden||draft.sheets?.some(s=>s.hidden)?' Часть большого документа не показана и останется без изменений.':''} Для полного оформления и одновременной работы нескольких сотрудников подключите ONLYOFFICE.</div><div class="office-canvas">${content}</div><footer class="office-bottom"><button class="button" data-action="office-history" data-id="${esc(item.id)}">История версий</button><button class="button" data-action="open-file" data-id="${esc(item.id)}">Скачать текущий файл</button>${editable?`<button class="button primary" data-action="office-demo-save">Сохранить в поручении</button>`:''}</footer></section></div>`;
  }
  function officeHistory(item) {
    const list=(data.officeRevisions||[]).filter(r=>r.attachment_id===item.id).sort((a,b)=>b.version-a.version);
    const rows=list.length?list:[{version:item.office_version||1,editor_id:item.owner_id,saved_at:item.office_saved_at||item.created_at}];
    return modalFrame('История документа',item.file_name,`<div class="reader-list">${rows.map(r=>`<div class="reader-row"><span class="pill blue">Версия ${r.version}</span><b>${esc(profile(r.editor_id).full_name)}</b><span>${fmtTime(r.saved_at)}</span><button class="button small" data-action="office-version-download" data-id="${esc(item.id)}" data-version="${r.version}">Скачать</button></div>`).join('')}</div><div class="modal-actions"><button class="button primary" data-action="office-open" data-id="${esc(item.id)}">Открыть текущую версию</button></div>`,true);
  }
  function renderModal() {
    const m = state.modal;
    if (m.type === 'office-demo') { const item=(data.attachments||[]).find(a=>a.id===m.id); return item?officeDemoForm(item):''; }
    if (m.type === 'office') return `<div class="modal-backdrop office-backdrop"><section class="office-modal" role="dialog" aria-modal="true" aria-label="Редактор документа"><header class="office-top"><div><h2>${esc(m.name)}</h2><p>${m.editable?'Совместное редактирование Word/Excel · сохранение в поручении':'Просмотр документа'} · версия ${m.version}</p></div><button class="button" data-action="office-close">Закрыть редактор</button></header><div id="office-container" class="office-container" aria-label="Редактор документа"></div></section></div>`;
    if (m.type === 'office-history') { const item=(data.attachments||[]).find(a=>a.id===m.id); return item?officeHistory(item):''; }
    if (m.type === 'att-student') return attendanceStudentForm(attendanceStore().students.find(s=>s.id===m.id));
    if (m.type === 'att-practice') return attendancePracticeForm(m);
    if (m.type === 'att-case') return attendanceCaseForm(m.id);
    if (m.type === 'att-notes') {const s=attendanceStore().students.find(x=>x.id===m.id);return s?attendanceNotesForm(s):'';}
    if (m.type === 'att-holidays') {const g=data.groups.find(x=>x.id===state.attGroup);return g?attendanceHolidaysForm(g):'';}
    if (m.type === 'att-import') return attendanceImportForm();
    if (m.type === 'att-curators') {const g=data.groups.find(x=>x.id===m.id);return g?attendanceCuratorsForm(g):'';}
    if (m.type === 'att-presentation') return attendancePresentationForm();
    if (m.type === 'task') return taskForm(m.id ? task(m.id) : null);
    if (m.type === 'chart') return task(m.id) ? chartInspect(task(m.id)) : '';
    if (m.type === 'detail') return task(m.id) ? taskDetail(task(m.id)) : '';
    if (m.type === 'submit') return assignment(m.id) ? submitForm(assignment(m.id)) : '';
    if (m.type === 'review') return assignment(m.id) ? reviewForm(assignment(m.id)) : '';
    if (m.type === 'user') return userForm(m.id ? profile(m.id) : null);
    if (m.type === 'bulk-reset') return bulkResetForm();
    if (m.type === 'bulk-reset-status') return bulkResetStatus();
    if (m.type === 'group') return groupForm(m.id ? data.groups.find(g => g.id === m.id) : null);
    if (m.type === 'import') return importForm();
    if (m.type === 'chat-new') return chatNewForm();
    if (m.type === 'message-edit') { const msg=(data.messages||[]).find(x=>x.id===m.id); return msg ? messageEditForm(msg) : ''; }
    if (m.type === 'message-readers') { const msg=(data.messages||[]).find(x=>x.id===m.id); return msg ? chatInfo(data.conversations.find(c=>c.id===msg.conversation_id),msg) : ''; }
    if (m.type === 'chat-readers') return chatInfo(data.conversations.find(c=>c.id===m.id));
    if (m.type === 'credential') return modalFrame('Данные для входа', 'Сохраните пароль сейчас: повторно он не показывается', `<div class="detail-block"><h4>Логин</h4><p>${esc(m.login)}</p></div><div class="detail-block"><h4>Новый пароль</h4><p style="font-family:ui-monospace,monospace;font-size:16px">${esc(m.password)}</p></div><div class="modal-actions"><button class="button primary" data-action="copy-credential">Скопировать логин и пароль</button></div>`);
    return '';
  }

  const storagePathFor = file => {
    const ext = String(file.name || '').match(/\.([A-Za-z0-9]{1,12})$/)?.[1].toLowerCase();
    return `${me().id}/${uid()}${ext ? `.${ext}` : ''}`;
  };
  const storageUrl = path => `${base}/storage/v1/object/college-files/${path.split('/').map(encodeURIComponent).join('/')}`;
  const avatarStorageUrl = path => `${base}/storage/v1/object/college-avatars/${path.split('/').map(encodeURIComponent).join('/')}`;
  async function resizedAvatar(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5242880) throw new Error('Выберите JPG, PNG или WebP размером до 5 МБ');
    const image = await createImageBitmap(file).catch(() => { throw new Error('Не удалось прочитать фотографию'); });
    try {
      const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 256;
      const side = Math.min(image.width, image.height), x = (image.width - side) / 2, y = (image.height - side) / 2;
      canvas.getContext('2d').drawImage(image, x, y, side, side, 0, 0, 256, 256);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .86));
      if (!blob) throw new Error('Не удалось подготовить фотографию');
      return new File([blob], 'avatar.webp', { type: 'image/webp' });
    } finally { image.close?.(); }
  }
  async function uploadAvatar(file) {
    const resized = await resizedAvatar(file), previous = me().avatar_path;
    if (demo) {
      const url = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('Фото не сохранилось')); reader.readAsDataURL(resized); });
      me().avatar_data = url; await reload(); flash('Фото профиля обновлено'); return;
    }
    const path = `${me().id}/${uid()}.webp`;
    showUploadProgress('Загружаю фото профиля…');
    try {
      if (session?.expires_at && session.expires_at * 1000 - Date.now() < 65000) await refreshToken();
      const response = await fetch(avatarStorageUrl(path), { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${session.access_token}`, 'Content-Type': resized.type, 'x-upsert': 'false' }, body: resized });
      if (!response.ok) { const error = await response.json().catch(() => ({})); throw new Error(error.message || error.error || 'Не удалось загрузить фото. Выполните 09_social_chat.sql в Supabase.'); }
      try { await rpc('set_my_avatar', { p_path: path }); }
      catch (error) { await fetch(avatarStorageUrl(path), { method: 'DELETE', headers: { apikey: key, Authorization: `Bearer ${session.access_token}` } }).catch(() => undefined); throw error; }
      if (previous) await fetch(avatarStorageUrl(previous), { method: 'DELETE', headers: { apikey: key, Authorization: `Bearer ${session.access_token}` } }).catch(() => undefined);
      if (previous && avatarUrls.has(previous)) { URL.revokeObjectURL(avatarUrls.get(previous)); avatarUrls.delete(previous); }
      await reload(); flash('Фото профиля обновлено');
    } finally { hideUploadProgress(); }
  }
  async function removeAvatar() {
    const previous = me().avatar_path;
    if (demo) { delete me().avatar_data; await reload(); flash('Фото удалено'); return; }
    await rpc('set_my_avatar', { p_path: null });
    if (previous) await fetch(avatarStorageUrl(previous), { method: 'DELETE', headers: { apikey: key, Authorization: `Bearer ${session.access_token}` } }).catch(() => undefined);
    if (previous && avatarUrls.has(previous)) { URL.revokeObjectURL(avatarUrls.get(previous)); avatarUrls.delete(previous); }
    await reload(); flash('Фото удалено');
  }
  function showUploadProgress(label, percent = null) {
    if (demo) return;
    let panel = $('upload-progress');
    if (!panel) {
      panel = document.createElement('div'); panel.id = 'upload-progress'; panel.className = 'upload-progress';
      panel.setAttribute?.('role', 'status'); panel.setAttribute?.('aria-live', 'polite');
      document.body.append(panel);
    }
    const value = percent === null ? null : Math.max(0, Math.min(100, Math.round(percent)));
    panel.innerHTML = `<span class="upload-spinner" aria-hidden="true"></span><div class="upload-progress-body"><div class="upload-progress-heading"><strong>${esc(label)}</strong><b>${value === null ? '…' : `${value}%`}</b></div><div class="upload-progress-track ${value === null ? 'indeterminate' : ''}" role="progressbar" aria-label="Загрузка файлов" aria-valuemin="0" aria-valuemax="100" ${value === null ? '' : `aria-valuenow="${value}"`}><span style="width:${value === null ? 40 : value}%"></span></div></div>`;
  }
  const hideUploadProgress = () => $('upload-progress')?.remove();
  async function storeFile(file, path, index = 0, total = 1) {
    if (session?.expires_at && session.expires_at * 1000 - Date.now() < 65000) await refreshToken();
    const label = `Загрузка ${index + 1} из ${total}: ${file.name}`;
    showUploadProgress(label, 0);
    if (typeof XMLHttpRequest === 'undefined') {
      const r = await fetch(storageUrl(path), { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${session.access_token}`, 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' }, body: file });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.message || e.error || 'Не удалось загрузить файл'); }
    } else {
      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', storageUrl(path));
        xhr.setRequestHeader('apikey', key);
        xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
        xhr.setRequestHeader('x-upsert', 'false');
        xhr.upload.onprogress = event => { if (event.lengthComputable) showUploadProgress(label, event.loaded / event.total * 100); };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else { let e = {}; try { e = JSON.parse(xhr.responseText); } catch (_) { /* ответ не JSON */ } reject(new Error(e.message || e.error || `Ошибка загрузки файла ${xhr.status}`)); }
        };
        xhr.onerror = () => reject(new Error('Соединение прервалось во время загрузки файла'));
        xhr.onabort = () => reject(new Error('Загрузка файла остановлена'));
        xhr.send(file);
      });
    }
    showUploadProgress(label, 100);
  }
  const removeStoredFile = path => fetch(storageUrl(path), { method: 'DELETE', headers: { apikey: key, Authorization: `Bearer ${session.access_token}` } }).catch(() => undefined);
  async function stageFiles(files) {
    const staged = [];
    try {
      for (const [index, file] of files.entries()) {
        if (file.size > 52428800) throw new Error(`Файл «${file.name}» больше 50 МБ`);
        const path = storagePathFor(file);
        await storeFile(file, path, index, files.length);
        staged.push({ file, path });
      }
      showUploadProgress('Файлы загружены. Сохраняю поручение или сообщение…');
      return staged;
    } catch (e) {
      await Promise.all(staged.map(item => removeStoredFile(item.path)));
      hideUploadProgress();
      throw e;
    }
  }
  async function uploadFiles(files, context, id, staged = null) {
    const added = [];
    for (const [index, file] of files.entries()) {
      if (file.size > 52428800) throw new Error(`Файл «${file.name}» больше 50 МБ`);
      const path = staged ? staged[index].path : storagePathFor(file);
      const row = { context, task_id: context === 'task' ? id : null, assignment_id: ['submission', 'feedback'].includes(context) ? id : null, message_id: context === 'chat' ? id : null, owner_id: me().id, storage_path: path, file_name: file.name, mime_type: file.type || 'application/octet-stream', file_size: file.size, created_at: new Date().toISOString() };
      if (demo) { row.id = uid(); data.attachments.push(row); demoBlobs.set(row.id, file); await saveDemoBlob(row.id, file); added.push(row.id); continue; }
      try {
        if (!staged) await storeFile(file, path, index, files.length);
        showUploadProgress(`Сохраняю вложение ${index + 1} из ${files.length}: ${file.name}`);
        const created = await rest('attachments', 'POST', row);
        added.push(created[0].id);
      } catch (e) {
        await removeStoredFile(path);
        if (staged) await Promise.all(staged.slice(index + 1).map(item => removeStoredFile(item.path)));
        hideUploadProgress();
        e.uploadedCount = index;
        throw e;
      }
    }
    hideUploadProgress();
    return added;
  }
  const demoBlobs = new Map();
  let demoDbPromise;
  function demoDb() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (!demoDbPromise) demoDbPromise = new Promise(resolve => {
      try {
        const request = indexedDB.open('fshk-demo-media', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('files');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch (_) { resolve(null); }
    });
    return demoDbPromise;
  }
  async function demoBlobOperation(mode, method, id, file) {
    const db = await demoDb(); if (!db) return null;
    return new Promise(resolve => {
      try {
        const transaction = db.transaction('files', mode);
        const request = method === 'put' ? transaction.objectStore('files').put(file, id) : method === 'get' ? transaction.objectStore('files').get(id) : transaction.objectStore('files').delete(id);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => resolve(null);
      } catch (_) { resolve(null); }
    });
  }
  const saveDemoBlob = (id, file) => demoBlobOperation('readwrite', 'put', id, file);
  const loadDemoBlob = id => demoBlobOperation('readonly', 'get', id);
  const deleteDemoBlob = id => demoBlobOperation('readwrite', 'delete', id);
  async function attachmentBlob(item) {
    if (demo) {
      const file = demoBlobs.get(item.id) || await loadDemoBlob(item.id);
      if (!file) throw new Error('Файл демо не сохранился в браузере. Прикрепите его заново.');
      return file;
    }
    if (session?.expires_at && session.expires_at * 1000 - Date.now() < 65000) await refreshToken();
    const path = item.storage_path.split('/').map(encodeURIComponent).join('/');
    const response = await fetch(`${base}/storage/v1/object/authenticated/college-files/${path}`, { headers: { apikey: key, Authorization: `Bearer ${session.access_token}` } });
    if (!response.ok) throw new Error('Нет доступа к файлу или он удалён');
    return response.blob();
  }
  function updateVoicePlayers() {
    for (const box of document.querySelectorAll?.('[data-voice-player]') || []) {
      const id = box.dataset.voicePlayer, item = (data.attachments || []).find(a => a.id === id);
      if (!item) continue;
      const current = state.playback?.id === id, audio = current ? state.playback.audio : null;
      const duration = voiceDuration(item), position = current ? audio.currentTime : 0;
      const pct = duration ? Math.min(100, Math.max(0, position / duration * 100)) : 0;
      const play = box.querySelector('[data-action="voice-toggle"]');
      if (play) {
        const playing = current && !audio.paused && !audio.ended;
        play.innerHTML = ico(state.loadingVoiceId === id ? 'clock' : playing ? 'pause' : 'play', 19);
        play.setAttribute('aria-label', playing ? 'Пауза' : 'Воспроизвести голосовое');
        play.disabled = state.loadingVoiceId === id;
      }
      const wave = box.querySelector('.voice-wave'); if (wave) wave.style.setProperty('--played', `${pct}%`);
      const count = box.querySelector('[data-voice-clock]'); if (count) count.textContent = clock(position);
      const total = box.querySelector('[data-voice-duration]'); if (total) total.textContent = duration ? clock(duration) : '—:—';
    }
  }
  function stopVoice() {
    state.voiceGeneration++; state.loadingVoiceId = null;
    const current = state.playback; if (!current) return;
    state.playback = null; current.audio.pause(); URL.revokeObjectURL(current.url);
    updateVoicePlayers();
  }
  async function playVoice(id) {
    const current = state.playback;
    if (current?.id === id) {
      if (current.audio.paused || current.audio.ended) await current.audio.play(); else current.audio.pause();
      updateVoicePlayers(); return;
    }
    const item = (data.attachments || []).find(a => a.id === id);
    if (!item || !isVoice(item)) throw new Error('Голосовое сообщение не найдено');
    stopVoice(); const generation = state.voiceGeneration; state.loadingVoiceId = id; updateVoicePlayers();
    try {
      const blob = await attachmentBlob(item);
      if (generation !== state.voiceGeneration) return;
      const url = URL.createObjectURL(blob), audio = new Audio(url);
      audio.preload = 'metadata'; state.playback = { id, audio, url };
      const sync = () => { if (Number.isFinite(audio.duration) && audio.duration > 0) state.voiceDurations[id] = audio.duration; updateVoicePlayers(); };
      for (const event of ['timeupdate', 'durationchange', 'loadedmetadata', 'play', 'pause', 'ended']) audio.addEventListener(event, sync);
      audio.addEventListener('error', () => { if (state.playback?.id === id) { stopVoice(); flash('Не удалось воспроизвести это аудио в браузере.', true); } });
      await audio.play();
    } catch (error) { stopVoice(); throw error; }
    finally { if (generation === state.voiceGeneration) state.loadingVoiceId = null; updateVoicePlayers(); }
  }
  async function seekVoice(id, clickEvent, button) {
    const rect = button.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (clickEvent.clientX - rect.left) / rect.width));
    if (state.playback?.id !== id) await playVoice(id);
    const audio = state.playback?.audio, item = (data.attachments || []).find(a => a.id === id);
    if (!audio || !item) return;
    const duration = Number.isFinite(audio.duration) ? audio.duration : voiceDuration(item);
    if (duration > 0) audio.currentTime = Math.min(duration, fraction * duration);
    updateVoicePlayers();
  }
  async function openAttachment(id, previewOnly = false) {
    const item = data.attachments.find(a => a.id === id); if (!item) return;
    const safePreview = /^(image\/(png|jpeg|webp|gif)|audio\/(mpeg|ogg|wav|webm|mp4)|video\/(mp4|webm|ogg)|application\/pdf)$/.test(item.mime_type.split(';')[0]);
    if (previewOnly && !safePreview) throw new Error('Предварительный просмотр этого формата недоступен');
    const preview = previewOnly ? window.open('about:blank', '_blank') : null;
    try {
      const file = await attachmentBlob(item);
      if (previewOnly && preview) { const url = URL.createObjectURL(file); preview.location.href = url; setTimeout(() => URL.revokeObjectURL(url), 300000); }
      else blobDownload(item.file_name, file);
    } catch (e) { preview?.close(); throw e; }
  }
  async function loadOfficeScript(server) {
    if (window.DocsAPI?.DocEditor) return;
    if (!/^https:\/\//i.test(server)) throw new Error('Для редактора нужен HTTPS-адрес ONLYOFFICE');
    officeScriptPromise ||= new Promise((resolve,reject) => {
      const script=document.createElement('script'); script.src=`${server.replace(/\/$/,'')}/web-apps/apps/api/documents/api.js`;
      script.onload=()=>window.DocsAPI?.DocEditor?resolve():reject(new Error('Редактор ONLYOFFICE не загрузился'));
      script.onerror=()=>reject(new Error('Сервер ONLYOFFICE недоступен'));
      document.head.append(script);
    }).catch(error=>{ officeScriptPromise=null; throw error; });
    await officeScriptPromise;
  }
  function closeOffice(force=false) {
    if (!force && state.modal?.type==='office-demo' && state.officeDraft?.dirty && !window.confirm('Закрыть без сохранения изменений документа?')) return false;
    const connected=state.modal?.type==='office';
    try { officeEditor?.destroyEditor?.(); } catch (_) { /* закрытие вкладки редактора */ }
    officeEditor=null; state.officeDraft=null; state.modal=null; render();
    if(connected&&!force){
      flash('Редактор закрыт. Сохранение изменений может занять несколько секунд.');
      setTimeout(async()=>{if(!session||state.modal)return;try{await loadData();render();}catch(_){/* следующий опрос обновит данные */}},14000);
    }
    return true;
  }
  async function openOffice(id) {
    const item=(data.attachments||[]).find(a=>a.id===id);
    if (!item || !isOffice(item)) throw new Error('Редактировать можно Word и Excel, приложенные к поручению');
    const t=task(item.task_id);
    if (!t || !(isDirector() || t.creator_id===me().id || !!myAssignment(t.id))) throw new Error('Нет доступа к документу');
    if (demo) {
      if (!window.FSHKOfficeLite) throw new Error('Демо-редактор не загрузился. Обновите страницу.');
      const model=await window.FSHKOfficeLite.open(await attachmentBlob(item),item.file_name);
      state.officeDraft={...model,sheet:0,dirty:false}; state.modal={type:'office-demo',id}; render(); return;
    }
    const result=await request('/functions/v1/office-editor',{method:'POST',body:{action:'open',attachment_id:id}});
    state.modal={type:'office',id,name:item.file_name,version:item.office_version||1,editable:result.editable};
    render();
    try { await loadOfficeScript(result.server); officeEditor=new window.DocsAPI.DocEditor('office-container',result.config); }
    catch(error) { state.modal=null; render(); throw error; }
  }
  async function createOfficeDocument(id,kind) {
    const t=task(id);
    if (!t || t.state!=='active' || !(t.creator_id===me().id||isDirector()) || !['docx','xlsx'].includes(kind)) throw new Error('Создать документ может автор активного поручения');
    const response=await fetch(`assets/template.${kind}`);
    if (!response.ok) throw new Error('Шаблон документа не найден');
    const blob=await response.blob();
    const filename=`${t.title.replace(/[\\/:*?"<>|]/g,'').trim().slice(0,70)||'Документ'}_${new Date().toISOString().slice(0,10)}.${kind}`;
    const mime=kind==='docx'?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const [fileId]=await uploadFiles([new File([blob],filename,{type:mime})],'task',id);
    await reload();
    flash('Общий документ создан. Открываем редактор…');
    if (fileId) await openOffice(fileId);
  }
  async function saveOfficeDemo() {
    const draft=state.officeDraft, item=(data.attachments||[]).find(a=>a.id===state.modal?.id);
    if (!demo || !draft || !item || task(item.task_id)?.state!=='active') throw new Error('Документ сейчас нельзя изменить');
    const old=await attachmentBlob(item), previous=item.office_version||1;
    const next=await window.FSHKOfficeLite.save(draft);
    if (next.size>52428800) throw new Error('Изменённый документ превышает 50 МБ');
    demoBlobs.set(`${item.id}:v${previous}`,old); await saveDemoBlob(`${item.id}:v${previous}`,old);
    data.officeRevisions ||= [];
    if (!data.officeRevisions.some(r=>r.attachment_id===item.id&&r.version===previous))
      data.officeRevisions.push({attachment_id:item.id,version:previous,editor_id:item.owner_id,saved_at:item.created_at});
    const file=new File([next],item.file_name,{type:item.mime_type});
    demoBlobs.set(item.id,file); await saveDemoBlob(item.id,file);
    item.file_size=file.size; item.office_version=previous+1; item.office_saved_at=new Date().toISOString(); item.office_last_editor=me().id;
    data.officeRevisions.push({attachment_id:item.id,version:item.office_version,editor_id:me().id,saved_at:item.office_saved_at});
    addEvent(item.task_id,null,'document_saved',`${item.file_name} · версия ${item.office_version}`);
    state.officeDraft=null; state.modal={type:'detail',id:item.task_id}; await reload(); flash('Документ сохранён в поручении');
  }
  async function downloadOfficeVersion(id,version) {
    const item=(data.attachments||[]).find(a=>a.id===id); if(!item||!isOffice(item)) throw new Error('Документ не найден');
    let file;
    if (demo) file=version===(item.office_version||1)?await attachmentBlob(item):demoBlobs.get(`${id}:v${version}`)||await loadDemoBlob(`${id}:v${version}`);
    else {
      const response=await request('/functions/v1/office-editor',{method:'POST',body:{action:'revision',attachment_id:id,version}});
      const result=await fetch(response.url); if(!result.ok) throw new Error('Версия недоступна'); file=await result.blob();
    }
    if (!file) throw new Error('Эта версия не сохранилась в браузере');
    blobDownload(item.file_name.replace(/(\.[^.]+)$/i,`_v${version}$1`),file);
  }
  async function removeAttachment(id) {
    const item = data.attachments.find(a => a.id === id); if (!item || item.owner_id !== me().id) return;
    if (state.playback?.id === id) stopVoice();
    const revisions=(data.officeRevisions||[]).filter(r=>r.attachment_id===id);
    if (demo) { data.attachments = data.attachments.filter(a => a.id !== id); data.officeRevisions=data.officeRevisions.filter(r=>r.attachment_id!==id); demoBlobs.delete(id); await deleteDemoBlob(id); for(const r of revisions){demoBlobs.delete(`${id}:v${r.version}`);await deleteDemoBlob(`${id}:v${r.version}`);} return reload(); }
    await rest('attachments', 'DELETE', undefined, `id=eq.${encodeURIComponent(id)}`);
    for (const storagePath of new Set([item.storage_path,...revisions.map(r=>r.storage_path)])) {
      const path=storagePath.split('/').map(encodeURIComponent).join('/');
      await fetch(`${base}/storage/v1/object/college-files/${path}`, { method: 'DELETE', headers: { apikey: key, Authorization: `Bearer ${session.access_token}` } });
    }
    await reload();
  }
  async function createTask(form) {
    const d = new FormData(form); const existing = form.dataset.taskId;
    const title = String(d.get('title') || '').trim(), description = String(d.get('description') || '');
    const days = Number(d.get('days') || 0);
    const due = days ? new Date(Date.now() + days * 86400000) : new Date(String(d.get('due_date') || ''));
    if (!Number.isFinite(due.valueOf()) || due <= new Date()) throw new Error('Укажите будущий срок');
    const files = state.pendingFiles.slice(); let id = existing;
    if (files.some(f => f.size > 52428800)) throw new Error('Размер каждого файла не должен превышать 50 МБ');
    const staged = !demo && !existing && files.length ? await stageFiles(files) : null;
    try {
      if (existing) {
        if (demo) { const t = task(existing); Object.assign(t, { title, description, due_at: due.toISOString(), revision: t.revision + 1, updated_at: new Date().toISOString() }); addEvent(t.id, null, 'edited', 'Изменено поручение'); }
        else await rpc('edit_task', { p_task: existing, p_title: title, p_description: description, p_due_at: due.toISOString() });
      } else {
        const targets = d.getAll('target'); const recipients = d.getAll('recipient');
        const selected = data.profiles.filter(p => p.active && (recipients.includes(p.id) || targets.includes(p.role) || targets.includes('all') || (targets.includes('curator') && p.is_curator)) && (p.role !== 'director' || (data.settings.allow_director_assignments && p.id !== me().id)));
        if (!selected.length) throw new Error('Выберите хотя бы одного получателя');
        if (demo) {
          id = uid(); data.tasks.unshift({ id, title, description, due_at: due.toISOString(), creator_id: me().id, state: 'active', created_at: new Date().toISOString(), updated_at: new Date().toISOString(), revision: 1 });
          for (const p of selected) { const a = { id: uid(), task_id: id, user_id: p.id, status: 'assigned', submission_note: '', feedback_note: '', updated_at: new Date().toISOString() }; data.assignments.push(a); addNotification(p.id, 'task_new', `Новое поручение: ${title}`, id, a.id); }
          addEvent(id, null, 'created', `Получателей: ${selected.length}`);
        } else id = await rpc('create_task', { p_title: title, p_description: description, p_due_at: due.toISOString(), p_recipients: recipients, p_roles: targets.filter(r => r !== 'curator'), p_curators: targets.includes('curator') });
      }
    } catch (e) {
      if (staged) await Promise.all(staged.map(item => removeStoredFile(item.path)));
      hideUploadProgress();
      throw e;
    }
    try { await uploadFiles(files, 'task', id, staged); }
    catch (e) {
      state.pendingFiles = files.slice(e.uploadedCount || 0);
      state.modal = { type: 'task', id };
      await reload();
      throw new Error(`Поручение сохранено без части вложений. Остальные файлы готовы к повторной отправке через «Сохранить изменения»: ${e.message}`);
    }
    state.pendingFiles = []; state.modal = null; state.view = 'tasks'; await reload(); flash(existing ? 'Поручение обновлено' : 'Поручение отправлено');
  }
  function addEvent(taskId, assignmentId, kind, body) { data.events.unshift({ id: uid(), task_id: taskId, assignment_id: assignmentId, actor_id: me().id, kind, body, created_at: new Date().toISOString() }); }
  function addNotification(userId, kind, body, taskId = null, assignmentId = null, conversationId = null) { data.notifications.unshift({ id: uid(), user_id: userId, kind, body, task_id: taskId, assignment_id: assignmentId, conversation_id: conversationId, created_at: new Date().toISOString(), read_at: null }); }
  async function taskState(id, next) {
    const t = task(id); if (!t) return;
    if (next === 'deleted' && !window.confirm(`Удалить поручение «${t.title}»? Оно исчезнет из списков, запись останется в истории базы.`)) return;
    if (next === 'cancelled' && !window.confirm('Отменить это поручение для всех исполнителей?')) return;
    if (demo) { t.state = next; t.updated_at = new Date().toISOString(); addEvent(id, null, 'state', next); }
    else await rpc('set_task_state', { p_task: id, p_state: next });
    state.modal = null; await reload(); flash('Статус поручения изменён');
  }
  async function submitResult(form) {
    const id = form.dataset.id, fields=new FormData(form), files = state.pendingFiles.slice();
    const a = assignment(id); if (!a) return;
    const shared=(data.attachments||[]).some(item=>item.context==='task'&&item.task_id===a.task_id&&isOffice(item));
    const note=String(fields.get('note')||'').trim() || (shared&&fields.get('shared_updated')==='yes'?'Обновлён общий документ Word/Excel':'');
    if (!note.trim() && !files.length && !(data.attachments || []).some(x => x.context === 'submission' && x.assignment_id === id)) throw new Error('Добавьте текст или файл');
    await uploadFiles(files, 'submission', id);
    if (demo) { a.status = 'submitted'; a.submission_note = note; a.feedback_note = ''; a.submitted_at = new Date().toISOString(); addEvent(a.task_id, id, 'submitted', note); addNotification(task(a.task_id).creator_id, 'task_submitted', `Результат на проверку: ${task(a.task_id).title}`, a.task_id, id); }
    else await rpc('submit_assignment', { p_assignment: id, p_note: note });
    state.pendingFiles = []; state.modal = { type: 'detail', id: a.task_id }; await reload(); flash('Результат отправлен на проверку');
  }
  async function reviewResult(form, decision) {
    const id = form.dataset.id, a = assignment(id), note = String(new FormData(form).get('note') || ''), files = state.pendingFiles.slice();
    if (decision === 'revision' && !note.trim() && !files.length) throw new Error('Добавьте текст, голосовое или файл с замечаниями');
    await uploadFiles(files, 'feedback', id);
    if (demo) { a.status = decision; a.feedback_note = note; a.approved_at = decision === 'approved' ? new Date().toISOString() : null; addEvent(a.task_id, id, decision, note); addNotification(a.user_id, `task_${decision}`, `${decision === 'approved' ? 'Приняли' : 'Вернули на доработку'}: ${task(a.task_id).title}`, a.task_id, id); }
    else await rpc('review_assignment', { p_assignment: id, p_action: decision, p_note: note });
    state.pendingFiles = []; state.modal = { type: 'detail', id: a.task_id }; await reload(); flash(decision === 'approved' ? 'Результат принят' : 'Отправлено на доработку');
  }
  async function saveUser(form) {
    const d = new FormData(form), id = form.dataset.id;
    const payload = { full_name: String(d.get('full_name') || '').trim(), login: String(d.get('login') || '').trim().toLowerCase(), role: d.get('role'), position: String(d.get('position') || ''), is_curator: d.get('curator') === 'on' || d.getAll('user_groups').length > 0 };
    let result;
    if (id) {
      if (demo) Object.assign(data.profiles.find(p => p.id === id), payload);
      else await admin({ action: 'update', id, ...payload });
      const selected = d.getAll('user_groups'); const old = (data.groupCurators || []).filter(g => g.user_id === id).map(g => g.group_id);
      for (const gid of selected.filter(g => !old.includes(g))) { if (demo) data.groupCurators.push({ group_id: gid, user_id: id }); else await rest('group_curators', 'POST', { group_id: gid, user_id: id }); }
      for (const gid of old.filter(g => !selected.includes(g))) { if (demo) data.groupCurators = data.groupCurators.filter(g => !(g.group_id === gid && g.user_id === id)); else await rest('group_curators', 'DELETE', undefined, `group_id=eq.${gid}&user_id=eq.${id}`); }
      state.modal = null;
    } else {
      payload.password = String(d.get('password') || '');
      if (payload.password && payload.password.length < 10) throw new Error('Пароль должен содержать минимум 10 символов');
      if (demo) { payload.id = uid(); payload.active = true; result = { ...payload, password: payload.password || 'Demo-Strong-Password-2026' }; data.profiles.push(payload); }
      else result = await admin({ action: 'create', ...payload });
      state.modal = { type: 'credential', login: result.login, password: result.password };
    }
    await reload(); flash('Данные сотрудника сохранены');
  }
  async function setUserActive(id, active) {
    if (!active && !window.confirm('Отключить доступ сотруднику? История поручений сохранится.')) return;
    if (demo) data.profiles.find(p => p.id === id).active = active;
    else await admin({ action: 'set-active', id, active });
    state.modal = null; await reload(); flash(active ? 'Доступ включён' : 'Доступ отключён');
  }
  async function resetPassword(id) {
    let result;
    if (demo) result = { password: 'Demo-Reset-Password-2026' };
    else result = await admin({ action: 'reset-password', id });
    state.modal = { type: 'credential', login: profile(id).login, password: result.password }; render();
  }
  async function bulkResetPasswords(form) {
    if (!isDirector()) throw new Error('Сменить пароли сотрудников может только директор');
    const fields = new FormData(form), password = String(fields.get('password') || '');
    if (password.length < 10 || password.length > 128) throw new Error('Пароль должен содержать от 10 до 128 символов');
    if (password !== fields.get('confirmation')) throw new Error('Повтор пароля не совпадает');
    if (fields.get('acknowledge') !== 'yes') throw new Error('Подтвердите смену паролей');
    const progress = { type: 'bulk-reset-status', processed: 0, updated: 0, skipped: 0, failed: [], done: false, error: '' };
    state.modal = progress; render();
    if (demo) {
      progress.processed = data.profiles.length;
      progress.skipped = data.profiles.filter(p => p.role === 'director').length;
      progress.done = true;
      progress.error = 'Демо: реальные пароли в Supabase не менялись.';
      render(); return;
    }
    let cursor = '';
    try {
      for (let page = 0; page < 1000; page++) {
        const result = await admin({ action: 'bulk-reset-passwords', password, confirm: 'RESET_NON_DIRECTORS', cursor });
        progress.processed += Number(result.processed) || 0;
        progress.updated += Number(result.updated) || 0;
        progress.skipped += Number(result.skipped) || 0;
        progress.failed.push(...(Array.isArray(result.failed) ? result.failed : []));
        if (result.done) { progress.done = true; render(); flash(`Пароли обновлены: ${progress.updated}`); return; }
        if (!result.cursor || result.cursor === cursor) throw new Error('Не удалось продолжить список сотрудников');
        cursor = result.cursor;
        render();
      }
      throw new Error('Слишком много учётных записей для одной операции');
    } catch (error) {
      progress.done = true;
      progress.error = `Обработка прервана: ${error instanceof Error ? error.message : 'ошибка сети'}. Уже обновлённые пароли сохранены.`;
      render();
    }
  }
  async function saveGroup(form) {
    const d = new FormData(form), id = form.dataset.id;
    const g = { name: normalizeGroupName(d.get('name')), academic_year: String(d.get('academic_year') || '').trim(), course: d.get('course') ? Number(d.get('course')) : null };
    if(!groupNamePattern.test(g.name)||g.name.length>80)throw new Error('Название должно выглядеть как 1ЭГС-10, 1ЖМ-1 или 2ЭГС-9А');
    if(!/^\d{4}\/\d{4}$/.test(g.academic_year)||Number(g.academic_year.slice(5))!==Number(g.academic_year.slice(0,4))+1)throw new Error('Укажите учебный год, например 2026/2027');
    g.course=Number(g.name[0]);
    if (demo) { if (id) Object.assign(data.groups.find(x => x.id === id), g); else data.groups.push({ id: uid(), ...g, active: true }); }
    else await rest('study_groups', id ? 'PATCH' : 'POST', g, id ? `id=eq.${id}` : '');
    state.modal = null; await reload(); flash('Группа сохранена');
  }
  function renderAttendanceAtScroll() {
    const pageTop = window.scrollY || 0, rosterTop = $('att-roster')?.scrollTop || 0;
    render();
    if ($('att-roster')) $('att-roster').scrollTop = rosterTop;
    window.scrollTo?.(0, pageTop);
  }
  async function refreshAttendance(keepScroll = false) { if(demo)saveDemo();else await loadAttendanceData();if(keepScroll)renderAttendanceAtScroll();else render(); }
  function closeDemoPractice(studentId,day) {
    const yesterday=new Date(Date.parse(day+'T12:00:00Z')-86400000).toISOString().slice(0,10);
    for(const p of data.studentPractice.filter(x=>x.student_id===studentId&&!x.deleted_at&&x.end_on>=day)){
      if(p.start_on>=day){p.deleted_at=new Date().toISOString();p.deleted_by=me().id;}
      else {p.end_on=yesterday;p.updated_by=me().id;}
    }
  }
  async function saveAttendanceStudent(form) {
    const id=form.dataset.id||null,fields=new FormData(form),g=data.groups.find(x=>x.id===state.attGroup),name=String(fields.get('full_name')||'').trim().replace(/\s+/g,' '),excluded=fields.get('excluded')==='on';
    if(!g?.active||!canAdminStudents()||name.length<3)throw new Error('Добавление и изменение студентов доступны директору и администрации');
    const now=new Date().toISOString(),day=localDay();
    if(demo){data.studentEvents||=[];if(id){const s=data.students.find(x=>x.id===id&&x.group_id===g.id);if(!s)throw new Error('Студент не найден в группе');const old={...s};Object.assign(s,{full_name:name,excluded,excluded_since:excluded?(s.excluded_since||day):null,removed_at:null,updated_at:now});if(excluded&&!old.excluded)closeDemoPractice(id,day);if(old.full_name!==name)data.studentEvents.push({id:uid(),student_id:id,group_id:g.id,event_type:'renamed',previous_name:old.full_name,new_name:name,effective_on:day,actor_id:me().id,created_at:now});if(old.excluded!==excluded)data.studentEvents.push({id:uid(),student_id:id,group_id:g.id,event_type:excluded?'excluded':'included',effective_on:day,actor_id:me().id,created_at:now});if(old.removed_at)data.studentEvents.push({id:uid(),student_id:id,group_id:g.id,event_type:'restored',new_name:name,effective_on:day,actor_id:me().id,created_at:now});}else{const student={id:uid(),group_id:g.id,full_name:name,excluded,excluded_since:excluded?day:null,enrolled_on:day,removed_at:null,created_at:now};data.students.push(student);data.studentEvents.push({id:uid(),student_id:student.id,group_id:g.id,event_type:'arrived',new_name:name,effective_on:day,actor_id:me().id,created_at:now});}}
    else await rpc('save_student',{p_group:g.id,p_student:id,p_name:name,p_excluded:excluded});
    state.modal=null;await refreshAttendance();flash('Карточка студента сохранена');
  }
  async function removeAttendanceStudent(id) {
    const s=attendanceStore().students.find(x=>x.id===id);
    if(!s||!canAdminStudents()||s.removed_at)throw new Error('Студент недоступен для вывода из списка');
    if(demo){s.removed_at=new Date().toISOString();closeDemoPractice(id,localDay());(data.studentEvents||=[]).push({id:uid(),student_id:id,group_id:s.group_id,event_type:'departed',previous_name:s.full_name,effective_on:localDay(),actor_id:me().id,created_at:s.removed_at});}
    else await rpc('remove_student',{p_student:id});
    state.modal=null;await refreshAttendance();flash(`«${s.full_name}» выведен из списка. Его можно восстановить в разделе «Выбывшие».`);
  }
  async function saveAttendancePractice(form) {
    if(!canAdminStudents())throw new Error('Практику назначают директор и администрация');
    const fields=new FormData(form),period=attendanceStore().practice.find(p=>p.id===form.dataset.period),
      group=data.groups.find(g=>g.id===(period?.group_id||state.attGroup)),start=String(fields.get('start')||''),end=String(fields.get('end')||'');
    if(!group?.active||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)
      ||start>end||!inYear(start,group.academic_year)||!inYear(end,group.academic_year))throw new Error('Выберите даты внутри учебного года группы');
    const ids=period?[period.student_id]:[...new Set(fields.getAll('students'))];
    if(!ids.length||ids.length>500)throw new Error('Выберите студентов');
    const store=attendanceStore();
    for(const id of ids){const s=store.students.find(x=>x.id===id&&x.group_id===group.id);
      if(!s||s.excluded||s.removed_at||s.enrolled_on>start)throw new Error('Выберите действующих студентов и дату после их поступления');
      if(store.practice.some(p=>p.student_id===id&&p.id!==period?.id&&!p.deleted_at&&p.start_on<=end&&p.end_on>=start))throw new Error(`Период пересекается с практикой: ${s.full_name}`);
    }
    if(demo){if(period)Object.assign(period,{start_on:start,end_on:end,updated_by:me().id,updated_at:new Date().toISOString()});
      else for(const id of ids)data.studentPractice.push({id:uid(),group_id:group.id,student_id:id,start_on:start,end_on:end,created_by:me().id});saveDemo();}
    else if(period)await rpc('edit_student_practice',{p_period:period.id,p_start:start,p_end:end});
    else await rpc('add_student_practice',{p_group:group.id,p_students:ids,p_start:start,p_end:end});
    state.modal=null;await refreshAttendance(true);flash(`Практика сохранена · студентов: ${ids.length}`);
  }
  async function deleteAttendancePractice(id) {
    if(!canAdminStudents())throw new Error('Удалить практику может директор или администрация');
    const period=attendanceStore().practice.find(p=>p.id===id&&!p.deleted_at);
    if(!period||!data.groups.find(g=>g.id===period.group_id)?.active)throw new Error('Период практики недоступен');
    if(!window.confirm('Удалить период практики? Его дни перестанут учитываться как практика.'))return;
    if(demo){period.deleted_at=new Date().toISOString();period.deleted_by=me().id;saveDemo();}
    else await rpc('delete_student_practice',{p_period:id});
    await refreshAttendance(true);state.modal={type:'att-practice'};render();flash('Период практики удалён');
  }
  async function markAttendanceStudent(id,status) {
    const store=attendanceStore(),s=store.students.find(x=>x.id===id),g=data.groups.find(x=>x.id===s?.group_id),day=state.attDay;
    if(!s||!g?.active||!canEditAttendance(g.id)||!studentInRoster(s,day)||s.excluded||s.removed_at||attendanceHoliday(g.id,day)||day>localDay()||!inYear(day,g.academic_year))throw new Error('Этот день или студент недоступен для отметки');
    const period=practiceFor(id,day);
    if(period&&(!canAdminStudents()||!['','absent','sick'].includes(status)))throw new Error('Исключения на практике отмечают директор и администрация');
    if(!period&&status&&!['present','absent','sick','left_early'].includes(status))throw new Error('Неизвестная отметка');
    if(!demo)await rpc('set_attendance_mark',{p_student:id,p_day:day,p_status:status||null});
    const old=store.marks.findIndex(m=>m.student_id===id&&m.day===day);
    if(old>=0)store.marks.splice(old,1);
    if(status)store.marks.push({id:uid(),group_id:g.id,student_id:id,day,status,updated_by:me().id,updated_at:new Date().toISOString()});
    if(demo)saveDemo();else {
      const month=day.slice(0,7),current=attCounts(attendanceMonthMarks(g.id));
      let summary=store.summary.find(x=>x.group_id===g.id&&x.month===month);
      if(!summary){summary={group_id:g.id,month};store.summary.push(summary);}
      Object.assign(summary,{present:current.present+current.practice_present,absent:current.absent,sick:current.sick,left_early:current.left_early});
    }
    renderAttendanceAtScroll();
  }
  async function bulkAttendancePresent(id) {
    const g=data.groups.find(x=>x.id===id);
    if(!g?.active||!canEditAttendance(id)||attendanceHoliday(id,state.attDay)||state.attDay>localDay())throw new Error('Этот день недоступен');
    const missing=eligibleStudents(id).filter(s=>!practiceFor(s.id,state.attDay)&&!attendanceMark(s.id,state.attDay));
    if(!missing.length){flash('Все студенты уже отмечены');return;}
    if(demo)for(const s of missing)data.attendanceMarks.push({id:uid(),group_id:id,student_id:s.id,day:state.attDay,status:'present',updated_by:me().id});
    else await rpc('mark_attendance_present',{p_group:id,p_day:state.attDay});
    await refreshAttendance(true);flash(`Отмечено «Есть»: ${missing.length}`);
  }
  async function saveAttendanceHolidays(form) {
    const g=data.groups.find(x=>x.id===state.attGroup),chosen=new Set(new FormData(form).getAll('holiday')),
      before=new Set(Array.from({length:daysInMonth(state.attMonth)},(_,i)=>`${state.attMonth}-${String(i+1).padStart(2,'0')}`).filter(day=>attendanceHoliday(g.id,day)));
    const add=[...chosen].filter(day=>!before.has(day)),remove=[...before].filter(day=>!chosen.has(day));
    if(!canEditAttendance(g.id)||!g.active)throw new Error('Нет доступа к календарю');
    if(demo){for(const day of [...add,...remove]){data.attendanceHolidays=data.attendanceHolidays.filter(h=>!(h.group_id===g.id&&h.day===day));if(chosen.has(day)||isWeekend(day))data.attendanceHolidays.push({group_id:g.id,day,is_off:chosen.has(day),set_by:me().id});}}
    else {if(add.length)await rpc('set_attendance_holidays',{p_group:g.id,p_days:add,p_off:true});if(remove.length)await rpc('set_attendance_holidays',{p_group:g.id,p_days:remove,p_off:false});}
    state.modal=null;await refreshAttendance();flash(`Календарь сохранён: ${chosen.size} выходных`);
  }
  async function saveAttendanceNote(form) {
    const id=form.dataset.id,s=attendanceStore().students.find(x=>x.id===id),body=String(new FormData(form).get('body')||'').trim();
    if(!s||!canEditAttendance(s.group_id)||!body||body.length>1500)throw new Error('Введите примечание до 1500 символов');
    const noteId=demo?uid():await rpc('add_student_note',{p_student:id,p_body:body});
    attendanceStore().notes.unshift({id:noteId,student_id:id,author_id:me().id,body,created_at:new Date().toISOString()});
    if(demo)saveDemo();render();flash('Примечание добавлено');
  }
  async function saveAttendanceCase(form) {
    const id=form.dataset.id,student=attendanceStore().students.find(s=>s.id===id),fields=new FormData(form),status=String(fields.get('status')||''),note=String(fields.get('note')||'').trim();
    if(!student||!canEditAttendance(student.group_id)||!['active','watching','closed'].includes(status)||note.length>1500)throw new Error('Проверьте случай посещаемости');
    if(demo){data.attendanceCases||=[];const saved=data.attendanceCases.find(c=>c.student_id===id),next={student_id:id,status,note,updated_by:me().id,updated_at:new Date().toISOString(),closed_at:status==='closed'?new Date().toISOString():null};if(saved)Object.assign(saved,next);else data.attendanceCases.push(next);saveDemo();}
    else await rpc('set_attendance_case',{p_student:id,p_status:status,p_note:note});
    state.modal=null;await refreshAttendance();flash('Состояние случая сохранено');
  }
  async function assignAttendanceCurator(groupId,userId,assign) {
    if(!['director','administration'].includes(me()?.role)||!data.groups.find(g=>g.id===groupId)?.active||!userId)throw new Error('Группа или сотрудник недоступен');
    if(demo){if(assign){if(!data.groupCurators.some(c=>c.group_id===groupId&&c.user_id===userId))data.groupCurators.push({group_id:groupId,user_id:userId});data.profiles.find(p=>p.id===userId).is_curator=true;}
      else data.groupCurators=data.groupCurators.filter(c=>!(c.group_id===groupId&&c.user_id===userId));saveDemo();}
    else{await rpc('assign_group_curator',{p_group:groupId,p_user:userId,p_assign:assign});await loadData();}
    state.modal={type:'att-curators',id:groupId};render();flash(assign?'Куратор назначен':'Куратор откреплён');
  }
  async function importAttendanceStudents() {
    const rows=state.attImportRows;
    if(!['director','administration'].includes(me()?.role)||!rows?.length)throw new Error('Выберите список студентов');
    let result;
    if(demo){let added=0,skipped=0,newGroups=0;for(const r of rows){let g=data.groups.find(x=>x.name===r.group&&x.academic_year===schoolYear(localDay()));if(!g){g={id:uid(),name:r.group,academic_year:schoolYear(localDay()),course:Number(r.group[0]),active:true};data.groups.push(g);newGroups++;}if(data.students.some(s=>s.group_id===g.id&&s.full_name.toLowerCase()===r.name.toLowerCase()&&!s.removed_at)){skipped++;continue;}data.students.push({id:uid(),group_id:g.id,full_name:r.name,excluded:false,removed_at:null,created_at:new Date().toISOString()});added++;}result={added,skipped,groups:newGroups};saveDemo();}
    else {result=await rpc('import_students',{p_rows:rows});await loadData();}
    state.attYear=schoolYear(localDay());state.attMonth=localDay().slice(0,7);state.attImportRows=null;state.modal=null;
    await loadAttendanceData();render();flash(`Импортировано: ${result.added}; уже были: ${result.skipped}; новых групп: ${result.groups}`);
  }
  async function startDirect(userId, stayMini = false) {
    if (!userId || userId === me().id) return;
    let id;
    if (demo) {
      const pair = [me().id, userId].sort().join(':');
      let c = data.conversations.find(x => x.direct_key === pair);
      if (!c) { c = { id: uid(), kind: 'direct', direct_key: pair }; data.conversations.push(c); data.members.push({ conversation_id: c.id, user_id: me().id }, { conversation_id: c.id, user_id: userId }); }
      id = c.id;
    } else id = await rpc('get_or_create_direct', { p_user: userId });
    state.selectedChat = id; state.modal = null; state.chatPicker = false; if (!stayMini) state.view = 'chat'; await markChatRead(id); await reload();
  }
  async function selectChat(id) {
    state.selectedChat = id; state.chatDraft = ''; state.chatPicker = false;
    await markChatRead(id);
    await reload();
  }
  async function setReaction(kind, target, emoji) {
    if (!['message', 'attachment'].includes(kind) || !emojis.includes(emoji)) throw new Error('Недопустимая реакция');
    const existing = (data.reactions || []).find(r => r.user_id === me().id && (kind === 'message' ? r.message_id === target : r.attachment_id === target));
    if (demo) {
      data.reactions = (data.reactions || []).filter(r => r !== existing);
      if (existing?.emoji !== emoji) data.reactions.push({ id: uid(), message_id: kind === 'message' ? target : null, attachment_id: kind === 'attachment' ? target : null, user_id: me().id, emoji, created_at: new Date().toISOString() });
    } else await rpc('set_reaction', { p_message: kind === 'message' ? target : null, p_attachment: kind === 'attachment' ? target : null, p_emoji: emoji });
    state.reactionPicker = '';
    await reload();
  }
  async function saveMessage(form) {
    const id=form.dataset.id, m=(data.messages||[]).find(x=>x.id===id), body=String(new FormData(form).get('body')||'').trim();
    if (!m || m.sender_id!==me().id || m.deleted_at) throw new Error('Это сообщение нельзя изменить');
    if (!body && !(data.attachments||[]).some(a=>a.context==='chat'&&a.message_id===id)) throw new Error('Добавьте текст или оставьте вложение');
    if (demo) { m.body=body; m.edited_at=new Date().toISOString(); } else await rpc('edit_message',{p_message:id,p_body:body});
    state.modal=null; await reload(); flash('Сообщение изменено');
  }
  async function deleteMessage(id) {
    const m=(data.messages||[]).find(x=>x.id===id);
    if (!m || m.sender_id!==me().id) throw new Error('Можно удалить только своё сообщение');
    if (demo) { m.body=''; m.deleted_at=new Date().toISOString(); }
    else await rpc('delete_message',{p_message:id});
    await reload(); flash('Сообщение удалено');
  }
  async function sendChat(form) {
    const body = String(new FormData(form).get('body') || '').trim(), files = state.chatFiles.slice(), cid = form.dataset.chatForm;
    if (!body && !files.length) return;
    const focusComposer = () => { if ((state.view === 'chat' || state.chatMini) && state.selectedChat === cid) document.querySelector?.('.chat-compose textarea')?.focus({ preventScroll: true }); };
    const staged = !demo && files.length ? await stageFiles(files) : null;
    let id;
    try {
      if (demo) { id = uid(); data.messages.push({ id, conversation_id: cid, sender_id: me().id, body, created_at: new Date().toISOString() }); const c = data.conversations.find(x => x.id === cid); const audience = c.kind === 'direct' ? data.members.filter(m => m.conversation_id === cid).map(m => m.user_id) : data.profiles.filter(p => p.active && (!c.target_role || p.role === 'director' || c.target_role === p.role || (c.target_role === 'curator' && p.is_curator))).map(p => p.id); audience.filter(x => x !== me().id).forEach(x => addNotification(x, 'chat_message', `Новое сообщение в чате: ${chatTitle(c)}`, null, null, cid)); }
      else { const messages = await rest('messages', 'POST', { conversation_id: cid, sender_id: me().id, body }); id = messages[0].id; }
    } catch (e) {
      if (staged) await Promise.all(staged.map(item => removeStoredFile(item.path)));
      hideUploadProgress();
      throw e;
    }
    try { await uploadFiles(files, 'chat', id, staged); }
    catch (e) {
      state.chatFiles = files.slice(e.uploadedCount || 0);
      state.chatDraft = body;
      await reload();
      focusComposer();
      throw new Error(`Сообщение отправлено без части вложений: ${e.message}`);
    }
    state.chatFiles = []; state.chatDraft = '';
    await reload();
    focusComposer();
  }
  function updateRecordIndicators() {
    for (const button of document.querySelectorAll?.('[data-action="record"]') || []) {
      const active = state.recorder?.state === 'recording' && state.recordingTarget === button.dataset.target;
      button.classList.toggle('recording', active);
      button.setAttribute('aria-pressed', String(!!active));
      button.setAttribute('aria-label', active ? `Остановить запись: ${clock(state.recordingSeconds)}` : 'Записать голосовое');
      button.title = active ? 'Нажмите, чтобы завершить запись' : 'Записать голосовое';
      const label = button.querySelector('.record-label');
      if (label && button.dataset.target !== 'chat') label.textContent = active ? 'Остановить' : 'Записать голосовое';
      const timer = button.querySelector('.record-clock'); if (timer) timer.textContent = active ? clock(state.recordingSeconds) : '';
    }
  }
  function updatePendingFiles(target) {
    if (target === 'chat') {
      for (const box of document.querySelectorAll?.('[data-chat-draft]') || []) {
        box.hidden = !state.chatFiles.length;
        box.textContent = state.chatFiles.length ? `Готово к отправке: ${pendingDescription(state.chatFiles)}` : '';
      }
    } else {
      const hint = $('pending-hint');
      if (hint) hint.textContent = state.pendingFiles.length ? `Готово к отправке: ${pendingDescription(state.pendingFiles)}` : 'Прикреплять файлы необязательно.';
    }
  }
  function stopRecording(discard = false) {
    state.recordingGeneration++;
    if (!state.recorder) { updateRecordIndicators(); return Promise.resolve(); }
    if (discard) state.recordDiscard = true;
    if (state.recorder.state === 'recording') state.recorder.stop();
    updateRecordIndicators();
    return state.recordCompletion || Promise.resolve();
  }
  async function recordAudio(target) {
    if (state.recorder) { await stopRecording(false); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Запись голоса доступна через HTTPS или localhost в браузере с микрофоном');
    const generation = ++state.recordingGeneration;
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (error) { throw new Error('Микрофон недоступен. Проверьте разрешение браузера и подключение микрофона.'); }
    if (generation !== state.recordingGeneration) { stream.getTracks().forEach(track => track.stop()); return; }
    let recorder;
    try { recorder = new MediaRecorder(stream); }
    catch (_) { stream.getTracks().forEach(track => track.stop()); throw new Error('Браузер не смог начать запись аудио'); }
    const chunks = [], levels = [], started = Date.now();
    let context, analyser, samples;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        context = new AudioContext(); analyser = context.createAnalyser(); analyser.fftSize = 256;
        context.createMediaStreamSource(stream).connect(analyser);
        samples = new Uint8Array(analyser.fftSize);
        context.resume?.().catch(() => undefined);
      }
    } catch (_) { context?.close?.().catch(() => undefined); context = null; }
    state.recorder = recorder; state.recordingTarget = target; state.recordingStarted = started; state.recordingSeconds = 0; state.recordDiscard = false;
    state.recordCompletion = new Promise(resolve => {
      recorder.onstop = () => {
        clearInterval(state.recordTimer); state.recordTimer = null;
        stream.getTracks().forEach(track => track.stop()); context?.close?.().catch(() => undefined);
        if (!state.recordDiscard) {
          const type = recorder.mimeType || 'audio/webm', blob = new Blob(chunks, { type });
          if (blob.size) {
            const duration = Math.max(1, Math.round((Date.now() - started) / 1000));
            const heights = Array.from({ length: 32 }, (_, i) => {
              const lo = Math.floor(i * levels.length / 32), hi = Math.max(lo + 1, Math.ceil((i + 1) * levels.length / 32));
              return Math.min(15, Math.max(1, Math.round(Math.max(...levels.slice(lo, hi), 2) * .75)));
            }).map(n => n.toString(16)).join('');
            const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
            const file = new File([blob], `Голосовое_${duration}s_${heights}_${new Date().toISOString().replaceAll(':', '-')}.${ext}`, { type });
            if (target === 'chat') state.chatFiles.push(file); else state.pendingFiles.push(file);
            updatePendingFiles(target); flash('Голосовое готово к отправке');
          } else flash('Запись пуста. Попробуйте записать голосовое ещё раз.', true);
        }
        if (state.recorder === recorder) { state.recorder = null; state.recordingTarget = null; state.recordCompletion = null; }
        updateRecordIndicators(); resolve();
      };
    });
    recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
    recorder.onerror = () => { state.recordDiscard = true; flash('Запись прервалась. Проверьте микрофон.', true); stopRecording(true); };
    try { recorder.start(250); }
    catch (_) { state.recordDiscard = true; recorder.onstop(); throw new Error('Браузер не смог начать запись аудио'); }
    state.recordTimer = setInterval(() => {
      state.recordingSeconds = Math.floor((Date.now() - started) / 1000);
      if (analyser) {
        analyser.getByteTimeDomainData(samples);
        const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value - 128)), 0);
        levels.push(Math.min(20, Math.max(2, Math.round(peak / 4))));
      }
      updateRecordIndicators();
    }, 120);
    updateRecordIndicators();
  }

  function parseDelimited(text) {
    const lines = []; let row = [], field = '', quoted = false;
    const source = text.replace(/^\uFEFF/, '');
    const first = source.split(/\r?\n/, 1)[0]; const delimiter = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
    for (let i = 0; i < source.length; i++) {
      const c = source[i];
      if (c === '"' && quoted && source[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = !quoted;
      else if (c === delimiter && !quoted) { row.push(field); field = ''; }
      else if ((c === '\n' || c === '\r') && !quoted) { if (c === '\r' && source[i + 1] === '\n') i++; row.push(field); if (row.some(x => x.trim())) lines.push(row); row = []; field = ''; }
      else field += c;
    }
    row.push(field); if (row.some(x => x.trim())) lines.push(row);
    if (!lines.length) throw new Error('CSV пустой');
    const headers = lines.shift().map(h => h.trim().toLowerCase());
    return {headers,lines};
  }
  function parseCSV(text) {
    const {headers,lines}=parseDelimited(text);
    const find = name => headers.indexOf(name.toLowerCase());
    const name = find('ФИО'), login = find('Логин'), role = find('Роль'), position = find('Должность'), curator = find('Куратор');
    if (name < 0 || login < 0 || role < 0) throw new Error('Нужны колонки ФИО, Логин, Роль');
    return lines.filter(r => r[name]?.trim() && r[login]?.trim()).map(r => ({ name: r[name].trim(), login: r[login].trim().toLowerCase(), role: roles[r[role]?.trim()] ? r[role].trim() : '', position: position >= 0 ? r[position]?.trim() || '' : '', curator: curator >= 0 && /^(да|true|1)$/i.test(r[curator]?.trim() || '') }));
  }
  function parseStudentCSV(text) {
    const {headers,lines}=parseDelimited(text),group=headers.indexOf('группа'),name=headers.indexOf('фио');
    if(group<0||name<0||headers.length!==2)throw new Error('CSV должен содержать только колонки «Группа» и «ФИО»');
    const rows=lines.filter(r=>r[group]?.trim()&&r[name]?.trim()).map(r=>({group:normalizeGroupName(r[group]),name:r[name].trim().replace(/\s+/g,' ')}));
    if(!rows.length||rows.length>500)throw new Error('Файл должен содержать от 1 до 500 студентов');
    if(rows.some(r=>!groupNamePattern.test(r.group)||r.group.length>80||r.name.length<3||r.name.length>180))throw new Error('Проверьте название группы и ФИО');
    return rows;
  }
  async function runImport() {
    const ready = (state.importRows || []).filter(r => r.role && r.role !== 'director' && !data.profiles.some(p => p.login === r.login));
    if (!ready.length) throw new Error('Нет сотрудников с выбранной ролью для создания');
    const created = [], errors = [];
    for (let i = 0; i < ready.length; i++) {
      const r = ready[i];
      try {
        let out;
        if (demo) { out = { id: uid(), login: r.login, full_name: r.name, password: 'Demo-Imported-2026' }; data.profiles.push({ id: out.id, login: r.login, full_name: r.name, role: r.role, position: r.position, is_curator: r.curator, active: true }); }
        else out = await admin({ action: 'create', full_name: r.name, login: r.login, role: r.role, position: r.position, is_curator: r.curator });
        created.push([r.name, r.login, out.password]);
      } catch (e) { errors.push(`${r.login}: ${e.message}`); }
      if (i % 5 === 4) flash(`Создано ${created.length} из ${i + 1}; продолжаю импорт…`);
    }
    if (created.length) csvDownload(`ФСХК_новые_пароли_${new Date().toISOString().slice(0, 10)}.csv`, [['ФИО', 'Логин', 'Новый пароль'], ...created]);
    state.modal = null; state.importRows = null; await reload();
    flash(`Создано ${created.length} аккаунтов${errors.length ? `, ошибок: ${errors.length}. ${errors.slice(0, 2).join('; ')}` : ''}. Файл с новыми паролями загружен на ваш компьютер.`, !!errors.length);
  }
  function exportReport(which) {
    if (!canExportReports()) throw new Error('Скачать отчёты может директор или администрация');
    const c = calculations(), date = new Date().toISOString().slice(0, 10);
    if (which === 'assignments') excelDownload(`ФСХК_поручения_${date}`,[{name:'Поручения',rows:[['Поручение', 'Автор', 'Исполнитель', 'Должность', 'Срок', 'Состояние', 'Статус результата', 'Дата принятия'], ...c.rows.map(r => [task(r.task_id)?.title, profile(r.creator_id).full_name, profile(r.user_id).full_name, profile(r.user_id).position, fmt(r.due_at), states[r.state], statuses[r.status]?.[0], r.approved_at ? fmt(r.approved_at) : ''])]}]);
    else if (which === 'rating') excelDownload(`ФСХК_рейтинг_${date}`,[{name:'Рейтинг',rows:[['Сотрудник', 'Роль', 'Назначено', 'Принято', 'Просрочено', 'Исполнение %', 'Зона'], ...c.people.map(p => [p.full_name, roles[p.role], p.total, p.done, p.late, p.score, { green: 'Зелёная', orange: 'Оранжевая', red: 'Красная', none: 'Нет данных' }[p.zone]])]}]);
    else if (which === 'metrics') excelDownload(`ФСХК_показатели_${date}`,[{name:'Показатели',rows:[['Показатель', 'Значение'], ['Период', { year: 'Этот год', month: 'Последние 30 дней', all: 'Всё время' }[state.period]], ['Назначено', c.rows.length], ['Принято', c.approved], ['Ждут проверки', c.submitted], ['Просрочено', c.overdue], ['Исполнение %', c.pct], ['Зелёная зона', c.green], ['Оранжевая зона', c.orange], ['Красная зона', c.red]]}]);
    else if (which === 'chart') { const match = trendChart(c.rows).match(/<svg([\s\S]*?)<\/svg>/); if (!match) throw new Error('Пока нет данных для диаграммы'); const svg = match[0].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '); blobDownload(`ФСХК_динамика_${date}.svg`, new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })); }
    flash('Отчёт подготовлен');
  }
  function exportList(which) {
    const date=localDay();let rows,name;
    if(which==='people'&&canExportReports()){name='сотрудники';rows=[['ФИО','Должность','Роль','Куратор','Группы','Активен'],...(data.profiles||[]).map(p=>[p.full_name,p.position||'',roles[p.role]||'',p.is_curator?'Да':'Нет',(data.groupCurators||[]).filter(c=>c.user_id===p.id).map(c=>data.groups.find(g=>g.id===c.group_id)?.name).filter(Boolean).join(', '),p.active?'Да':'Нет'])];}
    else if(which==='groups'&&canExportReports()){name='группы';rows=[['Учебный год','Группа','Курс','Студентов сейчас','Взрослых освобождённых','Кураторы','Архив'],...(data.groups||[]).map(g=>[g.academic_year,g.name,g.course||'',attendanceStore().students.filter(s=>s.group_id===g.id&&!s.removed_at).length,attendanceStore().students.filter(s=>s.group_id===g.id&&!s.removed_at&&s.excluded).length,(data.groupCurators||[]).filter(c=>c.group_id===g.id).map(c=>profile(c.user_id).full_name).join(', '),g.active?'Нет':'Да'])];}
    else if(which==='review'&&canManage()){name='на_проверке';rows=[['Поручение','Автор','Исполнитель','Срок','Отправлено','Комментарий'],...(data.assignments||[]).filter(a=>a.status==='submitted'&&(isDirector()||task(a.task_id)?.creator_id===me().id)).map(a=>[task(a.task_id)?.title,profile(task(a.task_id)?.creator_id).full_name,profile(a.user_id).full_name,task(a.task_id)?.due_at?fmt(task(a.task_id).due_at):'',fmtTime(a.submitted_at||a.updated_at),a.submission_note||''])];}
    else if(which==='tasks'){name='поручения';rows=[['Поручение','Автор','Исполнитель','Срок','Состояние','Результат'],...(data.assignments||[]).filter(a=>task(a.task_id)).map(a=>[task(a.task_id)?.title,profile(task(a.task_id)?.creator_id).full_name,profile(a.user_id).full_name,fmt(task(a.task_id)?.due_at),states[task(a.task_id)?.state]||'',statuses[a.status]?.[0]||''])];}
    else throw new Error('Недоступен список для экспорта');
    excelDownload(`ФСХК_${name}_${date}`,[{name:'Список',rows}]);flash('Таблица Excel подготовлена');
  }
  const presentationStyle = `*{box-sizing:border-box}body{margin:0;background:#101f46;font-family:Arial,Helvetica,sans-serif;color:#1e3054}section.slide{width:min(1200px,100vw);min-height:min(675px,100vh);margin:20px auto;padding:65px 72px;position:relative;background:linear-gradient(125deg,#f8fbff,#eff8fa);border-radius:22px;overflow:hidden;display:none;box-shadow:0 20px 55px #09153188}section.slide.active{display:block}.slide:before{content:'';position:absolute;width:550px;height:550px;border-radius:50%;background:#ddf6f1;right:-180px;top:-300px}.slide h1{position:relative;font-size:47px;margin:12px 0 12px;color:#143272;letter-spacing:-.045em}.slide h2{position:relative;font-size:36px;color:#143272;margin:0 0 25px}.slide p{position:relative;color:#596d8b}.slide .logo{position:relative;width:85px;height:85px;object-fit:contain}.slide .metrics{position:relative;display:flex;gap:15px;flex-wrap:wrap;margin-top:45px}.slide .metric{min-width:220px;background:white;border-radius:20px;padding:24px;border:1px solid #e0eafa;box-shadow:0 10px 25px #2859a411}.slide .metric strong{display:block;font-size:45px;color:#245fe2}.slide .metric span{font-size:15px;color:#5a6c85}.slide .bar{position:relative;display:flex;align-items:center;gap:15px;margin:15px 0;font-size:15px}.slide .bar .track{flex:1;max-width:550px;height:16px;background:#e3ebf8;border-radius:20px;overflow:hidden}.slide .bar .fill{height:100%;border-radius:20px;background:linear-gradient(90deg,#0dc2af,#2a62e4)}.slide .chart-wrap{position:relative;width:100%;max-width:970px}.slide .legend{position:relative;display:flex;gap:20px;font-size:13px;color:#637696}.slide .legend i{display:inline-block;width:9px;height:9px;margin-right:5px;border-radius:4px}.slide table{position:relative;width:100%;border-collapse:collapse;font-size:14px;background:white}.slide th,.slide td{text-align:left;border-bottom:1px solid #e6edf7;padding:13px}.slide th{background:#e8f1ff}.slide .foot{position:absolute;bottom:28px;left:72px;font-size:12px;color:#8493ad}.controls{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:10;background:#fff;border-radius:13px;padding:9px 16px;display:flex;gap:15px;align-items:center;box-shadow:0 7px 20px #0004}.controls button{border:0;border-radius:9px;background:#2d64df;color:#fff;padding:9px 13px;cursor:pointer}@media print{@page{size:A4 landscape;margin:0}body{background:white}section.slide,section.slide.active{display:block!important;break-after:page;margin:0;width:100vw;height:100vh;min-height:0;border-radius:0;box-shadow:none;padding:35px 50px}.slide h1{font-size:39px}.slide h2{font-size:31px}.slide .foot{bottom:18px;left:50px}.controls{display:none}}`;
  const presentationComfort = `body{background:#e2e8ed;color:#17283c}section.slide{background:#edf1f4;box-shadow:0 12px 35px #233b5329}.slide:before{background:#dce8eb}.slide h1,.slide h2{color:#203b5b}.slide p,.slide .legend{color:#3d526a}.slide .metric{background:#e3ebf0;border-color:#aebecb}.slide .metric strong{color:#28517f}.slide .metric span,.slide .foot{color:#3d526a}.slide .bar .track{background:#c7d4dc}.slide .bar .fill{background:#477d84}.slide table{background:#edf1f4;font-size:17px}.slide th{background:#dae4eb;color:#203b5b}.slide td,.slide th{border-color:#afbecb}.controls{background:#e8eef1}.controls button{background:#28517f}`;
  async function makePresentation(sections) {
    if (!canExportReports()) throw new Error('Доступ директору и администрации');
    if (!sections.length) throw new Error('Выберите хотя бы один раздел');
    const c = calculations(), date = fmt(new Date()), name = me().full_name;
    let logo = '';
    try { const b = await fetch('assets/logo.webp').then(r => r.blob()); logo = await new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(b); }); } catch (_) { /* text title still works */ }
    const cover = `<section class="slide active"><img class="logo" src="${logo}" alt="Герб колледжа"><h1>Контроль работы колледжа</h1><p style="font-size:23px">ФСХК · Мониторинг платформа</p><p style="margin-top:80px">Отчёт по исполнению поручений · ${esc(date)}</p><p>Подготовил(а): ${esc(name)}</p><div class="foot">Федоровский сельскохозяйственный колледж</div></section>`;
    const slide = (title, content, i) => `<section class="slide"><h2>${title}</h2>${content}<div class="foot">ФСХК · ${esc(date)} · ${i}</div></section>`;
    const content = [];
    if (sections.includes('summary')) content.push(slide('Общие показатели', `<div class="metrics"><div class="metric"><strong>${c.rows.length}</strong><span>Назначений</span></div><div class="metric"><strong>${c.approved}</strong><span>Принято</span></div><div class="metric"><strong>${c.submitted}</strong><span>На проверке</span></div><div class="metric"><strong>${c.overdue}</strong><span>Просрочено</span></div></div><p style="font-size:25px;margin-top:35px">Доля принятых результатов: <b>${c.pct}%</b></p>`, content.length + 1));
    if (sections.includes('trend')) content.push(slide('Динамика исполнения', trendChart(c.rows, false), content.length + 1));
    if (sections.includes('zones')) content.push(slide('Зоны внимания', `<div class="metrics"><div class="metric"><strong style="color:#11ae86">${c.green}</strong><span>Зелёная зона</span></div><div class="metric"><strong style="color:#d48a28">${c.orange}</strong><span>Оранжевая зона</span></div><div class="metric"><strong style="color:#df6872">${c.red}</strong><span>Красная зона</span></div></div><p style="margin-top:25px">Без поручений: ${c.people.filter(p => p.zone === 'none').length} сотрудников. У них пока нет оценки.</p>`, content.length + 1));
    if (sections.includes('rating')) content.push(slide('Рейтинг сотрудников', c.people.filter(p => p.total).sort((a, b) => b.score - a.score || b.done - a.done).slice(0, 8).map((p, i) => `<div class="bar"><b style="min-width:220px">${i + 1}. ${esc(p.full_name)}</b><div class="track"><div class="fill" style="width:${p.score}%"></div></div><b>${p.score}%</b></div>`).join('') || '<p>Данные появятся после выполнения поручений.</p>', content.length + 1));
    if (sections.includes('deadlines')) content.push(slide('Поручения, требующие внимания', `<table><thead><tr><th>Поручение</th><th>Исполнитель</th><th>Срок</th></tr></thead><tbody>${c.rows.filter(r => r.status !== 'approved' && r.state === 'active').sort((a, b) => new Date(a.due_at) - new Date(b.due_at)).slice(0, 7).map(r => `<tr><td>${esc(task(r.task_id)?.title || '')}</td><td>${esc(profile(r.user_id).full_name)}</td><td>${fmt(r.due_at)}</td></tr>`).join('') || `<tr><td colspan="3">Невыполненных поручений нет</td></tr>`}</tbody></table>`, content.length + 1));
    const script = `let i=0;const slides=[...document.querySelectorAll('.slide')];function show(n){i=Math.max(0,Math.min(slides.length-1,n));slides.forEach((s,k)=>s.classList.toggle('active',k===i));document.querySelector('#num').textContent=(i+1)+' / '+slides.length}document.querySelector('#prev').onclick=()=>show(i-1);document.querySelector('#next').onclick=()=>show(i+1);onkeydown=e=>{if(['ArrowRight','PageDown',' '].includes(e.key))show(i+1);if(['ArrowLeft','PageUp'].includes(e.key))show(i-1)}`;
    const doc = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ФСХК — презентация ${esc(date)}</title><style>${presentationStyle}${presentationComfort}</style></head><body>${cover}${content.join('')}<div class="controls"><button id="prev">← Назад</button><span id="num">1 / ${content.length + 1}</span><button id="next">Вперёд →</button><button onclick="window.print()">Сохранить в PDF / печать</button></div><script>${script}</script></body></html>`;
    const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
    blobDownload(`ФСХК_презентация_${new Date().toISOString().slice(0, 10)}.html`, blob);
    const viewer = window.open(URL.createObjectURL(blob), '_blank'); if (!viewer) flash('Презентация скачана. Откройте HTML-файл на компьютере.');
    else flash('Презентация открыта в новой вкладке и скачана');
  }

  function attendanceReportData() {
    const groups=visibleAttendanceGroups().filter(g=>canAttendAnalyze()||myCuratorGroups().has(g.id));
    const chosen=state.view==='attendance'?groups.filter(g=>g.id===state.attGroup):groups.filter(g=>state.attAnalyticsGroup==='all'||g.id===state.attAnalyticsGroup);
    const ids=new Set(chosen.map(g=>g.id)),store=attendanceStore();
    const first=`${state.attMonth}-01`,last=`${state.attMonth}-${daysInMonth(state.attMonth)}`;
    const students=store.students.filter(s=>ids.has(s.group_id)&&(!s.enrolled_on||s.enrolled_on<=last)&&(!s.removed_at||s.removed_at.slice(0,10)>=first)).sort((a,b)=>a.full_name.localeCompare(b.full_name,'ru'));
    const byStudent=new Map(students.map(s=>[s.id,s]));
    const marks=chosen.flatMap(g=>attendanceMonthMarks(g.id)).filter(m=>byStudent.has(m.student_id));
    return {groups:chosen,students,byStudent,marks,store};
  }
  function exportAttendance(kind) {
    if(!canAttend())throw new Error('Нет доступа к посещаемости');
    const {groups,students,byStudent,marks,store}=attendanceReportData();
    const groupName=id=>groups.find(g=>g.id===id)?.name||'';
    const prefix=`ФСХК_посещаемость_${state.attMonth}`;
    const studentStatus=s=>s.removed_at?'Выбыл':s.excluded?'Взрослый освобождённый':'Учится';
    const rosterRows=[['Группа','ФИО','Статус в группе','Дата поступления'],...students.map(s=>[groupName(s.group_id),s.full_name,studentStatus(s),s.enrolled_on||''])];
    const practiceRows=(store.practiceSummary||[]).filter(r=>groups.some(g=>g.id===r.group_id));
    const practiceTable=[['Месяц','Группа','Студент','На практике','Нет на практике','Больничный','Посещение практики %'],...practiceRows.map(r=>{const c=practiceTotals([r]);return [r.month,groupName(r.group_id),store.students.find(s=>s.id===r.student_id)?.full_name||'',c.attended,c.absent,c.sick,c.pct??''];})];
    const practicePeriods=[['Группа','ФИО','С','По','Статус студента'],...store.practice.filter(p=>groups.some(g=>g.id===p.group_id)&&!p.deleted_at).map(p=>{const s=store.students.find(x=>x.id===p.student_id);return [groupName(p.group_id),s?.full_name||'',p.start_on,p.end_on,s?studentStatus(s):''];})];
    if(kind==='roster') {
      const days=Array.from({length:daysInMonth(state.attMonth)},(_,i)=>`${state.attMonth}-${String(i+1).padStart(2,'0')}`);
      const look=new Map(marks.map(m=>[`${m.student_id}:${m.day}`,m]));
      const rows=[['Группа','ФИО','Статус',...days.map(d=>d.slice(8)), 'Есть','На практике','Нет','Больничный','Ушёл с занятий','Посещение %']];
      for(const s of students){const entries=days.map(day=>s.excluded?null:attendanceHoliday(s.group_id,day)?{status:'holiday'}:look.get(`${s.id}:${day}`)||null),c=attCounts(entries.filter(x=>x?.status&&x.status!=='holiday'));rows.push([groupName(s.group_id),s.full_name,studentStatus(s),...entries.map(m=>m?.practice&&m.status==='absent'?'НП':m?.practice&&m.status==='sick'?'БП':attCodes[m?.status]||''),c.present,c.practice_present,c.absent,c.sick,c.left_early,c.pct??'']);}
      excelDownload(`${prefix}_ведомость`,[{name:'Ведомость',rows},{name:'Состав группы',rows:rosterRows},{name:'Периоды практики',rows:practicePeriods}]);return;
    }
    if(kind==='exceptions') {
      const filtered=marks.filter(m=>['absent','sick','left_early'].includes(m.status)).filter(m=>state.attStatusFilter==='all'||m.status===state.attStatusFilter).filter(m=>byStudent.get(m.student_id).full_name.toLowerCase().includes(state.attQuery.toLowerCase()));
      excelDownload(`${prefix}_по_фамилиям`,[{name:'Отклонения',rows:[['Дата','Группа','ФИО','Место','Отметка','Примечание'],...filtered.sort((a,b)=>a.day.localeCompare(b.day)).map(m=>[m.day,groupName(m.group_id),byStudent.get(m.student_id).full_name,m.practice?'Практика':'Занятия',attLabels[m.status],store.notes.filter(n=>n.student_id===m.student_id).map(n=>n.body).join(' | ')])]}]);return;
    }
    if(kind==='practice') {
      const exceptions=marks.filter(m=>m.practice&&['absent','sick'].includes(m.status));
      excelDownload(`${prefix}_практика`,[{name:'По студентам',rows:[practiceTable[0],...practiceTable.slice(1).filter(r=>r[0]===state.attMonth)]},{name:'Исключения',rows:[['Дата','Группа','ФИО','Отметка'],...exceptions.map(m=>[m.day,groupName(m.group_id),byStudent.get(m.student_id)?.full_name||'',attLabels[m.status]])]},{name:'Периоды',rows:practicePeriods},{name:'Состав группы',rows:rosterRows}]);return;
    }
    if(kind==='analytics') {
      const rows=[['Учебный год','Месяц','Группа','В составе','Взрослых освобождённых','Всего отмечено','Посетили, включая практику','Дней на практике','Нет','Больничный','Ушли с занятий','Посещение %']];
      for(const g of groups){const c=attCounts(marks.filter(m=>m.group_id===g.id)),members=store.students.filter(s=>s.group_id===g.id&&!s.removed_at);rows.push([state.attYear,state.attMonth,g.name,members.length,members.filter(s=>s.excluded).length,c.total,c.visited,c.practice_present,c.absent,c.sick,c.left_early,c.pct??'']);}
      const total=attCounts(marks);rows.push([state.attYear,state.attMonth,'Все группы',groups.reduce((n,g)=>n+store.students.filter(s=>s.group_id===g.id&&!s.removed_at).length,0),groups.reduce((n,g)=>n+store.students.filter(s=>s.group_id===g.id&&!s.removed_at&&s.excluded).length,0),total.total,total.visited,total.practice_present,total.absent,total.sick,total.left_early,total.pct??'']);
      excelDownload(`${prefix}_аналитика`,[{name:'По группам',rows},{name:'Практика',rows:[practiceTable[0],...practiceTable.slice(1).filter(r=>r[0]===state.attMonth)]},{name:'Состав группы',rows:rosterRows}]);return;
    }
    if(kind==='events'||kind==='year') {
      if(!canAttendAnalyze())throw new Error('Годовые отчёты доступны директору, администрации и рабочему персоналу');
      const eventRows=[['Дата','Группа','Событие','ФИО до','ФИО после','Записал'],...store.events.filter(e=>groups.some(g=>g.id===e.group_id)).map(e=>[e.effective_on,groupName(e.group_id),studentEventLabels[e.event_type]||e.event_type,e.previous_name||'',e.new_name||'',profile(e.actor_id).full_name])];
      if(kind==='events'){excelDownload(`ФСХК_движение_студентов_${state.attYear.replace('/','-')}`,[{name:'Движение студентов',rows:eventRows}]);return;}
      const yearRows=[['Группа','ФИО','Есть','Нет','Больничный','Ушёл с занятий','Последнее посещение','Последняя отметка','Дней подряд без занятий'],...store.snapshot.filter(r=>groups.some(g=>g.id===r.group_id)).map(r=>[groupName(r.group_id),store.students.find(s=>s.id===r.student_id)?.full_name||'',Number(r.present)||0,Number(r.absent)||0,Number(r.sick)||0,Number(r.left_early)||0,r.last_attended||'',r.last_marked||'',Number(r.consecutive_any)||0])];
      const summaryRows=[['Месяц','Группа','Есть','Нет','Больничный','Ушёл с занятий','Посещение %'],...store.summary.filter(r=>groups.some(g=>g.id===r.group_id)).map(r=>{const c=attFromSummary([r]);return [r.month,groupName(r.group_id),c.present,c.absent,c.sick,c.left_early,c.pct??''];})];
      const caseRows=[['Группа','ФИО','Причина','Состояние','Последнее посещение','Нет за год','Больничный за год','Примечание'],...attendanceRiskRows(state.attAnalyticsGroup==='all'?null:state.attAnalyticsGroup).map(r=>[r.g.name,r.s.full_name,r.reason,{active:'В работе',watching:'Наблюдение',closed:'Закрыт'}[r.saved?.status]||'Новый',r.last_attended||'',Number(r.absent)||0,Number(r.sick)||0,r.saved?.note||''])];
      const yearMembers=[['Группа','ФИО','Статус','Дата поступления'],...store.students.filter(s=>groups.some(g=>g.id===s.group_id)).map(s=>[groupName(s.group_id),s.full_name,studentStatus(s),s.enrolled_on||''])];
      excelDownload(`ФСХК_учебный_год_${state.attYear.replace('/','-')}`,[{name:'Динамика',rows:summaryRows},{name:'По студентам',rows:yearRows},{name:'Практика по месяцам',rows:practiceTable},{name:'Периоды практики',rows:practicePeriods},{name:'Состав группы',rows:yearMembers},{name:'Случаи',rows:caseRows},{name:'Движение студентов',rows:eventRows}]);return;
    }
    throw new Error('Неизвестный формат отчёта');
  }
  async function createAttendancePresentation(sections) {
    if(!canAttendAnalyze()||!sections.length)throw new Error('Выберите разделы презентации');
    const {groups,students,byStudent,marks}=attendanceReportData();
    const total=attCounts(marks),rank=groups.map(g=>({g,c:attCounts(marks.filter(m=>m.group_id===g.id))})).sort((a,b)=>(b.c.pct??-1)-(a.c.pct??-1));
    const slide=(title,body,n)=>`<section class="slide"><h2>${esc(title)}</h2>${body}<div class="foot">ФСХК · Посещаемость · ${esc(state.attYear)} · ${n}</div></section>`;
    const metrics=[['Посещение',`${total.pct??'—'}%`],['Посетили',total.visited],['Не пришли',total.absent],['Больничный',total.sick],['Ушли с занятий',total.left_early]];
    const pages=[];
    if(sections.includes('summary'))pages.push(slide('Общие показатели',`<div class="metrics">${metrics.map(([label,n])=>`<div class="metric"><strong>${esc(n)}</strong><span>${esc(label)}</span></div>`).join('')}</div><p>Период: ${esc(monthName(state.attMonth))}. Процент рассчитан по сделанным отметкам учебных дней.</p>`,pages.length+2));
    if(sections.includes('groups'))pages.push(slide('Посещаемость по группам',rank.map(({g,c})=>`<div class="bar"><b style="min-width:100px">${esc(g.name)}</b><span class="track"><span class="fill" style="display:block;width:${c.pct??0}%"></span></span><strong>${c.pct??'—'}%</strong><span>${c.visited}/${c.total}</span></div>`).join('')||'<p>Отметок пока нет.</p>',pages.length+2));
    if(sections.includes('trend')){
      const months=Array.from({length:12},(_,i)=>shiftMonth(yearBounds(state.attYear)[0],i));
      pages.push(slide('Динамика за учебный год',months.map(month=>{const c=attFromSummary(attendanceStore().summary.filter(r=>r.month===month&&groups.some(g=>g.id===r.group_id)));return `<div class="bar"><b style="min-width:110px">${esc(monthName(month))}</b><span class="track"><span class="fill" style="display:block;width:${c.pct??0}%"></span></span><strong>${c.pct??'—'}%</strong></div>`;}).join(''),pages.length+2));
    }
    if(sections.includes('practice')){const rows=(attendanceStore().practiceSummary||[]).filter(r=>r.month===state.attMonth&&groups.some(g=>g.id===r.group_id)),c=practiceTotals(rows);pages.push(slide('Производственная практика',`<div class="metrics"><div class="metric"><strong>${c.attended}</strong><span>На практике</span></div><div class="metric"><strong>${c.absent}</strong><span>Отсутствовали</span></div><div class="metric"><strong>${c.sick}</strong><span>Больничный</span></div><div class="metric"><strong>${c.pct??'—'}%</strong><span>Посещение практики</span></div></div><table><thead><tr><th>Группа</th><th>Посетили</th><th>Нет</th><th>Больничный</th></tr></thead><tbody>${groups.map(g=>{const row=practiceTotals(rows.filter(r=>r.group_id===g.id));return `<tr><td>${esc(g.name)}</td><td>${row.attended}</td><td>${row.absent}</td><td>${row.sick}</td></tr>`;}).join('')}</tbody></table>`,pages.length+2));}
    if(sections.includes('risks')){const rows=attendanceRiskRows(state.attAnalyticsGroup==='all'?null:state.attAnalyticsGroup).filter(r=>r.severity!=='closed').slice(0,10);pages.push(slide('Длительные отклонения',`<table><thead><tr><th>Группа</th><th>Студент</th><th>Основание</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.g.name)}</td><td>${esc(r.s.full_name)}</td><td>${esc(r.reason)}</td></tr>`).join('')||'<tr><td colspan="3">Случаев нет</td></tr>'}</tbody></table>`,pages.length+2));}
    if(sections.includes('movement')){const entries=attendanceStore().events.filter(e=>groups.some(g=>g.id===e.group_id)&&['arrived','departed','renamed'].includes(e.event_type));const counters=['arrived','departed','renamed'].map(type=>`${studentEventLabels[type]}: ${entries.filter(e=>e.event_type===type).length}`).join(' · ');pages.push(slide('Движение студентов за учебный год',`<p>${esc(counters)}</p><table><thead><tr><th>Дата</th><th>Группа</th><th>Изменение</th></tr></thead><tbody>${entries.slice(0,12).map(e=>`<tr><td>${esc(e.effective_on)}</td><td>${esc(groups.find(g=>g.id===e.group_id)?.name||'')}</td><td>${esc(e.event_type==='renamed'?`${e.previous_name||''} → ${e.new_name||''}`:`${studentEventLabels[e.event_type]}: ${e.new_name||e.previous_name||''}`)}</td></tr>`).join('')||'<tr><td colspan="3">Записей пока нет</td></tr>'}</tbody></table>`,pages.length+2));}
    for(const [key,title,kind] of [['left','Пришли и ушли с занятий','left_early'],['exceptions','Отсутствующие по фамилии','absent']])if(sections.includes(key)){
      const rows=marks.filter(m=>m.status===kind).sort((a,b)=>b.day.localeCompare(a.day)).slice(0,18);
      pages.push(slide(title,`<table><thead><tr><th>Дата</th><th>Группа</th><th>ФИО</th></tr></thead><tbody>${rows.map(m=>`<tr><td>${esc(m.day)}</td><td>${esc(groups.find(g=>g.id===m.group_id)?.name||'')}</td><td>${esc(byStudent.get(m.student_id)?.full_name||'')}</td></tr>`).join('')||'<tr><td colspan="3">Нет записей</td></tr>'}</tbody></table>${marks.filter(m=>m.status===kind).length>18?'<p>Показаны 18 последних записей. Полный список доступен в Excel.</p>':''}`,pages.length+2));
    }
    const cover=`<section class="slide active"><h1>ФСХК · Посещаемость</h1><p>Учебный год ${esc(state.attYear)}</p><p>${esc(monthName(state.attMonth))} · групп: ${groups.length} · студентов в списках: ${students.length}</p><div class="metrics"><div class="metric"><strong>${total.pct??'—'}%</strong><span>Посещение по внесённым отметкам</span></div><div class="metric"><strong>${total.left_early}</strong><span>Пришли и ушли с занятий</span></div></div><div class="foot">Федоровский сельскохозяйственный колледж · 1</div></section>`;
    const script=`let i=0;const s=[...document.querySelectorAll('.slide')];function show(n){i=Math.max(0,Math.min(s.length-1,n));s.forEach((x,k)=>x.classList.toggle('active',k===i));document.querySelector('#num').textContent=(i+1)+' / '+s.length}document.querySelector('#prev').onclick=()=>show(i-1);document.querySelector('#next').onclick=()=>show(i+1);onkeydown=e=>{if(['ArrowRight','PageDown',' '].includes(e.key))show(i+1);if(['ArrowLeft','PageUp'].includes(e.key))show(i-1)}`;
    const html=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ФСХК — посещаемость</title><style>${presentationStyle}${presentationComfort}</style></head><body>${cover}${pages.join('')}<div class="controls"><button id="prev">← Назад</button><span id="num">1 / ${pages.length+1}</span><button id="next">Вперёд →</button><button onclick="window.print()">Печать / PDF</button></div><script>${script}</script></body></html>`;
    blobDownload(`ФСХК_презентация_посещаемости_${state.attMonth}.html`,new Blob([html],{type:'text/html;charset=utf-8'}));
    state.modal=null;render();flash('Презентация скачана. Откройте HTML-файл в браузере.');
  }

  async function handleAction(node, clickEvent) {
    const action = node.dataset.action, id = node.dataset.id;
    if (action.startsWith('design-')) {
      if (!isDirector() || state.view !== 'design') throw new Error('Режим дизайна доступен директору');
      if (action === 'design-save') {
        const saved = cleanDesign(state.designDraft);
        if (demo) data.settings.ui_design = saved;
        else try { await rpc('set_ui_design', { p_design: saved }); } catch (error) {
          if (/404|not find|could not find/i.test(error.message)) throw new Error('Сначала выполните supabase/11_ui_design.sql в SQL Editor проекта Supabase');
          throw error;
        }
        state.designDraft = cleanDesign(saved); await reload(); flash('Оформление сохранено для сотрудников'); return;
      }
      if (action === 'design-cancel') { state.designDraft = cleanDesign(data.settings?.ui_design); render(); flash('Несохранённые изменения отменены'); return; }
      if (action === 'design-reset') { delete state.designDraft.themes[state.designScope]; delete state.designDraft.layouts[state.designScope]; render(); flash('Настройки роли сброшены в черновике. Нажмите «Сохранить» для применения.'); return; }
      if (action === 'design-move') {
        const zone = state.designZone, blocks = designBlocks[zone];
        if (!blocks?.some(([key]) => key === node.dataset.block)) return;
        const order = [...layoutOrder(zone, state.designScope, state.designDraft)], index = order.indexOf(node.dataset.block), next = index + Number(node.dataset.step);
        if (next < 0 || next >= order.length) return;
        [order[index], order[next]] = [order[next], order[index]];
        (state.designDraft.layouts[state.designScope] ||= {})[zone] = order;
        render(); return;
      }
    }
    if (action === 'storage-refresh') { if (isDirector() && state.view === 'settings') await refreshStorageUsage(); return; }
    if (action === 'toggle-text') { state.largeText = !state.largeText; localStorage.setItem('fshk-large-text', state.largeText ? '1' : '0'); render(); return; }
    if (action === 'voice-toggle') return playVoice(id);
    if (action === 'voice-seek') return seekVoice(id, clickEvent, node);
    if (action === 'month-toggle') {
      const value = node.dataset.month, found = state.collapsedMonths.indexOf(value);
      if (found < 0) state.collapsedMonths.push(value); else state.collapsedMonths.splice(found, 1);
      localStorage.setItem('fshk-folded-months', JSON.stringify(state.collapsedMonths)); render(); return;
    }
    if (action === 'toggle-month-groups') { state.groupByMonth = !state.groupByMonth; localStorage.setItem('fshk-task-groups', state.groupByMonth ? '1' : '0'); render(); return; }
    if (action === 'chart-page') { state.chartPage += Number(node.dataset.step) || 0; render(); return; }
    if (action === 'chart-task') { if (!task(id)) throw new Error('Доступ к подробностям поручения ограничен'); state.modal = { type: 'chart', id }; render(); return; }
    if (action === 'office-close') { closeOffice(); return; }
    if (action === 'office-open') return openOffice(id);
    if (action === 'office-create') return createOfficeDocument(id,node.dataset.kind);
    if (action === 'office-demo-save') return saveOfficeDemo();
    if (action === 'office-version-download') return downloadOfficeVersion(id,Number(node.dataset.version));
    if (action === 'office-history') { if(state.modal?.type==='office-demo'&&!closeOffice()) return; if(!demo) await loadData(); state.modal={type:'office-history',id}; render(); return; }
    if (action === 'office-add-paragraph') { state.officeDraft.paragraphs.push(''); state.officeDraft.dirty=true; render(); return; }
    if (action === 'office-add-row') { const sheet=state.officeDraft.sheets[state.officeDraft.sheet||0]; sheet.rows=Math.min(150,sheet.rows+1); state.officeDraft.dirty=true; render(); return; }
    if (action === 'office-add-column') { const sheet=state.officeDraft.sheets[state.officeDraft.sheet||0]; sheet.cols=Math.min(26,sheet.cols+1); state.officeDraft.dirty=true; render(); return; }
    if (action === 'close-modal' || action === 'close-backdrop') { if (action === 'close-backdrop' && node !== clickEvent.target) return; if(state.modal?.type?.startsWith('office')&&!closeOffice()) return; stopRecording(true); stopVoice(); state.modal = null; state.pendingFiles = []; render(); return; }
    if (['create-task', 'edit-task', 'task-detail', 'submit-open', 'review-open', 'new-user', 'edit-user', 'new-group', 'edit-group', 'chat-new', 'import-open'].includes(action)) stopRecording(true);
    if (action === 'create-task') { state.pendingFiles = []; state.modal = { type: 'task' }; render(); return; }
    if (action === 'edit-task') { state.pendingFiles = []; state.modal = { type: 'task', id }; render(); return; }
    if (action === 'task-detail') { state.modal = { type: 'detail', id }; render(); return; }
    if (action === 'submit-open') { state.pendingFiles = []; state.modal = { type: 'submit', id }; render(); return; }
    if (action === 'review-open') { state.pendingFiles = []; state.modal = { type: 'review', id }; render(); return; }
    if (action === 'review-decide') { if (state.recordingTarget === 'modal') await stopRecording(false); return reviewResult($('review-form'), node.dataset.decision); }
    if (action === 'task-state') return taskState(id, node.dataset.state);
    if (action === 'new-user') { state.modal = { type: 'user' }; render(); return; }
    if (action === 'bulk-reset-open') { if (!isDirector()) throw new Error('Доступ только директору'); state.modal = { type: 'bulk-reset' }; render(); return; }
    if (action === 'edit-user') { state.modal = { type: 'user', id }; render(); return; }
    if (action === 'user-active') return setUserActive(id, node.dataset.active === 'true');
    if (action === 'reset-password') return resetPassword(id);
    if (action === 'att-open-group') { const g=data.groups.find(x=>x.id===id);if(!g||!canAttend())throw new Error('Группа недоступна');state.attYear=g.academic_year;state.attGroup=id;state.attCalendarHoldUntil=0;state.view='attendance';state.attMonth=inYear(localDay(),g.academic_year)?localDay().slice(0,7):yearBounds(g.academic_year)[0];state.attDay=state.attMonth+'-01';await loadAttendanceData();render();return; }
    if (action === 'att-month-step') { const next=shiftMonth(state.attMonth,Number(node.dataset.step));if(next<yearBounds(state.attYear)[0]||next>yearBounds(state.attYear)[1])return;state.attMonth=next;state.attDay=next+'-01';await loadAttendanceData();render();return; }
    if (action === 'att-day') {if(Date.now()<(state.attCalendarHoldUntil||0))return;state.attDay=node.dataset.day;render();return;}
    if (action === 'att-student-open') {const s=id?attendanceStore().students.find(x=>x.id===id):null;if(!canAdminStudents()||!data.groups.find(g=>g.id===(s?.group_id||state.attGroup))?.active)throw new Error('Карточки студентов изменяют директор и администрация');state.modal={type:'att-student',id};render();return;}
    if (action === 'att-practice-open') {if(!canAdminStudents()||!data.groups.find(g=>g.id===state.attGroup)?.active)throw new Error('Практику назначают директор и администрация');state.modal={type:'att-practice',id};render();return;}
    if (action === 'att-practice-edit') {if(!canAdminStudents()||!attendanceStore().practice.some(p=>p.id===id))throw new Error('Период практики недоступен');state.modal={type:'att-practice',periodId:id};render();return;}
    if (action === 'att-practice-delete') return deleteAttendancePractice(id);
    if (action === 'att-student-remove') return removeAttendanceStudent(id);
    if (action === 'att-notes-open') {const s=attendanceStore().students.find(x=>x.id===id);if(!s||!canAttend())throw new Error('Студент недоступен');state.modal={type:'att-notes',id};render();return;}
    if (action === 'att-mark') return markAttendanceStudent(id,node.dataset.status);
    if (action === 'att-bulk-present') return bulkAttendancePresent(id);
    if (action === 'att-holidays-open') {state.attHolidayDays=Array.from({length:daysInMonth(state.attMonth)},(_,i)=>`${state.attMonth}-${String(i+1).padStart(2,'0')}`).filter(day=>attendanceHoliday(state.attGroup,day));state.modal={type:'att-holidays'};render();return;}
    if (action === 'att-import-open') {state.attImportRows=null;state.modal={type:'att-import'};render();return;}
    if (action === 'att-import-run') return importAttendanceStudents();
    if (action === 'assign-curator-open') {state.modal={type:'att-curators',id};render();return;}
    if (action === 'att-assign-save'||action === 'att-assign-remove') return assignAttendanceCurator(id,action==='att-assign-save'?$('att-curator-person')?.value:node.dataset.user,action==='att-assign-save');
    if (action === 'att-export') return exportAttendance(node.dataset.kind);
    if (action === 'att-risk-tab') {state.attRiskTab=node.dataset.tab==='closed'?'closed':'active';render();return;}
    if (action === 'att-risk-open') {state.modal={type:'att-case',id};render();return;}
    if (action === 'att-presentation-open') {state.modal={type:'att-presentation'};render();return;}
    if (action === 'new-group') { state.modal = { type: 'group' }; render(); return; }
    if (action === 'edit-group') { state.modal = { type: 'group', id }; render(); return; }
    if (action === 'delete-group') {
      const hasStudents=demo?(data.students||[]).some(s=>s.group_id===id):!!(await list('students',`select=id&group_id=eq.${id}&limit=1`)).length;
      if (!window.confirm(hasStudents?'Перенести группу в архив? Ведомости и отметки сохранятся.':'Удалить пустую группу и связи с кураторами?')) return;
      if (demo) { if(hasStudents)data.groups.find(g=>g.id===id).active=false;else{data.groups=data.groups.filter(g=>g.id!==id);data.groupCurators=data.groupCurators.filter(g=>g.group_id!==id);} }
      else if(hasStudents)await rest('study_groups','PATCH',{active:false},`id=eq.${id}`);
      else await rest('study_groups', 'DELETE', undefined, `id=eq.${id}`);
      state.modal = null; await reload(); flash(hasStudents?'Группа перенесена в архив':'Пустая группа удалена'); return;
    }
    if (action === 'direct-chat') return startDirect(id, state.chatMini && state.view !== 'chat');
    if (action === 'chat-new') { state.modal = { type: 'chat-new' }; render(); return; }
    if (action === 'chat-new-start') return startDirect($('chat-person')?.value);
    if (action === 'chat-select') { stopRecording(true); stopVoice(); return selectChat(id); }
    if (action === 'mini-chat') { if (state.chatMini) { stopRecording(true); state.chatPicker=false; state.chatExpanded=false; } state.chatMini = !state.chatMini; if (state.chatMini) await markChatRead(); render(); return; }
    if (action === 'mini-expand') { if (!state.chatMini) return; state.chatExpanded = !state.chatExpanded; render(); return; }
    if (action === 'chat-filter') { if (!['all', 'unread'].includes(node.dataset.value)) return; state.chatFilter = node.dataset.value; render(); return; }
    if (action === 'chat-picker') { state.chatPicker=!state.chatPicker; state.chatPickerSearch=''; render(); if(state.chatPicker) $('chat-picker-search')?.focus(); return; }
    if (action === 'chat-readers') { state.modal={type:'chat-readers',id}; render(); return; }
    if (action === 'message-readers') { state.modal={type:'message-readers',id}; render(); return; }
    if (action === 'reaction-picker') { state.reactionPicker = state.reactionPicker === `${node.dataset.kind}:${id}` ? '' : `${node.dataset.kind}:${id}`; render(); return; }
    if (action === 'reaction-set') return setReaction(node.dataset.kind, id, node.dataset.emoji);
    if (action === 'message-edit') { const msg=(data.messages||[]).find(m=>m.id===id); if(msg?.sender_id!==me().id||msg.deleted_at) throw new Error('Изменить можно только своё сообщение'); state.modal={type:'message-edit',id}; render(); return; }
    if (action === 'message-delete') return deleteMessage(id);
    if (action === 'open-file') return openAttachment(id);
    if (action === 'preview-file') return openAttachment(id, true);
    if (action === 'remove-file') return removeAttachment(id);
    if (action === 'avatar-remove') return removeAvatar();
    if (action === 'record') return recordAudio(node.dataset.target);
    if (action === 'import-open') { state.importRows = null; state.modal = { type: 'import' }; render(); return; }
    if (action === 'import-run') return runImport();
    if (action === 'copy-credential') { const c = state.modal; await navigator.clipboard.writeText(`Логин: ${c.login}\nПароль: ${c.password}`); flash('Данные скопированы'); return; }
    if (action === 'export-assignments') return exportReport('assignments');
    if (action === 'export-visible-tasks') return exportList('tasks');
    if (action === 'export-review') return exportList('review');
    if (action === 'export-people') return exportList('people');
    if (action === 'export-groups') return exportList('groups');
    if (action === 'export-rating') return exportReport('rating');
    if (action === 'export-metrics') return exportReport('metrics');
    if (action === 'export-chart') return exportReport('chart');
    if (action === 'notifications') { state.notifyOpen = !state.notifyOpen; render(); return; }
    if (action === 'notification') {
      stopRecording(true);
      const n = data.notifications.find(x => x.id === id); if (!n) return;
      if (demo) n.read_at = new Date().toISOString(); else await rpc('mark_notifications', { p_ids: [id] });
      state.notifyOpen = false;
      if (n.task_id) { state.view = 'tasks'; state.modal = { type: 'detail', id: n.task_id }; }
      else if (n.conversation_id) { state.view = 'chat'; state.selectedChat = n.conversation_id; await markChatRead(n.conversation_id); }
      await reload(); return;
    }
    if (action === 'signout') {
      if (demo) { flash('Для просмотра другой роли выберите сотрудника в верхней панели.'); return; }
      await setPresence(false);
      await request('/auth/v1/logout', { method: 'POST' }).catch(() => undefined);
      resetSession(); render(); return;
    }
  }
  document.addEventListener('click', async e => {
    const nav = e.target.closest('[data-nav]');
    if (nav) { try { if(state.modal?.type?.startsWith('office')&&!closeOffice()) return; stopRecording(true); stopVoice(); refreshAcademicClock(); const changedView = state.view !== nav.dataset.nav; if (nav.dataset.nav === 'design') { state.modal = null; state.chatMini=false; state.chatExpanded=false; openDesign(); if (changedView) window.scrollTo?.(0, 0); return; } if (state.view === 'design') state.designDraft = null; state.view = nav.dataset.nav; state.modal = null; state.notifyOpen = false; state.chatPicker=false; state.chatMini=false; state.chatExpanded=false; state.pendingFiles = []; if (state.view==='chat') await markChatRead(); if(state.view==='attendance'||state.view==='attendance-analytics'){await ensureSchoolYear();await loadAttendanceData();} if(state.view==='settings'&&isDirector())await refreshStorageUsage(); else render(); if (changedView) window.scrollTo?.(0, 0); } catch(err){flash(err.message||'Не удалось открыть раздел',true);} return; }
    const filter = e.target.closest('[data-filter]');
    if (filter) { state.taskFilter = filter.dataset.filter; render(); return; }
    const node = e.target.closest('[data-action]');
    if (node && !state.busy) {
      try { state.busy = true; await handleAction(node, e); } catch (err) { flash(err.message || 'Ошибка действия', true); } finally { state.busy = false; }
    }
  });
  document.addEventListener('submit', async e => {
    const form = e.target; if (!form.id && !form.dataset.chatForm) return;
    e.preventDefault(); if (state.busy) return;
    try {
      state.busy = true;
      if (state.recordingTarget === (form.dataset.chatForm ? 'chat' : 'modal')) await stopRecording(false);
      if (form.id === 'login-form') { const d = new FormData(form); await login(String(d.get('email') || ''), String(d.get('password') || '')); render(); flash('Добро пожаловать!'); }
      else if (form.id === 'task-form') await createTask(form);
      else if (form.id === 'message-edit-form') await saveMessage(form);
      else if (form.id === 'submission-form') await submitResult(form);
      else if (form.id === 'user-form') await saveUser(form);
      else if (form.id === 'bulk-reset-form') await bulkResetPasswords(form);
      else if (form.id === 'group-form') await saveGroup(form);
      else if (form.id === 'att-student-form') await saveAttendanceStudent(form);
      else if (form.id === 'att-practice-form') await saveAttendancePractice(form);
      else if (form.id === 'att-case-form') await saveAttendanceCase(form);
      else if (form.id === 'att-holidays-form') await saveAttendanceHolidays(form);
      else if (form.id === 'att-note-form') await saveAttendanceNote(form);
      else if (form.id === 'att-presentation-form') await createAttendancePresentation(new FormData(form).getAll('section'));
      else if (form.id === 'profile-form') {
        const d = new FormData(form);
        if (demo) { data.me.position = String(d.get('position') || ''); data.privateProfile = { birthday: d.get('birthday') || null, address: d.get('address') || '', phone: d.get('phone') || '', recovery_email: d.get('recovery_email') || '' }; data.privateProfiles ||= {}; data.privateProfiles[data.me.id] = data.privateProfile; }
        else await rpc('update_my_profile', { p_position: d.get('position'), p_birthday: d.get('birthday') || null, p_address: d.get('address'), p_phone: d.get('phone'), p_recovery_email: d.get('recovery_email') });
        await reload(); flash('Профиль сохранён');
      }
      else if (form.id === 'settings-analytics') {
        const chosen = new FormData(form).getAll('stats');
        if (demo) data.settings.analytics_roles = chosen;
        else await rpc('set_analytics_roles', { p_roles: chosen });
        await reload(); flash('Доступ к статистике обновлён');
      }
      else if (form.id === 'risk-rules-form') {
        if(!isDirector())throw new Error('Пороги изменяет директор');
        const fields=new FormData(form),rules={};
        for(const key of Object.keys(attendanceRiskDefaults)){const value=Number(fields.get(key));if(!Number.isInteger(value)||value<1||value>(key==='missedPercent'?100:90))throw new Error('Укажите целые пороги в допустимом диапазоне');rules[key]=value;}
        if(demo)data.settings.attendance_risk_rules=rules;
        else await rpc('set_attendance_risk_rules',{p_rules:rules});
        await reload();flash('Пороги посещаемости сохранены');
      }
      else if (form.id === 'presentation-form') await makePresentation(new FormData(form).getAll('sections'));
      else if (form.dataset.chatForm) await sendChat(form);
    } catch (err) { flash(err.message || 'Не удалось сохранить', true); }
    finally { state.busy = false; }
  });
  document.addEventListener('change', async e => {
    const target = e.target;
    try {
      if (target.id === 'design-scope' && isDirector()) { if (!Object.hasOwn(designScopes, target.value)) return; state.designScope = target.value; state.designZone = null; state.designPage = 'dashboard'; render(); }
      else if (target.id === 'design-page' && isDirector()) { if (!designPages.some(([id]) => id === target.value)) return; state.designPage = target.value; state.designZone = null; render(); }
      else if (target.id === 'design-zone' && isDirector()) { if (!Object.hasOwn(designBlocks, target.value)) return; state.designZone = target.value; render(); }
      else if (target.dataset?.designField && isDirector() && state.view === 'design') { const field = target.dataset.designField; if (!themeFields.includes(field)) return; (state.designDraft.themes[state.designScope] ||= {})[field] = safeThemeField(field, target.value); render(); }
      else if (target.id === 'period-select') { state.period = target.value; state.chartPage = 0; render(); }
      else if (target.id === 'storage-plan' && isDirector() && state.view === 'settings') { if (!['free','pro'].includes(target.value)) return; state.storagePlan = target.value; localStorage.setItem('fshk-storage-plan', target.value); render(); }
      else if (target.id === 'att-year') {state.attYear=target.value;state.attMonth=inYear(state.attMonth+'-01',state.attYear)?state.attMonth:yearBounds(state.attYear)[0];state.attDay=state.attMonth+'-01';state.attGroup=null;state.attAnalyticsGroup='all';await loadAttendanceData();render();}
      else if (target.id === 'att-group') {state.attGroup=target.value;state.attCalendarHoldUntil=Date.now()+350;await loadAttendanceData();render();}
      else if (target.id === 'att-analytics-group') {state.attAnalyticsGroup=target.value;render();}
      else if (target.id === 'att-month') {if(!inYear(target.value+'-01',state.attYear)){flash('Выберите месяц учебного года',true);render();return;}state.attMonth=target.value;state.attDay=state.attMonth+'-01';await loadAttendanceData();render();}
      else if (target.id === 'att-day-select') {if(!target.value.startsWith(state.attMonth))throw new Error('Выберите день выбранного месяца');state.attDay=target.value;render();}
      else if (target.id === 'att-status-filter') {state.attStatusFilter=target.value;render();}
      else if (target.dataset?.attLine) {ensureAttendanceLines();if(!Object.hasOwn(attendanceLineDefaults,target.dataset.attLine))return;state.attLines[target.dataset.attLine]=target.checked;localStorage.setItem(attendanceLinesKey(),JSON.stringify(state.attLines));render();}
      else if (target.id === 'att-import-file') {if(!target.files[0])return;state.attImportRows=parseStudentCSV(await target.files[0].text());render();}
      else if (target.dataset?.chartGroup) {
        const group = target.dataset.chartGroup === 'trend' ? state.chartLines : state.taskChartLines;
        if (Object.hasOwn(group, target.dataset.chartKey)) group[target.dataset.chartKey] = target.checked;
        render();
      }
      else if (target.id === 'task-sort') { state.taskSort = target.value; localStorage.setItem('fshk-task-sort', target.value); render(); }
      else if (target.id === 'month-basis') { state.monthBasis = target.value; state.monthFilter = ''; localStorage.setItem('fshk-month-basis', target.value); render(); }
      else if (target.id === 'task-month-filter') { state.monthFilter = target.value; render(); }
      else if (target.id === 'office-sheet-select') { state.officeDraft.sheet=Number(target.value)||0; render(); }
      else if (target.id === 'demo-role') { if(state.modal?.type?.startsWith('office')&&!closeOffice()) {target.value=me().id;return;} stopRecording(true); stopVoice(); data.me = data.profiles.find(p => p.id === target.value); data.me.last_seen_at = new Date().toISOString(); data.privateProfile = data.privateProfiles?.[data.me.id] || {}; state.modal = null; state.designDraft = null; state.pendingFiles = []; state.chatFiles = []; state.selectedChat = data.conversations.find(c => c.kind === 'channel' && !c.target_role)?.id; state.view = 'dashboard'; saveDemo(); render(); }
      else if (target.id === 'avatar-input') { if (target.files?.[0]) await uploadAvatar(target.files[0]); target.value = ''; }
      else if (target.id === 'modal-files') { state.pendingFiles.push(...target.files); updatePendingFiles('modal'); target.value = ''; }
      else if (target.hasAttribute('data-chat-files')) { state.chatFiles.push(...target.files); updatePendingFiles('chat'); target.value = ''; }
      else if (target.id === 'import-csv') { state.importRows = parseCSV(await target.files[0].text()); render(); }
      else if (target.dataset.importRole !== undefined) { const scroller = document.querySelector('.import-scroll'); const top = scroller?.scrollTop; state.importRows[Number(target.dataset.importRole)].role = target.value; render(); document.querySelector('.import-scroll')?.scrollTo(0, top || 0); }
      else if (target.id === 'allow-director') { if (demo) data.settings.allow_director_assignments = target.checked; else await rpc('set_director_assignments', { p_enabled: target.checked }); await reload(); flash('Настройка сохранена'); }
    } catch (err) { flash(err.message || 'Ошибка чтения файла', true); }
  });
  document.addEventListener('input', e => {
    if (e.target.dataset?.designField && isDirector() && state.view === 'design') {
      const field = e.target.dataset.designField;
      if (themeFields.includes(field)) {
        (state.designDraft.themes[state.designScope] ||= {})[field] = safeThemeField(field, e.target.value);
        const output = document.querySelector(`[data-design-output="${field}"]`);
        if (output) output.textContent = `${state.designDraft.themes[state.designScope][field]} px`;
        const preview = document.querySelector('.design-preview');
        if (preview?.style?.setProperty) preview.style.setProperty(`--preview-${field === 'fontSize' ? 'font' : field === 'radius' ? 'radius' : field}`, `${state.designDraft.themes[state.designScope][field]}${['fontSize', 'radius'].includes(field) ? 'px' : ''}`);
      }
    }
    if (e.target.id === 'task-search') { state.search = e.target.value; const pos = e.target.selectionStart; render(); const field = $('task-search'); field?.focus(); field?.setSelectionRange(pos, pos); }
    if (e.target.id === 'att-query') {state.attQuery=e.target.value;const pos=e.target.selectionStart;render();const field=$('att-query');field?.focus();field?.setSelectionRange(pos,pos);}
    if (e.target.id === 'chat-picker-search') { state.chatPickerSearch=e.target.value; const pos=e.target.selectionStart; render(); const field=$('chat-picker-search'); field?.focus(); field?.setSelectionRange(pos,pos); }
    if (e.target.id === 'chat-search') { state.chatSearch=e.target.value; const pos=e.target.selectionStart; render(); const field=$('chat-search'); field?.focus({preventScroll:true}); field?.setSelectionRange(pos,pos); }
    if (e.target.dataset?.officeParagraph !== undefined && state.officeDraft?.kind==='word') { state.officeDraft.paragraphs[Number(e.target.dataset.officeParagraph)]=e.target.value; state.officeDraft.dirty=true; }
    if (e.target.dataset?.officeCell && state.officeDraft?.kind==='sheet') { state.officeDraft.sheets[state.officeDraft.sheet||0].cells[e.target.dataset.officeCell]=e.target.value; state.officeDraft.dirty=true; }
    if (e.target.matches('.chat-compose textarea')) state.chatDraft = e.target.value;
  });
  document.addEventListener('dragstart', e => {
    const item = e.target.closest?.('[data-design-block]');
    if (!isDirector() || state.view !== 'design' || !item || item.dataset.designZone !== state.designZone) return;
    state.designDrag = item.dataset.designBlock;
    if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', state.designDrag); }
    item.classList?.add('dragging');
  });
  document.addEventListener('dragover', e => {
    if (state.designDrag && e.target.closest?.(`[data-design-zone="${state.designZone}"]`)) e.preventDefault();
  });
  document.addEventListener('drop', e => {
    const item = e.target.closest?.('[data-design-block]'), source = state.designDrag;
    if (!isDirector() || state.view !== 'design' || !item || !source || item.dataset.designZone !== state.designZone) return;
    e.preventDefault(); state.designDrag = null;
    const zone = state.designZone, order = [...layoutOrder(zone, state.designScope, state.designDraft)], from = order.indexOf(source), to = order.indexOf(item.dataset.designBlock);
    if (from < 0 || to < 0 || from === to) return;
    order.splice(from, 1); order.splice(to, 0, source);
    (state.designDraft.layouts[state.designScope] ||= {})[zone] = order;
    render();
  });
  document.addEventListener('dragend', () => { state.designDrag = null; document.querySelector('.design-row.dragging')?.classList?.remove('dragging'); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches?.('.chat-compose textarea') && !e.isComposing && e.keyCode !== 229) {
      if (e.ctrlKey) {
        e.preventDefault();
        const field=e.target,start=field.selectionStart,end=field.selectionEnd;
        if (typeof field.setRangeText === 'function') field.setRangeText('\n',start,end,'end');
        else field.value=field.value.slice(0,start)+'\n'+field.value.slice(end);
        state.chatDraft=field.value;
        return;
      }
      if (!e.shiftKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        if (!state.busy) e.target.form?.requestSubmit();
        return;
      }
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.chart-point')) { e.preventDefault(); e.target.click(); }
    if (e.key === 'Escape' && state.modal) { if(state.modal.type.startsWith('office')&&!closeOffice()) return; stopRecording(true); stopVoice(); state.modal = null; state.pendingFiles = []; render(); }
  });

  async function boot() {
    if (demo) { initDemo(); render(); return; }
    if (!/^https:\/\//.test(base) || !key) { el.innerHTML = '<div class="boot">Проверьте URL и ключ проекта в config.js.</div>'; return; }
    try {
      session = JSON.parse(localStorage.getItem('fshk-session') || 'null');
      if (session) {await setPresence(true);await loadData();await ensureSchoolYear();if(state.view==='attendance'||state.view==='attendance-analytics')await loadAttendanceData();}
    } catch (e) { resetSession(); flash(e.message || 'Войдите снова', true); }
    render();
    setInterval(async () => {
      if (!session || document.hidden || state.busy || state.modal || state.recorder || document.activeElement?.matches('input,textarea,select,[contenteditable]')) return;
      try { refreshAcademicClock();await setPresence(true); await loadData();await ensureSchoolYear(); if(state.view==='attendance'||state.view==='attendance-analytics')await loadAttendanceData();if(state.view==='chat'||state.chatMini) await markChatRead(); render(); } catch (e) { if (String(e.message).includes('Сеанс')) { resetSession(); render(); } }
    }, 30000);
  }
  document.addEventListener('visibilitychange', () => {
    if (!session) return;
    void setPresence(!document.hidden).then(async () => { if (!document.hidden) { await loadData(); render(); } }).catch(() => undefined);
  });
  boot();
})();
