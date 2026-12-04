import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import './style.css';
import { mountContentPanels } from './content.js';
import { createDroneScene, STATION_TS } from './scene.js';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('bg-canvas');
const panelStage = document.getElementById('panel-stage');
const progressFill = document.getElementById('progress-fill');
const navLinks = Array.from(document.querySelectorAll('.nav-link'));
const navToggle = document.getElementById('nav-toggle');
const navMenu = document.getElementById('nav-menu');
const brandLink = document.querySelector('.brand');

const panels = mountContentPanels(panelStage);
const droneScene = createDroneScene(canvas);

let currentStep = 0;

function setActiveStep(index) {
  if (index === currentStep) return;
  currentStep = index;

  panels.forEach((panel, i) => {
    panel.classList.toggle('is-active', i === index);
  });

  navLinks.forEach((link, i) => {
    link.classList.toggle('is-active', i === index);
  });
}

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

// Build synchronized piecewise flight timeline:
// Hold briefly at each station so navbar jumps and scroll stops frame the drone beside the panel.
const flightState = { t: 0 };
const stationMidpoints = [];

const flightTimeline = gsap.timeline({
  scrollTrigger: {
    trigger: '#scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.75,
    onUpdate(self) {
      progressFill.style.width = `${(self.progress * 100).toFixed(2)}%`;
      droneScene.setProgress(flightState.t);
      setActiveStep(getStepForProgress(flightState.t));
    }
  }
});

// Station 0 (Home) initial hold
stationMidpoints.push(0);
flightTimeline.to(flightState, { t: STATION_TS[0], duration: 0.3 });

for (let i = 1; i < STATION_TS.length; i++) {
  const targetT = STATION_TS[i];
  flightTimeline.to(flightState, {
    t: targetT,
    duration: 1.0,
    ease: 'power1.inOut'
  });

  const holdStart = flightTimeline.duration();
  const holdDur = i === STATION_TS.length - 1 ? 0.3 : 0.45;
  flightTimeline.to(flightState, { t: targetT, duration: holdDur });
  const holdEnd = flightTimeline.duration();

  stationMidpoints.push(i === STATION_TS.length - 1 ? holdEnd : (holdStart + holdEnd) * 0.5);
}

const totalTimelineDuration = flightTimeline.duration();

function jumpToStep(idx) {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = (stationMidpoints[idx] ?? 0) / totalTimelineDuration;
  const targetY = Math.min(Math.max(0, maxScroll * ratio), maxScroll);

  window.scrollTo({
    top: targetY,
    behavior: 'smooth'
  });

  closeMobileMenu();
}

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

// Cursor tilt when hovering at Home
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
});

const clock = new THREE.Clock();
function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  droneScene.update(elapsed, delta);
  requestAnimationFrame(animate);
}
animate();
