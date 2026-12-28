// Agents now fill this in on their profile, where it is saved. Kept so an old
// link still lands somewhere useful.
import { Redirect, type Href } from "expo-router";
import { useAuth } from "@/context/auth";

export default function AgentSetupScreen() {
  const { status } = useAuth();
  if (status === "loading") return null;
  return <Redirect href={(status === "authed" ? "/edit-profile" : "/signup?role=AGENT") as Href} />;
}
