package app.one;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Rect;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.File;
import java.io.IOException;
import java.lang.ref.WeakReference;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONObject;

/** What the screens can ask the phone to do. The matching types are in `src/lib/native/index.ts`. */
@CapacitorPlugin(name = "OneNative", permissions = @Permission(alias = "sms", strings = Manifest.permission.RECEIVE_SMS))
public class OneNativePlugin extends Plugin {
    private static final String LIGHT_PAGE = "#FBFAF6";
    private static final String DARK_PAGE = "#0D1611";

    private static WeakReference<OneNativePlugin> current = new WeakReference<>(null);
    private static String launchAction;

    @Override
    public void load() {
        current = new WeakReference<>(this);
    }

    @Override
    protected void handleOnResume() {
        Tracker.sendWaiting(getContext());
    }

    static void notifySynced() {
        OneNativePlugin plugin = current.get();
        if (plugin != null) plugin.notifyListeners("synced", new JSObject());
    }

    static void setLaunchAction(String action) {
        launchAction = action;
        OneNativePlugin plugin = current.get();
        if (plugin != null) plugin.notifyListeners("launchAction", new JSObject());
    }

    @PluginMethod
    public void takeLaunchAction(PluginCall call) {
        JSObject result = new JSObject();
        result.put("action", launchAction == null ? JSONObject.NULL : launchAction);
        launchAction = null;
        call.resolve(result);
    }

