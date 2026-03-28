import { useState, useRef, useMemo } from "react";
import { Link, useNavigate, useLocation } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { apiErrorDetail } from "@/lib/api";
import { VUMeter, type VUMeterHandle } from "@/components/VUMeter";
import ASCIIText from "@/components/ASCIIText";

type Phase = "idle" | "collapsing" | "recording";

const BAR_COUNT = 14;

export function LoginPage() {
  const { login, loginWithPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? "/dashboard";

  const [phase, setPhase] = useState<Phase>("idle");
  const vuMeterRef = useRef<VUMeterHandle>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  const barHeights = useMemo(
    () => Array.from({ length: BAR_COUNT }, () => 10 + Math.random() * 14),
    []
  );

  async function handleGoogleSignIn() {
    if (phase !== "idle") return;
    setPhase("collapsing");

    setTimeout(async () => {
      setPhase("recording");
      try {
        await login();
      } catch {
        setPhase("idle");
      }
    }, 400);
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setPasswordSubmitting(true);
    try {
      await loginWithPassword(email.trim().toLowerCase(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setFormError(apiErrorDetail(err, "Sign in failed"));
    } finally {
      setPasswordSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-background">
      <div className="relative z-10 flex flex-col items-center pt-[10vh] sm:pt-[14vh]">
        <div className="animate-fade-up flex items-center gap-0">
          <span
            style={{
              fontSize: "clamp(56px, 8vw, 110px)",
              fontWeight: 600,
              lineHeight: 1,
              color: "var(--foreground)",
              letterSpacing: "-0.04em",
            }}
          >
            Your
          </span>
          <div
            className="animate-fade-in delay-100 overflow-hidden"
            style={{
              width: "clamp(180px, 28vw, 360px)",
              height: "clamp(46px, 6.5vw, 90px)",
            }}
          >
            <ASCIIText
              text="inbox"
              enableWaves={false}
              asciiFontSize={1}
              textFontSize={400}
              planeBaseHeight={24}
            />
          </div>
        </div>

        <span
          className="animate-fade-up delay-200"
          style={{
            fontSize: "clamp(56px, 8vw, 110px)",
            fontWeight: 600,
            lineHeight: 0.95,
            color: "var(--foreground)",
            letterSpacing: "-0.04em",
            marginTop: "4px",
          }}
        >
          out loud.
        </span>

        <div className="animate-fade-up delay-300 mt-10 w-full max-w-sm px-4">
          <form onSubmit={(e) => void handlePasswordSubmit(e)} className="flex flex-col gap-3">
            {formError ? (
              <p className="text-destructive text-center text-sm" role="alert">
                {formError}
              </p>
            ) : null}
            <div className="flex flex-col gap-1">
              <label htmlFor="login-email" className="text-foreground sr-only">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-lg border border-border/50 bg-background/80 px-3 py-2.5 text-sm text-foreground backdrop-blur-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-ring"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="login-password" className="text-foreground sr-only">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="rounded-lg border border-border/50 bg-background/80 px-3 py-2.5 text-sm text-foreground backdrop-blur-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-ring"
              />
            </div>
            <button
              type="submit"
              disabled={passwordSubmitting}
              className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-10 items-center justify-center rounded-lg text-sm font-medium transition-colors disabled:opacity-60"
            >
              {passwordSubmitting ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="text-muted-foreground mt-4 text-center text-sm">
            New here?{" "}
            <Link
              to="/register"
              state={location.state}
              className="text-foreground font-medium underline-offset-4 hover:underline"
            >
              Create an account
            </Link>
          </p>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="border-border/50 w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="text-muted-foreground bg-background px-2">or</span>
            </div>
          </div>

          <div className="flex h-16 flex-col items-center justify-center">
            {phase === "recording" ? (
              <div className="flex flex-col items-center gap-3 animate-fade-in">
                <div className="flex items-center gap-3">
                  <span className="rec-dot" />
                  <div className="flex items-end gap-[3px]">
                    {barHeights.map((h, i) => (
                      <span
                        key={i}
                        className="rec-bar"
                        style={
                          {
                            "--max-h": `${h}px`,
                            animationDelay: `${i * 70}ms`,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                  </div>
                </div>
                <span className="cta-loading">Connecting...</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                disabled={phase !== "idle"}
                className={`cta-group ${phase === "collapsing" ? "cta-collapsing" : ""}`}
                style={{
                  background: "none",
                  border: "none",
                  cursor: phase === "idle" ? "pointer" : "default",
                  padding: "8px 0",
                }}
              >
                <span className="flex items-center">
                  <span className="cta-text">Continue with Google</span>
                  <span className="cta-arrow">→</span>
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 h-[38vh] min-h-[200px] animate-fade-in delay-400">
        <VUMeter ref={vuMeterRef} />
      </div>
    </div>
  );
}
