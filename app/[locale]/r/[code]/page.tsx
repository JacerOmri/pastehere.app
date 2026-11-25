import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { RoomView } from "@/components/room-view";

export const metadata: Metadata = {
  title: "pastehere — Room",
  description: "Secure encrypted room for cross-device clipboard sharing. Copy on one device, paste on another.",
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "pastehere — Room",
    description: "Secure encrypted room for cross-device clipboard sharing. Copy on one device, paste on another.",
    url: SITE_URL,
    siteName: SITE_NAME,
    type: "website",
    images: [DEFAULT_OG_IMAGE],
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "pastehere — Room",
    description: "Secure encrypted room for cross-device clipboard sharing. Copy on one device, paste on another.",
  },
};

interface RoomPageProps {
  params: Promise<{ code: string }>;
}

export default async function RoomPage({ params }: RoomPageProps) {
  const { code } = await params;
  if (!code || code.trim() === "") {
    redirect("/");
  }
  // Keyed so moving between rooms (Join another room) remounts with fresh state
  // instead of carrying the old room's items/devices/subscriptions over.
  return <RoomView key={code} code={code} />;
}
