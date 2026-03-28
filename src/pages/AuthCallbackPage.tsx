import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const { handleCallback } = useAuth();
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;

    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");

    if (code) {
      // Clean the code from URL immediately
      window.history.replaceState({}, "", "/auth/callback");

      apiFetch<{ access_token: string }>("/auth/exchange", {
        method: "POST",
        body: JSON.stringify({ code }),
      })
        .then(async (data) => {
          await handleCallback(data.access_token);
          navigate("/dashboard", { replace: true });
        })
        .catch(() => {
          navigate("/login", { replace: true });
        });
    } else {
      navigate("/login", { replace: true });
    }
  }, [navigate, handleCallback]);

  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="animate-pulse text-muted-foreground text-sm">
        Completing sign in...
      </div>
    </div>
  );
}
