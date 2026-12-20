import React from 'react';

interface GlassBackdropProps {
  theme: 'dark' | 'light';
}

const DARK_WALLPAPER = '/src/assets/images/midnight_glass_backdrop_1797758971935.jpg';
const LIGHT_WALLPAPER = '/src/assets/images/pearl_glass_backdrop_1797758972774.jpg';

export const GlassBackdrop: React.FC<GlassBackdropProps> = ({ theme }) => {
  const isDark = theme === 'dark';

  return (
    <div
      className={`fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none ${
        isDark ? 'bg-[#060711]' : 'bg-[#f4f6fb]'
      }`}
      aria-hidden="true"
    >
      {/* Fallback luminous gradient beneath wallpaper */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          isDark
            ? 'bg-[radial-gradient(ellipse_at_20%_20%,#1e1b4b_0%,#090a14_55%,#05050b_100%)]'
            : 'bg-[radial-gradient(ellipse_at_20%_20%,#e0f2fe_0%,#fdf2f8_48%,#fffbeb_100%)]'
        }`}
      />

      {/* High-res liquid silk wallpaper */}
      <img
        src={isDark ? DARK_WALLPAPER : LIGHT_WALLPAPER}
        alt=""
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover animate-silk-drift transition-opacity duration-500 ${
          isDark ? 'opacity-90' : 'opacity-95'
        }`}
      />

      {/* Soft optical vignette for crisp glass legibility */}
      <div
        className={`absolute inset-0 transition-colors duration-500 ${
          isDark
            ? 'bg-gradient-to-b from-[#070814]/45 via-transparent to-[#05060f]/60'
            : 'bg-gradient-to-b from-white/30 via-transparent to-white/40'
        }`}
      />
    </div>
  );
};
