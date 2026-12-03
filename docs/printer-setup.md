# Thermal printing

1. Install the manufacturer-supported driver on the cashier machine; select the correct USB/LAN printer.
2. Owner → Settings → choose 58 or 80 mm.
3. Open a KOT, bill or paid receipt through the cashier UI. Confirm number/table/content in preview.
4. Click print explicitly. Browser dialog → printer → matching paper width → scale 100%, minimal margins, disable headers/footers.
5. Confirm physical output: text fits, no missing characters/cut lines, notes readable, copies labelled SALINAN.
6. In the application confirm printed / failed / unknown. Browser dialog callbacks do not constitute hardware acknowledgment.

KOT contains quantities/variants/notes and no prices. Bill says BELUM LUNAS; it is not payment proof. Receipt says LUNAS only after recorded settlement. A reopened bill remains VOID digitally. Copies use the source snapshot, not current menu pricing.

Physical printer model/driver/output is **unverified** until the restaurant performs this checklist. Browser print CSS and content can be tested in software; feed/cut/character encoding require real hardware. Automatic ESC/POS printing is deferred. A future agent must authenticate, lease/deduplicate jobs, and treat crash-after-send as UNKNOWN before operator verification.

During printer outage use visible screen and a manually numbered paper ticket. Record its reference during reconciliation. Do not repeatedly print or resend kitchen instructions blindly.
