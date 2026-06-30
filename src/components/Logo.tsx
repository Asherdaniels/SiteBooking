import { Plane } from 'lucide-react';

export function Logo({ className = '', showText = true, light = false }: { className?: string; showText?: boolean; light?: boolean }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div className="relative grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-900 shadow-soft">
        <Plane className="h-5 w-5 text-white -rotate-45" strokeWidth={2.5} />
        <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-gold-500 ring-2 ring-white" />
      </div>
      {showText && (
        <div className="leading-tight">
          <div className={`font-display text-base font-extrabold tracking-tight ${light ? 'text-white' : 'text-brand-950'}`}>
            Sudland
          </div>
          <div className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${light ? 'text-brand-200' : 'text-gold-600'}`}>
            Tour & Airways
          </div>
        </div>
      )}
    </div>
  );
}
