// The runtime is the address of one installed build; send.js sets it.
module.exports = {
  name: "PropertyLoop",
  slug: "propertyloop-mobile",
  owner: "techprooo",
  version: "1.0.4",
  platforms: ["ios"],
  newArchEnabled: true,
  userInterfaceStyle: "automatic",
  scheme: "propertyloopmobile",
  ios: { bundleIdentifier: "ng.propertyloop.app" },
  updates: { url: "https://u.expo.dev/9f9d95ab-7568-41be-ad3a-101f1ca02a0b" },
  runtimeVersion: process.env.OLD_RUNTIME || "not-set",
  extra: { eas: { projectId: "9f9d95ab-7568-41be-ad3a-101f1ca02a0b" } },
};
