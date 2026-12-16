import React from 'react';
import { CustomCard } from '../../types/broadcast';

interface CustomCardItemProps {
  card: CustomCard;
}

const ACCENT_STYLES: Record<
  CustomCard['accent'],
  { bg: string; border: string; title: string }
> = {
  gold: {
    bg: 'bg-[#0F172A]/95',
    border: 'border-[#F59E0B]',
    title: 'text-[#F59E0B]',
  },
  emerald: {
    bg: 'bg-[#064E3B]/95',
    border: 'border-emerald-400/70',
    title: 'text-[#FDE68A]',
  },
  red: {
    bg: 'bg-[#7F1D1D]/95',
    border: 'border-[#DC2626]',
    title: 'text-white',
  },
  carbon: {
    bg: 'bg-[#0F172A]/95',
    border: 'border-white/25',
    title: 'text-white',
  },
};

export const CustomCardItem: React.FC<CustomCardItemProps> = ({ card }) => {
  const theme = ACCENT_STYLES[card.accent] || ACCENT_STYLES.gold;
  return (
    <div
      className={`select-none max-w-[320px] overflow-hidden pattern-bogolan border ${theme.bg} ${theme.border} broadcast-card-shadow`}
      style={{ borderRadius: 'var(--bf-radius, 8px)' }}
    >
      <div className="h-[3px] w-full kente-ribbon" />
      <div className="px-4 py-2.5">
        {card.title && (
          <div
            className={`font-broadcast text-lg font-black uppercase tracking-wide leading-tight broadcast-shadow ${theme.title}`}
          >
            {card.title}
          </div>
        )}
        {card.body && (
          <div className="mt-0.5 text-xs font-semibold text-slate-100 leading-snug">
            {card.body}
          </div>
        )}
      </div>
    </div>
  );
};
