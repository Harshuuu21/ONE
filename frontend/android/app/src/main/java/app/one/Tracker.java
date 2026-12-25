package app.one;

import android.Manifest;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.util.UUID;

/** Whether automatic tracking is on, and the one way a payment gets from an alert into the queue. */
final class Tracker {
    private static final String PREFS = "one_tracking";
    private static final String API_URL = "apiUrl";
    private static final String INSTALL_ID = "installId";

    private Tracker() {}

    static boolean isEnabled(Context context) {
        return new SecureStore(context).get(SecureStore.CAPTURE_TOKEN) != null;
    }

    static boolean canReadSms(Context context) {
        return ContextCompat.checkSelfPermission(context, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED;
    }

    static boolean canReadNotifications(Context context) {
        return NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.getPackageName());
    }

    static ComponentName listener(Context context) {
        return new ComponentName(context, PaymentNotificationListener.class);
    }

    static void enable(Context context, String token, String apiUrl) {
        new SecureStore(context).set(SecureStore.CAPTURE_TOKEN, token);
        prefs(context).edit().putString(API_URL, apiUrl).apply();
        PaymentUploader.sendNow(context);
        CashWidget.refresh(context);
    }

    static void disable(Context context) {
        new SecureStore(context).set(SecureStore.CAPTURE_TOKEN, null);
        new PaymentQueue(context).clear();
        CashWidget.refresh(context);
    }

    static String apiUrl(Context context) {
        return prefs(context).getString(API_URL, null);
    }

    /** A random name for this install. It is not tied to the phone or to its owner. */
    static String installId(Context context) {
        String known = prefs(context).getString(INSTALL_ID, null);
        if (known != null) return known;
        String created = UUID.randomUUID().toString();
        prefs(context).edit().putString(INSTALL_ID, created).apply();
        return created;
    }

    static String phoneName(Context context) {
        String name = Settings.Global.getString(context.getContentResolver(), Settings.Global.DEVICE_NAME);
        String shown = name == null || name.trim().isEmpty() ? android.os.Build.MODEL : name.trim();
        return shown.length() > 80 ? shown.substring(0, 80) : shown;
    }

    static void record(Context context, Payment payment) {
        if (!isEnabled(context)) return;
        new PaymentQueue(context).add(payment);
        PaymentUploader.sendNow(context);
    }

    /** Opening the app sends what is still waiting at once. */
    static void sendWaiting(Context context) {
        if (isEnabled(context) && new PaymentQueue(context).size() > 0) PaymentUploader.sendNow(context);
    }

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
}
