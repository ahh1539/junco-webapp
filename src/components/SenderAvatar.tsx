import { useState } from "react";
import { senderHue } from "@/lib/senderHue";
import { getSenderLogoUrl } from "@/lib/senderLogo";

interface SenderAvatarProps {
  email: string;
  displayName?: string | null;
  /** px — controls both width/height and border-radius */
  size?: number;
}

/**
 * Renders a sender logo (from favicon) with automatic fallback to a coloured
 * initial square when no logo is available.
 */
export function SenderAvatar({ email, displayName, size = 36 }: SenderAvatarProps) {
  const logoUrl = getSenderLogoUrl(email);
  const [imgFailed, setImgFailed] = useState(false);

  const hue = senderHue(email);
  const initial = (displayName ?? email).charAt(0).toUpperCase();

  if (logoUrl && !imgFailed) {
    return (
      <img
        src={logoUrl}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-lg object-contain"
        style={{
          width: size,
          height: size,
          backgroundColor: `oklch(0.55 0.08 ${hue} / 0.15)`,
        }}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-lg text-sm font-semibold"
      style={{
        width: size,
        height: size,
        backgroundColor: `oklch(0.55 0.08 ${hue} / 0.15)`,
        color: `oklch(0.72 0.10 ${hue})`,
      }}
    >
      {initial}
    </div>
  );
}
