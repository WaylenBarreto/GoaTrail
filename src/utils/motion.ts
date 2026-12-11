export const EASE_SETTLE = [0.16, 1, 0.3, 1] as const;
export const EASE_EXIT = [0.3, 0, 1, 1] as const;

export const SPRING_INDICATOR = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 36,
  mass: 0.8,
};

export const VIEW_TRANSITION = {
  initial: { opacity: 0, y: 6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: EASE_SETTLE },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.14, ease: EASE_EXIT },
  },
};

export const SECTION_REVEAL = {
  initial: { opacity: 0, y: 12 },
  whileInView: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_SETTLE },
  },
  viewport: { once: true, amount: 0.08 as const },
};

export const CARD_STAGGER_CONTAINER = {
  initial: {},
  whileInView: {
    transition: {
      staggerChildren: 0.045,
    },
  },
  viewport: { once: true, amount: 0.08 as const },
};

export const CARD_STAGGER_ITEM = {
  initial: { opacity: 0, y: 10 },
  whileInView: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: EASE_SETTLE },
  },
};

export const LIST_ITEM_ANIMATE = {
  initial: { opacity: 0, y: -8, scale: 0.99 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.22, ease: EASE_SETTLE },
  },
  exit: {
    opacity: 0,
    y: 6,
    transition: { duration: 0.14, ease: EASE_EXIT },
  },
};
