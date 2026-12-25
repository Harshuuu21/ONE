package app.one;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Turns the text of a bank message or payment notification into a {@link Payment}, on the phone.
 * Returns null for everything that is not a payment that happened: OTPs, offers, bills that are due,
 * requests for money. Plain Java, so the rules are covered by unit tests.
 */
final class AlertParser {
    private AlertParser() {}

    private static Pattern re(String pattern) {
        return Pattern.compile(pattern, Pattern.CASE_INSENSITIVE);
    }

    private static final String MONEY = "(?:rs\\.?|inr|₹|\\bmrp)\\s*:?\\s*([\\d,]+(?:\\.\\d{1,2})?)";
    private static final String FOREIGN = "\\b(usd|eur|gbp|aed|sgd|aud|cad|jpy|thb|myr|chf|hkd|sar|qar|nzd|lkr|npr)\\s*([\\d,]+(?:\\.\\d{1,2})?)";
    private static final String DATE = "\\d{1,2}[-/. ]?(?:\\d{1,2}|[a-z]{3})[-/. ]?\\d{2,4}";

    // --- What to skip ---
    private static final Pattern SAFETY_TIP = re("(?:do not|don'?t|never|pls do not|please do not)\\s+(?:share|disclose|reveal)[^.!\\n]*");
    private static final Pattern OTP = re("\\botp\\b|one[- ]time (?:password|pin)|verification code|\\bcvv\\b|(?:use|enter) \\d{4,8}\\b|\\d{4,8} is (?:your|the)");
    private static final Pattern NOT_YET = re("(?:will|shall|would|to|can|may|could) be (?:auto[- ]?)?(?:debited|credited|deducted|refunded|reversed|processed|charged|paid|presented)[^.;\\n]*");
    private static final Pattern REQUEST = re("(?:has |have )?request(?:ed|ing|s)?\\b[^.]{0,40}(?:money|payment|₹|rs|inr|from you)|collect request|pay(?:ment)? (?:is )?(?:due|pending)|\\bis due\\b|\\bdue (?:on|date|by|amt|amount)\\b|min(?:imum)? (?:amt|amount)|overdue|statement (?:is|has|for)|e-?statement|bill (?:is )?generated|pre-?approved|apply now|converted (?:in)?to emi|refund[^\\n]{0,80}initiated|loan offer|mandate (?:is |has been |was )?(?:successfully )?(?:created|registered|set ?up|cancelled|revoked|paused)");
    private static final Pattern ADVERT = re("\\bwin\\b|\\bwon\\b|get (?:up ?to|flat|rs|₹|extra)|up ?to (?:rs|₹|inr)|scratch card|\\boffers?\\b|\\bcoupon|\\bearn\\b|t&c|hurry|congratulations|\\bclick\\b|\\bclaim\\b|\\bkyc\\b");

    /** Fund houses repeat what the bank already said. */
    private static final Pattern FUND_NOTE = re("\\bfolio\\b|\\bnav of\\b");

    // --- What happened ---
    private static final Pattern PAID_YOU = re("\\b(?:paid|sent|transferred)(?: \\S+){0,2} (?:to )?you\\b|(?:sent|paid) you|payment of [^\\n]{0,30}(?:has been |is |was )?received");
    private static final Pattern OUT = re("\\b(?:debited|debit (?:of|inr|rs)|spent|paid|sent|withdrawn|withdrawal|deducted|purchase[d]?|transferred|charged|used (?:at|for)|txn of|transaction of|transaction number \\d+ for|payment of|cleared|dr\\.? from|added to (?:your )?(?:\\w+ )?wallet)\\b");
    private static final Pattern IN = re("\\b(?:credited|credit (?:of|inr|rs|by cash)|received|deposited|refunded|refund of|refund for|reversed|loaded|recharged|topped up)\\b");
    private static final Pattern FAILED = re("\\b(?:failed|declined|unsuccessful|not (?:been )?(?:processed|successful|completed)|could not be|rejected|insufficient (?:funds|balance))\\b");
    private static final Pattern REVERSED = re("\\b(?:reversed|reversal|returned|bounced|dishonou?red|return unpaid)\\b");
    private static final Pattern REFUND = re("\\brefund(?:ed)?\\b");
    private static final Pattern PENDING = re("\\b(?:is |payment )?(?:pending|in process|under process|being processed)\\b");

