# "Please update" for old iPhone versions

App Store versions 1.0.1 to 1.0.4 (builds 2 to 13) came out before the app had a
"Please update" screen, so the server's IOS_MIN_BUILD can't stop them. This tiny
app is that screen and nothing else. It is sent over the air to each of those
builds in place of the app they have.

It only uses parts every one of those builds contains (React Native 0.81.5,
Expo 54). Don't import anything else here: a missing native part would crash it.

    node old-iphones/send.js            # build and check, send nothing
    node old-iphones/send.js --send     # send to every build in builds.json

Needs `npm_config_prefix` set the same way as scripts/ota.js.

To undo, republish the update a build had before this one (see `eas update:list --branch production`):

    eas update:republish --group <that update's group id>

Don't roll back to the embedded version: the old builds were made with a server
address that has since changed, and only work with a later update.

Android and iPhone builds 14 and up are never touched: they have other runtimes.
