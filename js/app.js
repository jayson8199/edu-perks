(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const ui = {
    error: byId('error-banner'),
    search: byId('search-input'),
    category: byId('category-filter'),
    thailand: byId('thailand-filter'),
    email: byId('email-only'),
    uncertain: byId('show-uncertain'),
    sort: byId('sort-select'),
    kind: byId('offer-kind-filter'),
    verification: byId('verification-filter'),
    clear: byId('clear-filters'),
    count: byId('result-count'),
    source: byId('data-source'),
    cards: byId('cards-grid'),
    studentSection: byId('student-offers-section'),
    publicCards: byId('public-resources-grid'),
    publicSection: byId('public-resources-section'),
    groupSummary: byId('group-summary'),
    publicJump: byId('public-resources-jump'),
    empty: byId('empty-state'),
    emptyReset: byId('empty-reset'),
    footer: byId('footer-statement'),
    loading: byId('loading-indicator'),
    total: byId('total-perks'),
    categoryCount: byId('category-count'),
    thailandCount: byId('thailand-count'),
  };

  const thailandLabels = {
    yes: '泰国可用',
    no: '泰国不可用',
    unclear: '泰国适用不明',
  };
  const thailandPriority = { yes: 0, unclear: 1, no: 2 };
  const searchableFields = ['name', 'vendor', 'benefit', 'notes', 'regular_access', 'student_extra', 'free_duration', 'price_after', 'value_label', 'verify_method', 'verification_note'];
  const verificationLabels = {
    school_email: '学校邮箱', github: '先过 GitHub 学生认证', partner: '第三方学生认证',
    document: '在读材料审核', mixed: '多种验证方式', none: '无需学生验证', unclear: '验证要求待核实',
  };
  const valuePriority = { student_free: 0, limited_free: 1, student_discount: 2, bundle: 3, unconfirmed: 4, public_free: 5 };
  const offerKindLabels = {
    bundle: '优惠合集·与单项有重叠',
    student_free: '学生免费升级',
    limited_free: '限时免费 / 赠额度',
    student_discount: '学生付费折扣',
    public_free: '普通免费资源',
    unconfirmed: '学生优惠未确认',
  };
  const textFields = [
    'id', 'name', 'category', 'vendor', 'benefit', 'eligibility',
    'verify_method', 'official_url', 'price_after', 'thailand_note',
    'notes', 'last_checked',
  ];
  let offers = [];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function officialUrl(value) {
    if (typeof value !== 'string' || !value.startsWith('https://') || /\s/u.test(value)) {
      throw new Error('官方链接必须以 https:// 开头。');
    }
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) {
      throw new Error('官方链接格式不正确。');
    }
    return parsed;
  }

  function validateData(data) {
    if (!Array.isArray(data)) throw new Error('数据应为 JSON 数组。');
    const ids = new Set();
    data.forEach((offer, index) => {
      const position = `第 ${index + 1} 条数据`;
      if (!offer || typeof offer !== 'object' || Array.isArray(offer)) {
        throw new Error(`${position}应为对象。`);
      }
      for (const field of textFields) {
        if (typeof offer[field] !== 'string' || (field !== 'notes' && !offer[field].trim())) {
          throw new Error(`${position}的 ${field} 字段缺失或格式不正确。`);
        }
      }
      if (ids.has(offer.id)) throw new Error(`${position}的 id 重复。`);
      ids.add(offer.id);
      if (!Object.hasOwn(thailandLabels, offer.thailand)) {
        throw new Error(`${position}的 thailand 必须为 yes、no 或 unclear。`);
      }
      if (typeof offer.school_email_only !== 'boolean') {
        throw new Error(`${position}的 school_email_only 必须为布尔值。`);
      }
      if (!['verified', 'uncertain'].includes(offer.status)) {
        throw new Error(`${position}的 status 必须为 verified 或 uncertain。`);
      }
      if (offer.status === 'uncertain' &&
          (typeof offer.uncertain_reason !== 'string' || !offer.uncertain_reason.trim())) {
        throw new Error(`${position}缺少存疑原因 uncertain_reason。`);
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(offer.last_checked) ||
          Number(offer.last_checked.slice(0, 4)) < 1 ||
          Number.isNaN(Date.parse(offer.last_checked)) ||
          new Date(offer.last_checked).toISOString().slice(0, 10) !== offer.last_checked) {
        throw new Error(`${position}的 last_checked 必须为有效的 YYYY-MM-DD 日期。`);
      }
      officialUrl(offer.official_url);
      if (Object.hasOwn(offer, 'offer_kind') &&
          (typeof offer.offer_kind !== 'string' || !Object.hasOwn(offerKindLabels, offer.offer_kind))) {
        throw new Error(`${position}的 offer_kind 格式不正确。`);
      }
      ['regular_access', 'student_extra', 'free_duration'].forEach((field) => {
        if (Object.hasOwn(offer, field) && (typeof offer[field] !== 'string' || !offer[field].trim())) {
          throw new Error(`${position}的 ${field} 必须为非空字符串。`);
        }
      });
      ['value_label', 'verification_note'].forEach((field) => {
        if (Object.hasOwn(offer, field) && (typeof offer[field] !== 'string' || !offer[field].trim())) {
          throw new Error(`${position}的 ${field} 必须为非空字符串。`);
        }
      });
      if (Object.hasOwn(offer, 'verification_route') &&
          (typeof offer.verification_route !== 'string' || !Object.hasOwn(verificationLabels, offer.verification_route))) {
        throw new Error(`${position}的 verification_route 格式不正确。`);
      }
      if (Object.hasOwn(offer, 'discount_percent') &&
          (typeof offer.discount_percent !== 'number' || !Number.isFinite(offer.discount_percent) ||
           offer.discount_percent <= 0 || offer.discount_percent > 100 || offer.offer_kind !== 'student_discount')) {
        throw new Error(`${position}的 discount_percent 必须是学生折扣的有效百分比。`);
      }
      if (Object.hasOwn(offer, 'free_months') &&
          (!Number.isInteger(offer.free_months) || offer.free_months <= 0 ||
           !['student_free', 'limited_free'].includes(offer.offer_kind))) {
        throw new Error(`${position}的 free_months 必须是学生免费权益或额度的正整数月数。`);
      }
      if (Object.hasOwn(offer, 'value_sources')) {
        if (!Array.isArray(offer.value_sources)) throw new Error(`${position}的 value_sources 必须为网址数组。`);
        offer.value_sources.forEach(officialUrl);
      }
      if (Object.hasOwn(offer, 'value_checked') &&
          (typeof offer.value_checked !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(offer.value_checked) ||
           Number(offer.value_checked.slice(0, 4)) < 1 ||
           Number.isNaN(Date.parse(offer.value_checked)) ||
           new Date(offer.value_checked).toISOString().slice(0, 10) !== offer.value_checked)) {
        throw new Error(`${position}的 value_checked 必须为有效的 YYYY-MM-DD 日期。`);
      }
    });
    return data;
  }

  async function loadData() {
    const failures = [];
    const tryInline = () => {
      if (!Object.hasOwn(window, 'EDU_PERKS')) throw new Error('未找到 data/data.js。');
      return { data: validateData(window.EDU_PERKS), source: 'data.js' };
    };
    const tryJson = async () => {
      const response = await fetch('data/edu-perks.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`JSON 文件读取失败（HTTP ${response.status}）。`);
      return { data: validateData(await response.json()), source: 'JSON' };
    };
    const loaders = window.location.protocol === 'file:'
      ? [tryInline, tryJson]
      : [tryJson, tryInline];
    for (const loader of loaders) {
      try {
        return await loader();
      } catch (error) {
        failures.push(error instanceof Error ? error.message : '无法读取数据。');
      }
    }
    throw new Error(failures.join(' '));
  }

  function fillCategories() {
    const counts = new Map();
    offers.forEach((offer) => counts.set(offer.category, (counts.get(offer.category) || 0) + 1));
    const options = document.createDocumentFragment();
    const all = element('option', '', `全部（${offers.length}）`);
    all.value = '';
    options.append(all);
    for (const [category, count] of counts) {
      const option = element('option', '', `${category}（${count}）`);
      option.value = category;
      options.append(option);
    }
    ui.category.replaceChildren(options);
  }

  function restoreState() {
    const params = new URLSearchParams(window.location.hash.slice(1));
    ui.search.value = params.get('q') || '';
    const category = params.get('cat') || '';
    ui.category.value = Array.from(ui.category.options).some((option) => option.value === category)
      ? category : '';
    const thailand = params.get('th') || '';
    ui.thailand.value = Object.hasOwn(thailandLabels, thailand) ? thailand : '';
    ui.email.checked = params.get('email') === '1';
    ui.uncertain.checked = params.get('uncertain') !== '0';
    const sort = params.get('sort');
    ui.sort.value = ['name', 'thailand', 'value', 'discount', 'duration'].includes(sort) ? sort : 'data';
    ui.kind.value = Object.hasOwn(offerKindLabels, params.get('kind')) ? params.get('kind') : '';
    ui.verification.value = Object.hasOwn(verificationLabels, params.get('verify')) ? params.get('verify') : '';
  }

  function saveState() {
    const params = new URLSearchParams();
    if (ui.search.value.trim()) params.set('q', ui.search.value.trim());
    if (ui.category.value) params.set('cat', ui.category.value);
    if (ui.thailand.value) params.set('th', ui.thailand.value);
    if (ui.email.checked) params.set('email', '1');
    if (!ui.uncertain.checked) params.set('uncertain', '0');
    if (ui.sort.value !== 'data') params.set('sort', ui.sort.value);
    if (ui.kind.value) params.set('kind', ui.kind.value);
    if (ui.verification.value) params.set('verify', ui.verification.value);
    const next = params.toString();
    if (window.location.hash.slice(1) === next) return;
    const url = new URL(window.location.href);
    url.hash = next;
    try {
      window.history.replaceState(null, '', url.href);
    } catch {
      // Some file:// browser settings disallow replaceState; hash still preserves filters.
      window.location.hash = next;
    }
  }

  function badge(text, className) {
    return element('span', `badge ${className}`, text);
  }

  function brandIcon(vendor) {
    const icon = element('span', 'brand-icon');
    // The adjacent vendor text identifies the brand for assistive technology.
    icon.setAttribute('aria-hidden', 'true');
    const first = Array.from(vendor.trim())[0] || '?';
    icon.append(element('span', 'brand-initial', first.toLocaleUpperCase()));
    const brand = window.EDU_BRANDS && Object.hasOwn(window.EDU_BRANDS, vendor)
      ? window.EDU_BRANDS[vendor] : null;
    if (!brand || typeof brand.src !== 'string' ||
        !/^assets\/brands\/[a-z0-9-]+\.(?:svg|png|ico|webp|jpe?g)$/i.test(brand.src)) {
      return icon;
    }
    if (typeof brand.background === 'string' && /^#[0-9a-f]{6}$/i.test(brand.background)) {
      icon.style.backgroundColor = brand.background;
    }
    const image = element('img', 'brand-image');
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.width = 36;
    image.height = 36;
    image.addEventListener('load', () => icon.classList.add('has-image'), { once: true });
    image.addEventListener('error', () => {
      image.remove();
      icon.classList.remove('has-image');
    }, { once: true });
    image.src = brand.src;
    icon.append(image);
    return icon;
  }

  function createCard(offer) {
    const card = element('article', `perk-card${offer.status === 'uncertain' ? ' is-uncertain' : ''}${offer.offer_kind === 'public_free' ? ' is-public-resource' : ''}`);
    card.dataset.id = offer.id;
    const heading = element('div', 'card-heading');
    heading.append(
      element('p', 'card-vendor', offer.vendor),
      element('h4', 'card-name', offer.name),
      element('span', 'card-category', offer.category),
    );
    const top = element('div', 'card-top');
    top.append(brandIcon(offer.vendor), heading);
    const badges = element('div', 'card-badges');
    if (Object.hasOwn(offerKindLabels, offer.offer_kind)) {
      badges.append(badge(offerKindLabels[offer.offer_kind], `badge-kind badge-kind-${offer.offer_kind}`));
    }
    badges.append(badge(thailandLabels[offer.thailand], `badge-thailand-${offer.thailand}`));
    if (offer.school_email_only) badges.append(badge('仅认学校邮箱', 'badge-email'));
    if (offer.status === 'uncertain') badges.append(badge('存疑', 'badge-uncertain'));
    const comparison = element('dl', 'value-summary');
    [
      ['普通免费能用', offer.regular_access || '普通免费版的具体权益尚未核对。', 'value-regular'],
      ['学生额外获得', offer.student_extra || '额外权益尚未核对，请展开查看完整说明并以官方页面为准。', 'value-extra'],
      ['免费期限', offer.free_duration || '免费期限尚未核对，请展开查看完整说明。', 'value-duration'],
      ['之后多少钱', offer.price_after, 'value-price'],
    ].forEach(([label, value, className]) => {
      const row = element('div', `value-row ${className}`);
      row.append(element('dt', '', label), element('dd', '', value));
      comparison.append(row);
    });
    card.append(top, badges, comparison);

    const highlight = element('div', 'value-highlight');
    highlight.append(element('p', 'value-label', offer.value_label || offerKindLabels[offer.offer_kind] || '优惠力度待核实'));
    if (offer.status === 'verified' && offer.discount_percent) {
      highlight.append(element('span', 'metric-chip', `省 ${offer.discount_percent}%`));
    }
    if (offer.status === 'verified' && offer.free_months) {
      highlight.append(element('span', 'metric-chip', `免费 / 额度期 ${offer.free_months} 个月`));
    }
    card.insertBefore(highlight, comparison);
    const route = offer.verification_route || 'unclear';
    const verification = element('div', 'verification-summary');
    verification.append(
      element('p', 'verification-title', verificationLabels[route]),
      element('p', 'verification-note', offer.verification_note || offer.verify_method),
    );
    card.append(verification);

    if (offer.status === 'uncertain') {
      card.append(element('p', 'card-reason', `存疑原因：${offer.uncertain_reason}`));
    }
    const details = element('details', 'card-details');
    details.append(element('summary', '', '查看资格与详情'));
    const fields = element('dl', 'card-fields');
    [
      ['完整权益说明', offer.benefit],
      ['资格', offer.eligibility],
      ['验证方式', offer.verify_method],
    ].forEach(([label, value]) => {
      fields.append(element('dt', '', label), element('dd', '', value));
    });
    details.append(fields);
    if (offer.notes.trim()) details.append(element('p', 'card-notes', `备注：${offer.notes}`));

    const evidence = element('details', 'thailand-evidence');
    evidence.append(
      element('summary', '', '泰国适用依据'),
      element('p', '', offer.thailand_note),
    );
    details.append(evidence);
    if (offer.value_sources && offer.value_sources.length) {
      const sources = element('div', 'value-sources');
      sources.append(element('p', 'value-sources-label', '权益对比的官方依据'));
      const list = element('ul', 'value-source-list');
      [...new Set(offer.value_sources)].forEach((url) => {
        const parsed = officialUrl(url);
        const item = element('li');
        const link = element('a', '', parsed.hostname + parsed.pathname);
        link.href = parsed.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', `查看 ${offer.name} 的官方权益依据（新标签页）：${parsed.hostname}${parsed.pathname}`);
        item.append(link);
        list.append(item);
      });
      sources.append(list);
      if (offer.value_checked) {
        const checked = element('time', 'value-checked', `权益对比核对于 ${offer.value_checked}`);
        checked.dateTime = offer.value_checked;
        sources.append(checked);
      }
      details.append(sources);
    }
    card.append(details);

    const footer = element('div', 'card-footer');
    const date = element('time', 'checked-date', `核验于 ${offer.last_checked}`);
    date.dateTime = offer.last_checked;
    const parsed = officialUrl(offer.official_url);
    const domain = element('span', 'official-domain', parsed.hostname);
    const link = element('a', 'official-link', '前往官方页面');
    link.setAttribute('href', offer.official_url);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `${offer.name}：前往官方页面（新标签页）`);
    footer.append(date, domain, link);
    card.append(footer);
    return card;
  }

  function render(updateHash = true) {
    const words = ui.search.value.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
    const filtered = offers.filter((offer) => {
      const text = searchableFields.map((field) => offer[field] || '').join('\n').toLocaleLowerCase();
      return words.every((word) => text.includes(word)) &&
        (!ui.category.value || offer.category === ui.category.value) &&
        (!ui.thailand.value || offer.thailand === ui.thailand.value) &&
        (!ui.kind.value || offer.offer_kind === ui.kind.value) &&
        (!ui.verification.value || (offer.verification_route || 'unclear') === ui.verification.value) &&
        (!ui.email.checked || offer.school_email_only) &&
        (ui.uncertain.checked || offer.status === 'verified');
    });
    if (ui.sort.value === 'name') {
      filtered.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { sensitivity: 'base', numeric: true }));
    } else if (ui.sort.value === 'thailand') {
      filtered.sort((a, b) => thailandPriority[a.thailand] - thailandPriority[b.thailand]);
    } else if (ui.sort.value === 'value') {
      filtered.sort((a, b) => (a.status === 'uncertain') - (b.status === 'uncertain') ||
        (valuePriority[a.offer_kind] ?? 4) - (valuePriority[b.offer_kind] ?? 4));
    } else if (ui.sort.value === 'discount' || ui.sort.value === 'duration') {
      const field = ui.sort.value === 'discount' ? 'discount_percent' : 'free_months';
      const metric = (offer) => offer.status === 'verified' && Number.isFinite(offer[field]) ? offer[field] : -1;
      filtered.sort((a, b) => metric(b) - metric(a));
    }
    const studentFragment = document.createDocumentFragment();
    const publicFragment = document.createDocumentFragment();
    let publicCount = 0;
    filtered.forEach((offer) => {
      if (offer.offer_kind === 'public_free') {
        publicFragment.append(createCard(offer));
        publicCount += 1;
      } else {
        studentFragment.append(createCard(offer));
      }
    });
    const studentCount = filtered.length - publicCount;
    ui.cards.replaceChildren(studentFragment);
    ui.publicCards.replaceChildren(publicFragment);
    ui.studentSection.hidden = studentCount === 0;
    ui.publicSection.hidden = publicCount === 0;
    ui.groupSummary.textContent = `当前结果：学生权益与待核实优惠 ${studentCount} 条，普通免费资源 ${publicCount} 条。合集与单项可能重叠。`;
    ui.publicJump.disabled = publicCount === 0;
    ui.publicJump.textContent = `看普通免费资源（${publicCount}）`;
    ui.count.textContent = `显示 ${filtered.length} / 共 ${offers.length} 条`;
    ui.empty.hidden = filtered.length > 0;
    if (updateHash) saveState();
  }

  function clearFilters() {
    ui.search.value = '';
    ui.category.value = '';
    ui.thailand.value = '';
    ui.email.checked = false;
    ui.uncertain.checked = true;
    ui.sort.value = 'data';
    ui.kind.value = '';
    ui.verification.value = '';
    render();
    ui.search.focus();
  }

  async function start() {
    try {
      const loaded = await loadData();
      offers = loaded.data;
      fillCategories();
      if (ui.total) ui.total.textContent = String(offers.length);
      if (ui.categoryCount) ui.categoryCount.textContent = String(new Set(offers.map((offer) => offer.category)).size);
      if (ui.thailandCount) ui.thailandCount.textContent = String(offers.filter((offer) => offer.thailand === 'yes').length);
      restoreState();
      const newest = offers.reduce((latest, offer) => offer.last_checked > latest ? offer.last_checked : latest, '');
      ui.footer.textContent = newest
        ? `初始数据由 Grok Bot 整理；最近一次成功核验日期：${newest}。优惠随时可能变化，请以官方页面为准。仅供个人使用。`
        : '暂无优惠数据。优惠随时可能变化，请以官方页面为准。仅供个人使用。';
      ui.source.textContent = `数据来源：${loaded.source}`;
      ui.search.addEventListener('input', () => render());
      [ui.category, ui.thailand, ui.email, ui.uncertain, ui.sort, ui.kind, ui.verification].forEach((control) => {
        control.addEventListener('change', () => render());
      });
      ui.clear.addEventListener('click', clearFilters);
      ui.emptyReset.addEventListener('click', clearFilters);
      ui.publicJump.addEventListener('click', () => {
        ui.publicSection.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
        byId('public-group-heading').focus({ preventScroll: true });
      });
      window.addEventListener('hashchange', () => { restoreState(); render(false); });
      render(false);
    } catch (error) {
      const reason = error instanceof Error ? error.message : '无法读取数据。';
      ui.error.textContent = `数据加载失败：${reason} 请刷新页面重试。若在本地打开，请确认 data 文件夹中同时有 edu-perks.json 和 data.js；修改 JSON 后请重新生成 data.js。也可参照 README 用本地服务器打开。`;
      ui.error.hidden = false;
      ui.count.textContent = '数据未载入';
      ui.source.textContent = '数据来源：不可用';
      ui.cards.hidden = true;
      ui.publicSection.hidden = true;
      ui.studentSection.hidden = true;
      ui.groupSummary.textContent = '';
      ui.publicJump.disabled = true;
      ui.empty.hidden = true;
    } finally {
      ui.loading.hidden = true;
    }
  }

  start();
})();
