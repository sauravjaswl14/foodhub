"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "motion/react";
import type { BurgerControl } from "../three/burger-scene";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const BurgerScene = dynamic(() => import("../three/burger-scene"), {
  ssr: false,
  loading: () => <div className="grid h-full w-full place-items-center text-[9rem] opacity-60">🍔</div>,
});

export function Hero({
  tagline,
  loggedIn,
  kitchens,
  dishes,
}: {
  tagline: string | null;
  loggedIn: boolean;
  kitchens: number;
  dishes: number;
}) {
  const root = useRef<HTMLElement>(null);
  const ctl = useRef<BurgerControl>({ intro: 0, explode: 0 }).current;
  const reduced = !!useReducedMotion();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // 1) load-in: headline lines rise, then the burger drops layer by layer
        gsap
          .timeline()
          .from("[data-line]", { yPercent: 110, duration: 0.95, ease: "power4.out", stagger: 0.09 })
          .from("[data-fade]", { opacity: 0, y: 14, duration: 0.6, ease: "power2.out", stagger: 0.08 }, "-=0.55");
        gsap.fromTo(ctl, { intro: 0 }, { intro: 1, duration: 2.4, ease: "none", delay: 0.2 });

        // 2) the memorable moment: scrolling pulls the burger apart
        gsap.to(ctl, {
          explode: 1,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom 20%", scrub: 0.7 },
        });
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        ctl.intro = 1;
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} className="relative overflow-hidden">
      <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-7xl items-center gap-4 px-4 py-10 sm:px-6 md:grid-cols-[1.1fr_0.9fr]">
        <div className="relative z-10">
          <h1 className="text-[clamp(3.2rem,9.4vw,8rem)] font-extrabold leading-[0.9] tracking-[-0.045em]">
            <span className="block overflow-hidden pb-[0.08em]">
              <span data-line className="block">Hot food,</span>
            </span>
            <span className="block overflow-hidden pb-[0.08em]">
              <span data-line className="block">tracked to</span>
            </span>
            <span className="block overflow-hidden pb-[0.08em]">
              <span data-line className="block">your door.</span>
            </span>
          </h1>

          <p data-fade className="mt-6 max-w-md text-lg text-moss">
            {tagline ?? "Order from local kitchens and watch your rider cross town in real time."}
          </p>

          <div data-fade className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/menu" className="btn-brand !px-7 !py-3.5 text-base">
              Browse the menu
            </Link>
            {!loggedIn && (
              <Link href="/register" className="btn-ghost !px-7 !py-3.5 text-base">
                Create account
              </Link>
            )}
          </div>

          <p data-fade className="mt-8 text-sm font-semibold text-moss">
            {kitchens} kitchens · {dishes} dishes · free to browse, sign in to order
          </p>
        </div>

        <div className="relative h-[420px] md:h-[min(76vh,720px)]">
          <BurgerScene ctl={ctl} reduced={reduced} />
          <div
            data-fade
            className="pointer-events-none absolute bottom-6 left-0 grid h-28 w-28 -rotate-12 place-items-center rounded-full bg-butter p-3 text-center text-sm font-extrabold leading-tight shadow-pop md:left-4"
          >
            Live rider tracking on every order
          </div>
        </div>
      </div>
    </section>
  );
}
