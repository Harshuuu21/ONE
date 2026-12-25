package app.one;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Sends waiting payments as soon as there is a connection, and keeps trying until the server has them. */
public class PaymentUploader extends Worker {
    private static final String NOW = "send-now";
    private static final String LATER = "send-later";
    private static final int BATCH = 50;
    private static final int TIMEOUT_MS = 20_000;

    public PaymentUploader(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    static void sendNow(Context context) {
        // Takes the place of a run that waits after a failure, so a new payment is never held up by it.
        // Cutting off a run that is sending is safe: the server recognises what it already has.
        WorkManager.getInstance(context).enqueueUniqueWork(NOW, ExistingWorkPolicy.REPLACE, work(0));
    }

    /** Starts the wait again on every call, so several taps on the widget are sent together. */
    static void sendLater(Context context, long delaySeconds) {
        WorkManager.getInstance(context).enqueueUniqueWork(LATER, ExistingWorkPolicy.REPLACE, work(delaySeconds));
    }

    private static OneTimeWorkRequest work(long delaySeconds) {
        return new OneTimeWorkRequest.Builder(PaymentUploader.class)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setInitialDelay(delaySeconds, TimeUnit.SECONDS)
            .setBackoffCriteria(BackoffPolicy.LINEAR, 60, TimeUnit.SECONDS)
            .build();
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        PaymentQueue queue = new PaymentQueue(context);
        String token = new SecureStore(context).get(SecureStore.CAPTURE_TOKEN);
        String apiUrl = Tracker.apiUrl(context);
        boolean sentAny = false;
        try {
            List<JSONObject> batch;
            while (token != null && apiUrl != null && !(batch = queue.peek(BATCH)).isEmpty()) {
                int status = send(apiUrl, token, batch);
                if (status == 401) {
                    // The member removed this phone, or signed in somewhere else on it
                    Tracker.disable(context);
                    return Result.success();
                }
                if (status == 400) dropRefused(queue, apiUrl, token, batch);
                else if (status >= 200 && status < 300) queue.remove(ids(batch));
                else return Result.retry();
                sentAny = true;
            }
        } catch (IOException e) {
            return Result.retry();
        } finally {
            if (sentAny) {
                // While something waits, the widget still offers to undo it
                if (queue.size() == 0) CashWidget.refresh(context);
                OneNativePlugin.notifySynced();
            }
        }
        return Result.success();
    }

    /** One payment the server cannot accept must not hold up the others. */
    private static void dropRefused(PaymentQueue queue, String apiUrl, String token, List<JSONObject> batch) throws IOException {
        for (JSONObject payment : batch) {
            List<JSONObject> one = Collections.singletonList(payment);
            int status = send(apiUrl, token, one);
            if (status != 400 && (status < 200 || status >= 300)) throw new IOException("Server answered " + status);
            queue.remove(ids(one));
        }
    }

    private static int send(String apiUrl, String token, List<JSONObject> payments) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(apiUrl + "/capture/payments").openConnection();
        try {
            byte[] body = new JSONObject().put("payments", new JSONArray(payments)).toString().getBytes(StandardCharsets.UTF_8);
            connection.setRequestMethod("POST");
            connection.setConnectTimeout(TIMEOUT_MS);
            connection.setReadTimeout(TIMEOUT_MS);
            connection.setDoOutput(true);
            connection.setFixedLengthStreamingMode(body.length);
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setRequestProperty("Authorization", "Bearer " + token);
            try (OutputStream out = connection.getOutputStream()) {
                out.write(body);
            }
            return connection.getResponseCode();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        } finally {
            connection.disconnect();
        }
    }

    private static List<String> ids(List<JSONObject> payments) {
        List<String> ids = new ArrayList<>();
        for (JSONObject payment : payments) ids.add(payment.optString("eventId"));
        return ids;
    }
}
