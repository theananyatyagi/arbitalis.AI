interface ArbitalisLogoProps {
  height?: number;
  darkSurface?: boolean;
}

export function ArbitalisLogo({
  height = 38,
  darkSurface = false,
}: ArbitalisLogoProps) {
  return (
    <span
      className={`inline-flex items-center overflow-hidden shrink-0 ${
        darkSurface ? 'bg-[#F7F3EC] px-2.5 py-0.5 rounded-sm' : ''
      }`}
      style={{ height: `${height}px` }}
    >
      <img
        src="/assets/aistudio/arbitalis-ai-logo_37d39527.svg"
        alt="arbitalis.ai"
        className="w-auto max-w-none block select-none"
        style={{
          height: `${Math.round(height * 1.55)}px`,
          marginLeft: `-${Math.round(height * 0.42)}px`,
          marginRight: `-${Math.round(height * 0.42)}px`,
        }}
      />
    </span>
  );
}
