package com.tripplanner.export.service;

import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.tripplanner.expense.dto.ExpenseDtos.BudgetResponse;
import com.tripplanner.expense.dto.ExpenseDtos.CategoryStat;
import com.tripplanner.expense.service.BudgetService;
import com.tripplanner.itinerary.dto.ItineraryDtos.ActivityResponse;
import com.tripplanner.itinerary.dto.ItineraryDtos.DayResponse;
import com.tripplanner.itinerary.dto.ItineraryDtos.ItineraryResponse;
import com.tripplanner.itinerary.entity.Activity;
import com.tripplanner.itinerary.service.ItineraryService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Exportation du programme de voyage en PDF (fonctionnalité supplémentaire §4.11) :
 * programme jour par jour puis synthèse du budget.
 */
@Service
public class PdfExportService {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.FRENCH);
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");
    private static final Color PRIMARY = new Color(0x1B, 0x36, 0x5D);
    private static final Color LIGHT = new Color(0xEE, 0xF2, 0xF7);

    private static final Font TITLE = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 20, PRIMARY);
    private static final Font SUBTITLE = FontFactory.getFont(FontFactory.HELVETICA, 11, Color.DARK_GRAY);
    private static final Font H2 = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13, PRIMARY);
    private static final Font HEADER = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Color.WHITE);
    private static final Font CELL = FontFactory.getFont(FontFactory.HELVETICA, 9, Color.BLACK);
    private static final Font NOTE = FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 9, Color.DARK_GRAY);

    private final ItineraryService itineraryService;
    private final BudgetService budgetService;

    public PdfExportService(ItineraryService itineraryService, BudgetService budgetService) {
        this.itineraryService = itineraryService;
        this.budgetService = budgetService;
    }

    /** Les droits d'accès sont vérifiés par les services appelés. */
    @Transactional(readOnly = true)
    public byte[] exportItinerary(Long tripId) {
        ItineraryResponse itinerary = itineraryService.getItinerary(tripId);
        BudgetResponse budget = budgetService.getBudget(tripId);
        String currency = budget.currency().name();

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document document = new Document(PageSize.A4, 36, 36, 42, 42);
        PdfWriter.getInstance(document, out);
        document.open();

        document.add(new Paragraph(nvl(itinerary.title(), "Mon voyage"), TITLE));
        StringBuilder subtitle = new StringBuilder(nvl(itinerary.destination(), ""));
        if (itinerary.startDate() != null && itinerary.endDate() != null) {
            subtitle.append("  •  du ").append(itinerary.startDate().format(DATE))
                    .append(" au ").append(itinerary.endDate().format(DATE));
        }
        Paragraph sub = new Paragraph(subtitle.toString(), SUBTITLE);
        sub.setSpacingAfter(14);
        document.add(sub);

        if (itinerary.days().isEmpty()) {
            document.add(new Paragraph("Aucune activité planifiée pour le moment.", NOTE));
        }
        for (DayResponse day : itinerary.days()) {
            addDay(document, day, currency);
        }

        addBudget(document, budget, itinerary.estimatedCost(), currency);

        Paragraph disclaimer = new Paragraph(
                "Horaires, prix et distances indicatifs : à vérifier auprès des services concernés.", NOTE);
        disclaimer.setSpacingBefore(18);
        document.add(disclaimer);

        document.close();
        return out.toByteArray();
    }

    private void addDay(Document document, DayResponse day, String currency) {
        StringBuilder heading = new StringBuilder("Jour ").append(day.dayNumber());
        if (day.date() != null) heading.append(" — ").append(day.date().format(DATE));
        if (day.title() != null && !day.title().isBlank()) heading.append(" : ").append(day.title());
        Paragraph title = new Paragraph(heading.toString(), H2);
        title.setSpacingBefore(10);
        title.setSpacingAfter(6);
        document.add(title);

        if (day.notes() != null && !day.notes().isBlank()) {
            document.add(new Paragraph("Notes : " + day.notes(), NOTE));
        }

        var confirmed = day.activities().stream()
                .filter(a -> a.status() == Activity.Status.CONFIRMED)
                .toList();
        if (confirmed.isEmpty()) {
            document.add(new Paragraph("Journée libre.", NOTE));
            return;
        }

        PdfPTable table = new PdfPTable(new float[]{1.1f, 3.4f, 2.6f, 1.1f, 1.3f});
        table.setWidthPercentage(100);
        table.setHeaderRows(1);
        for (String h : new String[]{"Heure", "Activité", "Lieu", "Durée", "Coût (" + currency + ")"}) {
            PdfPCell cell = new PdfPCell(new Phrase(h, HEADER));
            cell.setBackgroundColor(PRIMARY);
            cell.setPadding(5);
            table.addCell(cell);
        }
        boolean odd = false;
        for (ActivityResponse a : confirmed) {
            Color bg = odd ? LIGHT : Color.WHITE;
            odd = !odd;
            String name = a.name() + (a.description() != null && !a.description().isBlank() ? "\n" + a.description() : "");
            addCell(table, a.startTime() != null ? a.startTime().format(TIME) : "—", bg, Element.ALIGN_LEFT);
            addCell(table, name, bg, Element.ALIGN_LEFT);
            addCell(table, nvl(a.locationName(), nvl(a.address(), "—")), bg, Element.ALIGN_LEFT);
            addCell(table, a.durationMinutes() != null ? formatDuration(a.durationMinutes()) : "—", bg, Element.ALIGN_LEFT);
            addCell(table, a.estimatedCost() != null ? money(a.estimatedCost()) : "—", bg, Element.ALIGN_RIGHT);
        }
        document.add(table);
    }

    private void addBudget(Document document, BudgetResponse budget, BigDecimal plannedCost, String currency) {
        Paragraph title = new Paragraph("Budget", H2);
        title.setSpacingBefore(16);
        title.setSpacingAfter(6);
        document.add(title);

        PdfPTable table = new PdfPTable(new float[]{3f, 2f});
        table.setWidthPercentage(60);
        table.setHorizontalAlignment(Element.ALIGN_LEFT);
        addRow(table, "Budget prévisionnel", money(budget.initialBudget()) + " " + currency);
        addRow(table, "Coût estimé des activités", money(plannedCost) + " " + currency);
        addRow(table, "Dépenses réelles", money(budget.totalSpent()) + " " + currency);
        addRow(table, "Budget restant", money(budget.remaining()) + " " + currency);
        for (CategoryStat stat : budget.byCategory()) {
            addRow(table, "  • " + categoryLabel(stat.category().name()), money(stat.total()) + " " + currency);
        }
        document.add(table);

        if (budget.alertMessage() != null) {
            document.add(new Paragraph(budget.alertMessage(),
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, new Color(0xC0, 0x39, 0x2B))));
        }
    }

    private static void addCell(PdfPTable table, String text, Color bg, int align) {
        PdfPCell cell = new PdfPCell(new Phrase(text, CELL));
        cell.setBackgroundColor(bg);
        cell.setPadding(4);
        cell.setHorizontalAlignment(align);
        table.addCell(cell);
    }

    private static void addRow(PdfPTable table, String label, String value) {
        addCell(table, label, Color.WHITE, Element.ALIGN_LEFT);
        addCell(table, value, Color.WHITE, Element.ALIGN_RIGHT);
    }

    private static String formatDuration(int minutes) {
        int h = minutes / 60, m = minutes % 60;
        if (h == 0) return m + " min";
        return m == 0 ? h + " h" : h + " h " + m;
    }

    private static String money(BigDecimal value) {
        // Espace simple comme séparateur : l'espace fine insécable du Locale.FRANCE est absente de Cp1252
        return value == null ? "0.00" : String.format(Locale.ROOT, "%,.2f", value).replace(',', ' ');
    }

    private static String categoryLabel(String category) {
        return switch (category) {
            case "TRANSPORT" -> "Transport";
            case "ACCOMMODATION" -> "Hébergement";
            case "FOOD" -> "Restauration";
            case "ACTIVITIES" -> "Activités";
            case "SHOPPING" -> "Shopping";
            default -> "Autres";
        };
    }

    private static String nvl(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }
}
