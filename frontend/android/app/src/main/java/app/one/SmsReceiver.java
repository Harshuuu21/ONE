package app.one;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;

/** Hears about new text messages. Only messages from banks and other businesses are looked at. */
public class SmsReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
        SmsMessage[] parts = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (parts == null || parts.length == 0 || !Tracker.isEnabled(context)) return;

        String sender = AlertParser.senderName(parts[0].getOriginatingAddress());
        if (sender == null) return;
        StringBuilder text = new StringBuilder();
        for (SmsMessage part : parts) text.append(part.getMessageBody() == null ? "" : part.getMessageBody());

        Payment payment = AlertParser.parse("SMS", sender, text.toString());
        if (payment == null) return;
        long sentAt = parts[0].getTimestampMillis();
        payment.occurredAt = System.currentTimeMillis();
        payment.eventId = PaymentQueue.eventId(sender, text.toString(), String.valueOf(sentAt));
        Tracker.record(context, payment);
    }
}
