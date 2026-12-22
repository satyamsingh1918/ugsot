import { useState } from 'react';

export function CourseBanner({
  image,
  pattern,
  code,
  hasLab,
  locked,
}: {
  image?: string;
  pattern: string;
  code: string;
  hasLab?: boolean;
  locked?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const isPythonImg = image?.includes('course_python_banner');

  return (
    <div className={`relative h-32 w-full overflow-hidden border-b border-neutral-200 dark:border-neutral-800 ${locked ? 'bg-neutral-200 dark:bg-neutral-900' : 'bg-[#0A0A0A]'}`}>
      {image && !imgFailed ? (
        <>
          <img
            src={image}
            alt={code}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
              isPythonImg ? 'grayscale contrast-125 brightness-95' : ''
            } ${locked ? 'opacity-40 grayscale' : ''}`}
          />
          {isPythonImg && (
            <div className="absolute inset-0 bg-gradient-to-tr from-[#DC2626]/25 via-transparent to-black/30 pointer-events-none" />
          )}
        </>
      ) : (
        <svg
          className="w-full h-full"
          viewBox="0 0 400 140"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <rect width="400" height="140" fill={pattern === 'iks' || pattern === 'comm' || pattern === 'math' ? '#FAFAFA' : '#0A0A0A'} />
          {/* Swiss hairline grid */}
          {[40, 80, 120, 160, 200, 240, 280, 320, 360].map((x) => (
            <line
              key={x}
              x1={x}
              y1="0"
              x2={x}
              y2="140"
              stroke={pattern === 'iks' || pattern === 'comm' || pattern === 'math' ? '#E5E5E5' : '#262626'}
              strokeWidth="1"
            />
          ))}
          {[35, 70, 105].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="400"
              y2={y}
              stroke={pattern === 'iks' || pattern === 'comm' || pattern === 'math' ? '#E5E5E5' : '#262626'}
              strokeWidth="1"
            />
          ))}
          {pattern === 'cfp' && (
            <>
              <rect x="44" y="34" width="110" height="72" fill="none" stroke="#FFFFFF" strokeWidth="2" />
              <rect x="130" y="54" width="140" height="52" fill="#DC2626" />
              <line x1="280" y1="34" x2="356" y2="106" stroke="#FFFFFF" strokeWidth="2" />
            </>
          )}
          {pattern === 'iks' && (
            <>
              <circle cx="200" cy="70" r="46" fill="none" stroke="#0A0A0A" strokeWidth="2" />
              <circle cx="200" cy="70" r="26" fill="none" stroke="#DC2626" strokeWidth="2.5" />
              <line x1="120" y1="70" x2="280" y2="70" stroke="#0A0A0A" strokeWidth="1" />
              <line x1="200" y1="12" x2="200" y2="128" stroke="#0A0A0A" strokeWidth="1" />
            </>
          )}
          {pattern === 'econ' && (
            <>
              <path d="M 40 110 Q 150 95, 220 55 T 360 22" fill="none" stroke="#DC2626" strokeWidth="3.5" />
              <path d="M 40 35 L 360 112" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="6 4" />
            </>
          )}
          {pattern === 'oss' && (
            <>
              <line x1="60" y1="70" x2="340" y2="70" stroke="#FFFFFF" strokeWidth="2" />
              <path d="M 120 70 C 150 70, 160 32, 210 32 L 290 32" fill="none" stroke="#DC2626" strokeWidth="3" />
              <circle cx="120" cy="70" r="7" fill="#FFFFFF" />
              <circle cx="210" cy="32" r="7" fill="#DC2626" />
              <circle cx="290" cy="32" r="7" fill="#DC2626" />
              <circle cx="300" cy="70" r="7" fill="#FFFFFF" />
            </>
          )}
          {pattern === 'startup' && (
            <>
              <polygon points="100,115 200,25 300,115" fill="none" stroke="#FFFFFF" strokeWidth="2" />
              <rect x="176" y="72" width="48" height="43" fill="#DC2626" />
            </>
          )}
          {pattern === 'comm' && (
            <>
              <rect x="48" y="34" width="180" height="16" fill="#0A0A0A" />
              <rect x="48" y="60" width="260" height="10" fill="#DC2626" />
              <rect x="48" y="82" width="140" height="10" fill="#A3A3A3" />
              <rect x="48" y="102" width="210" height="10" fill="#0A0A0A" />
            </>
          )}
          {pattern === 'uplift' && (
            <>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <rect
                  key={i}
                  x={60 + i * 48}
                  y={104 - i * 14}
                  width="32"
                  height={22 + i * 14}
                  fill={i >= 4 ? '#DC2626' : '#FFFFFF'}
                />
              ))}
            </>
          )}
          {!['cfp', 'iks', 'econ', 'oss', 'startup', 'comm', 'uplift'].includes(pattern) && (
            <>
              <rect x="52" y="28" width="90" height="84" fill="#DC2626" />
              <rect x="158" y="28" width="190" height="36" fill="none" stroke="#FFFFFF" strokeWidth="2" />
              <rect x="158" y="76" width="120" height="36" fill="#262626" />
            </>
          )}
        </svg>
      )}

      {/* Corner Course Code & LAB Pill */}
      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
        <span className="px-2 py-0.5 rounded bg-[#0A0A0A] text-white font-mono text-[10px] font-semibold tracking-wider border border-white/15">
          {code}
        </span>
        {hasLab && (
          <span className="px-2 py-0.5 rounded-full bg-[#DC2626] text-white font-mono text-[10px] font-bold tracking-wider uppercase">
            LAB
          </span>
        )}
      </div>
      {locked && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/45">
          <span className="px-3 py-1 rounded-full bg-[#0A0A0A] text-white text-[11px] font-bold border border-[#DC2626]">
            Locked Preview · Sem 2
          </span>
        </div>
      )}
    </div>
  );
}