    // --- Details ---
    private static final Pattern AMOUNT = re(MONEY);
    private static final Pattern AMOUNT_ABROAD = re(FOREIGN);
    private static final Pattern AMOUNT_BARE = re("(?:debited|credited|withdrawn)\\s+(?:by|with|for)\\s+([\\d,]+(?:\\.\\d{1,2})?)");
    private static final Pattern AMOUNT_LITE = re("([\\d,]+(?:\\.\\d{1,2})?)\\s*(?:rs|inr|rupees)\\b");
    private static final Pattern BALANCE = re("\\b(?:avl|avbl|avail(?:able)?|aval)?\\.?\\s?bal(?:ance)?\\b\\.?(?:\\s+(?:is|in|as|on|of|after|a/c|[x*•]+\\d+|" + DATE + ")\\b){0,5}\\s*[:\\-]?\\s*(?:rs\\.?|inr|₹)?\\s*:?\\s*(-?[\\d,]+(?:\\.\\d{1,2})?)");
    private static final Pattern LIMIT = re("(?:avl|avbl|avail(?:able)?|credit|total|current)\\.?\\s*(?:credit |crd |card )?(?:limit|lmt)");
    private static final Pattern ACCOUNT = re("\\b(?:a/c|(?:ac|acct|account|card|ending)\\b)(?:\\s*(?:no|number|ending|with|in|is|ends?))*[\\s.:]*(?:(?:\\d{0,6}[x*•.])+\\s*(\\d{2,6})|(\\d{3,6}))\\b");
    private static final Pattern MASKED = re("\\b[x*•]{1,14}(\\d{3,6})\\b|[*•]{1,4}(\\d{3,6})\\b");
    private static final Pattern CHEQUE_NO = re("(?:cheque|chq|cheq|chque)[^\\d\\n]{0,24}?0*(\\d{3,8})\\b");
    private static final Pattern UTR = Pattern.compile("\\b([A-Z]{4}[A-Z0-9]\\d{9,17})\\b");
    /** "thru NEFT from YESAQ111111AE111/ACME LTD": the bank's reference, then who paid. */
    private static final Pattern FROM_REF = re("\\b(?:neft|rtgs|imps) from (\\d{9,16}|[a-z]{4}(?=[a-z0-9]*\\d)[a-z0-9]{8,18})/");
    private static final Pattern REF = re("\\b(?:upi ?ref|ref(?:erence)?|refno|rrn|utr|txn ?id|transaction (?:id|number)|imps|upi)\\b[\\s.:#/\\-]*(?:no|number|id|p2[pam])?[\\s.:#/\\-]*([a-z]*\\d[a-z0-9]{5,24})\\b");
    private static final Pattern UPI_ID = re("\\b([a-z0-9][a-z0-9._\\-]{1,60}@[a-z][a-z0-9]{1,20})\\b(?!\\.[a-z])");
    /** Words that end a shop or person's name. */
    private static final String STOP = "(?=\\s*(?:$|[\\n;,(]|\\.(?:\\s|$|(?-i:[A-Z]))|\\s(?:on|via|using|from|for|ref|refno|upi|avl|avbl|bal|thru|through|with|by|at|dated|if|not|is|was|has|successful(?:ly)?|credited|utr|txn|info|a/c|vpa|rrn|under|towards|failed|declined|could|cannot)\\b|\\s-\\s?\\w*$|\\s" + DATE + "))";
    private static final String NAME = "([a-z0-9][a-z0-9 &'*._/@\\-]{1,59}?)" + STOP;
    private static final Pattern MANDATE_NO = re("\\b(?:umrn|umn)\\b[\\s:.]*\\S+");
    private static final Pattern[] PAYEE = {
        re(";\\s*([a-z0-9][^;.]{1,59}?)\\s+credited"),
        re("\\bupi-\\d{8,}-" + NAME),
        re("@\\s?upi_" + NAME),
        re("\\b(?:upi|imps)/(?:p2[amp]/)?\\d{8,}/" + NAME),
        re("\\d{2}:\\d{2}(?: ist)?\\n([a-z0-9][^\\n]{1,59})\\n\\s*avl"),
        re("\\bcr\\.? to\\s+" + NAME),
        re("\\b(?:trf to|transfer(?:red)? to|paid to|sent to|payment to|to vpa|vpa)\\s+" + NAME),
        re("(?:₹|rs\\.?|inr)\\s?[\\d,.]+\\s+to\\s+" + NAME),
        re("(?:^|\\n|(?<!due)\\s)to\\s+(?!your|a/c|ac |avail|block|report|the )" + NAME),
        re("\\bat\\s+[.*_]*(?!\\d)" + NAME),
        re("\\b(?:towards|for)\\s+(?!rs|inr|₹|your|upi|neft|imps|rtgs|ach|nach|\\d)" + NAME),
        re("\\binfo:?\\s*(?:upi|ach|nach|pos|ecom)?[/*\\- ]*(?:d-|d - )?" + NAME),
        re("\\d{2}\\s+on\\s+(?!\\d)" + NAME),
        re("^\\s*([a-z][a-z ]{2,30}? bill) payment\\b"),
    };
    private static final Pattern[] PAYER = {
        re("\\b(?:neft|rtgs|imps) from (?:\\d{9,16}|[a-z]{4}(?=[a-z0-9]*\\d)[a-z0-9]{8,18})/" + NAME),
        re("(?:neft|rtgs|imps) cr[-/ ]+[a-z]{4}0[a-z0-9]{6}[-/ ]+([a-z0-9][a-z0-9 &.']{1,59}?)(?=[-/]|$)"),
        re("\\b(?:neft|rtgs|imps)[-/](?:p2a[-/])?[a-z0-9]{8,}[-/]" + NAME),
        re("linked to mobile \\S+?-" + NAME),
        re("(?:^|\\n)[ ]*([a-z][a-z .']{1,40}?)\\s+(?:has )?(?:paid|sent)\\s"),
        re("\\b(?:from|by)\\s+(?!your|a/c|ac |neft|imps|rtgs|upi|cash|cheque|chq|rs|inr|₹)" + NAME),
        re("\\brefund(?:ed)?[^.]{0,40}?\\b(?:from|by|for|at)\\s+(?!rs|inr|₹|your)" + NAME),
    };
    /** "Not you? Call ..." and everything after it never names the shop. */
    private static final Pattern HELP_LINE = re("\\b(?:if )?not (?:you|u|done by|withdrawn by)\\b.*|\\bcall \\d.*|\\bsms block.*");
    private static final Pattern NOT_A_NAME = re("^(?:your?|the|a/?c|acct|account|bank|upi|neft|imps|rtgs|vpa|mobile|call|sms|block|card|hdfc bank|sbi|icici bank|axis bank|kotak bank|atm|wallet|dispute|details|help|any|more details|queries|clearing|\\d[\\d ./:\\-]*)(?:\\s.*)?$");

