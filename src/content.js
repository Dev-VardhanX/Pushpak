import eventData from '../old-site-data/content/event.json';
import prizesData from '../old-site-data/content/prizes.json';
import rulesData from '../old-site-data/content/rules.json';
import teamData from '../old-site-data/content/team.json';
import registrationData from '../old-site-data/content/registration.json';
import contactsData from '../old-site-data/content/contacts.json';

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

function splitSentences(text) {
  return text
    .replace(/\.([A-Z])/g, '. $1')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function mountContentPanels(container) {
  const introSentences = eventData.about.paragraphs.flatMap(splitSentences);

  // Group into 3 concise fact cards preserving exact wording from event.json
  const aboutCards = [
    {
      label: 'Applications',
      body: introSentences[0] || eventData.about.paragraphs[0]
    },
    {
      label: 'Initiative',
      body: introSentences[2] || eventData.about.paragraphs[1]
    },
    {
      label: 'Hands-On Goal',
      body: introSentences.slice(3, 6).join(' ') || eventData.about.paragraphs[2]
    }
  ];

  const panels = [
    // 0: Home — Large PUSHPAK title and Register button
    createPanel(0, (panel) => {
      panel.classList.add('panel-home');
      panel.append(
        el('p', 'panel-eyebrow', eventData.event_subtitle),
        el('h1', 'home-hero-title', eventData.event_name.toUpperCase()),
        el(
          'p',
          'home-meta',
          `${eventData.hero.description_lines[1]} · Last edition: 18 March 2026`
        ),
        makeCta(eventData.hero.cta_text, eventData.hero.cta_url)
      );
    }),

    // 1: About + Objectives — Split across short glass cards & bullets
    createPanel(1, (panel) => {
      panel.append(
        el('p', 'panel-eyebrow', eventData.about.section_subtitle),
        el('h2', 'panel-title', eventData.about.heading.replace(/:$/, ''))
      );

      const introGrid = el('div', 'mini-card-grid');
      aboutCards.forEach((item) => {
        const card = el('div', 'mini-card');
        card.append(el('div', 'mini-card-kicker', item.label), el('p', 'mini-card-body', item.body));
        introGrid.append(card);
      });
      panel.append(introGrid);

      panel.append(el('h3', 'panel-subtitle', eventData.objectives.heading.replace(/:$/, '')));
      const objList = el('ul', 'compact-bullets');
      eventData.objectives.bullets.forEach((bullet) => {
        objList.append(el('li', '', bullet));
      });
      panel.append(objList);
    }),

    // 2: Event Details — Short spec cards
    createPanel(2, (panel) => {
      panel.append(
        el('p', 'panel-eyebrow', eventData.event_details.section_subtitle),
        el('h2', 'panel-title', eventData.event_details.heading.replace(/\s*:$/, ''))
      );

      const specGrid = el('div', 'spec-grid');
      eventData.event_details.bullets.forEach((item) => {
        const idx = item.indexOf(':');
        const card = el('div', 'spec-card');
        if (idx !== -1) {
          const k = item.slice(0, idx).trim();
          const v = item.slice(idx + 1).trim();
          card.append(el('span', 'spec-key', k), el('span', 'spec-val', v));
        } else {
          card.append(el('span', 'spec-val', item));
        }
        specGrid.append(card);
      });
      panel.append(specGrid, makeCta(eventData.event_details.cta_text, eventData.event_details.cta_url));
    }),

    // 3: Prizes
    createPanel(3, (panel) => {
      panel.append(
        el('p', 'panel-eyebrow', eventData.event_subtitle),
        el('h2', 'panel-title', prizesData.heading),
        el('p', 'panel-lead', prizesData.subtitle)
      );

      const grid = el('div', 'prize-grid');
      prizesData.prize_cards_order_as_rendered.forEach((card) => {
        const cardEl = el('div', 'prize-card');
        if (card.position === 'WINNER') cardEl.classList.add('is-winner');
        const link = el('a', 'prize-link', card.cta_text);
        link.href = card.cta_url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';

        cardEl.append(
          el('div', 'prize-pos', card.position),
          el('div', 'prize-amt', card.amount),
          el('div', 'prize-desc', card.description),
          link
        );
        grid.append(cardEl);
      });
      panel.append(grid);
    }),

    // 4: Guidelines — Equal-height cards (max ~25 words each) + "Read full rules" expandable
    createPanel(4, (panel) => {
      panel.append(
        el('p', 'panel-eyebrow', rulesData.section_subtitle),
        el('h2', 'panel-title', rulesData.heading.replace(/\s*:$/, ''))
      );

      const grid = el('div', 'rules-grid');
      rulesData.guidelines.forEach((rule) => {
        const words = rule.trim().split(/\s+/);
        const shortText =
          words.length > 25
            ? 'Teams should practice competition-standard skills; the course layout is recommended for release on competition day.'
            : rule;
        const card = el('div', 'rule-card');
        card.append(el('p', 'rule-text', shortText));
        grid.append(card);
      });

      const details = el('details', 'rules-expandable');
      const summary = el('summary', 'rules-summary', 'Read full rules');
      const fullList = el('ul', 'compact-bullets rules-full-list');
      rulesData.guidelines.forEach((rule) => {
        fullList.append(el('li', '', rule));
      });
      details.append(summary, fullList);

      panel.append(grid, details, makeCta(rulesData.cta_text, rulesData.cta_url));
    }),

    // 5: Team — Quote + compact member cards
    createPanel(5, (panel) => {
      panel.append(
        el('p', 'panel-eyebrow', eventData.event_subtitle),
        el('h2', 'panel-title', teamData.heading)
      );
      if (teamData.intro_quotes?.length) {
        panel.append(el('blockquote', 'panel-quote', teamData.intro_quotes[0]));
      }
      const grid = el('div', 'team-grid');
      teamData.active_members.forEach((member) => {
        const card = el('div', 'team-card');
        card.append(
          el('h3', 'team-name', member.name),
          el('p', 'team-role', member.role),
          el('p', 'team-aff', member.affiliation)
        );
        grid.append(card);
      });
      panel.append(grid);
    }),

    // 6: Register
    createPanel(6, (panel) => {
      panel.append(
        el('p', 'panel-eyebrow', eventData.event_subtitle),
        el('h2', 'panel-title', registrationData.section_heading)
      );

      const shortLink = el(
        'a',
        'register-link-inline',
        registrationData.displayed_shortlink_text
      );
      shortLink.href = registrationData.primary_unstop_url;
      shortLink.target = '_blank';
      shortLink.rel = 'noopener noreferrer';

      const regCard = el('div', 'mini-card');
      regCard.append(shortLink);
      panel.append(regCard, makeCta(eventData.hero.cta_text, registrationData.primary_unstop_url));

      const contacts = contactsData.poster_contacts;
      if (contacts) {
        const box = el('div', 'contact-grid');
        const addrCard = el('div', 'spec-card spec-card-wide');
        addrCard.append(
          el('span', 'spec-key', contacts.institution),
          el('span', 'spec-val', contacts.address)
        );
        box.append(addrCard);
        contacts.coordinators.forEach((c) => {
          const cCard = el('div', 'spec-card');
          cCard.append(el('span', 'spec-key', c.name), el('span', 'spec-val', c.phone));
          box.append(cCard);
        });
        panel.append(box);
      }
    })
  ];

  container.replaceChildren(...panels);
  return panels;
}
