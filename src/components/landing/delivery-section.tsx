"use client";

import dynamic from "next/dynamic";
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useInView, useReducedMotion } from "motion/react";
import { TRACK_STEPS, STATUS_META } from "@/lib/orderFlow";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const ScooterScene = dynamic(() => import("../three/scooter-scene"), {
  ssr: false,
  loading: () => <div className="grid h-full w-full place-items-center text-8xl opacity-60">🛵</div>,
});

export function DeliverySection({ brandColor }: { brandColor: string }) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const reduced = !!useReducedMotion();
  // only run the WebGL loop while the scene is on screen
  const visible = useInView(stage, { margin: "150px" });

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const steps = gsap.utils.toArray<HTMLElement>("[data-step]");

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        ScrollTrigger.create({
          trigger: "[data-track]",
          start: "top 78%",
          end: "bottom 48%",
          scrub: true,
          onUpdate: (self) => {
            gsap.set("[data-bar]", { scaleX: self.progress });
            const on = Math.round(self.progress * (steps.length - 1));
            steps.forEach((el, i) => (el.dataset.on = String(i <= on)));
          },
        });
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set("[data-bar]", { scaleX: 1 });
        steps.forEach((el) => (el.dataset.on = "true"));
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} className="mt-24 bg-ink text-paper">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h2 className="text-[clamp(2.2rem,5vw,4rem)] font-extrabold leading-[0.98]">Follow your dinner across the city.</h2>
          <p className="mt-5 max-w-md text-lg text-paper/75">
            Every order moves through six stages you can see. Once the rider picks it up, their live position appears on your map with a running ETA.
          </p>

          <ol data-track className="relative mt-10 grid gap-5">
            <div className="absolute left-[1.15rem] top-3 bottom-3 w-[3px] rounded bg-paper/15" aria-hidden />
            <div data-bar className="absolute left-[1.15rem] top-3 bottom-3 w-[3px] origin-top rounded bg-brand" style={{ transform: "scaleY(1)" }} aria-hidden />
            {TRACK_STEPS.map((s) => (
              <li
                key={s}
                data-step
                data-on="true"
                className="relative flex items-center gap-4 opacity-40 transition-opacity duration-300 data-[on=true]:opacity-100"
              >
                <span className="relative z-10 grid h-10 w-10 place-items-center rounded-full border-2 border-paper/30 bg-ink text-lg">{STATUS_META[s].emoji}</span>
                <span>
                  <span className="block font-bold">{STATUS_META[s].label}</span>
                  <span className="block text-sm text-paper/65">{STATUS_META[s].desc}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div ref={stage} className="h-[360px] overflow-hidden rounded-[2rem] border border-paper/15 bg-[#0d2217] sm:h-[460px]">
          {visible && <ScooterScene brand={brandColor} reduced={reduced} />}
        </div>
      </div>
    </section>
  );
}
