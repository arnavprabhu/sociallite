#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');

const targetFile = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native-webview',
  'apple',
  'RNCWebViewImpl.m',
);

if (!fs.existsSync(targetFile)) {
  process.exit(0);
}

let source = fs.readFileSync(targetFile, 'utf8');
if (source.includes('sociallitePopupWebView')) {
  process.exit(0);
}

const propAnchor = '@property (nonatomic, strong) WKUserScript *atEndScript;';
const propReplacement = `${propAnchor}
#if !TARGET_OS_OSX
@property (nonatomic, strong) WKWebView *sociallitePopupWebView;
@property (nonatomic, strong) UIView *sociallitePopupContainer;
#endif`;

if (!source.includes(propAnchor)) {
  console.warn('[patch-webview-popups] Property anchor not found in RNCWebViewImpl.m');
  process.exit(0);
}
source = source.replace(propAnchor, propReplacement);

const createAnchor = `- (WKWebView *)webView:(WKWebView *)webView createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration forNavigationAction:(WKNavigationAction *)navigationAction windowFeatures:(WKWindowFeatures *)windowFeatures
{
  if (!navigationAction.targetFrame.isMainFrame) {
    NSURL *url = navigationAction.request.URL;

    if (_onOpenWindow) {
      NSMutableDictionary<NSString *, id> *event = [self baseEvent];
      [event addEntriesFromDictionary: @{@"targetUrl": url.absoluteString}];
      _onOpenWindow(event);
    } else {
      [webView loadRequest:navigationAction.request];
    }
  }
  return nil;
}`;

const createReplacement = `#if !TARGET_OS_OSX
- (void)socialliteClosePopup
{
  if (self.sociallitePopupWebView) {
    self.sociallitePopupWebView.UIDelegate = nil;
    [self.sociallitePopupWebView stopLoading];
    self.sociallitePopupWebView = nil;
  }
  if (self.sociallitePopupContainer) {
    [self.sociallitePopupContainer removeFromSuperview];
    self.sociallitePopupContainer = nil;
  }
}

- (void)webViewDidClose:(WKWebView *)webView
{
  if (webView == self.sociallitePopupWebView) {
    [self socialliteClosePopup];
  }
}
#endif

- (WKWebView *)webView:(WKWebView *)webView createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration forNavigationAction:(WKNavigationAction *)navigationAction windowFeatures:(WKWindowFeatures *)windowFeatures
{
  if (!navigationAction.targetFrame.isMainFrame) {
    NSURL *url = navigationAction.request.URL;

    if (_onOpenWindow) {
      NSMutableDictionary<NSString *, id> *event = [self baseEvent];
      [event addEntriesFromDictionary: @{@"targetUrl": url.absoluteString}];
      _onOpenWindow(event);
      return nil;
    }

#if !TARGET_OS_OSX
    NSString *urlString = url.absoluteString ?: @"";
    BOOL isOAuthPopup = (navigationAction.targetFrame == nil) && (
      [urlString rangeOfString:@"accounts.google.com" options:NSCaseInsensitiveSearch].location != NSNotFound ||
      [urlString rangeOfString:@"appleid.apple.com" options:NSCaseInsensitiveSearch].location != NSNotFound ||
      [urlString rangeOfString:@"oauth" options:NSCaseInsensitiveSearch].location != NSNotFound ||
      [urlString rangeOfString:@"ux_mode=popup" options:NSCaseInsensitiveSearch].location != NSNotFound ||
      [urlString rangeOfString:@"/gsi/" options:NSCaseInsensitiveSearch].location != NSNotFound ||
      urlString.length == 0 ||
      [urlString isEqualToString:@"about:blank"]
    );
    if (isOAuthPopup) {
      [self socialliteClosePopup];

      UIView *container = [[UIView alloc] initWithFrame:self.bounds];
      container.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
      container.backgroundColor = [UIColor systemBackgroundColor];

      CGFloat barHeight = 44.0;
      UIView *bar = [[UIView alloc] initWithFrame:CGRectMake(0, 0, self.bounds.size.width, barHeight)];
      bar.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleBottomMargin;
      bar.backgroundColor = [UIColor secondarySystemBackgroundColor];

      UIButton *closeButton = [UIButton buttonWithType:UIButtonTypeSystem];
      [closeButton setTitle:@"Cancel" forState:UIControlStateNormal];
      closeButton.frame = CGRectMake(12, 0, 72, barHeight);
      closeButton.contentHorizontalAlignment = UIControlContentHorizontalAlignmentLeft;
      [closeButton addTarget:self action:@selector(socialliteClosePopup) forControlEvents:UIControlEventTouchUpInside];
      [bar addSubview:closeButton];

      WKWebView *popup = [[WKWebView alloc] initWithFrame:CGRectMake(0, barHeight, self.bounds.size.width, self.bounds.size.height - barHeight) configuration:configuration];
      popup.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
      popup.customUserAgent = webView.customUserAgent;
      popup.UIDelegate = self;
      popup.backgroundColor = [UIColor systemBackgroundColor];

      [container addSubview:bar];
      [container addSubview:popup];
      [self addSubview:container];

      self.sociallitePopupContainer = container;
      self.sociallitePopupWebView = popup;
      return popup;
    }
#endif

    [webView loadRequest:navigationAction.request];
  }
  return nil;
}`;

if (!source.includes(createAnchor)) {
  console.warn('[patch-webview-popups] createWebViewWithConfiguration anchor not found in RNCWebViewImpl.m');
  process.exit(0);
}
source = source.replace(createAnchor, createReplacement);
fs.writeFileSync(targetFile, source, 'utf8');
console.log('[patch-webview-popups] Patched RNCWebViewImpl.m with native iOS OAuth popup WKWebView support');
