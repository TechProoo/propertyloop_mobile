const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

// Packages, fonts and pictures come from the app one folder up.
const app = path.resolve(__dirname, "..");
const config = getDefaultConfig(__dirname);
config.watchFolders = [path.join(app, "node_modules"), path.join(app, "assets")];
config.resolver.nodeModulesPaths = [path.join(app, "node_modules")];

module.exports = config;
