package app.one;

import android.app.Notification;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * Hears about payments that banks send no message for, such as UPI Lite. Android shows this service
 * every notification, so the first line of defence is a list: other apps are dropped unread.
 */
public class PaymentNotificationListener extends NotificationListenerService {
    private static final Set<String> PAYMENT_APPS = new HashSet<>(Arrays.asList(
        "com.google.android.apps.nbu.paisa.user", // Google Pay
        "com.phonepe.app",
        "net.one97.paytm",
        "in.org.npci.upiapp", // BHIM
        "in.amazon.mShop.android.shopping",
        "com.dreamplug.androidapp", // CRED
        "com.mobikwik_new",
        "com.freecharge.android",
        "com.naviapp",
        "money.super.payments",
        "com.samsung.android.spay",
        "com.google.android.apps.walletnfcrel",
        "com.snapwork.hdfc",
        "com.hdfcbank.payzapp",
        "com.csam.icici.bank.imobile",
        "com.sbi.lotusintouch",
        "com.sbi.upi",
        "com.axis.mobile",
        "com.msf.kbank.mobile"));

    /** Used only while ONE may not read messages itself, or every bank message would count twice. */
    private static final Set<String> MESSAGE_APPS = new HashSet<>(Arrays.asList(
        "com.google.android.apps.messaging", "com.samsung.android.messaging"));

    private static final long SAME_ALERT_MS = 10 * 60_000;
    private static final int REMEMBERED = 50;

    /** Apps often post one notification several times while it changes. */
    private final Map<String, Long> seen = new LinkedHashMap<String, Long>() {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Long> eldest) {
            return size() > REMEMBERED;
        }
    };

    @Override
    public void onNotificationPosted(StatusBarNotification posted) {
        String app = posted.getPackageName();
        boolean isMessage = MESSAGE_APPS.contains(app);
        if (!isMessage && !PAYMENT_APPS.contains(app)) return;
        Notification notification = posted.getNotification();
        if (posted.isOngoing() || (notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
        if (!Tracker.isEnabled(this) || (isMessage && Tracker.canReadSms(this))) return;

        Bundle extras = notification.extras;
        String title = text(extras, Notification.EXTRA_TITLE);
        if (isMessage) {
            String sender = AlertParser.senderName(title);
            if (sender != null) readMessages(posted, sender, extras);
            return;
        }
        String body = text(extras, Notification.EXTRA_BIG_TEXT);
        if (body.isEmpty()) body = text(extras, Notification.EXTRA_TEXT);
        // The amount is in the title of some apps and in the text of others
        Payment payment = AlertParser.parse("NOTIFICATION", app, title + "\n" + body);
        if (payment == null) payment = AlertParser.parse("NOTIFICATION", app, body);
        record(payment, posted.getKey() + title + body, notification.when);
    }

    /** One notification can hold several messages from the same bank. */
    private void readMessages(StatusBarNotification posted, String sender, Bundle extras) {
        Parcelable[] messages = extras.getParcelableArray(Notification.EXTRA_MESSAGES);
        if (messages == null || messages.length == 0) {
            String body = text(extras, Notification.EXTRA_TEXT);
            record(AlertParser.parse("NOTIFICATION", sender, body), sender + body, posted.getNotification().when);
            return;
        }
        for (Parcelable message : messages) {
            if (!(message instanceof Bundle)) continue;
            String body = text((Bundle) message, "text");
            record(AlertParser.parse("NOTIFICATION", sender, body), sender + body, ((Bundle) message).getLong("time"));
        }
    }

    private void record(Payment payment, String alert, long when) {
        if (payment == null) return;
        long now = System.currentTimeMillis();
        Long before = seen.put(alert, now);
        if (before != null && now - before < SAME_ALERT_MS) return;
        payment.occurredAt = when > 0 && when < now ? when : now;
        payment.eventId = PaymentQueue.eventId(alert, String.valueOf(when));
        Tracker.record(this, payment);
    }

    private static String text(Bundle extras, String key) {
        CharSequence value = extras.getCharSequence(key);
        return value == null ? "" : value.toString().trim();
    }
}
