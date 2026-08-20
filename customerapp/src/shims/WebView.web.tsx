/**
 * Web shim for react-native-webview.
 * Uses a native HTML <iframe> element for web rendering.
 * Mirrors the WebView API surface minimally for compatibility.
 */
import React from 'react';

interface WebViewProps {
  source?: { uri?: string; html?: string };
  style?: any;
  onLoad?: () => void;
  onError?: (event: any) => void;
  [key: string]: any;
}

const WebView: React.FC<WebViewProps> = ({ source, style, onLoad, onError, ...rest }) => {
  const src = source?.uri;
  const srcdoc = source?.html;

  return (
    <iframe
      src={src}
      srcDoc={srcdoc}
      style={{
        border: 'none',
        width: '100%',
        height: '100%',
        ...(style || {}),
      }}
      onLoad={onLoad}
      onError={onError}
      allow="geolocation; camera; microphone"
      referrerPolicy="no-referrer-when-downgrade"
    />
  );
};

WebView.displayName = 'WebView';

export { WebView };
export default WebView;
