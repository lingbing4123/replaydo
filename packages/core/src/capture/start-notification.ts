import { createOverlayRoot } from '@/core/capture/dom/overlay-root';
import { svgElement } from './dom/svg-element';

const ANIMATION_DURATION_MS = 4000;

const STYLES = `
  :host {
    position: fixed;
    inset: 0;
    z-index: 2147483646;
    pointer-events: none;
  }

  .wrap {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.65);
    display: flex;
    align-items: center;
    justify-content: center;
    animation: show ${ANIMATION_DURATION_MS}ms ease forwards;
  }

  @keyframes show {
    0% { opacity: 0; }
    8% { opacity: 1; }
    75% { opacity: 1; }
    100% { opacity: 0; }
  }

  .mascot-wrap {
    position: relative;
    width: clamp(120px, 20vw, 250px);
    aspect-ratio: 1 / 1;
    animation: bounceSquash 1.8s cubic-bezier(0.34, 1.56, 0.64, 1) 0.1s both;
  }

  .mascot-wrap svg {
    width: 100%;
    height: 100%;
    display: block;
  }

  @keyframes bounceSquash {
    0%   { transform: translateY(-80px) scaleY(1.1) scaleX(0.9); opacity: 0; }
    25%  { transform: translateY(10px) scaleY(0.85) scaleX(1.12); opacity: 1; }
    40%  { transform: translateY(-15px) scaleY(1.05) scaleX(0.97); }
    55%  { transform: translateY(5px) scaleY(0.95) scaleX(1.03); }
    70%  { transform: translateY(-3px) scaleY(1.02) scaleX(0.99); }
    100% { transform: translateY(0) scaleY(1) scaleX(1); }
  }
`;

function buildMascotSVG(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
    <rect width="200" height="200" rx="40" fill="#000C18"/>
    <g stroke="#00FCFE" stroke-width="7" stroke-linejoin="round" fill="none">
      <path d="M67 55 H133 L145 67 V133 L133 145 H67 L55 133 V67 Z"/>
      <path d="M78 55 V28 M100 55 V22 M122 55 V28"/>
      <path d="M78 145 V172 M100 145 V178 M122 145 V172"/>
      <path d="M55 82 H28 M55 118 H28"/>
      <path d="M145 82 H172 M145 118 H172"/>
    </g>
    <circle cx="100" cy="100" r="10" fill="#B600FD"/>
  </svg>`;
}

export function showStartNotification(): Promise<void> {
  return new Promise((resolve) => {
    const { host, shadow } = createOverlayRoot(STYLES, 'mimik-notification');

    const wrap = document.createElement('div');
    wrap.className = 'wrap';

    const mascotWrap = document.createElement('div');
    mascotWrap.className = 'mascot-wrap';
    mascotWrap.append(svgElement(buildMascotSVG()));

    wrap.appendChild(mascotWrap);
    shadow.appendChild(wrap);
    document.documentElement.appendChild(host);

    wrap.addEventListener('animationend', (e) => {
      if (e.target !== wrap) return;
      host.remove();
      resolve();
    });
  });
}
