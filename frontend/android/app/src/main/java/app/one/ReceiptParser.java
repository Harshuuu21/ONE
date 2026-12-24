package app.one;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Finds the total, the shop and the date in the text of a receipt. Plain Java, covered by unit tests. */
final class ReceiptParser {
    private ReceiptParser() {}

    /** A piece of text and where it was on the photo. */
    static final class Piece {
        final String text;
        final int left;
        final int top;
        final int height;

        Piece(String text, int left, int top, int height) {
            this.text = text;
            this.left = left;
            this.top = top;
            this.height = height;
        }

        int middle() {
            return top + height / 2;
        }
    }

    static final class Receipt {
        Double amount;
        String merchant;
        /** YYYY-MM-DD */
        String date;
    }

    private static final int FLAGS = Pattern.CASE_INSENSITIVE;
    private static final Pattern PRICE = Pattern.compile("(?<![\\d/.-])(\\d{1,3}(?:,\\d{2,3})+|\\d{1,7})(\\.\\d{1,2})?(?![\\d/-])");
    /** Best first: a grand total beats a plain one, and a plain one beats "amount". */
    private static final Pattern[] TOTALS = {
        Pattern.compile("grand\\s*total|net\\s*(?:payable|amount|amt|total)|amount\\s*(?:payable|due|to pay)|total\\s*(?:payable|due|amount|amt)|bill\\s*(?:total|amount|amt)|to\\s*pay", FLAGS),
        Pattern.compile("(?<!sub )(?<!sub-)(?<!sub)\\btotal\\b", FLAGS),
        Pattern.compile("\\bamount\\b|\\bpaid\\b", FLAGS),
    };
    private static final Pattern NOT_TOTAL = Pattern.compile("sub\\s*-?\\s*total|total\\s*(?:items?|qty|quantity|tax|gst|savings?|discount|pcs|nos)|discount|saved|round|change|tender|cgst|sgst|igst", FLAGS);
    private static final Pattern NOT_A_SHOP = Pattern.compile("invoice|receipt|\\bbill\\b|gstin?|phone|\\btel\\b|mobile|\\bmob\\b|\\bdate\\b|cash memo|welcome|thank|original|duplicate|token|table|order|www\\.|@|road|street|nagar|floor|near|opp\\b", FLAGS);
    private static final Pattern NUMERIC_DATE = Pattern.compile("\\b(\\d{1,2})[/.\\-](\\d{1,2})[/.\\-](\\d{4}|\\d{2})\\b");
    private static final Pattern NAMED_DATE = Pattern.compile("\\b(\\d{1,2})[\\s\\-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\\s\\-,']*(\\d{4}|\\d{2})\\b", FLAGS);
    private static final String MONTHS = "janfebmaraprmayjunjulaugsepoctnovdec";

    /** Puts pieces that sit on the same line of the paper back on one line: "TOTAL" and "450.00" are often read apart. */
    static List<String> rows(List<Piece> pieces) {
        List<Piece> sorted = new ArrayList<>(pieces);
        Collections.sort(sorted, (a, b) -> Integer.compare(a.middle(), b.middle()));
        List<List<Piece>> rows = new ArrayList<>();
        for (Piece piece : sorted) {
            List<Piece> last = rows.isEmpty() ? null : rows.get(rows.size() - 1);
            Piece anchor = last == null ? null : last.get(0);
            if (anchor != null && Math.abs(piece.middle() - anchor.middle()) < 0.6 * Math.min(piece.height, anchor.height)) {
                last.add(piece);
            } else {
                List<Piece> row = new ArrayList<>();
                row.add(piece);
                rows.add(row);
            }
        }
        List<String> text = new ArrayList<>();
        for (List<Piece> row : rows) {
            Collections.sort(row, (a, b) -> Integer.compare(a.left, b.left));
            StringBuilder line = new StringBuilder();
            for (Piece piece : row) line.append(line.length() == 0 ? "" : "  ").append(piece.text);
            text.add(line.toString());
        }
        return text;
    }

    /** @param today YYYY-MM-DD, because a receipt cannot come from the future */
    static Receipt parse(List<String> rows, String today) {
        Receipt receipt = new Receipt();
        receipt.amount = total(rows);
        receipt.merchant = shop(rows);
        receipt.date = date(rows, today);
        return receipt;
    }

    private static Double total(List<String> rows) {
        for (Pattern label : TOTALS) {
            // The last matching line wins: totals come after the items
            for (int i = rows.size() - 1; i >= 0; i--) {
                String row = rows.get(i);
                if (!label.matcher(row).find() || NOT_TOTAL.matcher(row).find()) continue;
                Double price = lastPrice(row);
                if (price == null && i + 1 < rows.size() && !NOT_TOTAL.matcher(rows.get(i + 1)).find()) price = lastPrice(rows.get(i + 1));
                if (price != null) return price;
            }
        }
        return null;
    }

    private static Double lastPrice(String row) {
        Matcher m = PRICE.matcher(row);
        Double found = null;
        while (m.find()) {
            double value = Double.parseDouble(m.group(1).replace(",", "") + (m.group(2) == null ? "" : m.group(2)));
            if (value > 0) found = value;
        }
        return found;
    }

    private static String shop(List<String> rows) {
        for (String row : rows.subList(0, Math.min(6, rows.size()))) {
            String name = row.replaceAll("[^\\p{L}\\p{N} &'.\\-]", " ").replaceAll("\\s+", " ").trim();
            long letters = name.chars().filter(Character::isLetter).count();
            if (letters >= 3 && letters * 2 > name.length() && !NOT_A_SHOP.matcher(name).find()) {
                return name.length() > 60 ? name.substring(0, 60).trim() : name;
            }
        }
        return null;
    }

    private static String date(List<String> rows, String today) {
        for (String row : rows) {
            Matcher named = NAMED_DATE.matcher(row);
            if (named.find()) {
                int month = MONTHS.indexOf(named.group(2).toLowerCase(Locale.ROOT)) / 3 + 1;
                String date = iso(named.group(1), month, named.group(3), today);
                if (date != null) return date;
            }
            Matcher numeric = NUMERIC_DATE.matcher(row);
            if (numeric.find()) {
                // Indian receipts write the day first
                String date = iso(numeric.group(1), Integer.parseInt(numeric.group(2)), numeric.group(3), today);
                if (date != null) return date;
            }
        }
        return null;
    }

    private static String iso(String day, int month, String year, String today) {
        int d = Integer.parseInt(day);
        int y = Integer.parseInt(year) + (year.length() == 2 ? 2000 : 0);
        if (d < 1 || d > 31 || month < 1 || month > 12) return null;
        String date = String.format(Locale.ROOT, "%04d-%02d-%02d", y, month, d);
        return date.compareTo(today) <= 0 ? date : null;
    }
}
