package app.one;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.util.Arrays;
import java.util.List;
import org.junit.Test;

public class ReceiptParserTest {
    private static ReceiptParser.Receipt read(String... rows) {
        return ReceiptParser.parse(Arrays.asList(rows), "2026-12-24");
    }

    @Test
    public void readsAShopReceipt() {
        ReceiptParser.Receipt r = read(
            "SHREE GANESH STORES", "12 MG Road, Pune", "GSTIN 27ABCDE1234F1Z5", "Bill No 1042   Date 21/12/2026",
            "Atta 5kg   1   265.00", "Milk   2   64.00", "Sub Total   329.00", "CGST 2.5%  8.22", "SGST 2.5%  8.22",
            "Round off  -0.44", "GRAND TOTAL   345.00", "Cash tendered 500.00", "Change 155.00");
        assertEquals(345, r.amount, 0.001);
        assertEquals("SHREE GANESH STORES", r.merchant);
        assertEquals("2026-12-21", r.date);
    }

    @Test
    public void joinsALabelAndItsPrice() {
        List<String> rows = ReceiptParser.rows(Arrays.asList(
            new ReceiptParser.Piece("450.00", 600, 902, 30),
            new ReceiptParser.Piece("Total", 40, 900, 32),
            new ReceiptParser.Piece("Udupi Cafe", 200, 40, 40)));
        assertEquals(Arrays.asList("Udupi Cafe", "Total  450.00"), rows);
        assertEquals(450, read(rows.toArray(new String[0])).amount, 0.001);
    }

    @Test
    public void readsIndianNumbersAndNamedMonths() {
        ReceiptParser.Receipt r = read("Tax Invoice", "Croma", "05 Dec 26", "Total Items 2", "Net Payable", "Rs. 1,24,990.00");
        assertEquals(124990, r.amount, 0.001);
        assertEquals("Croma", r.merchant);
        assertEquals("2026-12-05", r.date);
    }

    @Test
    public void leavesOutWhatItCannotRead() {
        ReceiptParser.Receipt r = read("####", "Date 21/12/2031");
        assertNull(r.amount);
        assertNull(r.merchant);
        assertNull(r.date);
    }
}
