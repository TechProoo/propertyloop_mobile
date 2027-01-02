import { registerRootComponent, requireOptionalNativeModule } from "expo";
import UpdateNow from "./UpdateNow";

// Nothing holds the launch screen open here, but make sure it goes away.
try {
  requireOptionalNativeModule("ExpoSplashScreen")?.hide?.();
} catch {
  /* it hides itself once the screen below is drawn */
}

registerRootComponent(UpdateNow);
