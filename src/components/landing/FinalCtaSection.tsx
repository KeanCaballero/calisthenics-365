import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, CheckCircle2 } from 'lucide-react';
import { MagneticAction } from './MagneticAction';

interface FinalCtaSectionProps {
  isSignedIn: boolean;
  onTryGuest: () => void;
}

/**
 * Section 8 — Final Call To Action
 * Full-bleed electric-lime mountain summit dawn (/images/landing/cta-summit-lime.jpg)
 * with lone athlete silhouette, magnetic electric-lime primary CTA, and editorial footer.
 */
export const FinalCtaSection: React.FC<FinalCtaSectionProps> = ({
  isSignedIn,
  onTryGuest,
}) => {
  return (
    <>
      <section
        id="start"
        className="relative scroll-mt-20 min-h-[540px] sm:min-h-[620px] flex items-center overflow-hidden border-t border-white/[0.08] bg-[#090A0C]"
      >
        <img
          src="/images/landing/cta-summit-lime.jpg"
          alt="Lone calisthenics athlete standing atop a volcanic mountain peak facing glowing electric-lime dawn light"
          loading="lazy"
          className="cta-bg-parallax absolute inset-0 w-full h-full object-cover object-right sm:object-center scale-[1.04]"
        />

        {/* Editorial Left Readability Gradient + Seamless Obsidian Top/Bottom Vignettes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090A0C]/96 via-[#090A0C]/74 to-[#090A0C]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#060709] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#060709] to-transparent"
        />

        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-24 sm:py-32">
          <div className="max-w-xl space-y-6 reveal-block">
            <h2 className="font-ko-display text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-[1.02]">
              Start Your
              <br />
              <span className="text-[#9FE823]">365-Day Journey.</span>
            </h2>

            <p className="text-base sm:text-lg text-[#D1D5DB] leading-relaxed">
              Build a stronger, healthier, and more disciplined you. All it takes is one decision
              — to start today.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              {isSignedIn ? (
                <MagneticAction
                  to="/"
                  className="btn-electric-lime min-h-[54px] rounded-full font-bold text-base px-8"
                >
                  Open Your Dashboard
                  <ArrowRight className="w-4 h-4" />
                </MagneticAction>
              ) : (
                <>
                  <MagneticAction
                    to="/auth?mode=signup"
                    className="btn-electric-lime min-h-[54px] rounded-full font-bold text-base px-8"
                  >
                    Get Started Now
                    <ArrowRight className="w-4 h-4" />
                  </MagneticAction>

                  <button
                    type="button"
                    onClick={onTryGuest}
                    className="pressable min-h-[54px] inline-flex items-center justify-center rounded-full bg-[#121418]/85 hover:bg-[#1E2229] border border-[#262930] hover:border-[#4A4E57] backdrop-blur-md text-white font-semibold text-sm sm:text-base px-6 transition-colors"
                  >
                    Preview Offline Mode
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-[#D1D5DB]">
              {[
                '100% Free PWA',
                'No Equipment Needed',
                '31 Bodyweight Movements',
                'Private Cloud Sync',
              ].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#9FE823]" />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.07] bg-[#060709] py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-[#1C2115] border border-[#9FE823]/45 flex items-center justify-center">
              <Activity className="w-4 h-4 text-[#9FE823]" />
            </span>
            <div>
              <span className="font-ko-display font-extrabold text-base text-white block leading-none">
                CALISTHENICS <span className="text-[#9FE823]">365</span>
              </span>
              <span className="text-xs text-[#A5A5AA]">
                Personal Bodyweight Progression &amp; Voice Coaching PWA
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-[#A5A5AA]">
            <a href="#journey" className="hover:text-white transition-colors">
              The Journey
            </a>
            <a href="#phases" className="hover:text-white transition-colors">
              Training Phases
            </a>
            <a href="#training" className="hover:text-white transition-colors">
              Workouts
            </a>
            <a href="#progress" className="hover:text-white transition-colors">
              Progress
            </a>
            <a href="#fuel" className="hover:text-white transition-colors">
              Fuel
            </a>
            <a href="#showcase" className="hover:text-white transition-colors">
              App Preview
            </a>
            {!isSignedIn && (
              <Link
                to="/auth?mode=signin"
                className="text-[#9FE823] hover:text-[#C4F970] font-semibold transition-colors"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </footer>
    </>
  );
};