    private static final Map<String, String> BANKS = new LinkedHashMap<>();
    static {
        String[][] names = {
            {"HDFC", "HDFC Bank"}, {"ICICI", "ICICI Bank"}, {"SBI", "State Bank of India"}, {"ATMSBI", "State Bank of India"},
            {"AXIS", "Axis Bank"}, {"KOTAK", "Kotak Mahindra Bank"}, {"PNB", "Punjab National Bank"},
            {"BOB", "Bank of Baroda"}, {"CANBNK", "Canara Bank"}, {"CANARA", "Canara Bank"}, {"UNION", "Union Bank of India"},
            {"IDFC", "IDFC FIRST Bank"}, {"INDUS", "IndusInd Bank"}, {"YESB", "Yes Bank"}, {"BOI", "Bank of India"},
            {"INDBNK", "Indian Bank"}, {"IOB", "Indian Overseas Bank"}, {"CENTBK", "Central Bank of India"},
            {"FEDB", "Federal Bank"}, {"RBL", "RBL Bank"}, {"AUBANK", "AU Small Finance Bank"}, {"IDBI", "IDBI Bank"},
            {"UCO", "UCO Bank"}, {"MAHABK", "Bank of Maharashtra"}, {"DBS", "DBS Bank"}, {"SCB", "Standard Chartered"},
            {"HSBC", "HSBC"}, {"CITI", "Citibank"}, {"BANDHN", "Bandhan Bank"}, {"KVB", "Karur Vysya Bank"},
            {"SIB", "South Indian Bank"}, {"KTK", "Karnataka Bank"}, {"PSB", "Punjab & Sind Bank"},
            {"PAYTMB", "Paytm Payments Bank"}, {"AIRBNK", "Airtel Payments Bank"}, {"IPB", "India Post Payments Bank"},
            {"EQUTAS", "Equitas Small Finance Bank"}, {"UJJIVN", "Ujjivan Small Finance Bank"}, {"JIOPBS", "Jio Payments Bank"},
        };
        for (String[] n : names) BANKS.put(n[0], n[1]);
    }

