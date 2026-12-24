package app.one;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static final String OPEN = "app.one.OPEN_";
    static final String LAUNCH_ACTION = "launchAction";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(OneNativePlugin.class);
        super.onCreate(savedInstanceState);
        // After a rotation or a restart the same intent comes back; it was already handled then
        if (savedInstanceState == null) handle(getIntent());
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
