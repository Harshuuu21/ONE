package app.one;

/** What one alert says about one payment. The words of the alert itself are never kept. */
final class Payment {
    String channel;
    String sender;
    String direction;
    String purpose = "PAYMENT";
    String status = "COMPLETED";
    String method;
    double amount;
    String currency = "INR";
    String merchant;
    String upiId;
    String ref;
    String accountHint;
    String bank;
    Double balance;
    /** Made up by the member to see how tracking works. The server labels it and only takes it in practice mode. */
    boolean isTest;
    long occurredAt;
    String eventId;
    /** Kept on the phone until this moment, so a wrong tap on the widget can still be undone. */
    long sendAfter;
}
