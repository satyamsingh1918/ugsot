export function BrandLogo({ compact = false, onDark = false }: { compact?: boolean; onDark?: boolean }) {
  if (compact) {
    return (
      <div
        className="w-9 h-9 rounded-lg bg-[#0A0A0A] dark:bg-white border border-[#DC2626] flex items-center justify-center shrink-0 select-none"
        aria-label="UgSOT"
      >
        <span className="font-display font-extrabold text-[15px] tracking-tight leading-none">
          <span className="text-[#DC2626]">u</span>
          <span className="text-white dark:text-[#0A0A0A]">S</span>
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col leading-none select-none">
      <div className="flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="font-display font-extrabold text-xl tracking-tight text-[#DC2626]">upGrad</span>
        <span className={`font-display font-bold text-sm tracking-tight ${onDark ? 'text-white' : 'text-[#0A0A0A] dark:text-white'}`}>
          School of Technology
        </span>
      </div>
      <div className={`text-[10px] font-mono tracking-wider uppercase mt-0.5 ${onDark ? 'text-neutral-400' : 'text-neutral-500 dark:text-neutral-400'}`}>
        B.E. CSE (AI & ML) · Tumkur &amp; Pune
      </div>
    </div>
  );
}
