import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

const STATS = [
  { value: '1000+', label: 'Students Served' },
  { value: '12',    label: 'Campus Outlets' },
  { value: '5 min', label: 'Avg. Order Time' },
];

export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen bg-white flex">

      {/* ── Left: Promo Panel ─────────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden flex-col justify-between p-14"
        style={{ background: 'linear-gradient(160deg, #B51B10 0%, #E03C31 45%, #e8431a 80%, #ff9f1c 100%)' }}
      >
        {/* Dot texture */}
        <div className="absolute inset-0 opacity-[0.07]" style={{
          backgroundImage: 'radial-gradient(circle, #fff 1.5px, transparent 1.5px)',
          backgroundSize: '26px 26px',
        }} />
        {/* Glow orbs */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-yellow-400 rounded-full opacity-10 blur-3xl -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-rose-900 rounded-full opacity-20 blur-3xl translate-y-1/2 -translate-x-1/2" />

        {/* Floating food decorations */}
        {['🍔', '🥟', '☕', '🍛', '🧃', '🍦'].map((e, i) => (
          <span key={i} className="absolute text-3xl pointer-events-none select-none opacity-10" style={{
            fontSize: `${28 + (i % 3) * 12}px`,
            top: `${8 + (i * 15) % 72}%`,
            left:  i % 2 === 0 ? `${3 + i * 8}%` : undefined,
            right: i % 2 !== 0 ? `${3 + i * 7}%` : undefined,
            transform: `rotate(${i % 2 === 0 ? -18 : 15}deg)`,
          }}>{e}</span>
        ))}

        {/* Logo */}
        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center text-[#E03C31] font-black text-2xl shadow-md group-hover:scale-105 transition-transform duration-300">
              U
            </div>
            <span className="font-extrabold text-3xl tracking-tight text-white">UCampus</span>
          </Link>
        </div>

        {/* Main copy */}
        <div className="relative z-10 text-white max-w-lg">
          <h1 className="font-black leading-tight mb-6" style={{
            fontSize: 'clamp(36px, 4vw, 52px)',
            letterSpacing: '-1px',
            textShadow: '0 2px 12px rgba(0,0,0,.15)',
          }}>
            Your Campus.<br />Your Food.<br />
            <span className="opacity-85">One App.</span>
          </h1>
          <p className="text-lg text-red-100 mb-10 leading-relaxed font-medium">
            Skip the queues. Order from any campus outlet, track in real-time, and pick up exactly when ready.
          </p>

          {/* Stats row */}
          <div className="flex gap-8">
            {STATS.map(({ value, label }) => (
              <div key={label}>
                <p className="text-2xl font-black text-white">{value}</p>
                <p className="text-xs font-bold text-red-200 uppercase tracking-wider mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Feature tags */}
        <div className="relative z-10 flex gap-3 flex-wrap">
          {['🚀 Instant Orders', '💸 Easy Payments', '⏱ Skip Queues', '🍔 12+ Outlets'].map((tag) => (
            <span key={tag} className="px-3 py-1.5 bg-white/15 backdrop-blur-sm border border-white/20 rounded-full text-xs font-bold text-white">
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* ── Right: Form Panel ──────────────────────────────────────── */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center bg-gray-50/80 py-12 px-4 sm:px-8 lg:px-16 relative">
        {/* Back button */}
        <div className="absolute top-6 left-6 z-10">
          <Link
            href="/"
            className="flex items-center gap-1.5 px-4 py-2 bg-white/90 backdrop-blur-md rounded-full shadow-sm text-sm font-bold text-gray-600 hover:text-[#E03C31] hover:shadow-md transition-all border border-gray-100"
          >
            <ArrowLeft size={15} /> Home
          </Link>
        </div>

        <div className="w-full max-w-md mx-auto">
          {children}
        </div>
      </div>
    </div>
  );
}