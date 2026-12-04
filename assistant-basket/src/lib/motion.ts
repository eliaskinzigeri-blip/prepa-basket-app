/**
 * Moteur léger d'animations et de retour tactile pour Prépa Basket :
 * - apparition échelonnée au défilement (IntersectionObserver + MutationObserver sur #root) ;
 * - variable CSS --scroll pour la parallaxe douce des décors ;
 * - onde tactile (.burst) à l'appui sur les boutons principaux et les pastilles du parcours ;
 * - activation du pseudo-état :active sur iOS Safari ;
 * - respect strict de prefers-reduced-motion et idempotence à la ré-initialisation.
 */

const REVEAL_SELECTOR = [
  ".pb-glass",
  ".path-chapter",
  ".path-unit-head",
  ".path-node",
  ".lbl.section",
  ".grid2 > *",
  ".lp-text",
  ".pb-ring",
  ".pb-stat",
  ".pb-bump",
  ".lib-row",
  ".cal-ev",
  ".pb-glass .row",
  ".acc-basket",
  ".acc-club",
  ".acc-match",
  ".acc-success",
  ".acc-primary",
  ".goal-bar",
  ".nu-bar",
  ".navette-bar",
  ".rw-progress",
].join(", ");

let cleanupMotion: (() => void) | null = null;
let touchListenerAdded = false;

const noop = (): void => {};

/**
 * Calcule le délai d'échelonnement (en ms) selon le rang parmi les éléments frères.
 * Plafonné à 300 ms ; retourne 0 pour toute valeur négative ou non finie.
 */
export function staggerDelay(index: number): number {
  if (!Number.isFinite(index) || index <= 0) return 0;
  return Math.min(index * 60, 300);
}

function isExcluded(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return true;
  if (el.hasAttribute("data-no-reveal") || el.closest("[data-no-reveal]") !== null) return true;
  if (el.closest(".navwrap, .bottom-action, .fade") !== null) return true;
  if (el.parentElement?.closest("details") !== null) return true;
  if (el.closest("svg") !== null) return true;
  return false;
}

function siblingRevealIndex(el: HTMLElement): number {
  // Dans le parcours, chaque .path-node est encapsulé dans .path-step : on compte les .path-step précédents.
  const target =
    el.classList.contains("path-node") && el.parentElement?.classList.contains("path-step")
      ? el.parentElement
      : el;
  let idx = 0;
  let prev = target.previousElementSibling;
  while (prev) {
    if (target === el) {
      if (prev.matches(REVEAL_SELECTOR) && !isExcluded(prev)) idx++;
    } else if (prev.classList.contains("path-step")) {
      idx++;
    }
    prev = prev.previousElementSibling;
  }
  return idx;
}

function revealElement(el: HTMLElement): void {
  if (el.classList.contains("rv-in")) return;
  el.classList.add("rv-in");
  const onEnd = (ev: AnimationEvent): void => {
    if (ev.target === el && ev.animationName.startsWith("pb-rv-")) {
      el.classList.add("rv-done");
      el.removeEventListener("animationend", onEnd);
    }
  };
  el.addEventListener("animationend", onEnd);
}

/**
 * Initialise les animations et retours tactiles de l'application.
 * Idempotent : nettoie les observers et écouteurs précédents si rappelé.
 */
export function initMotion(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  if (cleanupMotion) {
    cleanupMotion();
    cleanupMotion = null;
  }

  // Active le pseudo-état :active au toucher sur iOS Safari (nécessaire même avec mouvement réduit).
  if (!touchListenerAdded) {
    document.addEventListener("touchstart", noop, { passive: true });
    touchListenerAdded = true;
  }

  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  if (reduced) return;

  const root = document.getElementById("root");
  let io: IntersectionObserver | null = null;
  let mo: MutationObserver | null = null;

  if (typeof IntersectionObserver !== "undefined") {
    io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const target = entry.target as HTMLElement;
          revealElement(target);
          io?.unobserve(target);
        }
      },
      { threshold: 0.12 },
    );

    const register = (el: Element): void => {
      if (!(el instanceof HTMLElement) || isExcluded(el)) return;
      if (el.classList.contains("rv")) {
        if (!el.classList.contains("rv-in")) io?.observe(el);
        return;
      }
      if (
        el.classList.contains("path-chapter") &&
        !el.classList.contains("rv-left") &&
        !el.classList.contains("rv-right")
      ) {
        const chapters = root ? Array.from(root.querySelectorAll(".path-chapter")) : [];
        const ci = chapters.indexOf(el);
        el.classList.add(ci % 2 === 0 ? "rv-left" : "rv-right");
      }
      el.style.setProperty("--rv-d", `${staggerDelay(siblingRevealIndex(el))}ms`);
      el.classList.add("rv");
      io?.observe(el);
    };

    const scanTree = (node: Node): void => {
      if (!(node instanceof Element)) return;
      if (node.matches(REVEAL_SELECTOR)) register(node);
      const found = node.querySelectorAll(REVEAL_SELECTOR);
      for (let i = 0; i < found.length; i++) {
        register(found[i]);
      }
    };

    if (root && typeof MutationObserver !== "undefined") {
      mo = new MutationObserver((mutations) => {
        for (const m of mutations) {
          for (let i = 0; i < m.addedNodes.length; i++) {
            scanTree(m.addedNodes[i]);
          }
        }
      });
      scanTree(root);
      mo.observe(root, { childList: true, subtree: true });
    }
  }

  // Parallaxe douce : mise à jour de --scroll sur <html> via requestAnimationFrame.
  let scrollRaf = 0;
  const writeScroll = (): void => {
    scrollRaf = 0;
    document.documentElement.style.setProperty("--scroll", String(window.scrollY));
  };
  const onScroll = (): void => {
    if (!scrollRaf) {
      scrollRaf = window.requestAnimationFrame(writeScroll);
    }
  };
  writeScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Onde tactile au pointerdown sur les boutons principaux et les pastilles du parcours.
  const onPointerDown = (e: PointerEvent): void => {
    const origin = e.target;
    if (!(origin instanceof Element)) return;
    const target = origin.closest<HTMLElement>(".pb-btn.primary, .path-node");
    if (!target) return;
    if (target.hasAttribute("disabled") || target.getAttribute("aria-disabled") === "true") return;

    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height, 48);
    const hasCoords = e.clientX !== 0 || e.clientY !== 0;
    const x = hasCoords ? e.clientX - rect.left : rect.width / 2;
    const y = hasCoords ? e.clientY - rect.top : rect.height / 2;

    const burst = document.createElement("span");
    burst.className = "burst";
    burst.style.width = `${size}px`;
    burst.style.height = `${size}px`;
    burst.style.left = `${x}px`;
    burst.style.top = `${y}px`;
    burst.addEventListener("animationend", () => burst.remove(), { once: true });
    target.appendChild(burst);
  };
  document.addEventListener("pointerdown", onPointerDown, { passive: true });

  cleanupMotion = (): void => {
    io?.disconnect();
    mo?.disconnect();
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("pointerdown", onPointerDown);
    if (scrollRaf) {
      window.cancelAnimationFrame(scrollRaf);
      scrollRaf = 0;
    }
  };
}
