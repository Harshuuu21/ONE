package app.one;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Collections;
import java.util.UUID;

/** Home-screen buttons for cash: one tap saves the amount without opening the app. */
public class CashWidget extends AppWidgetProvider {
    private static final String ADD = "app.one.ADD_CASH";
    private static final String UNDO = "app.one.UNDO_CASH";
    private static final String AMOUNT = "amount";
    private static final String EVENT_ID = "eventId";
    /** Long enough to notice a wrong tap. The payment is sent after this. */
    private static final int UNDO_SECONDS = 15;

    private static final int[] BUTTONS = {R.id.cash_1, R.id.cash_2, R.id.cash_3, R.id.cash_4, R.id.cash_5, R.id.cash_6};
    private static final int[] AMOUNTS = {10, 20, 50, 100, 200, 500};

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        manager.updateAppWidget(ids, views(context, null, 0));
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (ADD.equals(intent.getAction())) add(context, intent.getIntExtra(AMOUNT, 0));
        if (UNDO.equals(intent.getAction())) {
            new PaymentQueue(context).remove(Collections.singletonList(intent.getStringExtra(EVENT_ID)));
            refresh(context);
        }
    }

    static void refresh(Context context) {
        show(context, null, 0);
    }

    private static void add(Context context, int amount) {
        if (amount <= 0 || !Tracker.isEnabled(context)) return;
        Payment payment = new Payment();
        payment.channel = "WIDGET";
        payment.sender = "widget";
        payment.direction = "DEBIT";
        payment.method = "CASH";
        payment.amount = amount;
        payment.occurredAt = System.currentTimeMillis();
        payment.sendAfter = payment.occurredAt + UNDO_SECONDS * 1000L;
        payment.eventId = "widget-" + UUID.randomUUID();
        new PaymentQueue(context).add(payment);
        PaymentUploader.sendLater(context, UNDO_SECONDS + 1);
        show(context, payment.eventId, amount);
    }

    private static void show(Context context, String addedId, int amount) {
        AppWidgetManager.getInstance(context)
            .updateAppWidget(new ComponentName(context, CashWidget.class), views(context, addedId, amount));
    }

    private static RemoteViews views(Context context, String addedId, int amount) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.cash_widget);
        // Without a connected phone the amount has nowhere to go, so the buttons open the app instead
        boolean canSave = Tracker.isEnabled(context);
        for (int i = 0; i < BUTTONS.length; i++) {
            views.setTextViewText(BUTTONS[i], context.getString(R.string.cash_amount, AMOUNTS[i]));
            Intent add = intent(context, ADD, String.valueOf(AMOUNTS[i])).putExtra(AMOUNT, AMOUNTS[i]);
            views.setOnClickPendingIntent(BUTTONS[i], canSave ? broadcast(context, add) : open(context, "cash"));
        }
        views.setOnClickPendingIntent(R.id.cash_other, open(context, "cash"));
        views.setOnClickPendingIntent(R.id.cash_scan, open(context, "scan"));

        boolean justAdded = addedId != null;
        views.setTextViewText(R.id.cash_title, justAdded
            ? context.getString(R.string.cash_added, amount)
            : context.getString(R.string.cash_widget_title));
        views.setViewVisibility(R.id.cash_undo, justAdded ? View.VISIBLE : View.GONE);
        if (justAdded) {
            views.setOnClickPendingIntent(R.id.cash_undo, broadcast(context, intent(context, UNDO, addedId).putExtra(EVENT_ID, addedId)));
        }
        return views;
    }

    /** The address makes each button's intent different; Android would otherwise merge them. */
    private static Intent intent(Context context, String action, String id) {
        return new Intent(context, CashWidget.class).setAction(action).setData(Uri.parse("one://cash/" + id));
    }

    private static PendingIntent broadcast(Context context, Intent intent) {
        return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent open(Context context, String action) {
        Intent intent = new Intent(context, MainActivity.class)
            .setAction(MainActivity.OPEN + action)
            .putExtra(MainActivity.LAUNCH_ACTION, action)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
