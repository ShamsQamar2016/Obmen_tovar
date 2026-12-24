/** Ингичка чизиқли белгилар: сайтда эмоджи ўрнига шулар ишлатилади. */
const PATHS = {
  search: ["M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Z", "m20 20-4.8-4.8"],
  gift: ["M4 11h16v9H4z", "M3 7.5h18V11H3z", "M12 7.5V20", "M12 7.5S10.5 3 8 3.5 7.5 7.5 12 7.5Zm0 0S13.5 3 16 3.5 16.5 7.5 12 7.5Z"],
  bell: ["M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15l1.5-2Z", "M10 21h4"],
  camera: ["M4 8h3.5L9 5.5h6L16.5 8H20v11H4z", "M12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6Z"],
  flag: ["M6 21V4", "M6 4.5h11.5l-2.5 4 2.5 4H6"],
  eye: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"],
  eyeOff: ["M4 4l16 16", "M9.5 5.9A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.5 7.3A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4-.9"],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 7v5l3.5 2"],
  check: ["m5 12.5 4.5 4.5L19 7.5"],
  phone: ["M7 3h10v18H7z", "M11 18h2"],
  mail: ["M3.5 6h17v12h-17z", "m4 6.5 8 6.5 8-6.5"],
  send: ["M4 12 20 4l-5 16-3.5-6.5L4 12Z"],
  box: ["M21 8 12 3 3 8v8l9 5 9-5V8Z", "m3 8 9 5 9-5", "M12 13v8"],
} as const;

export function Icon({ name, className = "h-6 w-6" }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`inline-block shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
