# SocialLite

SocialLite is an Expo + React Native + TypeScript app for using social mobile websites with the endless/discovery parts removed. It opens the real mobile site in a full-screen WebView, filters it at document start, and keeps login on the real site. No social-media username, password, or token is read or stored by SocialLite; login and session cookies remain with the real site/WebView.

## Run

```sh
npm install
npx expo start
```

Scan the QR code with Expo Go on your iPhone, or press `i` for an iOS simulator. For a custom development build (useful if your Expo Go version does not include a native module):

```sh
npx expo run:ios
# or, on a Mac with Android tooling:
npx expo run:android
```

The app uses `react-native-webview`, AsyncStorage, and local SVG brand marks. The WebView is full screen with no URL bar. Two small app-level floating buttons provide back and settings access.

## Why Expo rather than separate SwiftUI/WKWebView apps?

Expo gives one implementation for iOS and Android, including the same settings store, injection engine, route policy, and UI. SwiftUI + WKWebView would be a good choice for an iOS-only app with deeper native integration, but here it would duplicate most of the work and make cross-platform behavior harder to maintain. The WebView approach still depends on each site's mobile-web implementation; it is not a native-app replacement.

