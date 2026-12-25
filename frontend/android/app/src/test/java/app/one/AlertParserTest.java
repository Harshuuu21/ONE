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

    /** The examples on the "Try a test payment" card. */
    @Test
    public void examplesOnTheTrackingPage() {
        check(sms("HDFCBK", "Sent Rs.249.00 From HDFC Bank A/C *4091 To SHARMA STORES On 25-Dec-26 Ref 634512346001 Not You? Call 18000000000"), "DEBIT", "UPI", 249, "SHARMA STORES");
        check(sms("ICICIT", "INR 1,499.00 spent on ICICI Bank Card XX2203 on 25-Dec-26 at AMAZON. Avl Lmt: INR 48,501.00. Not you? Call 18000000000"), "DEBIT", "CREDIT_CARD", 1499, "AMAZON");
        check(sms("HDFCBK", "INR 45,000.00 credited to your A/c No XX4091 on 25-Dec-26 through NEFT with UTR N634512346002 by ACME TECH"), "CREDIT", "NEFT", 45000, "ACME TECH");
        skipped("482913 is your OTP for a payment of Rs.249.00 at SHARMA STORES. Do not share it with anyone.");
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
    public void moreWordings() {
        check(sms("CANBNK", "Rs.90.00 paid thru A/C XX1234 on 12-12-26 18:20:10 to MORE RETAIL, UPI Ref 634512345678. If not done, SMS BLOCKUPI to 9901771222.-Canara Bank"), "DEBIT", "UPI", 90, "MORE RETAIL");
        assertEquals("UPI", sms("FEDBNK", "Rs 340.00 debited via UPI on 12-12-2026 18:20:10 to VPA shop@paytm.Ref No 634512345678.Small txns?Use UPI Lite!-Federal Bank").method);
        assertEquals("MEDPLUS", sms("IOBCHN", "Your a/c no. XXXXX12 debited for payee MEDPLUS for Rs. 412.00 on 2026-12-12, Txn Ref no : 634512345678.If not you, report -IOB").merchant);
        check(sms("IDFCFB", "Your A/c XX1234 debited by Rs. 1,499.00 on 12-Dec-26; DECATHLON credited. RRN 634512345678. Not you? Call 180010888"), "DEBIT", "UPI", 1499, "DECATHLON");
        check(sms("YESBNK", "INR 875.00 spent on YES BANK Card X1234 @UPI_HALDIRAMS 12-12-2026 06:20:10 pm. Avl Lmt INR 45,000.00. SMS BLKCC 1234 to 9840909000"), "DEBIT", "CREDIT_CARD", 875, "HALDIRAMS");
        check(sms("HDFCBK", "Spent Rs.1240.5 On HDFC Bank Card 4455 At ..DMART_ On 2026-12-12:18:20:10.Not You? To Block+Reissue Call 18002586161"), "DEBIT", "CARD", 1240.5, "DMART");
        check(sms("ICICIT", "ICICI Bank Credit Card XX1007 debited for INR 599.00 on 12-Dec-26 for UPI-634512345678-SPOTIFY INDIA. To dispute call 18001080/SMS BLOCK 1007 to 9215676766"), "DEBIT", "CREDIT_CARD", 599, "SPOTIFY INDIA");
        assertEquals("CASH_WITHDRAWAL", sms("AXISBK", "Debit INR 5,000.00 A/c no. XX8812 12-12-26 18:20:10 ATM-WDL/NFS/634512345678 Avl Bal INR 12,000.00 Not you? SMS BLOCKCARD to 919951860002 -Axis Bank").purpose);
        assertEquals("CASH_DEPOSIT", sms("CENTBK", "Credit by Cash of Rs.5,000.00 in A/c XX1234 on 12-12-26. Clear Bal Rs.9,000.00 -Central Bank of India").purpose);
        Payment declined = sms("HDFCBK", "Alert! Your transaction of Rs 2,499.00 at AMAZON on HDFC Bank Credit Card xx4455 is declined due to incorrect PIN.");
        assertEquals("FAILED", declined.status);
        assertEquals("AMAZON", declined.merchant);
        assertEquals("Electricity bill", app("Electricity bill payment of ₹1,840 successful\nBESCOM").merchant);
    }

    @Test
    public void punjabNationalBank() {
        Payment p = sms("PNBSMS", "Ac XX1234 Credited with Rs.2580.00,16-12-2026 03:03:39 thru NEFT from YESAQ111111AE111/ACME Limited. Aval Bal 15934.24 CR Helpline 18001800/18002021-PNB");
        check(p, "CREDIT", "NEFT", 2580, "ACME Limited");
        assertEquals("YESAQ111111AE111", p.ref);
        assertEquals("1234", p.accountHint);
        assertEquals(15934.24, p.balance, 0.001);

        p = sms("PNBSMS", "A/c X1234 credited for INR 7493.00 on 17-12-26 11:38:37 by Test Person thru UPI.AvlBal INR 27913.24(UPI:111111111111).-PNB");
        check(p, "CREDIT", "UPI", 7493, "Test Person");
        assertEquals("111111111111", p.ref);
        assertEquals(27913.24, p.balance, 0.001);

        p = sms("PNBSMS", "A/c X1234 debited INR 126.00 Dt 24-12-26 01:49:48 to BLINKIT thru UPI:111111111112.Bal INR 19039.24 Not u?Fwd this SMS to 9264092640 to block UPI.-PNB");
        check(p, "DEBIT", "UPI", 126, "BLINKIT");
        assertEquals("111111111112", p.ref);
        assertEquals(19039.24, p.balance, 0.001);
        assertEquals("Punjab National Bank", p.bank);

        p = sms("PNBSMS", "Ac XX1234 Credited with Rs.45000.00,01-12-2026 10:03:39 thru IMPS from 111111111115/ACME LTD. Aval Bal 60934.24 CR-PNB");
        check(p, "CREDIT", "IMPS", 45000, "ACME LTD");
        assertEquals("111111111115", p.ref);
        assertEquals("CASH_WITHDRAWAL", sms("PNBSMS", "Ac XX1234 Debited with Rs.2000.00,16-12-2026 13:03:39 thru ATM. Aval Bal 13934.24 CR-PNB").purpose);
        assertEquals("BANK_CHARGE", sms("PNBSMS", "Ac XX1234 Debited with Rs.17.70,16-12-2026 11:03:39 thru SMS CHRG FOR:01-10-2026to31-12-2026. Aval Bal 17329.54 CR-PNB").method);
    }

    @Test
    public void loanAdvertsAndFundNotesAreNotMoney() {
        skipped("Congratulations! Rs 3,00,000 personal loan is credited to your account in 10 seconds. Click hdfc.bk/abc to claim");
        skipped("Dear customer Rs.25000 is credited to your loan wallet. Complete KYC to withdraw");
        skipped("Your SIP Purchase in Folio 12345/67 under Axis Bluechip Fund for Rs. 4,999.75 has been processed at NAV of 51.23 for 97.589 units.");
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