    private static final Pattern HEADER = re("^(?:[a-z]{2}-)?([a-z0-9]{3,9})(?:-([a-z]))?$");

    /**
     * The sender's short name, such as HDFCBK in "VM-HDFCBK-S". Null for a phone number or an advert,
     * so personal messages are dropped before anything looks at their text.
     */
    static String senderName(String address) {
        if (address == null) return null;
        Matcher m = HEADER.matcher(address.trim());
        if (!m.matches() || "P".equalsIgnoreCase(m.group(2))) return null;
        String name = m.group(1).toUpperCase(Locale.ROOT);
        return name.matches(".*[A-Z].*") ? name : null;
    }

    static String bankName(String sender) {
        String s = sender.toUpperCase(Locale.ROOT).replaceAll("[^A-Z]", "");
        for (Map.Entry<String, String> bank : BANKS.entrySet()) {
            if (s.startsWith(bank.getKey())) return bank.getValue();
        }
        return null;
    }

    static Payment parse(String channel, String sender, String raw) {
        if (raw == null || raw.length() < 8 || raw.length() > 1200) return null;
        String text = SAFETY_TIP.matcher(raw.replace('\u00a0', ' ').trim()).replaceAll(" ");
        if (has(OTP, text) || has(FUND_NOTE, text)) return null;
        text = NOT_YET.matcher(text).replaceAll(" ");
        text = text.replaceAll("(?i)cheque deposits? in (?:a/c|account)[^.]*", " ");
        // The number of a standing mandate stays the same every month, so it cannot identify a payment
        boolean isMandate = has(MANDATE_NO, text);
        text = MANDATE_NO.matcher(text).replaceAll(" ");
        boolean failed = has(FAILED, text);
        if (!failed && has(REQUEST, text) && !has(re("\\bdebited\\b|\\bspent\\b|\\bcredited\\b|\\breceived\\b"), text)) return null;

        int out = first(OUT, text);
        int in = first(IN, text);
        boolean reversed = has(REVERSED, text);
        boolean refund = has(REFUND, text);
        if (out < 0 && in < 0 && !failed && !reversed && !refund) return null;

        Payment p = new Payment();
        p.channel = channel;
        p.sender = sender;
        p.bank = bankName(sender);
        if (!readAmount(text, p)) return null;

        boolean chequeBounced = has(re("\\b(?:cheque|chq)\\b"), text) && reversed;
        boolean credit = has(PAID_YOU, text) || out < 0 || (in >= 0 && in < out);
        // "Rs 500 debited on 12 Dec has been reversed" is money coming back
        if ((reversed && !chequeBounced) || refund) credit = true;
        // "Rs 5,000 received towards your card": the member paid the card company
        p.direction = credit ? "CREDIT" : "DEBIT";
        p.status = chequeBounced ? "REVERSED" : failed ? "FAILED" : reversed ? "REVERSED" : has(PENDING, text) ? "PENDING" : "COMPLETED";
        if (failed) p.direction = "DEBIT";
        if (chequeBounced) p.direction = in >= 0 || has(re("deposited"), text) ? "DEBIT" : "CREDIT";

        readAccount(text, p);
        readBalance(text, p);
        p.method = isMandate ? "AUTOPAY" : method(text, p);
        if (p.direction.equals("CREDIT") && !isTheMembersOwnBank(text, p)) return null;
        p.purpose = purpose(text, p, refund);
        readReference(text, p);
        readName(text, p);

        boolean looksLikeAdvert = has(ADVERT, text) && p.accountHint == null && p.ref == null;
        if (looksLikeAdvert) return null;
        return p;
    }

    /** A shop that writes "we received your payment" is not money coming in. */
    private static boolean isTheMembersOwnBank(String text, Payment p) {
        return !p.channel.equals("SMS") || p.bank != null
            || (p.accountHint != null && has(re("credited (?:to|in|into) (?:your )?(?:\\w+ ){0,3}(?:a/c|ac|acct|account)"), text));
    }

