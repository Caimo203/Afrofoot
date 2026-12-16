import React, { useEffect, useId, useState } from 'react';
import { TeamProfile } from '../../types/broadcast';

interface TeamEmblemProps {
  team: TeamProfile;
  size?: number;
  className?: string;
}

export const TeamEmblem: React.FC<TeamEmblemProps> = ({
  team,
  size = 40,
  className = '',
}) => {
  const uniqueId = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);

  const normalizedLogoUrl =
    typeof team.logoUrl === 'string' && /^https?:\/\//i.test(team.logoUrl.trim())
      ? team.logoUrl.trim().replace(/^http:\/\//i, 'https://')
      : '';

  useEffect(() => {
    setImgFailed(false);
  }, [normalizedLogoUrl]);

  if (normalizedLogoUrl && !imgFailed) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden rounded-full bg-white/95 ring-2 ring-[#F59E0B]/70 shadow-md flex items-center justify-center ${className}`}
        style={{ width: size, height: size, minWidth: size, minHeight: size }}
      >
        <img
          src={normalizedLogoUrl}
          alt={team.name}
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          onError={() => setImgFailed(true)}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth === 0) {
              setImgFailed(true);
            }
          }}
          className="w-full h-full object-contain p-[3px]"
        />
      </div>
    );
  }

  const colors =
    team.flagColors && team.flagColors.length > 0
      ? team.flagColors
      : [team.primaryColor, team.secondaryColor];
  const style = team.flagStyle || 'club-solid';
  const isClub = team.category === 'clubs' || team.category === 'custom';
  const clipId = `emblem-clip-${uniqueId}`;

  if (isClub) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        className={`shrink-0 drop-shadow-md ${className}`}
        style={{ minWidth: size, minHeight: size }}
        aria-label={team.name}
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M24 3 L42 10 V24 C42 35 33.5 42.5 24 45 C14.5 42.5 6 35 6 24 V10 Z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect
            x="0"
            y="0"
            width="48"
            height="48"
            fill={colors[0] || team.primaryColor}
          />
          {style === 'club-stripes' && (
            <>
              <rect
                x="13"
                y="0"
                width="7"
                height="48"
                fill={colors[1] || team.secondaryColor}
              />
              <rect
                x="28"
                y="0"
                width="7"
                height="48"
                fill={colors[1] || team.secondaryColor}
              />
            </>
          )}
          {style === 'club-sash' && (
            <polygon
              points="0,34 34,0 48,0 48,14 14,48 0,48"
              fill={colors[1] || team.secondaryColor}
              opacity="0.92"
            />
          )}
          <rect
            x="0"
            y="16"
            width="48"
            height="16"
            fill="#0F172A"
            fillOpacity="0.76"
          />
        </g>
        <path
          d="M24 3 L42 10 V24 C42 35 33.5 42.5 24 45 C14.5 42.5 6 35 6 24 V10 Z"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="2.2"
        />
        <text
          x="24"
          y="28.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="12.5"
          fontWeight="900"
          fontFamily="Barlow Condensed, sans-serif"
          letterSpacing="0.5"
        >
          {team.code.slice(0, 3).toUpperCase()}
        </text>
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={`shrink-0 drop-shadow-md ${className}`}
      style={{ minWidth: size, minHeight: size }}
      aria-label={team.name}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="24" cy="24" r="21" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="48" height="48" fill={colors[0]} />
        {style === 'vertical-3' && (
          <>
            <rect x="0" y="0" width="16" height="48" fill={colors[0]} />
            <rect
              x="16"
              y="0"
              width="16"
              height="48"
              fill={colors[1] || '#FFF'}
            />
            <rect
              x="32"
              y="0"
              width="16"
              height="48"
              fill={colors[2] || colors[0]}
            />
          </>
        )}
        {style === 'horizontal-3' && (
          <>
            <rect x="0" y="0" width="48" height="16" fill={colors[0]} />
            <rect
              x="0"
              y="16"
              width="48"
              height="16"
              fill={colors[1] || '#FFF'}
            />
            <rect
              x="0"
              y="32"
              width="48"
              height="16"
              fill={colors[2] || colors[0]}
            />
          </>
        )}
        {style === 'vertical-2' && (
          <>
            <rect x="0" y="0" width="24" height="48" fill={colors[0]} />
            <rect
              x="24"
              y="0"
              width="24"
              height="48"
              fill={colors[1] || '#FFF'}
            />
            {colors[2] && <circle cx="24" cy="24" r="6" fill={colors[2]} />}
          </>
        )}
        {style === 'horizontal-2' && (
          <>
            <rect x="0" y="0" width="48" height="24" fill={colors[0]} />
            <rect
              x="0"
              y="24"
              width="48"
              height="24"
              fill={colors[1] || '#FFF'}
            />
            {colors[2] && (
              <polygon
                points="24,17 26,22 31,22 27,25 28.5,30 24,27 19.5,30 21,25 17,22 22,22"
                fill={colors[2]}
              />
            )}
          </>
        )}
        {style === 'star-center' && (
          <>
            <rect x="0" y="0" width="48" height="48" fill={colors[0]} />
            <polygon
              points="24,13 27,21 35,21 28.5,26 31,34 24,29 17,34 19.5,26 13,21 21,21"
              fill={colors[1] || '#F59E0B'}
            />
          </>
        )}
        {style === 'cross' && (
          <>
            <rect x="0" y="0" width="48" height="48" fill={colors[0]} />
            <rect
              x="20"
              y="6"
              width="8"
              height="36"
              fill={colors[1] || '#FFF'}
            />
            <rect
              x="6"
              y="20"
              width="36"
              height="8"
              fill={colors[1] || '#FFF'}
            />
          </>
        )}
        {style === 'diagonal' && (
          <>
            <rect x="0" y="0" width="48" height="48" fill={colors[0]} />
            <polygon
              points="0,38 38,0 48,0 48,10 10,48 0,48"
              fill={colors[1] || '#F59E0B'}
            />
            {colors[2] && (
              <circle
                cx="24"
                cy="24"
                r="7"
                fill={colors[2]}
                stroke="#FFF"
                strokeWidth="1"
              />
            )}
          </>
        )}
        {/* Subtle broadcast gloss */}
        <ellipse
          cx="24"
          cy="10"
          rx="19"
          ry="8"
          fill="#FFFFFF"
          fillOpacity="0.14"
        />
      </g>
      <circle
        cx="24"
        cy="24"
        r="21"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="2"
      />
    </svg>
  );
};

interface JerseyIconProps {
  primaryColor: string;
  secondaryColor: string;
  textColor: string;
  number: number;
  size?: number;
}

export const JerseyIcon: React.FC<JerseyIconProps> = ({
  primaryColor,
  secondaryColor,
  textColor,
  number,
  size = 38,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      className="drop-shadow-[0_3px_5px_rgba(0,0,0,0.85)] shrink-0"
    >
      {/* Jersey silhouette */}
      <path
        d="M14 6 L18 9 C20 10.5 24 10.5 26 9 L30 6 L40 12 L36 20 L31 18 V38 H13 V18 L8 20 L4 12 Z"
        fill={primaryColor}
        stroke="#0F172A"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Collar & shoulder trim */}
      <path
        d="M14 6 L18 9 C20 10.5 24 10.5 26 9 L30 6"
        fill="none"
        stroke={secondaryColor}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <rect x="13" y="34.5" width="18" height="3.2" fill={secondaryColor} />
      <text
        x="22"
        y="27"
        textAnchor="middle"
        fill={textColor}
        fontSize="13.5"
        fontWeight="900"
        fontFamily="Barlow Condensed, sans-serif"
      >
        {number}
      </text>
    </svg>
  );
};
