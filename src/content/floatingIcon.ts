import type { IconPosition, PageStatus } from '../shared/types';

export class FloatingIcon {
  private host = document.createElement('div');
  private button: HTMLButtonElement;
  private label: HTMLSpanElement;
  private dragging = false;
  private moved = false;

  constructor(position: IconPosition, onToggle: () => void, onPosition: (position: IconPosition) => void) {
    this.host.dataset.myTranslateRoot = 'true';
    const shadow = this.host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>${styles}</style><button type="button" aria-label="Toggle page translation"><span class="mark">譯</span><span class="label"></span></button>`;
    this.button = shadow.querySelector('button')!;
    this.label = shadow.querySelector('.label')!;
    document.documentElement.append(this.host);
    this.syncFullscreenVisibility();
    document.addEventListener('fullscreenchange', this.syncFullscreenVisibility);
    this.setPosition(position);
    let startX = 0;
    let startY = 0;
    this.button.addEventListener('pointerdown', (event) => {
      this.dragging = true; this.moved = false; startX = event.clientX; startY = event.clientY;
      this.button.setPointerCapture(event.pointerId); this.button.classList.add('dragging');
    });
    this.button.addEventListener('pointermove', (event) => {
      if (!this.dragging) return;
      if (Math.hypot(event.clientX - startX, event.clientY - startY) > 4) this.moved = true;
      const topRatio = Math.min(0.9, Math.max(0.1, event.clientY / innerHeight));
      const side = event.clientX < innerWidth / 2 ? 'left' : 'right';
      this.setPosition({ side, topRatio });
    });
    this.button.addEventListener('pointerup', (event) => {
      if (!this.dragging) return;
      this.dragging = false; this.button.releasePointerCapture(event.pointerId); this.button.classList.remove('dragging');
      const position = this.readPosition();
      if (this.moved) onPosition(position); else onToggle();
    });
  }

  setStatus(status: PageStatus, failures = 0): void {
    this.button.dataset.status = status;
    this.label.textContent = status === 'downloading' ? '下載語言包' : status === 'loading' ? '翻譯中' : status === 'active' ? '已翻譯' : status === 'partial-error' ? `${failures} 項失敗` : status === 'needs-action' ? '點一下準備' : '翻譯';
    this.button.title = this.label.textContent;
  }

  private setPosition(position: IconPosition): void {
    this.host.dataset.side = position.side;
    this.host.style.top = `${position.topRatio * 100}%`;
  }

  private readPosition(): IconPosition {
    return { side: this.host.dataset.side === 'left' ? 'left' : 'right', topRatio: parseFloat(this.host.style.top) / 100 };
  }

  private syncFullscreenVisibility = (): void => {
    this.host.toggleAttribute('hidden', Boolean(document.fullscreenElement));
  };
}

const styles = `
:host{position:fixed;z-index:2147483647;top:55%;transform:translateY(-50%);font-family:system-ui,sans-serif}
:host([hidden]){display:none!important}
:host([data-side="left"]){left:0}:host([data-side="right"]){right:0}
button{display:flex;align-items:center;gap:7px;height:44px;min-width:44px;border:0;border-radius:22px;background:#1769aa;color:#fff;box-shadow:0 3px 14px #0005;cursor:pointer;padding:0 12px;transition:transform .18s,background .18s;touch-action:none}
:host([data-side="right"]) button{transform:translateX(22px)}:host([data-side="left"]) button{transform:translateX(-22px)}
button:hover,button:focus-visible,button.dragging{transform:translateX(0)!important;outline:3px solid #90caf9}
.mark{font-weight:800;font-size:18px}.label{white-space:nowrap;max-width:0;overflow:hidden;transition:max-width .18s}
button:hover .label,button:focus-visible .label,button.dragging .label{max-width:90px}
button[data-status="loading"],button[data-status="downloading"]{background:#7b5e00}button[data-status="active"]{background:#18794e}button[data-status="partial-error"],button[data-status="needs-action"]{background:#a63b2b}
`;
