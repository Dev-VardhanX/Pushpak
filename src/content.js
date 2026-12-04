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

export function mountContentPanels(container) {
  const panels = [
    // 0: Home
    createPanel(0, (panel) => {
      panel.append(
        el('p', 'panel-eyebrow', eventData.event_subtitle),
        el('h1', 'panel-title', eventData.hero.heading)
      );
      eventData.hero.description_lines.forEach((line) => {
        panel.append(el('p', 'panel-text', line));
      });
      if (eventData.poster_text_verbatim?.date_venue_time_line) {
        panel.append(
          el('div', 'poster-meta', eventData.poster_text_verbatim.date_venue_time_line)
        );
      }
      panel.append(makeCta(eventData.hero.cta_text, eventData.hero.cta_url));
    }),

    // 1: About + Objectives
    createPanel(1, (panel) => {
      panel.append(
        el('p', 'panel-eyebrow', eventData.about.section_subtitle),
        el('h2', 'panel-title', eventData.about.heading)
      );
      eventData.about.paragraphs.forEach((para) => {
        panel.append(el('p', 'panel-text', para));
      });

      panel.append(el('h3', 'panel-subtitle', eventData.objectives.heading));
      const ul = el('ul', 'panel-list');
      eventData.objectives.bullets.forEach((item) => {
        ul.append(el('li', '', item));
      });
      panel.append(ul);
    }),

    // 2: Event Details
    createPanel(2, (panel) => {
      panel.append(
        el('p', 'panel-eyebrow', eventData.event_details.section_subtitle),
        el('h2', 'panel-title', eventData.event_details.heading)
      );
      const ul = el('ul', 'panel-list');
      eventData.event_details.bullets.forEach((item) => {
        ul.append(el('li', '', item));
      });
      panel.append(ul, makeCta(eventData.event_details.cta_text, eventData.event_details.cta_url));
    }),

    // 3: Prizes
    createPanel(3, (panel) => {
      panel.append(
        el('p', 'panel-eyebrow', eventData.event_subtitle),
        el('h2', 'panel-title', prizesData.heading),
        el('p', 'panel-text', prizesData.subtitle)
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

    // 4: Guidelines
    createPanel(4, (panel) => {
      panel.append(
        el('p', 'panel-eyebrow', rulesData.section_subtitle),
        el('h2', 'panel-title', rulesData.heading)
      );
      const ul = el('ul', 'panel-list');
      rulesData.guidelines.forEach((rule) => {
        ul.append(el('li', '', rule));
      });
      panel.append(ul, makeCta(rulesData.cta_text, rulesData.cta_url));
    }),

    // 5: Team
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

      const linkRow = el('p', 'panel-text');
      linkRow.append(shortLink);
      panel.append(
        linkRow,
        makeCta(eventData.hero.cta_text, registrationData.primary_unstop_url)
      );

      const contacts = contactsData.poster_contacts;
      if (contacts) {
        const box = el('div', 'contact-box');
        box.append(
          el('div', 'panel-text', `${contacts.institution} — ${contacts.address}`)
        );
        contacts.coordinators.forEach((c) => {
          box.append(el('div', 'team-aff', `${c.name}: ${c.phone}`));
        });
        panel.append(box);
      }
    })
  ];

  container.replaceChildren(...panels);
  return panels;
}
