/*
 * OHF sticker pile (redesign 2026), used on the 404 page. Like the Join section's sticker trail, moving the mouse
 * drops the real OHF stickers, but here they stay where they land and pile up. They never land on the content
 * (the [data-pile-keepout] block's children, plus a margin), so the heading, search and button stay readable.
 * Touch screens: a tap drops one. Capped at 250; past that the oldest (buried at the bottom) is removed.
 *
 * After a few stickers a toolbar appears:
 * - Edit stickers: no new stickers; the pile comes in front of the dimmed content. Click (or tap) a sticker to
 *   select it and bring it to the top, drag to move it, drag its corner handle to turn and resize it, and remove
 *   it with × or Delete/Backspace. Escape deselects, then leaves edit mode. Done goes back to laying stickers.
 * - Clear all: removes every sticker.
 * Markup and styles: sections/ohf-404.liquid; sticker designs: snippets/ohf-sticker-designs.liquid.
 */
if (!customElements.get('ohf-sticker-pile')) {
  customElements.define(
    'ohf-sticker-pile',
    class extends HTMLElement {
      static MAX = 250;
      static TOOLS_AFTER = 5;

      connectedCallback() {
        const tpl = this.querySelector('[data-sticker-designs]');
        this.pile = this.querySelector('[data-pile]');
        if (!tpl || !this.pile) return;
        this.designs = [...tpl.content.children];
        this.keepout = this.querySelector('[data-pile-keepout]');
        this.tools = this.querySelector('[data-pile-tools]');
        this.editBtn = this.querySelector('[data-pile-edit]');
        this.clearBtn = this.querySelector('[data-pile-clear]');
        this.n = Math.floor(Math.random() * this.designs.length);
        this.lastX = -999;
        this.lastY = -999;
        this.editing = false;
        this.selected = null;
        this.gesture = null;

        this.onMove = (e) => {
          if (this.gesture) return this.continueGesture(e);
          if (this.editing || e.pointerType !== 'mouse') return;
          const { x, y } = this.local(e);
          if (Math.hypot(x - this.lastX, y - this.lastY) < 150) return; // room between stickers
          if (this.drop(x, y)) {
            this.lastX = x;
            this.lastY = y;
          }
        };
        this.onDown = (e) => {
          if (e.target.closest('[data-pile-tools]')) return;
          if (this.editing) return this.startGesture(e);
          if (e.pointerType === 'mouse' || e.target.closest('a, button, input, label')) return;
          const { x, y } = this.local(e);
          this.drop(x, y);
        };
        this.onUp = () => {
          if (!this.gesture) return;
          this.gesture.el.classList.remove('is-dragging');
          this.gesture = null;
        };
        this.onKey = (e) => {
          if (!this.editing) return;
          if ((e.key === 'Delete' || e.key === 'Backspace') && this.selected) {
            e.preventDefault();
            this.remove(this.selected);
          } else if (e.key === 'Escape') {
            if (this.selected) this.select(null);
            else this.setEditing(false);
          }
        };

        this.addEventListener('pointermove', this.onMove);
        this.addEventListener('pointerdown', this.onDown);
        window.addEventListener('pointerup', this.onUp);
        window.addEventListener('pointercancel', this.onUp);
        document.addEventListener('keydown', this.onKey);
        this.editBtn?.addEventListener('click', () => this.setEditing(!this.editing));
        this.clearBtn?.addEventListener('click', () => this.clear());
      }

      disconnectedCallback() {
        this.removeEventListener('pointermove', this.onMove);
        this.removeEventListener('pointerdown', this.onDown);
        window.removeEventListener('pointerup', this.onUp);
        window.removeEventListener('pointercancel', this.onUp);
        document.removeEventListener('keydown', this.onKey);
      }

      local(e) {
        const r = this.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      }

      // True when (x, y) is on or near the content or the toolbar, where a sticker would get in the way
      blocked(x, y) {
        const r = this.getBoundingClientRect();
        const near = (el, pad) => {
          const b = el.getBoundingClientRect();
          if (!b.width) return false;
          return (
            x > b.left - r.left - pad &&
            x < b.right - r.left + pad &&
            y > b.top - r.top - pad &&
            y < b.bottom - r.top + pad
          );
        };
        if (this.tools && !this.tools.hidden && near(this.tools, 60)) return true;
        return !!this.keepout && [...this.keepout.children].some((c) => near(c, 70));
      }

      drop(x, y) {
        const rnd = (a, b) => a + Math.random() * (b - a);
        x += rnd(-20, 20);
        y += rnd(-20, 20);
        if (this.blocked(x, y)) return false;
        const s = document.createElement('div');
        s.className = 'ohf-pst';
        s.appendChild(this.designs[this.n++ % this.designs.length].cloneNode(true));
        s.style.left = `${x}px`;
        s.style.top = `${y}px`;
        s.style.setProperty('--r', `${rnd(-18, 18).toFixed(1)}deg`);
        s.dataset.r = s.style.getPropertyValue('--r').replace('deg', '');
        s.dataset.s = '1';
        this.pile.appendChild(s);
        while (this.pile.children.length > this.constructor.MAX) this.pile.firstElementChild.remove();
        this.updateTools();
        return true;
      }

      updateTools() {
        if (!this.tools) return;
        const count = this.pile.children.length;
        if (count >= this.constructor.TOOLS_AFTER) this.tools.hidden = false;
        if (count === 0) {
          this.setEditing(false);
          this.tools.hidden = true;
        }
      }

      setEditing(on) {
        this.editing = on;
        this.classList.toggle('is-editing', on);
        if (this.editBtn) {
          this.editBtn.setAttribute('aria-pressed', String(on));
          this.editBtn.textContent = on ? this.editBtn.dataset.labelDone : this.editBtn.dataset.labelEdit;
        }
        if (!on) this.select(null);
      }

      clear() {
        this.select(null);
        this.pile.textContent = '';
        this.lastX = this.lastY = -999;
        this.updateTools();
        this.editBtn?.blur();
      }

      remove(s) {
        if (this.selected === s) this.select(null);
        s.remove();
        this.updateTools();
      }

      // Selection shows a dashed outline, an × (remove) and a corner handle (turn and resize)
      select(s) {
        if (this.selected === s) return;
        if (this.selected) {
          this.selected.classList.remove('is-selected');
          this.selected.querySelectorAll('.ohf-pst__del, .ohf-pst__handle').forEach((b) => b.remove());
        }
        this.selected = s;
        if (!s) return;
        s.classList.add('is-selected');
        this.pile.appendChild(s); // to the top of the pile
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'ohf-pst__del';
        del.tabIndex = -1;
        del.textContent = '×';
        const handle = document.createElement('span');
        handle.className = 'ohf-pst__handle';
        s.append(del, handle);
      }

      startGesture(e) {
        const s = e.target.closest('.ohf-pst');
        if (!s) return this.select(null);
        e.preventDefault();
        if (e.target.closest('.ohf-pst__del')) return this.remove(s);
        this.select(s);
        s.setPointerCapture?.(e.pointerId); // keep the gesture going if the pointer leaves the sticker
        const p = this.local(e);
        const cx = parseFloat(s.style.left);
        const cy = parseFloat(s.style.top);
        if (e.target.closest('.ohf-pst__handle')) {
          this.gesture = {
            type: 'turn',
            el: s,
            cx,
            cy,
            a0: Math.atan2(p.y - cy, p.x - cx),
            d0: Math.max(Math.hypot(p.x - cx, p.y - cy), 1),
            r0: parseFloat(s.dataset.r),
            s0: parseFloat(s.dataset.s),
          };
        } else {
          this.gesture = { type: 'move', el: s, dx: p.x - cx, dy: p.y - cy };
          s.classList.add('is-dragging');
        }
      }

      continueGesture(e) {
        const g = this.gesture;
        const p = this.local(e);
        if (g.type === 'move') {
          // Keep the centre 40px inside the page area, so the handles never end up out of reach
          const clamp = (v, max) => Math.min(max - 40, Math.max(40, v));
          g.el.style.left = `${clamp(p.x - g.dx, this.clientWidth)}px`;
          g.el.style.top = `${clamp(p.y - g.dy, this.clientHeight)}px`;
          return;
        }
        const angle = Math.atan2(p.y - g.cy, p.x - g.cx);
        const r = g.r0 + ((angle - g.a0) * 180) / Math.PI;
        const s = Math.min(3, Math.max(0.4, (g.s0 * Math.hypot(p.x - g.cx, p.y - g.cy)) / g.d0));
        g.el.dataset.r = r.toFixed(1);
        g.el.dataset.s = s.toFixed(3);
        g.el.style.setProperty('--r', `${r.toFixed(1)}deg`);
        g.el.style.setProperty('--s', s.toFixed(3));
      }
    }
  );
}