    private static boolean readAmount(String text, Payment p) {
        String searchable = blankOut(LIMIT, BALANCE, text);
        Matcher abroad = AMOUNT_ABROAD.matcher(searchable);
        Matcher home = AMOUNT.matcher(searchable);
        boolean foundHome = home.find();
        if (abroad.find() && (!foundHome || abroad.start() < home.start())) {
            p.currency = abroad.group(1).toUpperCase(Locale.ROOT);
            p.amount = number(abroad.group(2));
            return p.amount > 0;
        }
        if (foundHome) {
            p.amount = number(home.group(1));
            return p.amount > 0;
        }
        for (Pattern pattern : new Pattern[] {AMOUNT_BARE, AMOUNT_LITE}) {
            Matcher m = pattern.matcher(searchable);
            if (m.find()) {
                p.amount = number(m.group(1));
                return p.amount > 0;
            }
        }
        return false;
    }

    /** Hides balances and limits, so neither is ever mistaken for the amount of the payment. */
    private static String blankOut(Pattern limit, Pattern balance, String text) {
        String out = Pattern.compile(limit.pattern() + "[^\\d]{0,20}[\\d,.]+", Pattern.CASE_INSENSITIVE).matcher(text).replaceAll(" ");
        return balance.matcher(out).replaceAll(" ");
    }

    private static void readBalance(String text, Payment p) {
        Matcher m = BALANCE.matcher(text);
        while (m.find()) {
            String digits = m.group(1).replace(",", "");
            if (digits.isEmpty() || digits.equals("-")) continue;
            p.balance = Double.parseDouble(digits);
            return;
        }
    }

    private static void readAccount(String text, Payment p) {
        Matcher m = ACCOUNT.matcher(text);
        if (m.find()) {
            p.accountHint = lastFour(m.group(1) != null ? m.group(1) : m.group(2));
            return;
        }
        m = MASKED.matcher(text);
        if (m.find()) p.accountHint = lastFour(m.group(1) != null ? m.group(1) : m.group(2));
    }

    private static String lastFour(String digits) {
        return digits.length() > 4 ? digits.substring(digits.length() - 4) : digits;
    }

    private static String method(String text, Payment p) {
        boolean isCreditCard = has(re("credit card|\\bcc\\b|crdt card"), text) || (has(LIMIT, text) && has(re("\\bcard\\b"), text));
        if (has(re("(?:towards|for) [^.\\n]{0,30}\\bcharges?\\b"), text)) return "BANK_CHARGE";
        if (has(re("e₹|e-?rupee|digital rupee|\\bcbdc\\b"), text)) return "E_RUPEE";
        if (has(re("fastag|toll plaza|\\bnetc\\b"), text)) return "FASTAG";
        if (has(re("(?<!use )upi[- ]?lite"), text)) return "UPI_LITE";
        if (has(re("pay ?later|lazypay|\\bsimpl\\b|postpaid|\\bzest"), text)) return "PAY_LATER";
        if (has(re("auto-?pay|e-?mandate|\\bmandate\\b|\\bnach\\b|\\bach[ -]d|\\becs\\b|\\bemi\\b|standing instruction|\\bsi\\b|auto[- ]?debit"), text)) return "AUTOPAY";
        if (has(re("\\bneft\\b"), text)) return "NEFT";
        if (has(re("\\brtgs\\b"), text)) return "RTGS";
        if (has(re("\\bimps\\b"), text)) return "IMPS";
        if (has(re("\\batm\\b|cash withdrawal|withdrawn"), text)) return "ATM";
        if (has(re("\\b(?:cheque|chq|cheq)\\b"), text)) return "CHEQUE";
        if (has(re("prepaid card|gift card|meal card|pluxee|sodexo|forex card"), text)) return "PREPAID_CARD";
        if (isCreditCard) return "CREDIT_CARD";
        if (has(re("\\bupi\\b|\\bvpa\\b|\\brrn\\b|\\bbhim\\b|\\bsent rs[^#]*\\bref\\.? ?(?:no)?[ .:]*\\d{12}\\b"), text) || has(UPI_ID, text)) return "UPI";
        if (has(re("\\bwallet\\b|amazon pay balance"), text)) return "WALLET";
        if (has(re("debit card|\\bcard\\b|\\bpos\\b"), text)) return "CARD";
        if (has(re("(?:annual|maintenance|service|sms|processing|late|convenience|penal|non-maintenance)[^.]{0,20}(?:charge|fee)|\\bcharges\\b|\\bchrgs?\\b|\\bamb\\b"), text)) return "BANK_CHARGE";
        if (has(re("net ?banking|internet banking|\\binb\\b|bill ?desk"), text)) return "NET_BANKING";
        // Payment apps talk about UPI payments without saying so
        return "NOTIFICATION".equals(p.channel) && p.bank == null ? "UPI" : "BANK_TRANSFER";
    }

