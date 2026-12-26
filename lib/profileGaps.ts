// What someone still has to add to their profile. Signup only asks for a name,
// email and password; everything else is asked for here, once it is useful.
import type { Ionicons } from "@expo/vector-icons";
import type { AuthUser } from "@/api/services/auth";

/** Agency name saved for an agent who works alone. */
export const INDEPENDENT_AGENT = "Independent agent";

export interface ProfileGap {
  id: "phone" | "agency" | "address" | "photo" | "search";
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
  href: "/edit-profile" | "/buyer-preferences";
}

const blank = (v?: string | null) => !v?.trim();

/** A buyer who has not told us what they are looking for yet. */
export function needsSearchPreferences(user: AuthUser | null): boolean {
  return (
    user?.role === "BUYER" &&
    user.buyerProfile !== undefined &&
    blank(user.buyerProfile?.lookingFor) &&
    blank(user.buyerProfile?.preferredLocations)
  );
}

export function profileGaps(user: AuthUser | null): ProfileGap[] {
  if (user?.role !== "BUYER" && user?.role !== "AGENT") return [];
  const agent = user.role === "AGENT";
  const gaps: ProfileGap[] = [];

  if (needsSearchPreferences(user)) {
    gaps.push({
      id: "search",
      icon: "options-outline",
      title: "What you’re looking for",
      detail: "Rent or buy, your areas and budget",
      href: "/buyer-preferences",
    });
  }
  if (blank(user.phone)) {
    gaps.push({
      id: "phone",
      icon: "call-outline",
      title: "Phone number",
      detail: agent ? "Buyers use it to reach you" : "Agents use it to confirm viewings",
      href: "/edit-profile",
    });
  }
  if (agent && user.agentProfile) {
    if (blank(user.agentProfile.agencyName)) {
      gaps.push({
        id: "agency",
        icon: "business-outline",
        title: "Agency name",
        detail: "Shown on every listing. You can also say you work alone",
        href: "/edit-profile",
      });
    }
    if (blank(user.agentProfile.businessAddress)) {
      gaps.push({
        id: "address",
        icon: "location-outline",
        title: "Business address",
        detail: "Where your office is",
        href: "/edit-profile",
      });
    }
  }
  if (blank(user.avatarUrl)) {
    gaps.push({
      id: "photo",
      icon: "camera-outline",
      title: "Profile photo",
      detail: agent ? "So buyers know who they’re meeting" : "So agents know who they’re meeting",
      href: "/edit-profile",
    });
  }
  return gaps;
}
