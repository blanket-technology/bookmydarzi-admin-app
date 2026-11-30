import { isRunningInExpoGo } from 'expo';

// Remote push (Android specifically) was removed from Expo Go in SDK 53+ -
// expo-notifications throws (synchronously, during module evaluation, not
// just at an API call - see module docstring below) when running inside
// the Expo Go client rather than a development build. Any screen/hook
// that touches expo-notifications should check this first and skip/
// dynamic-import instead of statically importing the module.
//
// Bug fix: this used to check Constants.executionEnvironment ===
// ExecutionEnvironment.StoreClient, which the comment here already warned
// was "observed unreliable depending on how the dev server is launched" -
// confirmed in practice: on at least one real device/session it evaluated
// false while actually running inside Expo Go, so every one of this
// app's dynamic `import('expo-notifications')` call sites (guarded by
// this exact flag) went ahead and ran anyway. expo-notifications/build/
// index.js re-exports topicSubscription.js at module TOP LEVEL, which
// calls requireNativeModule('ExpoTopicSubscriptionModule') unconditionally
// during module evaluation - a native module Expo Go's generic client
// never bundles - so the import() crashed with "Cannot find native module
// 'ExpoTopicSubscriptionModule'" before any .then()/.catch() around the
// call ever got a chance to run (the throw happens during module
// evaluation, not as a promise rejection the .catch() could observe).
//
// isRunningInExpoGo() (from the `expo` package itself, also what
// expo-notifications' own internal Expo-Go warning uses) detects this via
// a dedicated native "ExpoGo" module that is ONLY ever present inside the
// actual Expo Go client - present/absent is a hard native-module fact,
// not a JS-side manifest field that can be computed differently depending
// on how the dev server was launched.
export const isExpoGo = isRunningInExpoGo();
