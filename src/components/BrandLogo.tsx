import { useTheme } from '../context/ThemeContext';

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = 'w-9 h-9' }: BrandLogoProps) {
  const { isDark } = useTheme();

  return (
    <img
      src="/assets/aistudio/Monochrome_Goa_Coastal_Trail_Logo_0c569ec9.png"
      alt="GoaTrail logo"
      decoding="async"
      className={`${className} object-contain select-none shrink-0 transition-[filter] duration-200 ${
        isDark
          ? 'invert brightness-110 contrast-125 mix-blend-screen'
          : 'brightness-105 contrast-125 mix-blend-multiply'
      }`}
    />
  );
}