    /** Colours the bars around the screens like the screens themselves, also when the member picks a theme. */
    @PluginMethod
    public void setTheme(PluginCall call) {
        boolean isDark = Boolean.TRUE.equals(call.getBoolean("isDark", false));
        int colour = Color.parseColor(isDark ? DARK_PAGE : LIGHT_PAGE);
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            window.setBackgroundDrawable(new ColorDrawable(colour));
            window.setStatusBarColor(colour);
            window.setNavigationBarColor(colour);
            WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
            bars.setAppearanceLightStatusBars(!isDark);
            bars.setAppearanceLightNavigationBars(!isDark);
            call.resolve();
        });
    }

    // --- Sign-in ---

    @PluginMethod
    public void getSession(PluginCall call) {
        SecureStore store = new SecureStore(getContext());
        JSObject session = new JSObject();
        session.put("accessToken", store.get(SecureStore.ACCESS_TOKEN));
        session.put("refreshToken", store.get(SecureStore.REFRESH_TOKEN));
        call.resolve(session);
    }

    @PluginMethod
    public void setSession(PluginCall call) {
        String access = call.getString("accessToken");
        String refresh = call.getString("refreshToken");
        if (access == null || refresh == null) {
            call.reject("Both tokens are needed");
            return;
        }
        SecureStore store = new SecureStore(getContext());
        store.set(SecureStore.ACCESS_TOKEN, access);
        store.set(SecureStore.REFRESH_TOKEN, refresh);
        call.resolve();
    }

    @PluginMethod
    public void clearSession(PluginCall call) {
        SecureStore store = new SecureStore(getContext());
        store.set(SecureStore.ACCESS_TOKEN, null);
        store.set(SecureStore.REFRESH_TOKEN, null);
        call.resolve();
    }

    // --- Automatic tracking ---

    @PluginMethod
    public void getPhone(PluginCall call) {
        JSObject phone = new JSObject();
        phone.put("installId", Tracker.installId(getContext()));
        phone.put("name", Tracker.phoneName(getContext()));
        call.resolve(phone);
    }

    @PluginMethod
    public void getTracking(PluginCall call) {
        call.resolve(tracking());
    }

    @PluginMethod
    public void requestSms(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) call.resolve(tracking());
        else requestPermissionForAlias("sms", call, "smsAnswered");
    }

    @PermissionCallback
    private void smsAnswered(PluginCall call) {
        // Android stops asking after two refusals; only its own settings page can change it then
        if (getPermissionState("sms") == PermissionState.DENIED) {
            open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
        }
        call.resolve(tracking());
    }

    @PluginMethod
    public void openNotificationAccess(PluginCall call) {
        Intent list = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Intent own = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, Tracker.listener(getContext()).flattenToString());
            if (own.resolveActivity(getContext().getPackageManager()) != null) list = own;
        }
        open(list);
        call.resolve();
    }

    @PluginMethod
    public void enableTracking(PluginCall call) {
        String token = call.getString("token");
        String apiUrl = call.getString("apiUrl");
        if (token == null || apiUrl == null) {
            call.reject("A token and an address are needed");
            return;
        }
        Tracker.enable(getContext(), token, apiUrl);
        call.resolve(tracking());
    }

    @PluginMethod
    public void disableTracking(PluginCall call) {
        Tracker.disable(getContext());
        call.resolve(tracking());
    }

    /** Handles a made-up bank message exactly like one that just arrived. */
    @PluginMethod
    public void tryMessage(PluginCall call) {
        String sender = call.getString("sender");
        String text = call.getString("text");
        if (sender == null || text == null || !Tracker.isEnabled(getContext())) {
            call.reject("Turn on tracking first");
            return;
        }
        Payment payment = AlertParser.parse("SMS", sender, text);
        if (payment != null) {
            payment.isTest = true;
            payment.occurredAt = System.currentTimeMillis();
            payment.eventId = PaymentQueue.eventId(sender, text, String.valueOf(payment.occurredAt));
            Tracker.record(getContext(), payment);
        }
        JSObject result = new JSObject();
        result.put("wasFound", payment != null);
        call.resolve(result);
    }

    private JSObject tracking() {
        Context context = getContext();
        JSObject state = new JSObject();
        state.put("isEnabled", Tracker.isEnabled(context));
        state.put("canReadSms", Tracker.canReadSms(context));
        state.put("canReadNotifications", Tracker.canReadNotifications(context));
        state.put("waiting", new PaymentQueue(context).size());
        return state;
    }

    private void open(Intent intent) {
        getContext().startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    // --- Receipts ---

    @PluginMethod
    public void readReceipt(PluginCall call) {
        String path = call.getString("path");
        if (path == null) {
            call.reject("No photo was given");
            return;
        }
        Uri photo = path.contains("://") ? Uri.parse(path) : Uri.fromFile(new File(path));
        InputImage image;
        try {
            image = InputImage.fromFilePath(getContext(), photo);
        } catch (IOException e) {
            call.reject("This photo could not be opened");
            return;
        }
        TextRecognizer reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        reader.process(image)
            .addOnSuccessListener(text -> call.resolve(receipt(text)))
            .addOnFailureListener(e -> call.reject("This photo could not be read"))
            .addOnCompleteListener(done -> {
                reader.close();
                deleteOwnCopy(photo);
            });
    }

    private static JSObject receipt(Text text) {
        List<ReceiptParser.Piece> pieces = new ArrayList<>();
        for (Text.TextBlock block : text.getTextBlocks()) {
            for (Text.Line line : block.getLines()) {
                Rect box = line.getBoundingBox();
                if (box != null) pieces.add(new ReceiptParser.Piece(line.getText(), box.left, box.top, box.height()));
            }
        }
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(new Date());
        ReceiptParser.Receipt found = ReceiptParser.parse(ReceiptParser.rows(pieces), today);
        JSObject result = new JSObject();
        result.put("amount", found.amount == null ? JSONObject.NULL : found.amount);
        result.put("merchant", found.merchant == null ? JSONObject.NULL : found.merchant);
        result.put("date", found.date == null ? JSONObject.NULL : found.date);
        return result;
    }

    /** Removes the camera's temporary file. A photo picked from the gallery belongs to the member and stays. */
    private void deleteOwnCopy(Uri photo) {
        if (!"file".equals(photo.getScheme()) || photo.getPath() == null) return;
        File file = new File(photo.getPath());
        try {
            String path = file.getCanonicalPath();
            boolean isOurs = path.startsWith(getContext().getCacheDir().getCanonicalPath() + File.separator)
                || (getContext().getExternalCacheDir() != null
                    && path.startsWith(getContext().getExternalCacheDir().getCanonicalPath() + File.separator));
            if (isOurs) file.delete();
        } catch (IOException e) {
            // Android empties the cache folder by itself
        }
    }
}
