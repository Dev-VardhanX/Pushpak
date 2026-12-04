import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import './style.css';
import { mountContentPanels } from './content.js';
import { createDroneScene, STATION_TS } from './scene.js';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('bg-canvas');
const panelStage = document.getElementById('panel-stage');
const heroVignette = document.getElementById('hero-vignette');
const sectionBackdrop = document.getElementById('section-backdrop');
const progressFill = document.getElementById('progress-fill');
const navLinks = Array.from(document.querySelectorAll('.nav-link'));
const navIndicator = document.getElementById('nav-indicator');
const navCurrentLabel = document.getElementById('nav-current-label');
const navToggle = document.getElementById('nav-toggle');
const navMenu = document.getElementById('nav-menu');
const brandLink = document.querySelector('.brand');
const hudDots = Array.from(document.querySelectorAll('.hud-dot'));
const hudPercent = document.getElementById('hud-percent');
const hudAlt = document.getElementById('hud-alt');
const scrollCue = document.getElementById('scroll-cue');

const videoModal = document.getElementById('video-modal');
const videoBackdrop = document.getElementById('video-modal-backdrop');
const videoClose = document.getElementById('video-modal-close');
const videoIframe = document.getElementById('video-modal-iframe');

function openVideoModal(embedUrl) {
  if (!embedUrl) return;
  videoIframe.src = embedUrl;
  videoModal.hidden = false;
}

function closeVideoModal() {
  videoModal.hidden = true;
  videoIframe.src = '';
}

videoClose.addEventListener('click', closeVideoModal);
videoBackdrop.addEventListener('click', closeVideoModal);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !videoModal.hidden) closeVideoModal();
});

const panels = mountContentPanels(panelStage, openVideoModal);
const droneScene = createDroneScene(canvas);

let currentStep = 0;

function updateNavIndicator(index) {
  const activeLink = navLinks[index];
  if (!activeLink || !navIndicator) return;
  navIndicator.style.width = `${activeLink.offsetWidth}px`;
  navIndicator.style.transform = `translateX(${activeLink.offsetLeft}px)`;
}

