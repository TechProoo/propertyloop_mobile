// Asks the server whether this build of the app is too old to keep using.
//
// It goes by the build number inside the installed app. The version in the Expo
// config won't do: that comes with each over-the-air update, so an old app
// would claim to be the newest one.
//
// If the server can't be reached, or says nothing useful, the app opens. A bad
// connection must never lock anyone out.
import { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import { requireOptionalNativeModule } from "expo";
import axios from "axios";
import api from "@/api/client";

/** How long the launch screen waits for the answer. */
const LAUNCH_BUDGET_MS = 2_500;
/** Coming back to the app asks again, at most this often. */
const ASK_AGAIN_MS = 60 * 60 * 1000;

const IOS = Platform.OS === "ios";
export const STORE = IOS
  ? { name: "the App Store", url: "https://apps.apple.com/app/id6790199019" }
  : { name: "Google Play", url: "https://play.google.com/store/apps/details?id=ng.propertyloop.app" };

/**
 * Android doesn't report its build number, so it comes from the copy of the app
 * config packed inside the install, which over-the-air updates don't replace.
 */
function androidBuild(): number {
  try {
    const { manifest } = requireOptionalNativeModule("ExponentConstants") ?? {};
    const config = typeof manifest === "string" ? JSON.parse(manifest) : manifest;
    return Number(config?.android?.versionCode);
  } catch {
    return NaN;
  }
}

const build = IOS
  ? Number(Constants.platform?.ios?.buildNumber)
  : Platform.OS === "android"
    ? androidBuild()
    : NaN;
// Expo Go carries its own build number, and dev builds shouldn't be stopped.
const checked = !__DEV__ && Number.isInteger(build) && build > 0;

export function useRequiredUpdate(): {
  /** True once the app may be shown. */
  settled: boolean;
  /** True when this build has to be updated from its store. */
  required: boolean;
} {
  const [settled, setSettled] = useState(!checked);
  const [required, setRequired] = useState(false);
  const blocked = useRef(false);
  const askedAt = useRef(0);

  useEffect(() => {
    if (!checked) return;
    let on = true;

    const ask = () => {
      askedAt.current = Date.now();
      return axios
        .get(`${api.defaults.baseURL}/app/minimum-build`, { timeout: 10_000 })
        .then(({ data }) => {
          const min = IOS ? data?.ios : data?.android;
          if (!on || typeof min !== "number") return;
          blocked.current = build < min;
          setRequired(blocked.current);
        })
        .catch(() => {
          /* offline or an older server: leave things as they are */
        });
    };

    const budget = setTimeout(() => setSettled(true), LAUNCH_BUDGET_MS);
    void ask().finally(() => on && setSettled(true));

    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      // Someone who is stopped gets back in as soon as the limit is lowered.
      if (blocked.current || Date.now() - askedAt.current > ASK_AGAIN_MS) void ask();
    });
    return () => {
      on = false;
      clearTimeout(budget);
      sub.remove();
    };
  }, []);

  return { settled, required };
}
