import React from 'react';

/**
 * Shared light aqua map-style background for internal driver portal pages.
 * Uses pointer-events-none and low-opacity SVG vector roads, blocks, and pins
 * so it never interferes with scrolling or interactive elements.
 */
export const PortalMapBackground: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 lg:left-64 top-16 z-0 overflow-hidden bg-gradient-to-br from-[#E6F7F8] via-[#DFF3F2] to-[#D4EEEC]"
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full opacity-55"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Subtle City Block Outlines */}
        <g stroke="#B8E3DF" strokeWidth="1.2" fill="#FFFFFF" fillOpacity="0.22">
          <rect x="70" y="60" width="150" height="105" rx="8" />
          <rect x="245" y="45" width="180" height="115" rx="8" />
          <rect x="460" y="30" width="140" height="90" rx="8" />
          <rect x="90" y="210" width="130" height="140" rx="8" />
          <rect x="255" y="205" width="165" height="115" rx="8" />
          <rect x="1150" y="240" width="190" height="130" rx="8" />
          <rect x="1180" y="410" width="165" height="145" rx="8" />
          <rect x="940" y="680" width="210" height="130" rx="8" />
          <rect x="180" y="690" width="195" height="125" rx="8" />
          <rect x="430" y="720" width="175" height="110" rx="8" />
        </g>

        {/* Secondary Local Roads */}
        <g stroke="#A8DDD8" strokeWidth="5" fill="none" strokeLinecap="round">
          <path d="M -40 190 Q 260 170 540 240 T 1120 190" />
          <path d="M 380 -30 Q 430 220 340 520 T 290 940" />
          <path d="M 860 -40 Q 820 260 980 540 T 1060 940" />
          <path d="M -40 560 Q 320 510 680 620 T 1480 530" />
        </g>

        {/* Main Curved Highway & Interchange Ribbon */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Outer Highway Casing */}
          <path
            d="M 520 -40 C 570 150, 740 210, 960 225 C 1180 240, 1340 300, 1500 410"
            stroke="#87CFC8"
            strokeWidth="26"
            strokeOpacity="0.48"
          />
          <path
            d="M 520 -40 C 570 150, 740 210, 960 225 C 1180 240, 1340 300, 1500 410"
            stroke="#E9F8F7"
            strokeWidth="16"
            strokeOpacity="0.65"
          />
          {/* Dashed Route Centerline */}
          <path
            d="M 520 -40 C 570 150, 740 210, 960 225 C 1180 240, 1340 300, 1500 410"
            stroke="#4AA89F"
            strokeWidth="2.5"
            strokeDasharray="10 10"
            strokeOpacity="0.55"
          />

          {/* Secondary Curved Interchange */}
          <path
            d="M 180 940 C 310 660, 520 420, 760 230 C 920 105, 1080 35, 1260 -30"
            stroke="#87CFC8"
            strokeWidth="22"
            strokeOpacity="0.42"
          />
          <path
            d="M 180 940 C 310 660, 520 420, 760 230 C 920 105, 1080 35, 1260 -30"
            stroke="#E9F8F7"
            strokeWidth="13"
            strokeOpacity="0.6"
          />
        </g>

        {/* Subtle Location Pin Markers */}
        {[
          { x: 655, y: 92, scale: 0.9 },
          { x: 1205, y: 125, scale: 1.05 },
          { x: 1095, y: 315, scale: 0.85 },
          { x: 165, y: 420, scale: 0.8 },
          { x: 1290, y: 740, scale: 0.95 },
        ].map((pin, idx) => (
          <g
            key={idx}
            transform={`translate(${pin.x}, ${pin.y}) scale(${pin.scale})`}
            opacity="0.45"
          >
            <path
              d="M0 -24 C-10 -24 -18 -16 -18 -6 C-18 8 0 24 0 24 C0 24 18 8 18 -6 C18 -16 10 -24 0 -24 Z"
              fill="#6ABFB7"
            />
            <circle cx="0" cy="-7" r="6" fill="#E6F7F8" />
          </g>
        ))}
      </svg>
    </div>
  );
};
