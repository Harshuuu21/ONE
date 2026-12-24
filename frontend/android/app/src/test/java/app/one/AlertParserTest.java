package app.one;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;

import org.junit.Test;

/** Wordings follow what Indian banks and payment apps send. Names, accounts and references are made up. */
public class AlertParserTest {
    private static Payment sms(String sender, String text) {
        Payment p = AlertParser.parse("SMS", sender, text);
        assertNotNull("Not recognised: " + text, p);
        return p;
    }

    private static Payment app(String text) {
        Payment p = AlertParser.parse("NOTIFICATION", "com.phonepe.app", text);
        assertNotNull("Not recognised: " + text, p);
        return p;
    }

    private static void check(Payment p, String direction, String method, double amount, String merchant) {
        assertEquals("direction", direction, p.direction);
        assertEquals("method", method, p.method);
        assertEquals("amount", amount, p.amount, 0.001);
        assertEquals("merchant", merchant, p.merchant);
    }

    private static void skipped(String text) {
        assertNull("Should be skipped: " + text, AlertParser.parse("SMS", "HDFCBK", text));
        assertNull("Should be skipped: " + text, AlertParser.parse("NOTIFICATION", "com.phonepe.app", text));
    }

    @Test
    public void upi() {
        Payment p = sms("HDFCBK", "Sent Rs.250.00\nFrom HDFC Bank A/C *4091\nTo SWIGGY\nOn 12/12/26\nRef 634512345678\nNot You?\nCall 18002586161/SMS BLOCK UPI to 7308080808");
        check(p, "DEBIT", "UPI", 250, "SWIGGY");
        assertEquals("4091", p.accountHint);
        assertEquals("634512345678", p.ref);
        assertEquals("HDFC Bank", p.bank);

        p = sms("ICICIT", "ICICI Bank Acct XX123 debited for Rs 240.00 on 18-Dec-26; ZOMATO credited. UPI:634512345679. Call 18002662 for dispute. SMS BLOCK 123 to 9215676766.");
        check(p, "DEBIT", "UPI", 240, "ZOMATO");
        assertEquals("634512345679", p.ref);

        p = sms("SBIUPI", "Dear UPI user A/C X1234 debited by 500.0 on date 12Dec26 trf to RAMESH KUMAR Refno 634512345680. If not u? call 1800111109. -SBI");
        check(p, "DEBIT", "UPI", 500, "RAMESH KUMAR");
        assertEquals("1234", p.accountHint);

        p = sms("KOTAKB", "Received Rs.1,500.00 in your Kotak Bank AC X1234 from rahul.s@okaxis on 12-12-26.UPI Ref:634512345681.");
        check(p, "CREDIT", "UPI", 1500, "rahul.s");
        assertEquals("rahul.s@okaxis", p.upiId);
    }

    @Test
    public void upiWithoutTheWord() {
        check(sms("HDFCBK", "Sent Rs.60.00 From HDFC Bank A/C *4091 To CHAI POINT On 24/12/26 Ref 634512345999 Not You? Call 18002586161"), "DEBIT", "UPI", 60, "CHAI POINT");
    }

    @Test
    public void upiLite() {
        assertEquals("UPI_LITE", sms("HDFCBK", "Rs 45.00 paid via UPI Lite to CHAI POINT on 12-12-26. UPI Lite Bal Rs 455.00").method);
        Payment topUp = sms("HDFCBK", "Rs 500.00 debited from A/c XX4091 on 12-12-26 and added to UPI Lite. Ref 634512345682");
        assertEquals("WALLET_TOPUP", topUp.purpose);
    }

    @Test
    public void transfersBetweenBanks() {
        Payment p = sms("HDFCBK", "Update! INR 52,000.00 deposited in HDFC Bank A/c XX4091 on 23-DEC-26 for NEFT Cr-ICIC0000104-ACME PVT LTD-HARSH-ICICN52026122312345.Avl bal INR 60,120.50. Cheque deposits in A/C are subject to clearing");
        check(p, "CREDIT", "NEFT", 52000, "ACME PVT LTD");
        assertEquals("ICICN52026122312345", p.ref);
        assertEquals(60120.50, p.balance, 0.001);

        p = sms("SBIINB", "Your A/C XXXXX1234 has been debited by Rs 2,50,000.00 on 22/12/26 by RTGS to City Motors. UTR SBINR52026122200123. The beneficiary will be credited within 30 minutes.");
        check(p, "DEBIT", "RTGS", 250000, "City Motors");

        p = sms("AXISBK", "INR 1500.00 debited from A/c no. XX8812 on 12-12-26 via IMPS/634512345683/Neha. Bal INR 8,400.00");
        assertEquals("IMPS", p.method);
        assertEquals("634512345683", p.ref);
        assertEquals("8812", p.accountHint);
        assertEquals(8400, p.balance, 0.001);
    }

