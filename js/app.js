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
    clear: byId('clear-filters'),
    count: byId('result-count'),
    source: byId('data-source'),
    cards: byId('cards-grid'),
    empty: byId('empty-state'),
    emptyReset: byId('empty-reset'),
    footer: byId('footer-statement'),
    loading: byId('loading-indicator'),
    total: byId('total-perks'),
    categoryCount: byId('category-count'),
    thailandCount: byId('thailand-count'),
  };

  const thailandLabels = {
    yes: '̩������',
    no: '̩��������',
    unclear: '̩�����ò���',
  };
  const thailandPriority = { yes: 0, unclear: 1, no: 2 };
  const searchableFields = ['name', 'vendor', 'benefit', 'notes'];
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
    if (typeof value !== 'string' || !value.startsWith('https://')) {
      throw new Error('�ٷ����ӱ����� https:// ��ͷ��');
    }
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) {
      throw new Error('�ٷ����Ӹ�ʽ����ȷ��');
    }
    return parsed;
  }

  function validateData(data) {
    if (!Array.isArray(data)) throw new Error('����ӦΪ JSON ���顣');
    const ids = new Set();
    data.forEach((offer, index) => {
      const position = `�� ${index + 1} ������`;
      if (!offer || typeof offer !== 'object' || Array.isArray(offer)) {
        throw new Error(`${position}ӦΪ����`);
      }
      for (const field of textFields) {
        if (typeof offer[field] !== 'string' || (field !== 'notes' && !offer[field].trim())) {
          throw new Error(`${position}�� ${field} �ֶ�ȱʧ���ʽ����ȷ��`);
        }
      }
      if (ids.has(offer.id)) throw new Error(`${position}�� id �ظ���`);
      ids.add(offer.id);
      if (!Object.hasOwn(thailandLabels, offer.thailand)) {
        throw new Error(`${position}�� thailand ����Ϊ yes��no �� unclear��`);
      }
      if (typeof offer.school_email_only !== 'boolean') {
        throw new Error(`${position}�� school_email_only ����Ϊ����ֵ��`);
      }
      if (!['verified', 'uncertain'].includes(offer.status)) {
        throw new Error(`${position}�� status ����Ϊ verified �� uncertain��`);
      }
      if (offer.status === 'uncertain' &&
          (typeof offer.uncertain_reason !== 'string' || !offer.uncertain_reason.trim())) {
        throw new Error(`${position}ȱ�ٴ���ԭ�� uncertain_reason��`);
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(offer.last_checked) ||
          Number.isNaN(Date.parse(offer.last_checked)) ||
          new Date(offer.last_checked).toISOString().slice(0, 10) !== offer.last_checked) {
        throw new Error(`${position}�� last_checked ����Ϊ��Ч�� YYYY-MM-DD ���ڡ�`);
      }
      officialUrl(offer.official_url);
    });
    return data;
  }

  async function loadData() {
    const failures = [];
    const tryInline = () => {
      if (!Object.hasOwn(window, 'EDU_PERKS')) throw new Error('δ�ҵ� data/data.js��');
      return { data: validateData(window.EDU_PERKS), source: 'data.js' };
    };
    const tryJson = async () => {
      const response = await fetch('data/edu-perks.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`JSON �ļ���ȡʧ�ܣ�HTTP ${response.status}����`);
      return { data: validateData(await response.json()), source: 'JSON' };
    };
    const loaders = window.location.protocol === 'file:'
      ? [tryInline, tryJson]
      : [tryJson, tryInline];
    for (const loader of loaders) {
      try {
        return await loader();
      } catch (error) {
        failures.push(error instanceof Error ? error.message : '�޷���ȡ���ݡ�');
      }
    }
    throw new Error(failures.join(' '));
  }

  function fillCategories() {
    const counts = new Map();
    offers.forEach((offer) => counts.set(offer.category, (counts.get(offer.category) || 0) + 1));
    const options = document.createDocumentFragment();
    const all = element('option', '', `ȫ����${offers.length}��`);
    all.value = '';
    options.append(all);
    for (const [category, count] of counts) {
      const option = element('option', '', `${category}��${count}��`);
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
    ui.sort.value = ['name', 'thailand'].includes(sort) ? sort : 'data';
  }

  function saveState() {
    const params = new URLSearchParams();
    if (ui.search.value.trim()) params.set('q', ui.search.value.trim());
    if (ui.category.value) params.set('cat', ui.category.value);
    if (ui.thailand.value) params.set('th', ui.thailand.value);
    if (ui.email.checked) params.set('email', '1');
    if (!ui.uncertain.checked) params.set('uncertain', '0');
    if (ui.sort.value !== 'data') params.set('sort', ui.sort.value);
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
        !/^assets\/brands\/[a-z0-9-]+\.(?:svg|png|ico|webp)$/i.test(brand.src)) {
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

  function refreshBenefitToggles() {
    ui.cards.querySelectorAll('.benefit-toggle').forEach((button) => {
      const benefit = byId(button.getAttribute('aria-controls'));
      button.hidden = button.getAttribute('aria-expanded') === 'false' &&
        benefit.scrollHeight <= benefit.clientHeight + 1;
    });
  }

  function createCard(offer) {
    const card = element('article', `perk-card${offer.status === 'uncertain' ? ' is-uncertain' : ''}`);
    card.dataset.id = offer.id;
    const heading = element('div', 'card-heading');
    heading.append(
      element('p', 'card-vendor', offer.vendor),
      element('h2', 'card-name', offer.name),
      element('span', 'card-category', offer.category),
    );
    const top = element('div', 'card-top');
    top.append(brandIcon(offer.vendor), heading);
    const badges = element('div', 'card-badges');
    badges.append(badge(thailandLabels[offer.thailand], `badge-thailand-${offer.thailand}`));
    if (offer.school_email_only) badges.append(badge('����ѧУ����', 'badge-email'));
    if (offer.status === 'uncertain') badges.append(badge('����', 'badge-uncertain'));
    const benefit = element('p', 'card-benefit is-collapsed', offer.benefit);
    benefit.id = `benefit-${offer.id}`;
    const benefitToggle = element('button', 'benefit-toggle', 'չ��Ȩ��˵��');
    benefitToggle.type = 'button';
    benefitToggle.hidden = true;
    benefitToggle.setAttribute('aria-controls', benefit.id);
    benefitToggle.setAttribute('aria-expanded', 'false');
    benefitToggle.addEventListener('click', () => {
      const expanded = benefitToggle.getAttribute('aria-expanded') !== 'true';
      benefit.classList.toggle('is-collapsed', !expanded);
      benefitToggle.setAttribute('aria-expanded', String(expanded));
      benefitToggle.textContent = expanded ? '����Ȩ��˵��' : 'չ��Ȩ��˵��';
    });
    card.append(top, badges, benefit, benefitToggle);

    if (offer.status === 'uncertain') {
      card.append(element('p', 'card-reason', `����ԭ��${offer.uncertain_reason}`));
    }
    const details = element('details', 'card-details');
    details.append(element('summary', '', '�鿴�ʸ�������'));
    const fields = element('dl', 'card-fields');
    [
      ['�ʸ�', offer.eligibility],
      ['��֤��ʽ', offer.verify_method],
      ['���ڻ򳬶�۸�', offer.price_after],
    ].forEach(([label, value]) => {
      fields.append(element('dt', '', label), element('dd', '', value));
    });
    details.append(fields);
    if (offer.notes.trim()) details.append(element('p', 'card-notes', `��ע��${offer.notes}`));

    const evidence = element('details', 'thailand-evidence');
    evidence.append(
      element('summary', '', '̩����������'),
      element('p', '', offer.thailand_note),
    );
    details.append(evidence);
    card.append(details);

    const footer = element('div', 'card-footer');
    const date = element('time', 'checked-date', `������ ${offer.last_checked}`);
    date.dateTime = offer.last_checked;
    const parsed = officialUrl(offer.official_url);
    const domain = element('span', 'official-domain', parsed.hostname);
    const link = element('a', 'official-link', 'ǰ���ٷ�ҳ��');
    link.setAttribute('href', offer.official_url);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `${offer.name}��ǰ���ٷ�ҳ�棨�±�ǩҳ��`);
    footer.append(date, domain, link);
    card.append(footer);
    return card;
  }

  function render(updateHash = true) {
    const words = ui.search.value.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
    const filtered = offers.filter((offer) => {
      const text = searchableFields.map((field) => offer[field]).join('\n').toLocaleLowerCase();
      return words.every((word) => text.includes(word)) &&
        (!ui.category.value || offer.category === ui.category.value) &&
        (!ui.thailand.value || offer.thailand === ui.thailand.value) &&
        (!ui.email.checked || offer.school_email_only) &&
        (ui.uncertain.checked || offer.status === 'verified');
    });
    if (ui.sort.value === 'name') {
      filtered.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { sensitivity: 'base', numeric: true }));
    } else if (ui.sort.value === 'thailand') {
      filtered.sort((a, b) => thailandPriority[a.thailand] - thailandPriority[b.thailand]);
    }
    const fragment = document.createDocumentFragment();
    filtered.forEach((offer) => fragment.append(createCard(offer)));
    ui.cards.replaceChildren(fragment);
    ui.count.textContent = `��ʾ ${filtered.length} / �� ${offers.length} ��`;
    ui.empty.hidden = filtered.length > 0;
    ui.cards.hidden = filtered.length === 0;
    window.requestAnimationFrame(refreshBenefitToggles);
    if (updateHash) saveState();
  }

  function clearFilters() {
    ui.search.value = '';
    ui.category.value = '';
    ui.thailand.value = '';
    ui.email.checked = false;
    ui.uncertain.checked = true;
    ui.sort.value = 'data';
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
        ? `��ʼ������ Grok Bot ���������һ�γɹ��������ڣ�${newest}���Ż���ʱ���ܱ仯�����Թٷ�ҳ��Ϊ׼����������ʹ�á�`
        : '�����Ż����ݡ��Ż���ʱ���ܱ仯�����Թٷ�ҳ��Ϊ׼����������ʹ�á�';
      ui.source.textContent = `������Դ��${loaded.source}`;
      ui.search.addEventListener('input', () => render());
      [ui.category, ui.thailand, ui.email, ui.uncertain, ui.sort].forEach((control) => {
        control.addEventListener('change', () => render());
      });
      ui.clear.addEventListener('click', clearFilters);
      ui.emptyReset.addEventListener('click', clearFilters);
      window.addEventListener('hashchange', () => { restoreState(); render(false); });
      window.addEventListener('resize', refreshBenefitToggles);
      render(false);
    } catch (error) {
      const reason = error instanceof Error ? error.message : '�޷���ȡ���ݡ�';
      ui.error.textContent = `���ݼ���ʧ�ܣ�${reason} ��ˢ��ҳ�����ԡ����ڱ��ش򿪣���ȷ�� data �ļ�����ͬʱ�� edu-perks.json �� data.js���޸� JSON ������������ data.js��Ҳ�ɲ��� README �ñ��ط������򿪡�`;
      ui.error.hidden = false;
      ui.count.textContent = '����δ����';
      ui.source.textContent = '������Դ��������';
      ui.cards.hidden = true;
      ui.empty.hidden = true;
    } finally {
      ui.loading.hidden = true;
    }
  }

  start();
})();
