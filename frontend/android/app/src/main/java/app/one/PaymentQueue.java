package app.one;

import android.content.Context;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Payments waiting to be sent, kept encrypted on the phone so none is lost without a connection. */
final class PaymentQueue {
    private static final int MAX_WAITING = 1000;
    private static final String SEND_AFTER = "sendAfter";
    private static final Object LOCK = new Object();

    private final SecureStore store;

    PaymentQueue(Context context) {
        store = new SecureStore(context);
    }

    void add(Payment payment) {
        synchronized (LOCK) {
            List<JSONObject> items = read();
            for (JSONObject item : items) {
                if (payment.eventId.equals(item.optString("eventId"))) return;
            }
            items.add(toJson(payment));
            write(items.size() > MAX_WAITING ? items.subList(items.size() - MAX_WAITING, items.size()) : items);
        }
    }

    /** The next payments that may be sent now. */
    List<JSONObject> peek(int count) {
        synchronized (LOCK) {
            List<JSONObject> ready = new ArrayList<>();
            for (JSONObject item : read()) {
                if (ready.size() == count) break;
                Object sendAfter = item.remove(SEND_AFTER);
                if (sendAfter == null || ((Number) sendAfter).longValue() <= System.currentTimeMillis()) ready.add(item);
            }
            return ready;
        }
    }

    /** Returns true when at least one of them was still waiting. */
    boolean remove(List<String> eventIds) {
        synchronized (LOCK) {
            Set<String> gone = new HashSet<>(eventIds);
            List<JSONObject> kept = new ArrayList<>();
            List<JSONObject> items = read();
            for (JSONObject item : items) {
                if (!gone.contains(item.optString("eventId"))) kept.add(item);
            }
            write(kept);
            return kept.size() < items.size();
        }
    }

    int size() {
        synchronized (LOCK) {
            return read().size();
        }
    }

    void clear() {
        synchronized (LOCK) {
            store.set(SecureStore.QUEUE, null);
        }
    }

    /** The same alert always gets the same id, so the server can recognise it if it is sent twice. */
    static String eventId(String... parts) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            for (String part : parts) {
                digest.update(part.getBytes(StandardCharsets.UTF_8));
                digest.update((byte) 0);
            }
            StringBuilder hex = new StringBuilder();
            for (byte b : digest.digest()) hex.append(String.format(Locale.ROOT, "%02x", b));
            return hex.substring(0, 40);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private List<JSONObject> read() {
        List<JSONObject> items = new ArrayList<>();
        String stored = store.get(SecureStore.QUEUE);
        if (stored == null) return items;
        try {
            JSONArray array = new JSONArray(stored);
            for (int i = 0; i < array.length(); i++) items.add(array.getJSONObject(i));
        } catch (JSONException e) {
            return new ArrayList<>();
        }
        return items;
    }

    private void write(List<JSONObject> items) {
        store.set(SecureStore.QUEUE, items.isEmpty() ? null : new JSONArray(items).toString());
    }

    private static JSONObject toJson(Payment p) {
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.ROOT);
        iso.setTimeZone(TimeZone.getTimeZone("UTC"));
        try {
            // Putting null leaves the field out, which is what the server expects for "not known"
            return new JSONObject()
                .put("eventId", p.eventId)
                .put("channel", p.channel)
                .put("sender", p.sender)
                .put("direction", p.direction)
                .put("purpose", p.purpose)
                .put("status", p.status)
                .put("method", p.method)
                .put("amount", p.amount)
                .put("currency", p.currency)
                .put("merchant", p.merchant)
                .put("upiId", p.upiId)
                .put("ref", p.ref)
                .put("accountHint", p.accountHint)
                .put("bank", p.bank)
                .put("balance", p.balance)
                .put("isTest", p.isTest ? true : null)
                .put("occurredAt", iso.format(new Date(p.occurredAt)))
                .put(SEND_AFTER, p.sendAfter == 0 ? null : p.sendAfter);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }
}
