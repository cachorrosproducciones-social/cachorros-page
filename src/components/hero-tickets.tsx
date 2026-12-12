"use client";

import Link from "next/link";
import { useInView, useReducedMotion, type Variants } from "motion/react";
import * as m from "motion/react-m";
import { useRef, useState } from "react";
import { Icon } from "./icons";

const ease = [0.16, 1, 0.3, 1] as const;
const timing = { duration: 0.9, delay: 0.35, repeat: Infinity, repeatDelay: 1.35, ease } as const;
const settle = { duration: 0.16, ease } as const;

const paper: Variants = {
  rest: { transform: "translateY(0px) scale(1) rotate(0deg)", transition: settle },
  invite: {
    transform: [
      "translateY(0px) scale(1) rotate(0deg)",
      "translateY(-6px) scale(1.05) rotate(-2deg)",
      "translateY(-3px) scale(1.025) rotate(0.5deg)",
      "translateY(0px) scale(1) rotate(0deg)",
    ],
    transition: { ...timing, times: [0, 0.28, 0.6, 1] },
  },
};

const arrow: Variants = {
  rest: { transform: "translateX(0px)", transition: settle },
  ready: { transform: "translateX(4px)", transition: settle },
  invite: {
    transform: ["translateX(0px)", "translateX(0px)", "translateX(7px)", "translateX(0px)"],
    transition: { ...timing, times: [0, 0.19, 0.48, 1] },
  },
};

const glint: Variants = {
  rest: { opacity: 0, transform: "translateX(-120%) skewX(-18deg)", transition: { duration: 0 } },
  invite: {
    opacity: [0, 0.78, 0],
    transform: ["translateX(-120%) skewX(-18deg)", "translateX(230%) skewX(-18deg)", "translateX(560%) skewX(-18deg)"],
    transition: { ...timing, times: [0, 0.44, 1], ease: "linear" },
  },
};

export function HeroTickets() {
  const link = useRef<HTMLAnchorElement>(null);
  const visible = useInView(link, { amount: 0.6 });
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const engaged = hovered || focused;
  const state = visible && !reduced && !engaged ? "invite" : "rest";

  return (
    <Link ref={link} href="/eventos" className="hero-tickets"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}>
      <m.span className="ticketbtn" initial={false} animate={state} variants={paper}>
        <span className="ticketbtn__glint-mask" aria-hidden="true">
          <m.span className="ticketbtn__glint" variants={glint} />
        </span>
        <span className="ticketbtn__main">Tickets</span>
        <span className="ticketbtn__stub" aria-hidden="true">
          <m.span className="ticketbtn__arrow" variants={arrow} animate={!reduced && engaged ? "ready" : state}>
            <Icon name="arrow" width={22} height={22} />
          </m.span>
        </span>
      </m.span>
    </Link>
  );
}