    @Test
    public void cheques() {
        Payment p = sms("SBIINB", "Your A/c XX1234 is debited by Rs 12,000.00 on 12-12-26 towards clearing of Cheque No. 000123. Avl Bal Rs 30,000.00");
        assertEquals("CHEQUE", p.method);
        assertEquals("CHQ000123", p.ref);
        assertEquals("DEBIT", p.direction);

        p = sms("HDFCBK", "Rs 8,000.00 credited to A/c XX4091 on 13-12-26 by Cheque no 456789 deposit.");
        assertEquals("CREDIT", p.direction);
        assertEquals("CHQ456789", p.ref);

        p = sms("HDFCBK", "Cheque no 456789 for Rs 8,000.00 deposited in your A/c XX4091 has been returned unpaid due to insufficient funds.");
        assertEquals("CHQ456789", p.ref);
        assertEquals("DEBIT", p.direction);
        assertEquals("REVERSED", p.status);
    }

    @Test
    public void cards() {
        Payment p = sms("SBICRD", "Rs.1,299.00 spent on your SBI Credit Card ending 1234 at AMAZON on 12/12/26. Trxn. not done by you? Report at https://sbicard.com/Dispute");
        check(p, "DEBIT", "CREDIT_CARD", 1299, "AMAZON");
        assertEquals("1234", p.accountHint);

        p = sms("ICICIT", "INR 2,499.00 spent using ICICI Bank Card XX1007 on 12-Dec-26 on FLIPKART. Avl Limit: INR 1,20,000.00. If not you, call 1800 2662");
        check(p, "DEBIT", "CREDIT_CARD", 2499, "FLIPKART");
        assertNull(p.balance);

        p = sms("HDFCBK", "Rs.899.00 spent on HDFC Bank Debit Card xx4455 at RELIANCE TRENDS on 12-12-26. Avl bal: Rs 11,222.00");
        check(p, "DEBIT", "CARD", 899, "RELIANCE TRENDS");

        p = sms("HDFCBK", "USD 12.99 spent on HDFC Bank Credit Card xx4455 at OPENAI on 12-12-26.");
        assertEquals("USD", p.currency);
        assertEquals(12.99, p.amount, 0.001);

        p = sms("HDFCBK", "Payment of Rs 5,000.00 received towards your HDFC Bank Credit Card ending 4455 on 12-12-26.");
        assertEquals("CARD_BILL", p.purpose);
    }

    @Test
    public void cashAndCharges() {
        Payment p = sms("SBIINB", "Rs 2000 withdrawn from A/c XX1234 at ATM S1BW000123 on 12-12-26. Avl Bal Rs 5,432.10");
        assertEquals("CASH_WITHDRAWAL", p.purpose);
        assertEquals("ATM", p.method);
        assertEquals(5432.10, p.balance, 0.001);
        assertEquals("BANK_CHARGE", sms("PNBSMS", "Rs 118.00 debited from A/c XX1234 on 12-12-26 towards SMS charges incl GST.").method);
    }

    @Test
    public void automaticPaymentsAndTolls() {
        Payment p = sms("HDFCBK", "Rs 499.00 debited from A/c XX4091 on 12-12-26 towards NETFLIX UPI AutoPay mandate. Ref 634512345684");
        check(p, "DEBIT", "AUTOPAY", 499, "NETFLIX");
        assertEquals("AUTOPAY", sms("ICICIT", "INR 13,095.00 debited from Acct XX123 on 05-Dec-26 for EMI, ACH D- ICICI LOAN.").method);
        assertEquals("FASTAG", sms("PAYTMB", "Rs. 65.00 debited from your FASTag linked to MH12AB1234 at Khalapur Toll Plaza on 12-12-26.").method);
    }

