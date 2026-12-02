package com.thesandeshneupane.multiplayerinmultiverse;

import android.content.pm.ActivityInfo;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private View fullscreenView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;
    private int originalOrientation;
    private int originalSystemUiVisibility;
    private int originalWebViewVisibility;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getBridge().getWebView().setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (fullscreenView != null) {
                    callback.onCustomViewHidden();
                    return;
                }

                ViewGroup decor = (ViewGroup) getWindow().getDecorView();
                WebView webView = getBridge().getWebView();
                originalOrientation = getRequestedOrientation();
                originalSystemUiVisibility = decor.getSystemUiVisibility();
                originalWebViewVisibility = webView.getVisibility();
                fullscreenView = view;
                fullscreenCallback = callback;

                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                webView.setVisibility(View.GONE);
                decor.addView(view, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                ));
                decor.setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                );
            }

            @Override
            public void onHideCustomView() {
                exitCustomView();
            }
        });
    }

    @Override
    public void onDestroy() {
        exitCustomView();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (fullscreenView != null) {
            exitCustomView();
            return;
        }
        super.onBackPressed();
    }

    private void exitCustomView() {
        if (fullscreenView == null) {
            return;
        }

        ViewGroup parent = (ViewGroup) fullscreenView.getParent();
        if (parent != null) {
            parent.removeView(fullscreenView);
        }

        getBridge().getWebView().setVisibility(originalWebViewVisibility);
        getWindow().getDecorView().setSystemUiVisibility(originalSystemUiVisibility);
        setRequestedOrientation(originalOrientation);

        WebChromeClient.CustomViewCallback callback = fullscreenCallback;
        fullscreenView = null;
        fullscreenCallback = null;
        callback.onCustomViewHidden();
    }
}
