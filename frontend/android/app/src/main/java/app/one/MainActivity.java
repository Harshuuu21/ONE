package app.one;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static final String OPEN = "app.one.OPEN_";
    static final String LAUNCH_ACTION = "launchAction";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(OneNativePlugin.class);
        super.onCreate(savedInstanceState);
        keepClearOfBarsAndKeyboard(getBridge().getWebView());
        // After a rotation or a restart the same intent comes back; it was already handled then
        if (savedInstanceState == null) handle(getIntent());
    }

    /**
     * From Android 15 an app fills the whole screen, and the keyboard covers it instead of making it
     * smaller. Capacitor leaves room for the bars only, so typing would happen behind the keyboard.
     */
    private static void keepClearOfBarsAndKeyboard(View screens) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return;
        ViewCompat.setOnApplyWindowInsetsListener(screens, (view, all) -> {
            Insets taken = all.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            ViewGroup.MarginLayoutParams room = (ViewGroup.MarginLayoutParams) view.getLayoutParams();
            room.setMargins(taken.left, taken.top, taken.right, taken.bottom);
            view.setLayoutParams(room);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(screens);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handle(intent);
    }

    private void handle(Intent intent) {
        String action = intent == null ? null : intent.getStringExtra(LAUNCH_ACTION);
        if ("cash".equals(action) || "scan".equals(action)) OneNativePlugin.setLaunchAction(action);
    }
}
