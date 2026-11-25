export type DeviceType = "phone" | "computer";

interface UserAgentData {
  mobile?: boolean;
}

export function detectDeviceType(): DeviceType {
  if (typeof navigator === "undefined") return "computer";
  // UA-CH is the modern (Chromium) signal and cheap; fall back to UA regex.
  const uaData = (navigator as Navigator & { userAgentData?: UserAgentData })
    .userAgentData;
  if (uaData?.mobile === true) return "phone";
  if (uaData?.mobile === false) return "computer";
  return /Mobi|Android|iPhone|iPod/i.test(navigator.userAgent)
    ? "phone"
    : "computer";
}
