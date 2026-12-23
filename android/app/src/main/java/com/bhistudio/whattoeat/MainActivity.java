package com.bhistudio.whattoeat;

import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.view.View;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

/**
 * Android 15(API 35)+ edge-to-edge 환경에서 WebView가 상태바·내비게이션바·노치 영역과
 * 겹치지 않도록 안전 영역 여백을 네이티브에서 처리한다.
 *
 * - 루트(content) 뷰에 systemBars + displayCutout 여백을 패딩으로 적용하고
 *   WindowInsetsCompat.CONSUMED를 반환해 WebView로 여백이 다시 전달되지 않게 한다.
 *   (웹 CSS의 env(safe-area-inset-*)는 Android WebView에서 0px가 되므로 이중 여백이 생기지 않는다)
 * - 시스템 라이트/다크 모드(Configuration.UI_MODE_NIGHT_MASK)에 맞춰 상태바·내비게이션바
 *   아이콘과 배경색을 자동으로 보정한다.
 *   · 라이트: 배경 #FFFFFF(웹 --bg) + 어두운 아이콘(setAppearanceLightStatusBars(true))
 *   · 다크:   배경 #111214(웹 --bg) + 밝은 아이콘(setAppearanceLightStatusBars(false))
 *   · Manifest의 android:configChanges에 uiMode가 포함되어 있어 시스템 테마가 바뀌면
 *     onConfigurationChanged()가 호출되고 즉시 다시 적용된다.
 */
public class MainActivity extends BridgeActivity {

    /** 다크 테마 배경 (웹 --bg #111214, values-night/colors.xml splash_background 와 동일) */
    private static final int BACKGROUND_DARK = Color.parseColor("#111214");
    /** 라이트 테마 배경 (웹 --bg #FFFFFF, values/colors.xml splash_background 와 동일) */
    private static final int BACKGROUND_LIGHT = Color.parseColor("#FFFFFF");

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applySystemBarStyle();
        applySafeAreaInsets();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // uiMode(라이트/다크)가 바뀌면 상태바·내비게이션바 스타일과 창 배경을 다시 맞춘다.
        applySystemBarStyle();
    }

    private boolean isNightMode() {
        int uiMode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return uiMode == Configuration.UI_MODE_NIGHT_YES;
    }

    private void applySystemBarStyle() {
        boolean night = isNightMode();
        int background = night ? BACKGROUND_DARK : BACKGROUND_LIGHT;

        getWindow().setBackgroundDrawable(new ColorDrawable(background));

        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.setBackgroundColor(background);
        }

        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        // 다크 테마: 상태바·내비게이션바 아이콘을 밝게(false), 라이트 테마: 어둡게(true)
        controller.setAppearanceLightStatusBars(!night);
        controller.setAppearanceLightNavigationBars(!night);
    }

    private void applySafeAreaInsets() {
        final View content = findViewById(android.R.id.content);
        if (content == null) {
            return;
        }

        ViewCompat.setOnApplyWindowInsetsListener(content, (view, windowInsets) -> {
            Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            // 자식(WebView)으로 여백을 다시 전달하지 않아 이중 여백을 방지
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(content);
    }
}
