import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/** O usuário pediu menos movimento no sistema operacional? */
export function semMovimento() {
  return typeof window !== "undefined"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Roda animações GSAP com escopo em um elemento.
 *
 * gsap.context() + revert() no cleanup é o que torna isso seguro no StrictMode
 * do React 19, que monta e desmonta cada efeito duas vezes em dev: sem o
 * revert, a segunda montagem empilharia uma segunda animação sobre a primeira.
 *
 * Retorna a ref que deve ser aplicada no elemento raiz.
 */
export function useAnimacao(fn, deps = []) {
  const escopo = useRef(null);

  useEffect(() => {
    if (!escopo.current || semMovimento()) return;
    const ctx = gsap.context(fn, escopo);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return escopo;
}

/**
 * Scroll reveal — preset "Subtle" do design system.
 * Deslocamento pequeno (12px) de propósito: precisa ler como fade, não slide.
 *
 * Usa gsap.from(), então o conteúdo já nasce visível no HTML. Se o JS falhar
 * ou o crawler não executar script, nada fica invisível.
 */
export function revelar(alvo, opcoes = {}) {
  const { trigger, stagger, delay, y = 12, ...resto } = opcoes;
  return gsap.from(alvo, {
    opacity: 0,
    y,
    duration: 0.4,
    ease: "power1.out",
    stagger,
    delay,
    ...resto,
    scrollTrigger: {
      trigger: trigger ?? alvo,
      start: "top 88%",
      // evita re-disparar a cada mudança de direção do scroll
      toggleActions: "play none none reverse",
    },
  });
}

/**
 * Parallax sutil, só para camadas decorativas.
 * Nunca aplicar em texto ou controle interativo — atrapalha a leitura.
 */
export function parallax(alvo, yPercent = -8) {
  return gsap.to(alvo, {
    yPercent,
    ease: "none",
    scrollTrigger: { trigger: alvo, scrub: 0.5 },
  });
}

export { gsap, ScrollTrigger };