    @Test
    public void otherWaysToPay() {
        assertEquals("WALLET", sms("PAYTMB", "Paid Rs 100 to Metro Card from Paytm Wallet. Updated Balance: Rs 240").method);
        assertEquals("PAY_LATER", sms("LZYPAY", "Rs 320 paid to Swiggy using LazyPay on 12 Dec.").method);
        assertEquals("E_RUPEE", sms("HDFCBK", "You have paid e₹ 50 i.e. Rs 50.00 to Tea Stall using Digital Rupee.").method);
        assertEquals("PREPAID_CARD", sms("PLUXEE", "Rs 220.00 spent on your Pluxee meal card xx9911 at CAFE COFFEE DAY.").method);
        assertEquals("NET_BANKING", sms("SBIINB", "Rs 1,000.00 debited from A/c XX1234 on 12-12-26 through Internet Banking to BESCOM.").method);
    }

    @Test
    public void paymentAppNotifications() {
        check(app("₹250 paid to Swiggy"), "DEBIT", "UPI", 250, "Swiggy");
        check(app("You paid ₹40.00 to Chai Point"), "DEBIT", "UPI", 40, "Chai Point");
        check(app("Rahul Sharma paid you ₹500.00"), "CREDIT", "UPI", 500, "Rahul Sharma");
        check(app("Payment successful. Paid ₹99 to Metro"), "DEBIT", "UPI", 99, "Metro");
        check(app("Received ₹1,200 from Neha Gupta"), "CREDIT", "UPI", 1200, "Neha Gupta");
        assertEquals("FAILED", app("Payment of ₹300 to Zepto failed").status);
        assertEquals("PENDING", app("Your payment of ₹300 to Zepto is pending").status);
    }

    @Test
    public void moneyComingBack() {
        Payment p = sms("HDFCBK", "Refund of Rs 1,299.00 from AMAZON credited to your A/c XX4091 on 15-12-26. Ref 634512345685");
        assertEquals("REFUND", p.purpose);
        assertEquals("CREDIT", p.direction);
        assertEquals("AMAZON", p.merchant);
        p = sms("SBIUPI", "Your UPI txn of Rs 240.00 debited from A/c X1234 has been reversed. Ref 634512345679");
        assertEquals("REVERSED", p.status);
        assertEquals("CREDIT", p.direction);
    }

    @Test
    public void skipsWhatIsNotAPayment() {
        skipped("123456 is your OTP for txn of Rs 2,499.00 at FLIPKART on HDFC Bank card xx4455. Do not share it with anyone.");
        skipped("OTP is 445566 for payment of Rs 999 to Amazon. Valid for 10 mins.");
        skipped("Your NETFLIX AutoPay of Rs 499.00 will be debited on 15-12-26 from A/c XX4091.");
        skipped("Rahul has requested ₹500 from you");
        skipped("Your electricity bill of Rs 1,240 is due on 15-12-26. Pay now.");
        skipped("Statement for your credit card xx4455 is ready. Total due Rs 12,000, min amount due Rs 600.");
        skipped("Get up to ₹100 cashback when you pay with UPI! Offer ends today");
        skipped("You are pre-approved for a loan of Rs 5,00,000. Apply now");
        skipped("Happy birthday! See you at 7");
    }