function updatePanelCrossfade(t) {
  let bestIdx = 0;
  let bestDist = Infinity;
  let backdropStrength = 0;

  STATION_TS.forEach((center, i) => {
    const dist = Math.abs(t - center);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  });

  panels.forEach((panel, i) => {
    const center = STATION_TS[i];
    let opacity = 0;
    let offsetY = 0;

    if (i === 0) {
      opacity = 1 - THREE.MathUtils.smoothstep(t, 0.005, 0.025);
      offsetY = -(1 - opacity) * 20;
    } else if (i === STATION_TS.length - 1) {
      opacity = THREE.MathUtils.smoothstep(t, 0.955, 0.985);
      offsetY = (1 - opacity) * 20;
    } else {
      const dist = Math.abs(t - center);
      opacity = 1 - THREE.MathUtils.smoothstep(dist, 0.008, 0.028);
      const dir = t < center ? 1 : -1;
      offsetY = dir * (1 - opacity) * 20;
    }

    if (i > 0) {
      backdropStrength = Math.max(backdropStrength, opacity);
    }

    const visible = opacity > 0.02;
    panel.style.opacity = opacity.toFixed(3);
    panel.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0)`;
    panel.style.visibility = visible ? 'visible' : 'hidden';
    panel.classList.toggle('is-active', opacity > 0.5);
  });

  if (sectionBackdrop) {
    const clampedBackdrop = THREE.MathUtils.clamp(backdropStrength, 0, 1);
    sectionBackdrop.style.opacity = clampedBackdrop.toFixed(3);
    sectionBackdrop.style.visibility = clampedBackdrop > 0.015 ? 'visible' : 'hidden';
  }

  if (heroVignette) {
    heroVignette.classList.toggle('is-home', t < 0.025);
  }

  setActiveStep(bestIdx);
}

function setActiveStep(index) {
  if (index === currentStep) return;
  currentStep = index;

  navLinks.forEach((link, i) => {
    link.classList.toggle('is-active', i === index);
  });

  hudDots.forEach((dot, i) => {
    dot.classList.toggle('is-active', i === index);
  });

  if (navCurrentLabel && navLinks[index]) {
    navCurrentLabel.textContent = navLinks[index].textContent.trim();
  }
  updateNavIndicator(index);
}

if (heroVignette) heroVignette.classList.add('is-home');
requestAnimationFrame(() => {
  updateNavIndicator(0);
  updatePanelCrossfade(0);
});

const flightState = { t: 0 };
const stationMidpoints = [];

const flightTimeline = gsap.timeline({
  scrollTrigger: {
    trigger: '#scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1.35,
    onUpdate(self) {
      progressFill.style.width = `${(self.progress * 100).toFixed(2)}%`;
      droneScene.setProgress(flightState.t);
      updatePanelCrossfade(flightState.t);

      if (hudPercent) {
        const pct = String(Math.round(self.progress * 100)).padStart(3, '0');
        hudPercent.textContent = `${pct}%`;
      }
      if (scrollCue) {
        scrollCue.classList.toggle('is-hidden', self.progress > 0.025);
      }
    }
  }
});

stationMidpoints.push(0);
flightTimeline.to(flightState, { t: STATION_TS[0], duration: 0.12 });

for (let i = 1; i < STATION_TS.length; i++) {
  const targetT = STATION_TS[i];
  flightTimeline.to(flightState, {
    t: targetT,
    duration: 2.2,
    ease: 'none'
  });

  const holdStart = flightTimeline.duration();
  const holdDur = i === STATION_TS.length - 1 ? 0.14 : 0.18;
  flightTimeline.to(flightState, { t: targetT, duration: holdDur });
  const holdEnd = flightTimeline.duration();

  stationMidpoints.push(i === STATION_TS.length - 1 ? holdEnd : (holdStart + holdEnd) * 0.5);
}

const totalTimelineDuration = flightTimeline.duration();
let scrollTween = null;
let wheelScrollActive = false;
let wheelTargetY = window.scrollY;
const WHEEL_SENSITIVITY = 0.42;

function jumpToStep(idx) {
  wheelScrollActive = false;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = (stationMidpoints[idx] ?? 0) / totalTimelineDuration;
  const targetY = Math.min(Math.max(0, maxScroll * ratio), maxScroll);

  if (scrollTween) scrollTween.kill();
  const scrollObj = { y: window.scrollY };
  scrollTween = gsap.to(scrollObj, {
    y: targetY,
    duration: 1.35,
    ease: 'power2.inOut',
    onUpdate() {
      window.scrollTo(0, scrollObj.y);
      wheelTargetY = scrollObj.y;
    }
  });

  closeMobileMenu();
}

window.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || (videoModal && !videoModal.hidden)) return;
    if (scrollTween) {
      scrollTween.kill();
      scrollTween = null;
    }

    e.preventDefault();

    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 36;
    else if (e.deltaMode === 2) dy *= window.innerHeight;

    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const baseY = wheelScrollActive ? wheelTargetY : window.scrollY;
    wheelTargetY = THREE.MathUtils.clamp(baseY + dy * WHEEL_SENSITIVITY, 0, maxScroll);
    wheelScrollActive = true;
  },
  { passive: false }
);

window.addEventListener('pointerdown', () => {
  wheelScrollActive = false;
});
window.addEventListener('keydown', () => {
  wheelScrollActive = false;
});

function closeMobileMenu() {
  navMenu.classList.remove('is-open');
  navToggle.setAttribute('aria-expanded', 'false');
}

navToggle.addEventListener('click', () => {
  const next = !navMenu.classList.contains('is-open');
  navMenu.classList.toggle('is-open', next);
  navToggle.setAttribute('aria-expanded', String(next));
});

[...navLinks, brandLink, ...hudDots].forEach((el) => {
  if (!el) return;
  el.addEventListener('click', (e) => {
    e.preventDefault();
    const idx = Number(el.dataset.step || 0);
    jumpToStep(idx);
  });
});

// Subtle magnetic micro-shift on desktop buttons
if (window.matchMedia('(pointer: fine)').matches) {
  document.querySelectorAll('.magnetic').forEach((btn) => {
    btn.addEventListener('pointermove', (e) => {
      const rect = btn.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
      btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    });
    btn.addEventListener('pointerleave', () => {
      btn.style.transform = '';
    });
  });
}

window.addEventListener('pointermove', (e) => {
  const nx = (e.clientX / window.innerWidth) * 2 - 1;
  const ny = (e.clientY / window.innerHeight) * 2 - 1;
  droneScene.setPointer(nx, ny);
});

window.addEventListener('pointerleave', () => {
  droneScene.setPointer(0, 0);
});

window.addEventListener('resize', () => {
  droneScene.resize();
  ScrollTrigger.refresh();
  updateNavIndicator(currentStep);
});

const clock = new THREE.Clock();
let lastAltText = '';
function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  if (wheelScrollActive) {
    const nextY = THREE.MathUtils.damp(window.scrollY, wheelTargetY, 10.0, delta);
    window.scrollTo(0, nextY);
    if (Math.abs(wheelTargetY - nextY) < 0.5) {
      window.scrollTo(0, wheelTargetY);
      wheelScrollActive = false;
    }
  }

  droneScene.update(elapsed, delta);

  if (hudAlt) {
    const altText = `${droneScene.getAltitude().toFixed(1)}M`;
    if (altText !== lastAltText) {
      lastAltText = altText;
      hudAlt.textContent = altText;
    }
  }

  requestAnimationFrame(animate);
}
animate();
