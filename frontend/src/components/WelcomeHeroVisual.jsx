/**
 * Studio-lit realistic transparent PET plastic bottle visual with
 * rotating recycling rings, floating leaves, and subtle light particles
 * designed for a warm-white & soft-mint editorial hero section.
 */
export default function WelcomeHeroVisual() {
  return (
    <div className="welcome-visual-stage" aria-hidden="true">
      {/* Soft studio emerald/mint backlight */}
      <div className="welcome-bottle-halo" />

      {/* Subtle ambient particles */}
      <span className="eco-particle eco-particle--1" />
      <span className="eco-particle eco-particle--2" />
      <span className="eco-particle eco-particle--3" />
      <span className="eco-particle eco-particle--4" />
      <span className="eco-particle eco-particle--5" />
      <span className="eco-particle eco-particle--6" />

      {/* Floating botanical leaves */}
      <svg className="floating-leaf floating-leaf--1" viewBox="0 0 36 36" fill="none">
        <path
          d="M6 30C6 16 16 6 30 6C30 20 20 30 6 30Z"
          fill="#16A34A"
          fillOpacity="0.22"
          stroke="#16A34A"
          strokeOpacity="0.5"
          strokeWidth="1.4"
        />
        <path d="M8 28L23 13" stroke="#15803D" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
      <svg className="floating-leaf floating-leaf--2" viewBox="0 0 36 36" fill="none">
        <path
          d="M6 30C6 16 16 6 30 6C30 20 20 30 6 30Z"
          fill="#10B981"
          fillOpacity="0.2"
          stroke="#059669"
          strokeOpacity="0.48"
          strokeWidth="1.4"
        />
        <path d="M8 28L23 13" stroke="#047857" strokeOpacity="0.42" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
      <svg className="floating-leaf floating-leaf--3" viewBox="0 0 36 36" fill="none">
        <path
          d="M6 30C6 16 16 6 30 6C30 20 20 30 6 30Z"
          fill="#22C55E"
          fillOpacity="0.18"
          stroke="#16A34A"
          strokeOpacity="0.42"
          strokeWidth="1.3"
        />
      </svg>

      {/* Outer slowly rotating recycling ring */}
      <svg
        className="recycling-ring recycling-ring--outer"
        viewBox="0 0 360 360"
        fill="none"
      >
        <defs>
          <linearGradient id="lightRingOuter" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#16A34A" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#10B981" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#22C55E" stopOpacity="0.5" />
          </linearGradient>
        </defs>
        <circle
          cx="180"
          cy="180"
          r="164"
          stroke="url(#lightRingOuter)"
          strokeWidth="1.75"
          strokeDasharray="20 12 4 12"
        />
        <path
          d="M180 16 A164 164 0 0 1 322 98"
          stroke="#16A34A"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeOpacity="0.55"
        />
        <path
          d="M322 262 A164 164 0 0 1 180 344"
          stroke="#10B981"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />
        <path
          d="M38 262 A164 164 0 0 1 38 98"
          stroke="#22C55E"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />
      </svg>

      {/* Inner counter-rotating ring */}
      <svg
        className="recycling-ring recycling-ring--inner"
        viewBox="0 0 280 280"
        fill="none"
      >
        <circle
          cx="140"
          cy="140"
          r="122"
          stroke="#16A34A"
          strokeOpacity="0.22"
          strokeWidth="1.5"
          strokeDasharray="6 10"
        />
        <circle
          cx="140"
          cy="140"
          r="102"
          stroke="#10B981"
          strokeOpacity="0.14"
          strokeWidth="1"
        />
      </svg>

      {/* Prominent realistic 3D-lit transparent PET plastic bottle */}
      <div className="floating-bottle-wrap">
        <svg
          className="floating-bottle-svg"
          viewBox="0 0 200 340"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Realistic clear PET body shading for light studio background */}
            <linearGradient id="petBodyLight" x1="42" y1="68" x2="158" y2="305" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.86" />
              <stop offset="28%" stopColor="#D1FAE5" stopOpacity="0.55" />
              <stop offset="58%" stopColor="#A7F3D0" stopOpacity="0.34" />
              <stop offset="85%" stopColor="#6EE7B7" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#ECFDF5" stopOpacity="0.82" />
            </linearGradient>

            {/* Inner translucent depth rim */}
            <linearGradient id="petEdgeShadow" x1="44" y1="100" x2="156" y2="100" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0F766E" stopOpacity="0.24" />
              <stop offset="15%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <stop offset="85%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#047857" stopOpacity="0.26" />
            </linearGradient>

            {/* Studio specular highlight */}
            <linearGradient id="petSpecular" x1="58" y1="78" x2="72" y2="294" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.85" />
            </linearGradient>

            {/* Emerald bottle cap */}
            <linearGradient id="petCapLight" x1="74" y1="18" x2="126" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22C55E" />
              <stop offset="50%" stopColor="#16A34A" />
              <stop offset="100%" stopColor="#14532D" />
            </linearGradient>

            {/* Subtle EcoLoop wrap label */}
            <linearGradient id="petLabelLight" x1="46" y1="162" x2="154" y2="226" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#14532D" stopOpacity="0.92" />
              <stop offset="55%" stopColor="#166534" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#15803D" stopOpacity="0.92" />
            </linearGradient>
          </defs>

          {/* Cap with subtle ridges */}
          <rect x="75" y="18" width="50" height="26" rx="7" fill="url(#petCapLight)" />
          <rect x="81" y="22" width="6" height="18" rx="3" fill="#BBF7D0" fillOpacity="0.55" />
          <rect x="92" y="22" width="3" height="18" rx="1.5" fill="#14532D" fillOpacity="0.35" />
          <rect x="105" y="22" width="3" height="18" rx="1.5" fill="#14532D" fillOpacity="0.35" />
          <rect x="114" y="22" width="3" height="18" rx="1.5" fill="#14532D" fillOpacity="0.35" />

          {/* Bottle collar ring */}
          <rect x="70" y="44" width="60" height="8" rx="4" fill="#16A34A" fillOpacity="0.85" />

          {/* Main PET Bottle Silhouette */}
          <path
            d="M76 52 H124 L126 70 C128 80 150 96 154 116 L155 276 C155 294 142 308 124 308 H76 C58 308 45 294 45 276 L46 116 C50 96 72 80 74 70 Z"
            fill="url(#petBodyLight)"
            stroke="#10B981"
            strokeOpacity="0.45"
            strokeWidth="2"
          />

          {/* Edge depth overlay */}
          <path
            d="M76 52 H124 L126 70 C128 80 150 96 154 116 L155 276 C155 294 142 308 124 308 H76 C58 308 45 294 45 276 L46 116 C50 96 72 80 74 70 Z"
            fill="url(#petEdgeShadow)"
          />

          {/* Molded PET structural contour ribs */}
          <path d="M48 128 Q100 136 152 128" stroke="#047857" strokeOpacity="0.18" strokeWidth="1.6" />
          <path d="M48 142 Q100 150 152 142" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.5" />
          <path d="M47 246 Q100 254 153 246" stroke="#047857" strokeOpacity="0.18" strokeWidth="1.6" />
          <path d="M47 262 Q100 270 153 262" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.5" />

          {/* Crisp EcoLoop Bottle Band */}
          <rect
            x="46"
            y="162"
            width="108"
            height="64"
            rx="4"
            fill="url(#petLabelLight)"
          />
          <rect
            x="46"
            y="162"
            width="108"
            height="3"
            fill="#4ADE80"
            fillOpacity="0.65"
          />
          <circle cx="100" cy="194" r="18" fill="#FFFFFF" fillOpacity="0.14" stroke="#A7F3D0" strokeOpacity="0.65" strokeWidth="1.3" />
          <path
            d="M92 200 C92 189 102 182 110 184 C110 194 103 202 92 200 Z"
            fill="#6EE7B7"
          />
          <path d="M92 200 L104 189" stroke="#14532D" strokeWidth="1.5" strokeLinecap="round" />

          {/* Realistic glass/PET specular reflections */}
          <path
            d="M64 88 C58 102 56 114 56 130 V274 C56 286 61 293 68 296"
            stroke="url(#petSpecular)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M140 112 V276"
            stroke="#FFFFFF"
            strokeOpacity="0.52"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Base caustic light pool */}
          <ellipse cx="100" cy="296" rx="34" ry="5" fill="#10B981" fillOpacity="0.22" />
        </svg>
        <div className="floating-bottle-shadow" />
      </div>
    </div>
  );
}