    @Test
    public void wordingsOfOtherBanks() {
        Payment p = sms("BOBSMS", "Rs.250.00 Dr. from A/C XXXXXX1234 and Cr. to zomato@hdfcbank. Ref:634512345678. AvlBal:Rs4321.00(2026:12:12 18:20:10). Not you? Call 18005700/5000-BOB");
        check(p, "DEBIT", "UPI", 250, "zomato");
        assertEquals(4321, p.balance, 0.001);

        p = sms("AXISBK", "INR 500.00 debited\nA/c no. XX8812\n12-12-26, 18:20:10\nUPI/P2M/634512345678/BLINKIT\nNot you? SMS BLOCKUPI Cust ID to 919951860002\nAxis Bank");
        check(p, "DEBIT", "UPI", 500, "BLINKIT");
        p = sms("AXISBK", "Spent INR 1,250\nAxis Bank Card no. XX8812\n12-12-26 13:01:20 IST\nMYNTRA\nAvl Limit: INR 98,750\nNot you? SMS BLOCK 8812");
        check(p, "DEBIT", "CREDIT_CARD", 1250, "MYNTRA");
        check(sms("AXISBK", "INR 20000.00 credited to A/c no. XX8812 on 12-12-26 at 10:11:12 IST. Info- NEFT/CITIN26123456789/WIPRO LTD."), "CREDIT", "NEFT", 20000, "WIPRO LTD");

        p = sms("SBIINB", "Dear SBI Customer, Rs.1000 withdrawn at SBI ATM S1NW000123 from A/cX1234 on 12Dec26 Transaction Number 1234. Available Balance Rs.4567.89. If not withdrawn by you, forward this SMS");
        assertEquals("1234", p.accountHint);
        assertEquals(4567.89, p.balance, 0.001);
        check(sms("SBIDRC", "Dear Customer, transaction number 634512345678 for Rs.499.00 by SBI Debit Card X1234 at PVR CINEMAS on 12Dec26 at 19:20:11. If not done by you forward this SMS"), "DEBIT", "CARD", 499, "PVR CINEMAS");
        check(sms("SBIPSG", "Your a/c no. XX1234 is credited by Rs.5,000.00 on 12-12-26 by a/c linked to mobile 9XXXXXX999-NEHA (IMPS Ref no 634512345678).-SBI"), "CREDIT", "IMPS", 5000, "NEHA");
        check(sms("ICICIB", "ICICI Bank Account XX123 credited:Rs. 25,000.00 on 12-Dec-26. Info NEFT-CITIN26123456789-TCS LTD. Available Balance is Rs. 45,000.10."), "CREDIT", "NEFT", 25000, "TCS LTD");

        p = sms("UNIONB", "A/c *1234 Debited for Rs:150.00 on 12-12-2026 18:20:10 by Mob Bk ref no 634512345678 Avl Bal Rs:8,000.00.If not you, Call 1800222243 -Union Bank of India");
        assertEquals(8000, p.balance, 0.001);
        assertNull(sms("IDFCFB", "Your A/C XXXXXXX1234 is debited by INR 75.00 on 12/12/26 18:20. New Bal :INR 7,925.00. Call 180010888 for dispute").merchant);
        assertEquals("CHQ000123", sms("HDFCBK", "Dear Customer, your cheque 000123 for Rs 25,000.00 has been cleared from A/c XX4091 on 12-12-26.").ref);
        assertEquals("BANK_CHARGE", sms("HDFCBK", "Rs 200.00 has been debited from your a/c XX4091 on 12-12-26 towards IMPS charges.").method);
    }

    @Test
    public void aStandingMandateNumberIsNotAPaymentReference() {
        Payment p = sms("HDFCBK", "PAYMENT ALERT!\nINR 5000.00 deducted from HDFC Bank A/C No 4091 towards SIP GROWW MUTUAL UMRN: HDFC7000000001");
        check(p, "DEBIT", "AUTOPAY", 5000, "SIP GROWW MUTUAL");
        assertNull(p.ref);
    }

    @Test
    public void shopsAndCompaniesDoNotCreateIncome() {
        String thanks = "Payment of Rs 1,240.00 received for your electricity connection 1234567. Thank you.";
        assertNull(AlertParser.parse("SMS", "BESCOM", thanks));
        assertNull(AlertParser.parse("SMS", "AMAZON", "Your refund of Rs.899.00 for order 402-123 has been initiated and will be credited in 3-5 days"));
    }

    @Test
    public void safetyWarningsDoNotHideAPayment() {
        Payment p = sms("SBIINB", "Rs 750.00 debited from A/c XX1234 to BIG BAZAAR on 12-12-26. Never share your OTP with anyone.");
        assertEquals(750, p.amount, 0.001);
    }

    @Test
    public void onlyBusinessSendersAreRead() {
        assertEquals("HDFCBK", AlertParser.senderName("VM-HDFCBK"));
        assertEquals("ICICIT", AlertParser.senderName("AD-ICICIT-S"));
        assertNull(AlertParser.senderName("AD-ICICIT-P"));
        assertNull(AlertParser.senderName("+919812345678"));
        assertNull(AlertParser.senderName("9812345678"));
        assertNull(AlertParser.senderName("Mum"  + " mobile"));
    }
}
