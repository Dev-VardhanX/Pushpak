import pushpakMd from './content/pushpak.md?raw';

function parseMarkdownSections(md) {
  const sections = {};
  let current = null;

  md.split(/\r?\n/).forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) return;

    if (line.startsWith('## ')) {
      const key = line.slice(3).trim();
      current = {};
      sections[key] = current;
      return;
    }

    if (current && line.startsWith('- ')) {
      const idx = line.indexOf(':');
      if (idx === -1) return;
      const field = line.slice(2, idx).trim();
      const value = line.slice(idx + 1).trim();

      if (current[field] === undefined) {
        current[field] = value;
      } else if (Array.isArray(current[field])) {
        current[field].push(value);
      } else {
        current[field] = [current[field], value];
      }
    }
  });

  return sections;
}

function asArray(val) {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function makeCta(label, href) {
  const a = el('a', 'cta-btn', label);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function createPanel(stepIndex, buildFn) {
  const article = el('article', 'content-panel');
  article.dataset.step = String(stepIndex);
  if (stepIndex === 0) article.classList.add('is-active');
  buildFn(article);
  return article;
}

function toEmbedUrl(youtuUrl) {
  if (!youtuUrl) return '';
  const match = youtuUrl.match(/(?:youtu\.be\/|v=)([A-Za-z0-9_-]{6,})/);
  return match ? `https://www.youtube.com/embed/${match[1]}?autoplay=1` : youtuUrl;
}

function buildHeroArcGraphic() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'hero-arc-svg');
  svg.setAttribute('viewBox', '0 0 260 66');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M 10 38 Q 105 4, 178 24 T 218 54');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#ff2aa8');
  path.setAttribute('stroke-width', '2.5');
  path.setAttribute('stroke-linecap', 'round');

  const drone = document.createElementNS(ns, 'path');
  drone.setAttribute(
    'd',
    'M 192 12 L 204 20 M 224 12 L 212 20 M 192 28 L 204 20 M 224 28 L 212 20'
  );
  drone.setAttribute('stroke', '#ffffff');
  drone.setAttribute('stroke-width', '2.4');
  drone.setAttribute('stroke-linecap', 'round');

  const body = document.createElementNS(ns, 'rect');
  body.setAttribute('x', '202');
  body.setAttribute('y', '16');
  body.setAttribute('width', '12');
  body.setAttribute('height', '8');
  body.setAttribute('rx', '3');
  body.setAttribute('fill', '#ffffff');

  svg.append(path, drone, body);
  return svg;
}

function makeSvgIcon(type) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'about-card-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '26');
  svg.setAttribute('height', '26');
  svg.setAttribute('aria-hidden', 'true');

  if (type === 'drone') {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M3 6l5 4m13-4l-5 4M3 18l5-4m13 4l-5-4M9 9h6v6H9z');
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2');
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    svg.append(p);
  } else if (type === 'gear') {
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', '12');
    c.setAttribute('cy', '12');
    c.setAttribute('r', '3.5');
    c.setAttribute('fill', 'none');
    c.setAttribute('stroke', 'currentColor');
    c.setAttribute('stroke-width', '2');
    const p = document.createElementNS(ns, 'path');
    p.setAttribute(
      'd',
      'M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9l2.1 2.1m10 10l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1'
    );
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2');
    p.setAttribute('stroke-linecap', 'round');
    svg.append(c, p);
  } else {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute(
      'd',
      'M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z'
    );
    p.setAttribute('fill', 'currentColor');
    svg.append(p);
  }
  return svg;
}

function buildSectionHeader(eyebrowText, whitePart, magentaPart) {
  const frag = document.createDocumentFragment();

  const badgeRow = el('div', 'hero-badge-row about-badge-row');
  const badge = el('span', 'hero-badge');
  badge.append(el('span', 'hero-badge-dot', '🏆'), el('span', '', eyebrowText));
  badgeRow.append(badge, el('span', 'hero-badge-line'));
  frag.append(badgeRow);

  const h2 = el('h2', 'about-display-title');
  h2.append(el('span', 'title-white', whitePart), el('span', 'title-magenta', magentaPart));
  frag.append(h2);

  return frag;
}