    private static String purpose(String text, Payment p, boolean refund) {
        boolean credit = p.direction.equals("CREDIT");
        if (refund && credit) return "REFUND";
        if (p.method.equals("ATM") && !credit) return "CASH_WITHDRAWAL";
        if (credit && has(re("cash deposit|deposited in cash|by cash|\\bcdm\\b"), text)) return "CASH_DEPOSIT";
        boolean isCardBill = credit
            ? has(re("(?:payment|received|credited)[^\\n]{0,90}(?:credit card|card ending|card xx?)"), text) && p.method.equals("CREDIT_CARD")
            : has(re("credit card (?:bill|payment|dues)|(?:towards|for|to) (?:your )?(?:\\w+ )?(?:credit card|cc payment)|\\bcred(?:\\.club| club)?\\b(?!it)"), text) && !has(re("spent|purchase"), text);
        if (isCardBill) return "CARD_BILL";
        if (has(re("(?:added|loaded|credited|top(?:ped)?[- ]?up|recharged)[^.]{0,40}(?:wallet|upi[- ]?lite|fastag|prepaid card|gift card)|(?:wallet|upi[- ]?lite|fastag)[^.]{0,30}(?:loaded|recharged|topped|top[- ]?up|credited)"), text)) return "WALLET_TOPUP";
        return "PAYMENT";
    }

    private static void readReference(String text, Payment p) {
        if (p.method.equals("CHEQUE")) {
            Matcher cheque = CHEQUE_NO.matcher(text);
            if (cheque.find()) {
                p.ref = String.format(Locale.ROOT, "CHQ%06d", Integer.parseInt(cheque.group(1)));
                return;
            }
        }
        Matcher utr = UTR.matcher(text);
        if (utr.find()) {
            p.ref = utr.group(1);
            return;
        }
        Matcher from = FROM_REF.matcher(text);
        if (from.find()) {
            p.ref = from.group(1).toUpperCase(Locale.ROOT);
            return;
        }
        Matcher ref = REF.matcher(text);
        if (ref.find()) p.ref = ref.group(1).toUpperCase(Locale.ROOT);
    }

    private static void readName(String text, Payment p) {
        Matcher vpa = UPI_ID.matcher(text);
        if (vpa.find()) p.upiId = vpa.group(1).toLowerCase(Locale.ROOT);
        if (!p.purpose.equals("PAYMENT") && !p.purpose.equals("REFUND")) return;
        String named = HELP_LINE.matcher(text).replaceAll(" ");
        for (Pattern pattern : p.direction.equals("CREDIT") ? PAYER : PAYEE) {
            Matcher m = pattern.matcher(named);
            while (m.find()) {
                String name = tidy(m.group(1));
                if (name != null) {
                    p.merchant = name;
                    return;
                }
            }
        }
    }

    private static String tidy(String name) {
        String clean = name.replaceAll("(?i)^(?:vpa|payee|m/s\\.?|mr\\.?|mrs\\.?|ms\\.?|upi[-/])\\s*", "").replaceAll("[\\s.*_/\\-]+$", "").replaceAll("\\s+", " ").trim();
        // A UPI ID is kept on its own; its first half is still better than no name
        int at = clean.indexOf('@');
        if (at > 0) clean = clean.substring(0, at);
        if (clean.length() < 2 || !clean.matches(".*[A-Za-z].*") || NOT_A_NAME.matcher(clean).matches()) return null;
        return clean;
    }

    private static double number(String digits) {
        String clean = digits.replace(",", "");
        return clean.isEmpty() ? 0 : Double.parseDouble(clean);
    }

    private static boolean has(Pattern pattern, String text) {
        return pattern.matcher(text).find();
    }

    private static int first(Pattern pattern, String text) {
        Matcher m = pattern.matcher(text);
        return m.find() ? m.start() : -1;
    }
}
