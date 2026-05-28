import React from 'react';

// ==========================================
// BADGE COMPONENT
// ==========================================
export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'cyan' | 'orange' | 'green' | 'magenta' | 'purple' | 'muted';
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'cyan' }) => {
  const styles = {
    cyan: 'border-cyan-500/30 text-cyan-400 bg-cyan-950/20 shadow-[0_0_8px_rgba(6,182,212,0.15)]',
    orange: 'border-amber-600/30 text-amber-500 bg-amber-950/20 shadow-[0_0_8px_rgba(245,158,11,0.15)]',
    green: 'border-emerald-500/30 text-emerald-400 bg-emerald-950/20 shadow-[0_0_8px_rgba(16,185,129,0.15)]',
    magenta: 'border-rose-500/30 text-rose-400 bg-rose-950/20 shadow-[0_0_8px_rgba(244,63,94,0.15)]',
    purple: 'border-fuchsia-500/30 text-fuchsia-400 bg-fuchsia-950/20 shadow-[0_0_8px_rgba(217,70,239,0.15)]',
    muted: 'border-slate-800 text-slate-400 bg-slate-900/40',
  };

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-mono border uppercase tracking-wider ${styles[variant]}`}>
      <span className="w-1 h-1 rounded-full bg-current mr-1.5 animate-pulse" />
      {children}
    </span>
  );
};

// ==========================================
// BUTTON COMPONENT
// ==========================================
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'cyan' | 'orange' | 'green' | 'muted';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'cyan',
  size = 'md',
  className = '',
  ...props
}) => {
  const base = 'relative overflow-hidden font-mono tracking-wide uppercase transition-all duration-300 rounded border focus:outline-none disabled:opacity-50 active:scale-[0.98]';
  
  const variants = {
    cyan: 'border-cyan-500/40 bg-cyan-950/10 text-cyan-400 hover:bg-cyan-400 hover:text-black hover:shadow-[0_0_15px_rgba(6,182,212,0.4)]',
    orange: 'border-amber-600/40 bg-amber-950/10 text-amber-500 hover:bg-amber-500 hover:text-black hover:shadow-[0_0_15px_rgba(245,158,11,0.4)]',
    green: 'border-emerald-500/40 bg-emerald-950/10 text-emerald-400 hover:bg-emerald-500 hover:text-black hover:shadow-[0_0_15px_rgba(16,185,129,0.4)]',
    muted: 'border-slate-800 bg-slate-950/20 text-slate-400 hover:bg-slate-800 hover:text-slate-100',
  };

  const sizes = {
    sm: 'px-3 py-1 text-xs',
    md: 'px-5 py-2 text-sm',
    lg: 'px-8 py-3 text-base',
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

// ==========================================
// TERMINAL PANEL
// ==========================================
export interface TerminalProps {
  title?: string;
  logs: string[];
  maxHeight?: string;
}

export const Terminal: React.FC<TerminalProps> = ({ title = 'NEXUS SYSTEM TERMINAL', logs, maxHeight = '200px' }) => {
  return (
    <div className="border border-slate-800/80 rounded bg-black/90 font-mono text-xs flex flex-col shadow-inner">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-900 bg-slate-950/60">
        <span className="text-[10px] text-slate-500 uppercase tracking-widest">{title}</span>
        <div className="flex gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-900/60" />
          <span className="w-1.5 h-1.5 rounded-full bg-amber-950/60" />
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-950/60" />
        </div>
      </div>
      <div 
        className="p-3 overflow-y-auto flex flex-col gap-1 text-slate-400 select-all"
        style={{ maxHeight }}
      >
        {logs.map((log, index) => (
          <div key={index} className="flex gap-2">
            <span className="text-cyan-500/60">❯</span>
            <span className="whitespace-pre-wrap">{log}</span>
          </div>
        ))}
        {logs.length === 0 && (
          <span className="text-slate-600 italic">No output logs standard input buffer clean.</span>
        )}
      </div>
    </div>
  );
};
