// Joining the partner programme happens on the website: the form needs a
// passport photo and a live account-name check, which already work there.
//
// Not on iPhone, though. The website also sells the agent plan, and an iPhone
// app may not lead people to another place to pay (see SELLS_AGENT_PLAN), so
// there the button opens the help page, where they can write to us.
import * as WebBrowser from "expo-web-browser";
import { router, type Href } from "expo-router";
import { SELLS_AGENT_PLAN } from "@/config/features";

export const PARTNER_SIGNUP_ON_SITE = SELLS_AGENT_PLAN;

export function openPartnerSignup() {
  if (!PARTNER_SIGNUP_ON_SITE) {
    router.push("/help" as Href);
    return;
  }
  void WebBrowser.openBrowserAsync("https://propertyloop.ng/realtors/partners", {
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  });
}
