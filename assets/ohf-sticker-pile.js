/*
 * OHF sticker pile (redesign 2026), used on the 404 page. Like the Join section's sticker trail, moving the mouse
 * drops the real OHF stickers, but here they stay where they land and pile up. They never land on the content
 * (the [data-pile-keepout] block's children, plus a margin), so the heading, search and button stay readable.
 * Touch screens: a tap drops one. Capped at 250; past that the oldest (buried at the bottom) is removed.
 * Markup: sections/ohf-404.liquid; sticker designs: snippets/ohf-sticker-designs.liquid.
 */
if (!customElements.get('ohf-sticker-pile')) {
  customElements.define(
    'ohf-sticker-pile',
    class extends HTMLElement {
      connectedCallback() {
        const tpl = this.querySelector('[data-sticker-designs]');
        this.pile = this.querySelector('[data-pile]');
        if (!tpl || !this.pile) return;
        this.designs = [...tpl.content.children];
        this.keepout = this.querySelector('[data-pile-keepout]');
        this.n = Math.floor(Math.random() * this.designs.length);
        this.lastX = -999;
        this.lastY = -999;

        this.onMove = (e) => {
          if (e.pointerType !== 'mouse') return;
          const { x, y } = this.local(e);
          if (Math.hypot(x - this.lastX, y - this.lastY) < 150) return; // room between stickers
          if (this.drop(x, y)) {
            this.lastX = x;
            this.lastY = y;
          }
        };
        this.onDown = (e) => {
          if (e.pointerType === 'mouse' || e.target.closest('a, button, input, label')) return;
          const { x, y } = this.local(e);
          this.drop(x, y);
        };
        this.addEventListener('pointermove', this.onMove);
        this.addEventListener('pointerdown', this.onDown);
      }

      disconnectedCallback() {
        this.removeEventListener('pointermove', this.onMove);
        this.removeEventListener('pointerdown', this.onDown);
      }

      local(e) {
        const r = this.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      }

      // True when (x, y) is on or near the content, where stickers would cover the text or the search field
      blocked(x, y) {
        if (!this.keepout) return false;
        const r = this.getBoundingClientRect();
        const pad = 70;
        return [...this.keepout.children].some((c) => {
          const b = c.getBoundingClientRect();
          if (!b.width) return false;
          return (
            x > b.left - r.left - pad &&
            x < b.right - r.left + pad &&
            y > b.top - r.top - pad &&
            y < b.bottom - r.top + pad
          );
        });
      }

      drop(x, y) {
        const rnd = (a, b) => a + Math.random() * (b - a);
        x += rnd(-20, 20);
        y += rnd(-20, 20);
        if (this.blocked(x, y)) return false;
        const s = this.designs[this.n++ % this.designs.length].cloneNode(true);
        s.style.left = `${x}px`;
        s.style.top = `${y}px`;
        s.style.setProperty('--r', `${rnd(-18, 18).toFixed(1)}deg`);
        this.pile.appendChild(s);
        while (this.pile.children.length > 250) this.pile.firstElementChild.remove();
        return true;
      }
    }
  );
}
