import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Alert,
  BackHandler,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import WebView, {
  type WebViewMessageEvent,
  type WebViewNavigation,
  type WebViewProps,
} from 'react-native-webview';
import {
  createNavigationGuardState,
  evaluateNavigation,
  type NavigationGuardState,
} from '../navigation';
import { getPalette } from '../theme';
import type {
  PlatformDefinition,
  PlatformSettings,
  WebViewRouteMessage,
  WebViewSettingsMessage,
} from '../types';
import { createInjectionSource } from './injection';

const ANDROID_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

interface WebViewHandle {
  goBack: () => void;
  stopLoading: () => void;
  postMessage: (data: string) => void;
  injectJavaScript: (script: string) => void;
}

const TypedWebView = WebView as unknown as React.ForwardRefExoticComponent<
  WebViewProps & React.RefAttributes<WebViewHandle>
>;

interface FilteredWebViewProps {
  platform: PlatformDefinition;
  settings: PlatformSettings;
  debugOverlay: boolean;
  dark: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
}

export function FilteredWebView({
  platform,
  settings,
  debugOverlay,
  dark,
  onClose,
  onOpenSettings,
}: FilteredWebViewProps) {
  const palette = getPalette(dark);
  const webviewRef = useRef<WebViewHandle>(null);
  const insets = useSafeAreaInsets();
  const loadedRef = useRef(false);
  const canGoBackRef = useRef(false);
  const navStateRef = useRef<NavigationGuardState>(createNavigationGuardState(platform.url));
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const source = useMemo(() => ({ uri: platform.url }), [platform.url]);

  const injection = useMemo(
    () => createInjectionSource(platform, settings, debugOverlay),
    [platform, settings, debugOverlay],
  );

  const postSettings = useCallback(() => {
    if (!loadedRef.current) return;
    const message: WebViewSettingsMessage = {
      type: 'sociallite:settings',
      settings,
      debugOverlay,
    };
    webviewRef.current?.postMessage(JSON.stringify(message));
  }, [debugOverlay, settings]);

  useEffect(() => {
    postSettings();
  }, [postSettings]);

  const handleLoad = useCallback((event: NativeSyntheticEvent<WebViewNavigation>) => {
    loadedRef.current = true;
    const { url, canGoBack } = event.nativeEvent;
    canGoBackRef.current = canGoBack;
    if (url && url !== 'about:blank') {
      const decision = evaluateNavigation(platform, url, navStateRef.current, settingsRef.current, true);
      if (!decision.blocked) {
        navStateRef.current = decision.nextState;
      }
    }
    postSettings();
  }, [platform, postSettings]);

  const handleShouldStartLoad = useCallback((request: { url: string }) => {
    const decision = evaluateNavigation(
      platform,
      request.url,
      navStateRef.current,
      settingsRef.current,
      false,
    );
    if (!decision.blocked) {
      navStateRef.current = decision.nextState;
      return true;
    }
    return false;
  }, [platform]);

  const handleNavigationStateChange = useCallback((event: WebViewNavigation) => {
    canGoBackRef.current = event.canGoBack;
    const url = event.url;
    if (!url || url === 'about:blank') return;

    const decision = evaluateNavigation(
      platform,
      url,
      navStateRef.current,
      settingsRef.current,
      true,
    );
    if (decision.blocked) {
      webviewRef.current?.stopLoading();
      webviewRef.current?.injectJavaScript(
        `window.location.replace(${JSON.stringify(decision.fallbackUrl)}); true;`,
      );
      return;
    }
    navStateRef.current = decision.nextState;
  }, [platform]);

  const handleOpenWindow = useCallback((event: NativeSyntheticEvent<{ targetUrl: string }>) => {
    const targetUrl = event.nativeEvent.targetUrl;
    if (!targetUrl) return;
    if (/accounts\.google\.com|ux_mode=popup|appleid\.apple\.com\/auth\//i.test(targetUrl)) {
      Alert.alert(
        'Use Email or Username Sign-In',
        `Popup sign-in (like Continue with Google) requires a browser popup window that embedded WebViews don't support. Sign in with your email/username and password on ${platform.name} instead.`,
      );
      return;
    }
    const decision = evaluateNavigation(
      platform,
      targetUrl,
      navStateRef.current,
      settingsRef.current,
      false,
    );
    if (!decision.blocked) {
      navStateRef.current = decision.nextState;
      webviewRef.current?.injectJavaScript(
        `window.location.assign(${JSON.stringify(targetUrl)}); true;`,
      );
    }
  }, [platform]);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as Partial<WebViewRouteMessage>;
      if (message.type !== 'sociallite:route' || typeof message.url !== 'string') return;
      const decision = evaluateNavigation(
        platform,
        message.url,
        navStateRef.current,
        settingsRef.current,
        true,
      );
      if (!decision.blocked) {
        navStateRef.current = decision.nextState;
      }
    } catch {
      // Other site messages are not SocialLite protocol messages.
    }
  }, [platform]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBackRef.current) {
        webviewRef.current?.goBack();
      } else {
        onClose();
      }
      return true;
    });
    return () => subscription.remove();
  }, [onClose]);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: palette.background,
            borderBottomColor: palette.separator,
          },
        ]}
      >
        <Pressable
          accessibilityLabel="Back to platforms"
          accessibilityRole="button"
          onPress={onClose}
          hitSlop={8}
          style={styles.topBarButton}
        >
          <Ionicons name="chevron-back" size={22} color={palette.text} />
        </Pressable>
        <Text style={[styles.topBarTitle, { color: palette.secondaryText }]}>{platform.name}</Text>
        <Pressable
          accessibilityLabel={`${platform.name} settings`}
          accessibilityRole="button"
          onPress={onOpenSettings}
          hitSlop={8}
          style={styles.topBarButton}
        >
          <Ionicons name="settings-outline" size={20} color={palette.text} />
        </Pressable>
      </View>
      <TypedWebView
        ref={webviewRef}
        source={source}
        userAgent={Platform.OS === 'android' ? ANDROID_USER_AGENT : platform.userAgent}
        style={[styles.webview, { backgroundColor: palette.background }]}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        cacheEnabled
        incognito={false}
        originWhitelist={['*']}
        setSupportMultipleWindows={false}
        allowsInlineMediaPlayback
        injectedJavaScriptBeforeContentLoaded={injection}
        javaScriptCanOpenWindowsAutomatically
        webviewDebuggingEnabled={__DEV__}
        onLoad={handleLoad}
        onMessage={handleMessage}
        onNavigationStateChange={handleNavigationStateChange}
        onOpenWindow={Platform.OS === 'android' ? handleOpenWindow : undefined}
        onShouldStartLoadWithRequest={handleShouldStartLoad}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  webview: {
    flex: 1,
  },
});
