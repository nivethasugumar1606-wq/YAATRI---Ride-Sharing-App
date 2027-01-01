import React, { useEffect, useState } from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: number | string;
  prefix?: string;
  suffix?: string;
  icon: LucideIcon;
  sublabel?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  prefix = '',
  suffix = '',
  icon: Icon,
  sublabel,
}) => {
  const numericTarget = typeof value === 'number' ? value : parseFloat(value);
  const isNumeric = !isNaN(numericTarget) && typeof value === 'number';
  const [display, setDisplay] = useState<number>(0);

  useEffect(() => {
    if (!isNumeric) return;
    let frame = 0;
    const totalFrames = 18;
    const timer = setInterval(() => {
      frame += 1;
      const progress = frame / totalFrames;
      const next = numericTarget * progress;
      setDisplay(Number.isInteger(numericTarget) ? Math.round(next) : Number(next.toFixed(1)));
      if (frame >= totalFrames) clearInterval(timer);
    }, 22);
    return () => clearInterval(timer);
  }, [numericTarget, isNumeric]);

  return (
    <div className="bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm hover:shadow-md transition-shadow animate-subtle-in">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-[#52606D] uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-bold text-[#1F2933] mt-1.5">
            {prefix}
            {isNumeric ? display.toLocaleString('en-IN') : value}
            {suffix}
          </p>
          {sublabel && <p className="text-xs text-[#52606D] mt-1">{sublabel}</p>}
        </div>
        <div className="w-10 h-10 rounded-xl bg-[#E6F7F8] text-[#0D5C63] flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
};
