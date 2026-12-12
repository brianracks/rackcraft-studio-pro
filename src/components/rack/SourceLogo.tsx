export function RackCraftLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 240" className={className} aria-hidden="true">
      <text
        x="0"
        y="138"
        fontFamily="Source Sans 3, sans-serif"
        fontWeight="800"
        fontSize="104"
        fill="#0c1014"
        letterSpacing="-2"
      >
        RACKCRAFT
      </text>
      <text
        x="4"
        y="212"
        fontFamily="Source Sans 3, sans-serif"
        fontWeight="700"
        fontSize="44"
        fill="#2563eb"
        letterSpacing="14"
      >
        STUDIO PRO
      </text>
      <line x1="0" y1="168" x2="1150" y2="168" stroke="#0c1014" strokeWidth="8" />
    </svg>
  );
}
