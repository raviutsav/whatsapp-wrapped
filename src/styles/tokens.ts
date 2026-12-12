export const colors = {
  bg: {
    primary: '#0B141A',
    secondary: '#111B21',
    card: '#202C33',
    elevated: '#2A3942',
  },
  accent: {
    green: '#25D366',
    greenHover: '#1EBE5D',
    teal: '#00A884',
  },
  text: {
    primary: '#E9EDEF',
    secondary: '#8696A0',
    muted: '#667781',
  },
  border: {
    subtle: 'rgba(134, 150, 160, 0.16)',
    strong: 'rgba(134, 150, 160, 0.28)',
  },
} as const;

export const radii = {
  control: '0.75rem',
  card: '1.25rem',
  hero: '1.75rem',
  pill: '9999px',
} as const;

export const spacing = {
  pageX: {
    mobile: '1rem',
    tablet: '1.5rem',
    desktop: '2rem',
  },
  sectionY: {
    sm: '2rem',
    md: '3.5rem',
    lg: '5rem',
  },
} as const;

export const typography = {
  fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
} as const;
