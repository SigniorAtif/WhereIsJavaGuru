// Hairline icons, 20px box, 1.25 stroke, drawn to match the plan's line weight.
const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.25, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const IconNow = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" {...P}>
    <circle cx="10" cy="10" r="7.5" />
    <circle cx="10" cy="10" r="3.5" />
    <path d="M10 10 15.3 4.7" />
  </svg>
);
export const IconWeek = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" {...P}>
    <rect x="2.5" y="3.5" width="15" height="13" rx="1.5" />
    <path d="M7.5 3.5v13M12.5 3.5v13M2.5 8h15M2.5 12.5h15" />
  </svg>
);
export const IconMap = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" {...P}>
    <path d="M10 2.5 17 6.5 10 10.5 3 6.5Z" />
    <path d="M3 10 10 14 17 10M3 13.5 10 17.5 17 13.5" />
  </svg>
);
export const IconFriends = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" {...P}>
    <circle cx="7" cy="7.5" r="3" />
    <circle cx="14" cy="8.5" r="2.4" />
    <path d="M2 17c.6-3 2.6-4.7 5-4.7s4.4 1.7 5 4.7M12.6 12.6c2.5-.3 4.6 1.2 5.4 4" />
  </svg>
);
export const IconCopy = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" {...P}>
    <rect x="6.5" y="6.5" width="10" height="10" rx="1.5" />
    <path d="M13.5 6.5V4.5a1 1 0 0 0-1-1h-8a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h2" />
  </svg>
);
export const IconShare = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" {...P}>
    <path d="M10 13V3M6.5 6.5 10 3l3.5 3.5M4 10.5v5a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5v-5" />
  </svg>
);
export const IconBack = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" {...P}>
    <path d="M12 4 6 10l6 6" />
  </svg>
);
