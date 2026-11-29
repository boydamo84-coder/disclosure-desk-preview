package org.disclosuredesk.isolatedqa;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;

/** Dedicated disposable emulator harness; never included in the release APK. */
public final class MainActivity extends Activity {
    private static boolean local(Uri u) {
        return "http".equals(u.getScheme()) && "127.0.0.1".equals(u.getHost())
            && u.getPort() == 4174 && u.getUserInfo() == null;
    }
    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView view = new WebView(this);
        WebView.setWebContentsDebuggingEnabled(true);
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.getSettings().setAllowFileAccess(false);
        view.getSettings().setAllowContentAccess(false);
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !local(r.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return local(r.getUrl()) ? null : new WebResourceResponse("text/plain", "UTF-8",
                    403, "Forbidden", java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        });
        setContentView(view);
        view.loadUrl("http://127.0.0.1:4174/");
    }
}
