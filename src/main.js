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
const progressFill = document.getElementById('progress-fill');
const navLinks = Array.from(document.querySelectorAll('.nav-link'));
const navIndicator = document.getElementById('nav-indicator');
const navCurrentLabel = document.getElementById('nav-current-label');
const navToggle = document.getElementById('nav-toggle');
const navMenu = document.getElementById('nav-menu');
const brandLink = document.querySelector('.brand');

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
  let bestOpacity = -1;

  panels.forEach((panel, i) => {
    const center = STATION_TS[i];
    const prevMid = i === 0 ? -1 : (STATION_TS[i - 1] + center) * 0.5;
    const nextMid = i === STATION_TS.length - 1 ? 2 : (center + STATION_TS[i + 1]) * 0.5;

    let opacity = 0;
    let offsetY = 0;

    if (t <= center) {
      const span = Math.max(0.035, center - prevMid);
      const local = THREE.MathUtils.clamp((t - prevMid) / span, 0, 1);
      // Smoothstep fade-in over the second half of the gate transition
      opacity = i === 0 ? 1 : THREE.MathUtils.smoothstep(local, 0.2, 0.85);
      offsetY = (1 - opacity) * 14;
    } else {
      const span = Math.max(0.035, nextMid - center);
      const local = THREE.MathUtils.clamp((t - center) / span, 0, 1);
      // Smoothstep fade-out as you leave the station toward the next gate
      opacity = i === STATION_TS.length - 1 ? 1 : 1 - THREE.MathUtils.smoothstep(local, 0.15, 0.8);
      offsetY = -(1 - opacity) * 14;
    }

    const visible = opacity > 0.02;
    panel.style.opacity = opacity.toFixed(3);
    panel.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0)`;
    panel.style.visibility = visible ? 'visible' : 'hidden';
    panel.classList.toggle('is-active', opacity > 0.5);

    if (opacity > bestOpacity) {
      bestOpacity = opacity;
      bestIdx = i;
    }
  });

  setActiveStep(bestIdx);
}

function setActiveStep(index) {
  if (index === currentStep) return;
  currentStep = index;

  navLinks.forEach((link, i) => {
    link.classList.toggle('is-active', i === index);
  });

  if (heroVignette) {
    heroVignette.classList.add('is-home');
  }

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

function getStepForProgress(t) {
  let closest = 0;
  let minDiff = Infinity;
  for (let i = 0; i < STATION_TS.length; i++) {
    const diff = Math.abs(t - STATION_TS[i]);
    if (diff < minDiff) {
      minDiff = diff;
      closest = i;
    }
  }
  return closest;
}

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
    }
  }
});

stationMidpoints.push(0);
flightTimeline.to(flightState, { t: STATION_TS[0], duration: 0.35 });

for (let i = 1; i < STATION_TS.length; i++) {
  const targetT = STATION_TS[i];
  flightTimeline.to(flightState, {
    t: targetT,
    duration: 1.25,
    ease: 'power1.inOut'
  });

  const holdStart = flightTimeline.duration();
  const holdDur = i === STATION_TS.length - 1 ? 0.35 : 0.55;
  flightTimeline.to(flightState, { t: targetT, duration: holdDur });
  const holdEnd = flightTimeline.duration();

  stationMidpoints.push(i === STATION_TS.length - 1 ? holdEnd : (holdStart + holdEnd) * 0.5);
}

const totalTimelineDuration = flightTimeline.duration();
let scrollTween = null;

function jumpToStep(idx) {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = (stationMidpoints[idx] ?? 0) / totalTimelineDuration;
  const targetY = Math.min(Math.max(0, maxScroll * ratio), maxScroll);

  if (scrollTween) scrollTween.kill();
  const scrollObj = { y: window.scrollY };
  scrollTween = gsap.to(scrollObj, {
    y: targetY,
    duration: 1.4,
    ease: 'power2.inOut',
    onUpdate() {
      window.scrollTo(0, scrollObj.y);
    }
  });

  closeMobileMenu();
}

window.addEventListener(
  'wheel',
  () => {
    if (scrollTween) scrollTween.kill();
  },
  { passive: true }
);

function closeMobileMenu() {
  navMenu.classList.remove('is-open');
  navToggle.setAttribute('aria-expanded', 'false');
}

navToggle.addEventListener('click', () => {
  const next = !navMenu.classList.contains('is-open');
  navMenu.classList.toggle('is-open', next);
  navToggle.setAttribute('aria-expanded', String(next));
});

[...navLinks, brandLink].forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const idx = Number(link.dataset.step || 0);
    jumpToStep(idx);
  });
});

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
function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  droneScene.update(elapsed, delta);
  requestAnimationFrame(animate);
}
animate();