export function mountContentPanels(container, onWatchIntro) {
  const content = parseMarkdownSections(pushpakMd);
  const { home, about, details, prizes, guidelines, team, register } = content;

  const navCta = document.getElementById('nav-register-cta');
  if (navCta && home?.cta_url) {
    navCta.href = home.cta_url;
  }

  const panels = [
    // 0: Home
    createPanel(0, (panel) => {
      panel.classList.add('panel-home');

      const topRow = el('div', 'hero-badge-row');
      const badge = el('span', 'hero-badge');
      badge.append(el('span', 'hero-badge-dot', '✦'), el('span', '', home.badge));
      topRow.append(badge, el('span', 'hero-badge-line'), buildHeroArcGraphic());

      const h1 = el('h1', 'home-hero-title');
      h1.append(
        el('span', 'title-white', home.title_white),
        el('span', 'title-magenta', home.title_magenta)
      );

      const sub = el('p', 'hero-tracked-sub', home.subtitle);

      const tagRow = el('div', 'hero-pillars');
      const tags = home.tags.split('|').map((s) => s.trim());
      tags.forEach((tag, idx) => {
        if (idx > 0) tagRow.append(el('span', 'pillar-dot', '•'));
        tagRow.append(el('span', '', tag));
      });

      const desc = el('p', 'home-meta', home.description);

      const actions = el('div', 'hero-actions');
      const regBtn = makeCta(home.cta_label, home.cta_url);

      const watchBtn = el('button', 'watch-intro-btn');
      watchBtn.type = 'button';
      watchBtn.append(el('span', 'watch-play-circle', '▶'), el('span', '', 'Watch Intro'));
      watchBtn.addEventListener('click', () => {
        if (onWatchIntro) onWatchIntro(toEmbedUrl(home.video_url));
      });

      actions.append(regBtn, watchBtn);
      panel.append(topRow, h1, sub, tagRow, desc, actions);
    }),

    // 1: About + Objectives
    createPanel(1, (panel) => {
      panel.classList.add('panel-about');
      panel.append(buildSectionHeader(about.badge, about.title_white, about.title_magenta));

      const leadP = el('p', 'about-lead');
      if (about.lead.startsWith('Drones')) {
        leadP.append(
          el('strong', 'about-lead-accent', 'Drones'),
          document.createTextNode(about.lead.slice(6))
        );
      } else {
        leadP.textContent = about.lead;
      }
      panel.append(leadP);

      const aboutCards = [
        { icon: 'drone', label: 'INITIATIVE', body: about.card_initiative },
        { icon: 'gear', label: 'PURPOSE', body: about.card_purpose },
        { icon: 'team', label: 'HANDS-ON', body: about.card_hands_on }
      ];

      const introGrid = el('div', 'about-trio-grid');
      aboutCards.forEach((item) => {
        const card = el('div', 'about-trio-card');
        card.append(
          makeSvgIcon(item.icon),
          el('div', 'about-trio-kicker', item.label),
          el('p', 'about-trio-body', item.body)
        );
        introGrid.append(card);
      });
      panel.append(introGrid);

      const objHeading = el('h3', 'about-obj-heading');
      const firstSpace = about.objectives_heading.indexOf(' ');
      if (firstSpace !== -1) {
        objHeading.append(
          el('span', 'obj-bar', ''),
          el('strong', '', about.objectives_heading.slice(0, firstSpace)),
          document.createTextNode(about.objectives_heading.slice(firstSpace))
        );
      } else {
        objHeading.textContent = about.objectives_heading;
      }
      panel.append(objHeading);

      const objList = el('ul', 'about-check-list');
      asArray(about.objective).forEach((bullet) => {
        const li = el('li', 'about-check-item');
        li.append(el('span', 'check-badge', '✓'), el('span', '', bullet));
        objList.append(li);
      });
      panel.append(objList);
    }),

    // 2: Event Details
    createPanel(2, (panel) => {
      panel.append(
        buildSectionHeader(details.badge, `${details.title_white} `, details.title_magenta)
      );

      const specGrid = el('div', 'spec-grid');
      asArray(details.spec).forEach((item) => {
        const [k, v] = item.split('|').map((s) => s.trim());
        const card = el('div', 'spec-card');
        card.append(el('span', 'spec-key', k), el('span', 'spec-val', v));
        specGrid.append(card);
      });
      panel.append(specGrid, makeCta(details.cta_label, details.cta_url));
    }),

    // 3: Prizes
    createPanel(3, (panel) => {
      panel.append(
        buildSectionHeader(prizes.badge, `${prizes.title_white} `, prizes.title_magenta),
        el('p', 'about-lead', prizes.lead)
      );

      const grid = el('div', 'prize-grid');
      asArray(prizes.prize).forEach((raw) => {
        const [position, amount, description, ctaText, ctaUrl] = raw
          .split('|')
          .map((s) => s.trim());
        const cardEl = el('div', 'prize-card');
        if (position === 'WINNER') cardEl.classList.add('is-winner');
        const link = el('a', 'prize-link', `${ctaText} →`);
        link.href = ctaUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';

        cardEl.append(
          el('div', 'prize-icon', position === 'WINNER' ? '🏆' : '🏅'),
          el('div', 'prize-pos', position),
          el('div', 'prize-amt', amount),
          el('div', 'prize-desc', description),
          link
        );
        grid.append(cardEl);
      });
      panel.append(grid);
    }),

    // 4: Guidelines
    createPanel(4, (panel) => {
      panel.append(
        buildSectionHeader(
          guidelines.badge,
          `${guidelines.title_white} `,
          guidelines.title_magenta
        )
      );

      const grid = el('div', 'rules-grid');
      asArray(guidelines.rule).forEach((rule) => {
        const card = el('div', 'rule-card');
        card.append(el('p', 'rule-text', rule));
        grid.append(card);
      });

      const detailsEl = el('details', 'rules-expandable');
      detailsEl.append(el('summary', 'rules-summary', 'Read full rules'));
      const fullList = el('ul', 'compact-bullets rules-full-list');
      asArray(guidelines.full_rule).forEach((rule) => {
        fullList.append(el('li', '', rule));
      });
      detailsEl.append(fullList);

      panel.append(grid, detailsEl, makeCta(guidelines.cta_label, guidelines.cta_url));
    }),

    // 5: Team
    createPanel(5, (panel) => {
      panel.append(
        buildSectionHeader(team.badge, `${team.title_white} `, team.title_magenta)
      );
      if (team.quote) {
        panel.append(el('blockquote', 'panel-quote', team.quote));
      }
      const grid = el('div', 'team-grid');
      asArray(team.member).forEach((raw) => {
        const [name, role, affiliation] = raw.split('|').map((s) => s.trim());
        const card = el('div', 'team-card');
        card.append(
          el('h3', 'team-name', name),
          el('p', 'team-role', role),
          el('p', 'team-aff', affiliation)
        );
        grid.append(card);
      });
      panel.append(grid);
    }),

    // 6: Register
    createPanel(6, (panel) => {
      panel.append(
        buildSectionHeader(
          register.badge,
          `${register.title_white} `,
          register.title_magenta
        )
      );

      const shortLink = el('a', 'register-link-inline', register.shortlink_text);
      shortLink.href = register.cta_url;
      shortLink.target = '_blank';
      shortLink.rel = 'noopener noreferrer';

      const regCard = el('div', 'spec-card reg-link-card');
      regCard.append(el('span', 'spec-key', 'Official Portal'), shortLink);

      const regRow = el('div', 'reg-top-row');
      regRow.append(regCard, makeCta(register.cta_label, register.cta_url));
      panel.append(regRow);

      const contactTitle = el('h3', 'about-obj-heading');
      const sp = register.contact_heading.indexOf(' ');
      contactTitle.append(
        el('span', 'obj-bar', ''),
        el('strong', '', register.contact_heading.slice(0, sp)),
        document.createTextNode(register.contact_heading.slice(sp))
      );
      panel.append(contactTitle);

      const box = el('div', 'contact-grid');
      const addrCard = el('div', 'spec-card spec-card-wide');
      addrCard.append(
        el('span', 'spec-key', register.institution),
        el('span', 'spec-val', register.address)
      );
      box.append(addrCard);

      asArray(register.coordinator).forEach((raw) => {
        const [name, phone] = raw.split('|').map((s) => s.trim());
        const cCard = el('div', 'spec-card');
        cCard.append(el('span', 'spec-key', name), el('span', 'spec-val', phone));
        box.append(cCard);
      });
      panel.append(box);
    })
  ];

  container.replaceChildren(...panels);
  return panels;
}
